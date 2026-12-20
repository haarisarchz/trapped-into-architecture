const https = require('https');

const queries = [
  'Fallingwater plan',
  'Fallingwater section',
  'Robie House plan',
  'Robie House section',
  'Villa Savoye plan',
  'Villa Savoye section',
  'Barcelona Pavilion plan',
  'Barcelona Pavilion section',
  'Sydney Opera House plan',
  'Sydney Opera House section',
  'Salk Institute plan',
  'Salk Institute section',
  'Church of the Light plan',
  'Church of the Light section',
  'Kanchanjunga plan',
  'Kanchanjunga section',
  'Therme Vals plan',
  'Therme Vals section',
  'Sangath plan',
  'Sangath section'
];

async function search(q) {
  return new Promise((resolve) => {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(q) + '&gsrnamespace=6&prop=imageinfo&iiprop=url|size|extmetadata&format=json&gsrlimit=5';
    https.get(url, { headers: { 'User-Agent': 'TI2A-ArchitecturalDrawings/1.0 (info@trappedintoarchitecture.com)' } }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const pages = Object.values(json.query?.pages || {});
          resolve({ query: q, results: pages.map(p => ({ title: p.title, url: p.imageinfo?.[0]?.url, w: p.imageinfo?.[0]?.width, h: p.imageinfo?.[0]?.height })) });
        } catch (e) {
          resolve({ query: q, results: [] });
        }
      });
    }).on('error', () => resolve({ query: q, results: [] }));
  });
}

async function run() {
  for (const q of queries) {
    const r = await search(q);
    console.log(`\n=== Query: "${q}" (${r.results.length} found) ===`);
    r.results.forEach(res => {
      console.log(`  ${res.title} (${res.w}x${res.h}) -> ${res.url}`);
    });
  }
}
run();
