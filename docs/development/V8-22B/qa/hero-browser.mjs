import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [path,out]=process.argv.slice(2);
if(!path||!out)throw Error('hero-browser.mjs <local hero gallery> <screenshot output directory>');
const absolute=resolve(path),root=pathToFileURL(dirname(absolute)+'/').href;
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),cases:[]};await mkdir(out,{recursive:true});
try{
 for (const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) {
  const phone=device==='phone', err=[],blocked=[];
  const env=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:1,serviceWorkers:'block'});
  try{
   await env.route('**/*',r=>{if(r.request().url().startsWith(root))return r.continue();blocked.push('unexpected URL');return r.abort()});
   const page=await env.newPage();page.on('pageerror',e=>err.push(e.message));
   await page.addInitScript(()=>{window.__trusted=[];document.addEventListener('pointerdown',e=>window.__trusted.push([e.pointerType,e.isTrusted]),true)});
   await page.goto(pathToFileURL(absolute).href);
   const settled=await page.locator('img.hero').evaluateAll(async all=>Promise.all(all.map(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})));
   assert.deepEqual(settled,[[1536,1024],[1536,1024],[1536,1024],[1536,1024],[1254,1254]]);
   for(const mode of ['ink','mono','low']){
    const a=page.locator('button[data-tone='+mode+']');
    if(phone)await a.tap();else await a.click();
    assert.equal(await a.getAttribute('aria-pressed'),'true');
    await page.screenshot({path:join(out,device+'-'+mode+'.jpg'),type:'jpeg',quality:84,fullPage:true});
   }
   const view=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,taps:window.__trusted}));
   assert.deepEqual([view.width,view.height,view.overflow],[width,height,0]);
   assert(view.taps.length===3&&view.taps.every(([p,t])=>p===(phone?'touch':'mouse')&&t));
   assert.deepEqual(err,[]);assert.deepEqual(blocked,[]);
   report.cases.push({device,view,settled,errors:err,blocked,passed:true});
  }finally{await env.close()}
 }
}finally{
 await browser.close();
 await writeFile(join(out,'chromium.json'),JSON.stringify(report,null,2)+'\n');
}
