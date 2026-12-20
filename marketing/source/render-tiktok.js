// node render-tiktok.js <rapidite|paiement|bienvenue|friteuse> [sortie.mp4]
// Rend la vidéo image par image (1080 × 1920, 30 i/s) et l'encode avec ffmpeg.
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const name=process.argv[2],out=process.argv[3]||`../foyo-tiktok-${name}.mp4`,fps=30;
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+__dirname+'/tiktok.html');const dur=await pg.evaluate(n=>build(n),name);await pg.waitForTimeout(300);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']});
const N=Math.round(dur*fps);
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/fps);ff.stdin.write(await pg.screenshot({type:'jpeg',quality:95}))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log(out,dur+'s',N+' images')})();
