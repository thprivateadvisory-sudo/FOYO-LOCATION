/* Vidéos TikTok de Noël, depuis la racine du dépôt :
   node marketing/source/rendernoel.js oubli   (friteuses, programme, lettre)  ->  marketing/tiktok/foyo-tiktok-noel-<v>.mp4
   Avec des instants en plus (ex. "lettre 1 6.5") : images de contrôle /tmp/noel_<v>_<t>.jpg, sans vidéo. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { execFileSync } = require("child_process");
const v = process.argv[2] || "oubli", stills = process.argv.slice(3), ROOT = path.join(__dirname, "../.."), fps = 30, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "noel_" + v));
const T = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0])), (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": T[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(b); })).listen(0, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on("pageerror", (e) => { console.error(e); process.exit(1); });
  await pg.goto(`http://localhost:${srv.address().port}/marketing/source/noel.html?v=${v}`); await pg.evaluate(() => window.ready);
  const shot = async (t, p, quality) => { await pg.evaluate((t) => render(t), t); await pg.screenshot({ path: p, type: "jpeg", quality }); };
  if (stills.length) for (const t of stills) await shot(+t, `${os.tmpdir()}/noel_${v}_${t}.jpg`, 85);
  else {
    const N = (await pg.evaluate(() => DUR)) * fps, wav = tmp + "/m.wav", out = path.join(ROOT, `marketing/tiktok/foyo-tiktok-noel-${v}.mp4`);
    for (let i = 0; i < N; i++) await shot(i / fps, `${tmp}/${String(i).padStart(4, "0")}.jpg`, 96);
    execFileSync("python3", [path.join(__dirname, "noel_musique.py"), v, wav]);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", fps, "-i", `${tmp}/%04d.jpg`, "-i", wav, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-14:TP=-1.5,alimiter=limit=0.84:level=false", "-ar", "44100", "-shortest", "-movflags", "+faststart", out].map(String));
    console.log(out);
  }
  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
});
