/* Rendu des 4 vidéos promo : depuis la racine du dépôt,
   node marketing/source/render4.js emmenagement   (ou devine, petit-appart, bienvenue)  ->  marketing/tiktok/foyo-promo-<v>.mp4
   Images : promo4.html (Playwright). Son : musique4.py (python3 + numpy). Assemblage : ffmpeg.
   « --apercu 0.5,3,7 » sort seulement ces instants en JPG dans le dossier temporaire. */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const v = process.argv[2] || "emmenagement", ap = process.argv[3] === "--apercu" && process.argv[4].split(",").map(Number), ROOT = path.join(__dirname, "../.."), fps = 30, tmp = path.join(require("os").tmpdir(), "f4_" + v);
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0, async () => {
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on("pageerror", (e) => { console.error(e); process.exit(1); });
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/promo4.html?v=${v}`); await pg.evaluate(() => window.ready);
  const c = await pg.evaluate(() => ({ dur: DUR, bpm: BPM, cues: CUES })), N = Math.round(c.dur * fps), list = ap || Array.from({ length: N }, (_, i) => i / fps);
  for (let i = 0; i < list.length; i++) { await pg.evaluate((t) => render(t), list[i]); await pg.screenshot({ path: `${tmp}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 96 }); }
  await b.close(); srv.close(); if (ap) return console.log(tmp);
  fs.writeFileSync(`${tmp}/cues.json`, JSON.stringify(c)); execFileSync("python3", [path.join(__dirname, "musique4.py"), v, `${tmp}/cues.json`, `${tmp}/son.wav`]);
  const out = path.join(ROOT, `marketing/tiktok/foyo-promo-${v}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/%04d.jpg`, "-i", `${tmp}/son.wav`, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-crf", "18", "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "44100", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  fs.rmSync(tmp, { recursive: true, force: true }); console.log(out, N, "images");
});
