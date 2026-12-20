const puppeteer = require('C:/Users/ASUS/new_website_work/node_modules/puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({ 
    headless: 'new',
    executablePath: 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  });
  const page = await browser.newPage();
  
  // High-res export: 1080x1920 (ultra sharp Full HD) or original 576x1024
  // Let's generate at 1080x1920 for maximum print/WhatsApp status clarity!
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  
  const brochureB64 = fs.readFileSync('C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/.user_uploaded/media_1795443656845_b461f61b.jpg').toString('base64');
  const iconB64 = fs.readFileSync('C:/Users/ASUS/new_website_work/public/icon.png').toString('base64');

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>body { margin: 0; padding: 0; background: #fff; }</style>
    </head>
    <body>
      <canvas id="c" width="1080" height="1920"></canvas>
      <script>
        const canvas = document.getElementById('c');
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        function loadImage(src) {
          return new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
          });
        }

        async function run() {
          const brochure = await loadImage('data:image/jpeg;base64,${brochureB64}');
          const icon = await loadImage('data:image/png;base64,${iconB64}');

          // 1. Draw base brochure scaled to 1080x1920
          ctx.drawImage(brochure, 0, 0, 1080, 1920);

          // 2. Erase the generic building icon & left logo area cleanly
          // In 1080 space:
          // x: 80 to 550, y: 40 to 280
          // Sample the background paper color: #FAF7F2 to #F5F2EC
          const paperGrad = ctx.createLinearGradient(0, 40, 0, 280);
          paperGrad.addColorStop(0, '#FAF7F2');
          paperGrad.addColorStop(0.5, '#F8F5EE');
          paperGrad.addColorStop(1, '#F6F3EB');

          ctx.save();
          ctx.fillStyle = paperGrad;
          ctx.fillRect(90, 45, 470, 235);
          ctx.restore();

          // Also clean/re-stroke the vertical divider line
          // In 576 coordinates, line is at x=311, y=38 to 130
          // In 1080 coordinates: x = 311 * (1080/576) = 583
          ctx.save();
          ctx.strokeStyle = '#2D3748';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(583, 70);
          ctx.lineTo(583, 245);
          ctx.stroke();
          ctx.restore();

          // 3. Process the 512x512 official icon with clean transparency
          const iconCanvas = document.createElement('canvas');
          iconCanvas.width = icon.width;
          iconCanvas.height = icon.height;
          const iCtx = iconCanvas.getContext('2d');
          iCtx.drawImage(icon, 0, 0);

          const iData = iCtx.getImageData(0, 0, icon.width, icon.height);
          const d = iData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i+1], b = d[i+2];
            const diff = Math.min(255 - r, 255 - g, 255 - b);
            if (diff < 10) {
              d[i+3] = 0;
            } else if (diff < 35) {
              d[i+3] = Math.floor((diff / 35) * 255);
            }
          }
          iCtx.putImageData(iData, 0, 0);

          // 4. Draw the official brand logo in the left space
          // Available width: from x=100 to 570 (width: ~470px)
          // Height: ~220px
          // Let's place the 3D emblem with "TRAPPED INTO ARCHITECTURE"
          const logoW = 260;
          const logoH = 260;
          const logoX = 90 + (480 - logoW) / 2;
          const logoY = 32;

          ctx.drawImage(iconCanvas, logoX, logoY, logoW, logoH);

          window.done = true;
        }

        run();
      </script>
    </body>
    </html>
  `);

  await page.waitForFunction('window.done === true');
  await new Promise(r => setTimeout(r, 600));

  const outPath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_with_logo_v1.png';
  await page.screenshot({ path: outPath, type: 'png' });
  console.log('Saved brochure v1 to:', outPath);

  // Also crop top to inspect
  await page.setViewport({ width: 1080, height: 380 });
  await page.setContent(`
    <style>body { margin: 0; padding: 0; background: #fff; }</style>
    <img src="file:///${outPath.replace(/\\/g, '/')}" style="width: 1080px;" />
  `);
  const cropPath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/preview_brochure_crop_v1.png';
  await page.screenshot({ path: cropPath });
  console.log('Saved crop to:', cropPath);

  await browser.close();
})();
