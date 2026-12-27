/* Rendu des vidéos TikTok « nouveaux clients », depuis la racine du dépôt :
   node marketing/source/acquisition.js centimes   (ou dos, prix, salon)  ->  marketing/tiktok/foyo-tiktok-<v>.mp4
   Avec des secondes en plus (node … centimes 0 2.5 7) : seulement des images de contrôle, dans le dossier temporaire. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { execFileSync } = require("child_process");
const [v = "centimes", ...ctl] = process.argv.slice(2), ROOT = path.join(__dirname, "../.."), fps = 30, tmp = path.join(process.env.TMPDIR || os.tmpdir(), "acq_" + v);
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0])), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(b); }));
srv.listen(0, async () => {
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on("pageerror", e => console.error(e.message));
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/acquisition.html?v=${v}`); await pg.evaluate(() => window.ready);
  const info = await pg.evaluate(() => ({ ...INFO, sons: SONS })), n = Math.round(info.dur * fps);
  const L = ctl.length ? ctl.map(Number) : Array.from({ length: n }, (_, i) => i / fps);
  for (let i = 0; i < L.length; i++) { await pg.evaluate(t => render(t), L[i]); await pg.screenshot({ path: `${tmp}/${String(i).padStart(4, "0")}.png`, type: "png" }); }
  await b.close(); srv.close();
  if (ctl.length) return console.log(tmp);
  fs.writeFileSync(tmp + "/info.json", JSON.stringify(info));
  execFileSync("python3", [path.join(__dirname, "acquisition-son.py"), tmp + "/info.json", tmp + "/son.wav"], { stdio: "inherit" });
  const out = path.join(ROOT, `marketing/tiktok/foyo-tiktok-${v}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", `${tmp}/%04d.png`, "-i", tmp + "/son.wav", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-crf", "19", "-preset", "slow", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "44100", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]);
  fs.rmSync(tmp, { recursive: true, force: true }); console.log(out, n, "images");
});
