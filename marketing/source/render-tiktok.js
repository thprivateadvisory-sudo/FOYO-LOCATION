// Rend les vidéos TikTok Foyo (1080 × 1920, 30 i/s, sans son).
// Usage, depuis ce dossier :
//   node render-tiktok.js friteuse            -> ../tiktok/foyo-tiktok-friteuse.mp4
//   node render-tiktok.js all                 -> toutes les vidéos
//   node render-tiktok.js canape --still 1.5 4 9   -> captures PNG à ces secondes (contrôle)
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {execFileSync}=require('child_process');
const ALL=['friteuse','chambre','top5','canape','sport','cafe','coiffeuse','pack'];
(async()=>{
  const args=process.argv.slice(2);const si=args.indexOf('--still');
  const stills=si>=0?args.slice(si+1).map(Number):null;const names=(si>=0?args.slice(0,si):args);
  const list=names[0]==='all'?ALL:names;
  const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
  const out=path.join(__dirname,'..','tiktok');fs.mkdirSync(out,{recursive:true});
  for(const name of list){
    await pg.goto('file://'+path.join(__dirname,'tiktok.html'));
    const dur=await pg.evaluate(n=>build(n),name);await pg.waitForTimeout(300);
    if(stills){for(const s of stills){await pg.evaluate(t=>render(t),s);await pg.screenshot({path:path.join(out,`_${name}-${s}.png`)})}continue}
    const dir=path.join(__dirname,'f_'+name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);
    const N=Math.round(dur*30);
    for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/30);await pg.screenshot({path:path.join(dir,String(i).padStart(4,'0')+'.jpg'),type:'jpeg',quality:92})}
    execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','30','-i',path.join(dir,'%04d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',path.join(out,`foyo-tiktok-${name}.mp4`)]);
    fs.rmSync(dir,{recursive:true,force:true});console.log(name,N,'images');
  }
  await b.close();
})();
