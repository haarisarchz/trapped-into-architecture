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
      <canvas id="c1" width="1080" height="1920"></canvas>
      <canvas id="c2" width="1080" height="1920"></canvas>
      <script>
        function loadImage(src) {
          return new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
          });
        }

        // Prepare clean transparent 3D mark
        function prepareIcon(icon) {
          const c = document.createElement('canvas');
          c.width = icon.width;
          c.height = icon.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(icon, 0, 0);

          const imgData = ctx.getImageData(0, 0, icon.width, icon.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i+1], b = d[i+2];
            const diff = Math.min(255 - r, 255 - g, 255 - b);
            if (diff < 12) {
              d[i+3] = 0;
            } else if (diff < 45) {
              d[i+3] = Math.floor((diff / 45) * 255);
            }
          }
          ctx.putImageData(imgData, 0, 0);
          return c;
        }

        // Also prepare 3D mark ONLY (cropping out the text at bottom of icon.png)
        function prepareMarkOnly(iconCanvas) {
          const c = document.createElement('canvas');
          c.width = 512;
          c.height = 370; // Crop upper 3D mark only (exclude text)
          const ctx = c.getContext('2d');
          ctx.drawImage(iconCanvas, 0, 0);
          return c;
        }

        async function generate() {
          const brochure = await loadImage('data:image/jpeg;base64,${brochureB64}');
          const rawIcon = await loadImage('data:image/png;base64,${iconB64}');
          const iconFull = prepareIcon(rawIcon);
          const markOnly = prepareMarkOnly(iconFull);

          // -------------------------------------------------------------
          // VARIANT A: Replace generic building icon with 3D Brand Mark
          // -------------------------------------------------------------
          const c1 = document.getElementById('c1');
          const ctx1 = c1.getContext('2d');
          ctx1.imageSmoothingEnabled = true;
          ctx1.imageSmoothingQuality = 'high';
          ctx1.drawImage(brochure, 0, 0, 1080, 1920);

          // Erase building icon in box x: 100 to 255, y: 55 to 215 (in 1080 coordinates)
          // Clone clean paper texture from directly above (y: 20-50) and below (y: 220-250)
          // Create subtle smooth paper patch
          const pGrad1 = ctx1.createLinearGradient(0, 50, 0, 215);
          pGrad1.addColorStop(0, '#FBF7F2');
          pGrad1.addColorStop(0.5, '#F7F4ED');
          pGrad1.addColorStop(1, '#F6F2EB');
          ctx1.fillStyle = pGrad1;
          ctx1.fillRect(100, 50, 160, 165);

          // Draw the 3D mark in place of the building icon
          // Mark aspect ratio is 512:370. Width = 150, Height = 108
          ctx1.drawImage(markOnly, 98, 70, 165, 120);

          // -------------------------------------------------------------
          // VARIANT B: Full Official Logo centered on Left Zone
          // -------------------------------------------------------------
          const c2 = document.getElementById('c2');
          const ctx2 = c2.getContext('2d');
          ctx2.imageSmoothingEnabled = true;
          ctx2.imageSmoothingQuality = 'high';
          ctx2.drawImage(brochure, 0, 0, 1080, 1920);

          // Erase entire left zone: x: 90 to 570, y: 45 to 260
          // Use sample paper texture
          const pGrad2 = ctx2.createLinearGradient(0, 45, 0, 260);
          pGrad2.addColorStop(0, '#FAF7F2');
          pGrad2.addColorStop(0.3, '#F8F5EE');
          pGrad2.addColorStop(0.7, '#F6F3EB');
          pGrad2.addColorStop(1, '#F5F1E9');
          ctx2.fillStyle = pGrad2;
          ctx2.fillRect(90, 45, 480, 215);

          // Draw clean vertical divider line
          ctx2.save();
          ctx2.strokeStyle = '#273444';
          ctx2.lineWidth = 2.4;
          ctx2.beginPath();
          ctx2.moveTo(583, 68);
          ctx2.lineTo(583, 245);
          ctx2.stroke();
          ctx2.restore();

          // Draw full official logo centered
          const fullLogoW = 280;
          const fullLogoH = 280;
          const fullX = 90 + (480 - fullLogoW) / 2;
          const fullY = 22;
          ctx2.drawImage(iconFull, fullX, fullY, fullLogoW, fullLogoH);

          window.generated = true;
        }

        generate();
      </script>
    </body>
    </html>
  `);

  await page.waitForFunction('window.generated === true');
  await new Promise(r => setTimeout(r, 600));

  // Screenshot c1 (Variant A)
  const pathA = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_tia_official_mark.png';
  const c1El = await page.$('#c1');
  await c1El.screenshot({ path: pathA });
  console.log('Saved Variant A to:', pathA);

  // Screenshot c2 (Variant B)
  const pathB = 'C:/Users/ASUS/.gemini/antigravity/brain/8ed394e0-e13f-4238-921f-e7efe957e8f2/brochure_tia_full_logo.png';
  const c2El = await page.$('#c2');
  await c2El.screenshot({ path: pathB });
  console.log('Saved Variant B to:', pathB);

  await browser.close();
})();
