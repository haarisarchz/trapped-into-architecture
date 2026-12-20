const puppeteer = require('C:/Users/ASUS/new_website_work/node_modules/puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({ 
    headless: 'new',
    executablePath: 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  });
  const page = await browser.newPage();
  
  const brochurePath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/.user_uploaded/media_1795443656845_b461f61b.jpg';
  const b64 = fs.readFileSync(brochurePath).toString('base64');
  
  await page.setContent(`<img id="img" src="data:image/jpeg;base64,${b64}" />`);
  const dims = await page.evaluate(() => {
    const el = document.getElementById('img');
    return { width: el.naturalWidth, height: el.naturalHeight };
  });
  console.log('Brochure dimensions:', dims);

  // Let's also crop the top 200px of this brochure to inspect the logo area
  await page.setViewport({ width: dims.width, height: 200 });
  await page.setContent(`
    <style>body { margin: 0; padding: 0; background: #fff; }</style>
    <img src="data:image/jpeg;base64,${b64}" style="width: ${dims.width}px;" />
  `);
  const topCropPath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_top_crop.png';
  await page.screenshot({ path: topCropPath });
  console.log('Saved top crop to:', topCropPath);

  await browser.close();
})();
