/* Visuels Facebook 1080 × 1350 : depuis la racine du dépôt,  node marketing/source/render-facebook.js 12 13 14  ->  marketing/facebook/foyo-facebook-<n>.jpg */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http"), ROOT = path.join(__dirname, "../..");
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); fs.readFile(path.join(ROOT, u), (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[path.extname(u)] || "application/octet-stream" }); r.end(e ? "" : b); }); }).listen(0, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const n of process.argv.slice(2)) { await pg.goto(`http://localhost:${srv.address().port}/marketing/source/facebook.html?v=${n}`, { waitUntil: "networkidle" }); await pg.evaluate(() => document.fonts.ready);
    const x = await pg.evaluate(() => document.querySelector(".tx").scrollHeight - document.querySelector(".tx").clientHeight); if (x > 0) console.log(n, "texte trop long de", x, "px");
    await pg.screenshot({ path: path.join(ROOT, `marketing/facebook/foyo-facebook-${n}.jpg`), type: "jpeg", quality: 90 }); }
  await b.close(); srv.close();
});
