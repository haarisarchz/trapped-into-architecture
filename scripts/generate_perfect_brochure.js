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
    <head><style>body { margin: 0; padding: 0; background: #fff; }</style></head>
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
          const rawIcon = await loadImage('data:image/png;base64,${iconB64}');

          // 1. Draw original brochure (1080 x 1920)
          ctx.drawImage(brochure, 0, 0, 1080, 1920);

          const imgData = ctx.getImageData(0, 0, 1080, 1920);
          const d = imgData.data;

          // In 1080 space:
          // Left zone is x: 90 to 570, y: 40 to 260
          // Background paper has RGB around [246-255, 242-252, 235-248].
          // Anything with r < 232 or g < 228 or b < 220 is NOT clean paper!
          const mask = new Uint8Array(1080 * 1920);
          for (let y = 35; y <= 265; y++) {
            for (let x = 90; x <= 570; x++) {
              const idx = (y * 1080 + x) * 4;
              const r = d[idx], g = d[idx+1], b = d[idx+2];
              if (r < 232 || g < 228 || b < 220) {
                mask[y * 1080 + x] = 1;
              }
            }
          }

          // Dilate mask by 3px to eliminate every trace of edge anti-aliasing
          const dilated = new Uint8Array(1080 * 1920);
          for (let y = 35; y <= 265; y++) {
            for (let x = 90; x <= 570; x++) {
              if (mask[y * 1080 + x]) {
                for (let dy = -3; dy <= 3; dy++) {
                  for (let dx = -3; dx <= 3; dx++) {
                    const ny = y + dy, nx = x + dx;
                    if (ny >= 0 && ny < 1920 && nx >= 0 && nx < 1080) {
                      dilated[ny * 1080 + nx] = 1;
                    }
                  }
                }
              }
            }
          }

          // Inpaint by multi-direction sampling from clean surrounding paper
          for (let y = 35; y <= 265; y++) {
            for (let x = 90; x <= 570; x++) {
              if (dilated[y * 1080 + x]) {
                // Find clean pixel in 4 cardinal directions
                let topY = y;
                while (topY > 20 && dilated[topY * 1080 + x]) topY--;
                let botY = y;
                while (botY < 280 && dilated[botY * 1080 + x]) botY++;

                let leftX = x;
                while (leftX > 70 && dilated[y * 1080 + leftX]) leftX--;
                let rightX = x;
                while (rightX < 580 && dilated[y * 1080 + rightX]) rightX++;

                const topIdx   = (topY * 1080 + x) * 4;
                const botIdx   = (botY * 1080 + x) * 4;
                const leftIdx  = (y * 1080 + leftX) * 4;
                const rightIdx = (y * 1080 + rightX) * 4;

                const vDist = (botY - topY) || 1;
                const wBot = (y - topY) / vDist;
                const wTop = 1 - wBot;
                const vR = d[topIdx] * wTop + d[botIdx] * wBot;
                const vG = d[topIdx+1] * wTop + d[botIdx+1] * wBot;
                const vB = d[topIdx+2] * wTop + d[botIdx+2] * wBot;

                const hDist = (rightX - leftX) || 1;
                const wRight = (x - leftX) / hDist;
                const wLeft = 1 - wRight;
                const hR = d[leftIdx] * wLeft + d[rightIdx] * wRight;
                const hG = d[leftIdx+1] * wLeft + d[rightIdx+1] * wRight;
                const hB = d[leftIdx+2] * wLeft + d[rightIdx+2] * wRight;

                // Subtle paper grain
                const noise = (Math.random() - 0.5) * 1.5;
                const idx = (y * 1080 + x) * 4;
                d[idx]   = Math.min(255, Math.max(0, Math.round((vR * 0.5 + hR * 0.5) + noise)));
                d[idx+1] = Math.min(255, Math.max(0, Math.round((vG * 0.5 + hG * 0.5) + noise)));
                d[idx+2] = Math.min(255, Math.max(0, Math.round((vB * 0.5 + hB * 0.5) + noise)));
              }
            }
          }
          ctx.putImageData(imgData, 0, 0);

          // Re-stroke vertical divider line
          ctx.save();
          ctx.strokeStyle = '#273444';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(583, 68);
          ctx.lineTo(583, 245);
          ctx.stroke();
          ctx.restore();

          // Prepare clean official logo
          const iconCanvas = document.createElement('canvas');
          iconCanvas.width = rawIcon.width;
          iconCanvas.height = rawIcon.height;
          const iCtx = iconCanvas.getContext('2d');
          iCtx.drawImage(rawIcon, 0, 0);

          const iData = iCtx.getImageData(0, 0, rawIcon.width, rawIcon.height);
          const id = iData.data;
          for (let i = 0; i < id.length; i += 4) {
            const r = id[i], g = id[i+1], b = id[i+2];
            const diff = Math.min(255 - r, 255 - g, 255 - b);
            if (diff < 12) {
              id[i+3] = 0;
            } else if (diff < 40) {
              id[i+3] = Math.floor((diff / 40) * 255);
            }
          }
          iCtx.putImageData(iData, 0, 0);

          // Draw the official logo centered in the left zone
          const logoW = 275;
          const logoH = 275;
          const logoX = 90 + (485 - logoW) / 2;
          const logoY = 20;

          ctx.drawImage(iconCanvas, logoX, logoY, logoW, logoH);

          window.rendered = true;
        }

        run();
      </script>
    </body>
    </html>
  `);

  await page.waitForFunction('window.rendered === true');
  await new Promise(r => setTimeout(r, 600));

  const outPath = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_with_logo_pristine.png';
  await page.screenshot({ path: outPath, type: 'png' });
  console.log('Saved pristine brochure to:', outPath);

  await browser.close();
})();
