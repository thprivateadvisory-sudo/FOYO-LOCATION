// Rend les 4 visuels Facebook (1080 × 1350) : node render.js [échelle]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const scale = Number(process.argv[2] || 1);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: scale });
  await page.goto('file://' + path.join(__dirname, 'ads.html'));
  await page.evaluate(() => document.fonts.ready);
  const names = { a1: 'foyo-fb-1-la-veille', a2: 'foyo-fb-2-etudiant', a3: 'foyo-fb-3-bon-de-livraison', a4: 'foyo-fb-4-rien-a-porter' };
  for (const [id, name] of Object.entries(names)) {
    await page.locator('#' + id).screenshot({ path: path.join(__dirname, '..', name + '.png') });
  }
  await browser.close();
})();
