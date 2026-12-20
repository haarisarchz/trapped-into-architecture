const https = require('https');
const fs = require('fs');
const path = require('path');

const FILES = [
  { target: 'luis-barragan.jpg', title: 'File:Luis Barragán Morfín 234.jpg' },
  { target: 'richard-meier.jpg', title: 'File:Richard Meier at the 2009 Tribeca Film Festival.jpg' },
  { target: 'achyut-kanvinde.jpg', title: 'File:Achyut Kanvinde.jpg' },
  { target: 'anant-raje.jpg', title: 'File:Anant Raje._A_pencil_Sketch_by_Sarbjit_Bahga.jpg' }
];

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'TrappedIntoArchitectureApp/1.0 (info@trappedintoarchitecture.com)' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function downloadDirect(url, destPath) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'TrappedIntoArchitectureApp/1.0 (info@trappedintoarchitecture.com)' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadDirect(res.headers.location, destPath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Status ${res.statusCode}`));
      }
      const file = fs.createWriteStream(destPath);
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', reject);
  });
}

async function run() {
  const dir = path.join(process.cwd(), 'public', 'architect-photos');
  for (const item of FILES) {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(item.title)}&prop=imageinfo&iiprop=url&format=json`;
    try {
      const data = await fetchJson(apiUrl);
      const pages = data.query?.pages;
      const pageId = Object.keys(pages || {})[0];
      const imgUrl = pages?.[pageId]?.imageinfo?.[0]?.url;
      if (!imgUrl) {
        console.log(`No url found for ${item.title}`);
        continue;
      }
      console.log(`Found URL for ${item.target}: ${imgUrl}`);
      const dest = path.join(dir, item.target);
      await downloadDirect(imgUrl, dest);
      const stats = fs.statSync(dest);
      console.log(`Saved ${item.target} (${stats.size} bytes)`);
    } catch (e) {
      console.error(`Error for ${item.target}:`, e.message);
    }
  }
}
run();
