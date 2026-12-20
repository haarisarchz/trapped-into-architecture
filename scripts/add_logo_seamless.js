const puppeteer = require('C:/Users/ASUS/new_website_work/node_modules/puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({ 
    headless: 'new',
    executablePath: 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  
  const brochureB64 = fs.readFileSync('C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/.user_uploaded/media_1795443656845_b461f61b.jpg').toString('base64');
  const iconB64 = fs.readFileSync('C:/Users/ASUS/new_website_work/public/icon.png').toString('base64');

  await page.setContent(`
    <!DOCTYPE html>
    <html>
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

        async function process() {
          const brochure = await loadImage('data:image/jpeg;base64,${brochureB64}');
          const icon = await loadImage('data:image/png;base64,${iconB64}');

          // 1. Draw base brochure scaled to 1080x1920
          ctx.drawImage(brochure, 0, 0, 1080, 1920);

          // 2. Intelligent inpainting on left side:
          // In 1080 space:
          // x: 90 to 560, y: 40 to 260
          const imgData = ctx.getImageData(0, 0, 1080, 1920);
          const d = imgData.data;

          const mask = new Uint8Array(1080 * 1920);
          for (let y = 45; y <= 255; y++) {
            for (let x = 90; x <= 560; x++) {
              const idx = (y * 1080 + x) * 4;
              const r = d[idx], g = d[idx+1], b = d[idx+2];
              // Dark pixels (text & building icon) or orange '2'
              const isDark = (r < 170 && g < 175 && b < 185);
              const isOrange = (r > 185 && g < 155 && b < 80);
              if (isDark || isOrange) {
                mask[y * 1080 + x] = 1;
              }
            }
          }

          // Dilate mask by 2px
          const dilated = new Uint8Array(1080 * 1920);
          for (let y = 45; y <= 255; y++) {
            for (let x = 90; x <= 560; x++) {
              if (mask[y * 1080 + x]) {
                for (let dy = -2; dy <= 2; dy++) {
                  for (let dx = -2; dx <= 2; dx++) {
                    dilated[(y + dy) * 1080 + (x + dx)] = 1;
                  }
                }
              }
            }
          }

          // Inpaint using surrounding paper texture
          for (let y = 45; y <= 255; y++) {
            for (let x = 90; x <= 560; x++) {
              if (dilated[y * 1080 + x]) {
                let topY = y;
                while (topY > 30 && dilated[topY * 1080 + x]) topY--;
                let botY = y;
                while (botY < 270 && dilated[botY * 1080 + x]) botY++;

                const idx = (y * 1080 + x) * 4;
                const topIdx = (topY * 1080 + x) * 4;
                const botIdx = (botY * 1080 + x) * 4;

                const dist = (botY - topY) || 1;
                const wBot = (y - topY) / dist;
                const wTop = 1 - wBot;

                d[idx]   = Math.round(d[topIdx] * wTop + d[botIdx] * wBot);
                d[idx+1] = Math.round(d[topIdx+1] * wTop + d[botIdx+1] * wBot);
                d[idx+2] = Math.round(d[topIdx+2] * wTop + d[botIdx+2] * wBot);
              }
            }
          }
          ctx.putImageData(imgData, 0, 0);

          // 3. Process official logo with anti-aliasing transparency
          const iconCanvas = document.createElement('canvas');
          iconCanvas.width = icon.width;
          iconCanvas.height = icon.height;
          const iCtx = iconCanvas.getContext('2d');
          iCtx.drawImage(icon, 0, 0);

          const iData = iCtx.getImageData(0, 0, icon.width, icon.height);
          const id = iData.data;
          for (let i = 0; i < id.length; i += 4) {
            const r = id[i], g = id[i+1], b = id[i+2];
            const diff = Math.min(255 - r, 255 - g, 255 - b);
            if (diff < 10) {
              id[i+3] = 0;
            } else if (diff < 40) {
              id[i+3] = Math.floor((diff / 40) * 255);
            }
          }
          iCtx.putImageData(iData, 0, 0);

          // 4. Draw the official brand logo cleanly in the left zone
          // The left zone is from x=100 to 570 (width=470px). Center of zone is ~335
          const logoSize = 250;
          const logoX = 100 + (470 - logoSize) / 2;
          const logoY = 40;
          ctx.drawImage(iconCanvas, logoX, logoY, logoSize, logoSize);

          // 5. Enhance the vertical divider line
          ctx.save();
          ctx.strokeStyle = '#273444';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(583, 68);
          ctx.lineTo(583, 245);
          ctx.stroke();
          ctx.restore();

          window.done = true;
        }

        process();
      </script>
    </body>
    </html>
  `);

  await page.waitForFunction('window.done === true');
  await new Promise(r => setTimeout(r, 600));

  const outPath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_with_logo_seamless.png';
  await page.screenshot({ path: outPath, type: 'png' });
  console.log('Saved seamless brochure to:', outPath);

  await browser.close();
})();
