/* node render.js <vidéo> [images clés…]   ($TRAVAIL = dossier de temps.json, img/, <v>.wav)
   Sans image clé : rend marketing/tiktok/foyo-tiktok-<v>.mp4. Avec des temps (s) : planche de contrôle <v>-planche.jpg. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http"), { spawn, execFileSync } = require("child_process");
const v = process.argv[2], cles = process.argv.slice(3).map(Number), W = process.env.TRAVAIL, ROOT = path.join(__dirname, "../../.."), fps = 30;
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json" };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u.startsWith("/_travail/") ? path.join(W, u.slice(10)) : path.join(ROOT, u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); r.end(b); }); });
srv.listen(0, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on("pageerror", (e) => { console.error(e); process.exit(1); });
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/achat/achat.html?v=${v}`); await pg.evaluate(() => window.ready);
  const shot = async (t) => { await pg.evaluate((t) => render(t), t); return pg.screenshot({ type: "jpeg", quality: 96 }); };
  if (cles.length) {
    const d = path.join(W, "cles_" + v); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); for (let i = 0; i < cles.length; i++) fs.writeFileSync(`${d}/${String(i).padStart(2, "0")}.jpg`, await shot(cles[i]));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", d + "/%02d.jpg", "-vf", `scale=360:-1,tile=5x${Math.ceil(cles.length / 5)}`, "-frames:v", "1", `${W}/${v}-planche.jpg`]);
  } else {
    const out = path.join(ROOT, `marketing/tiktok/foyo-tiktok-${v}.mp4`), N = Math.round((await pg.evaluate(() => window.DUR)) * fps);
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", fps, "-i", "-", "-i", `${W}/${v}.wav`, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < N; i++) if (!ff.stdin.write(await shot(i / fps))) await new Promise((r) => ff.stdin.once("drain", r));
    ff.stdin.end(); await new Promise((r) => ff.on("close", r)); console.log(out, N, "images");
  }
  await b.close(); srv.close();
});
