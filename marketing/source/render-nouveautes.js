/* Vidéos TikTok « nouveautés » : depuis la racine du dépôt,
   node marketing/source/render-nouveautes.js chat   (clic, table, tv, top5, pizza, tele, menage, cine, electro)  ->  marketing/tiktok/foyo-tiktok-nouveau-<v>.mp4
   Avec un dossier en 2e argument : planche d'images de contrôle au lieu de la vidéo. */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http"), { spawn } = require("child_process");
const v = process.argv[2] || "chat", test = process.argv[3], ROOT = path.join(__dirname, "../.."), fps = 30;
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0])), (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : b); })).listen(0, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on("pageerror", (e) => { console.error(e); process.exit(1); });
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/nouveautes.html?v=${v}`); await pg.evaluate(() => window.ready);
  const D = await pg.evaluate(() => window.DUR);
  if (test) { const ts = await pg.evaluate(() => S.map((s) => s.t0 + s.d - .25)); for (const [i, x] of ts.entries()) { await pg.evaluate((t) => render(t), x); await pg.screenshot({ path: `${test}/${v}-${i}.jpg`, type: "jpeg" }); } }
  else {
    const out = path.join(ROOT, `marketing/tiktok/foyo-tiktok-nouveau-${v}.mp4`), N = Math.round(D * fps);
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", fps, "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < N; i++) { await pg.evaluate((t) => render(t), i / fps); if (!ff.stdin.write(await pg.screenshot({ type: "jpeg", quality: 95 }))) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r)); console.log(out, D + " s");
  }
  await b.close(); srv.close();
});
