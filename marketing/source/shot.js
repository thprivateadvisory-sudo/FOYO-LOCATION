const {chromium}=require('playwright');
(async()=>{const [name,dir,...ts]=process.argv.slice(2);const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
await pg.goto('file://'+__dirname+'/tiktok.html');await pg.evaluate(n=>build(n),name);
for(const t of ts){await pg.evaluate(t=>render(t),+t);await pg.screenshot({path:`${dir}/${name}-${t}.png`})}await b.close()})();
