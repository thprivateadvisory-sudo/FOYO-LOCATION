// Rendu des vidéos TikTok : node render-tiktok.js v1 [dossier_images] [instants...]
// Sans instants : toutes les images à 30 i/s dans le dossier (par défaut f_<mode>).
// Avec instants (en secondes) : seulement ces images-là, pour vérifier une mise en page.
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [mode,out=`f_${mode}`,...ts]=process.argv.slice(2);const fps=30;
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+__dirname+'/tiktok.html');const dur=await pg.evaluate(m=>build(m),mode);await pg.waitForTimeout(400);
fs.mkdirSync(out,{recursive:true});
const list=ts.length?ts.map(Number):[...Array(Math.round(dur*fps)).keys()].map(i=>i/fps);
for(const [i,t] of list.entries()){await pg.evaluate(t=>render(t),t);await pg.screenshot({path:`${out}/${ts.length?'t'+t:String(i).padStart(4,'0')}.png`})}
await b.close();console.log(mode,dur,list.length)})();
