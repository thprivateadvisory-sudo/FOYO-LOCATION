/* Vidéos TikTok « Nouvel an 2027 » : depuis la racine du dépôt,
   node marketing/source/render-nouvelan.js minuit|decompte|resolutions|maman     -> marketing/tiktok/nouvel-an/foyo-nouvelan-<v>.mp4
   Ajouter des secondes (ex. 1,4.5,9) pour ne sortir que des images de contrôle dans le dossier temporaire. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const v = process.argv[2], vues = process.argv[3], ROOT = path.join(__dirname, "../.."), fps = 30, tmp = path.join(require("os").tmpdir(), "fna_" + v);
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0])), (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(e ? "" : b); }));
srv.listen(0, async () => {
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on("pageerror", (e) => { console.error(e); process.exit(1); });
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/nouvelan.html?v=${v}`); await pg.evaluate(() => window.ready);
  const dur = await pg.evaluate(() => window.DUR), N = Math.round(dur * fps);
  const L = vues ? vues.split(",").map(Number) : [...Array(N)].map((_, i) => i / fps);
  for (let i = 0; i < L.length; i++) { await pg.evaluate((t) => render(t), L[i]); await pg.screenshot({ path: `${tmp}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 96 }); }
  const sons = await pg.evaluate(() => window.SONS()); await b.close(); srv.close();
  if (vues) return console.log(tmp);
  fs.writeFileSync(tmp + "/sons.json", JSON.stringify(sons));
  execFileSync("python3", [path.join(__dirname, "son-nouvelan.py"), v, String(dur), tmp + "/sons.json", tmp + "/son.wav"]);
  const out = path.join(ROOT, "marketing/tiktok/nouvel-an/foyo-nouvelan-" + v + ".mp4"); fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/%04d.jpg`, "-i", tmp + "/son.wav", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-crf", "18", "-af", "loudnorm=I=-15:TP=-1.5", "-ar", "44100", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  fs.rmSync(tmp, { recursive: true, force: true }); console.log(out, N, "images");
});
