// node render-tiktok.js <veille|cinquante|canape|friteuse> [dossier]          -> images 30 i/s
// node render-tiktok.js <nom> --stills 1,4.5,9   -> quelques images de contrôle
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const name=process.argv[2];const stills=process.argv[3]==='--stills'?process.argv[4].split(',').map(Number):null;
const out=path.resolve(stills?(process.argv[5]||'stills'):(process.argv[3]||'f_'+name));fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+__dirname+'/tiktok.html');const total=await pg.evaluate(n=>build(n).then(()=>TOTAL),name);await pg.waitForTimeout(300);
const times=stills||Array.from({length:Math.round(total*30)},(_,i)=>i/30);
for(let i=0;i<times.length;i++){await pg.evaluate(t=>render(t),times[i]);
  await pg.screenshot({path:stills?`${out}/${name}-${times[i]}.png`:`${out}/${String(i).padStart(4,'0')}.png`})}
await b.close();console.log(name,times.length,'images ->',out)})();
