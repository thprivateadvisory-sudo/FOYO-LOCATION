/* Rendu des vidéos TikTok Foyo (canapé, lit, salon) : depuis la racine du dépôt,
   node marketing/source/render3.js canape   (ou lit, salon)  ->  marketing/tiktok/foyo-tiktok-<v>.mp4
   Sert le dépôt en local (port 8765), capture 30 images/s avec Playwright, assemble avec ffmpeg. */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const v = process.argv[2] || "canape", ROOT = path.join(__dirname, "../.."), fps = 30, tmp = path.join(require("os").tmpdir(), "f3_" + v);
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(8766);
(async () => {
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto("http://localhost:8766/marketing/source/promo3.html?v=" + v); await pg.evaluate(() => window.ready);
  const N = Math.round((await pg.evaluate(() => window.DUR)) * fps);
  for (let i = 0; i < N; i++) { await pg.evaluate((t) => render(t), i / fps); await pg.screenshot({ path: `${tmp}/${String(i).padStart(4, "0")}.png` }); }
  await b.close(); srv.close();
  const out = path.join(ROOT, "marketing/tiktok/foyo-tiktok-" + v + ".mp4"); fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/%04d.png`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out]);
  fs.rmSync(tmp, { recursive: true, force: true }); console.log(out, N, "images");
})();
