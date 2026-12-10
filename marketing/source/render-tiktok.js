// Rendu des vidéos TikTok : node render-tiktok.js 3          → ../tiktok/foyo-tiktok-3.mp4
//                           node render-tiktok.js 3 shots 1 5 → captures PNG aux secondes 1 et 5
const {chromium}=require('playwright');const {spawn}=require('child_process');const path=require('path');
(async()=>{const n=process.argv[2],mode=process.argv[3],fps=30;
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+path.join(__dirname,'tiktok.html'));
const dur=await pg.evaluate(n=>build(n).then(()=>V[n].dur),n);await pg.waitForTimeout(300);
if(mode==='shots'){for(const s of process.argv.slice(4)){await pg.evaluate(t=>render(t),+s);await pg.screenshot({path:path.join(process.env.OUT||'.',`shot-${n}-${s}.png`)})}await b.close();return}
const out=path.join(__dirname,'..','tiktok',`foyo-tiktok-${n}.mp4`);
const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate',fps,'-i','-','-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest',
  '-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium','-c:a','aac','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']});
const N=Math.round(dur*fps);
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/fps);const buf=await pg.screenshot({type:'jpeg',quality:95});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log(out,N,'images')})();
