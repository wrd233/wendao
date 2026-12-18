import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const [file,out]=process.argv.slice(2);
if(!file||!out)throw Error('gallery-browser.mjs <gallery.html> <evidence-dir>');
const target=pathToFileURL(resolve(file)).href;
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});
const audit={browser:browser.version(),originalSha256:createHash('sha256').update(await readFile(file)).digest('hex'),cases:[]};
await mkdir(out,{recursive:true});
try{
 for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]){
  const touch=device==='phone';
  const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const fact={device,width,height,trusted:[],events:[],errors:[],requests:[]};
  try{
   const page=await c.newPage();
   await c.route('**/*', route=> route.request().url()===target?route.continue():route.abort());
   page.on('request',r=>fact.requests.push(r.url()===target?'local gallery':'unexpected blocked resource'));
   page.on('console',m=>{if(m.type()==='error')fact.errors.push(m.text())});
   page.on('pageerror',e=>fact.errors.push(e.message));
   await page.addInitScript(()=>{
    window.__evidence=[];document.addEventListener('pointerdown',e=>window.__evidence.push([e.pointerType,e.isTrusted]),true);
   });
   await page.goto(target);
   assert.match(await page.locator('#note').innerText(),/留雷/);
   await page.screenshot({path:join(out,device+'-one-thunder.png')});
   // Selectors and output are test tools, not fake evidence of a game fight.
   const n=page.locator('#next');
   const before=await page.locator('#tick').innerText();if(touch)await n.tap();else await n.click();
   assert.notEqual(await page.locator('#tick').innerText(),before);
   fact.trusted=await page.evaluate(()=>window.__evidence);
   await page.locator('#choice').selectOption('noThunder');
   assert.match(await page.locator('#note').innerText(),/原性/);
   await page.screenshot({path:join(out,device+'-no-thunder.png')});
   const f=await page.evaluate(()=>({w:innerWidth,h:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth,
    tracks:document.querySelectorAll('#graph path').length,summary:document.querySelector('#stats').innerText}));
   assert.deepEqual([f.w,f.h,f.overflow], [width,height,false]);
   assert(f.tracks>2);
   assert(fact.trusted.some(([kind,yes])=>kind===(touch?'touch':'mouse')&&yes));
   assert.deepEqual(fact.requests,['local gallery']);
   assert.deepEqual(fact.errors,[]);
   Object.assign(fact,f,{passed:true});audit.cases.push(fact);
  }finally{await c.close()}
 }
}finally{
 await browser.close();
 await writeFile(join(out,'gallery-browser.json'),JSON.stringify(audit,null,2)+'\n');
}
