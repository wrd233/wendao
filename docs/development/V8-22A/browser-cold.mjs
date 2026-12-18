// Homepage network audit in fresh Chromium contexts, local production preview only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {preview} from 'vite';
const req=createRequire(import.meta.url);
const root=resolve(process.argv[2]||'dist');
const html=(await readFile(resolve(root,'index.html'))).toString();
const paths=['/',...new Set([...html.matchAll(/<(?:script|link)\b[^>]+>/g)]
  .map(([tag])=>Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*["']([^"']*)["']/g)].map(([,k,v])=>[k,v])))
  .flatMap(t=>t.type==='module'&&t.src?[t.src]:t.href&&(t.rel==='modulepreload'||t.rel==='stylesheet'||
    (t.rel==='preload'&&t.as==='style'))?[t.href]:[]))];
assert(paths.some(p=>p.includes('/mount-')));
const server=await preview({configFile:false,publicDir:false,build:{outDir:root},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port=server.httpServer.address().port;
assert(port<4100||port>4108);
const origin='http://127.0.0.1:'+port;
const results=[];
let browser;
try {
  const pw=req(process.env.PW_PATH||'playwright');
  browser=await pw.chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});
  for(const [width,height] of [[1280,800],[390,844]]){
    const mobile=width<500;
    const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
      serviceWorkers:'block',locale:'zh-CN',timezoneId:'Asia/Shanghai'});
    assert.deepEqual((await context.storageState()).origins,[]);
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await context.newPage();
    try {
      await page.goto(origin,{waitUntil:'load'});
      await page.locator('.hub-mountain').waitFor();
      const captured=await page.evaluate(expected=>{
        const nav=performance.getEntriesByType('navigation')[0];
        const rest=performance.getEntriesByType('resource');
        const toRow=r=>({file:new URL(r.name).pathname,wire:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize,method:r.initiatorType});
        return [toRow(nav),...rest.filter(r=>expected.includes(new URL(r.name).pathname)).map(toRow)];
      },paths);
      const observed=new Set(captured.map(r=>r.file));
      assert.deepEqual(paths.filter(p=>!observed.has(p)),[],'The declared synchronous asset closure was not requested.');
      const sum=k=>captured.reduce((a,b)=>a+b[k],0);
      results.push({width,height, assets:paths.length,wire:sum('wire'), encoded:sum('encoded'),decoded:sum('decoded'), requests:captured});
    } finally {await context.close();}
  }
  console.log(JSON.stringify({chromium:browser.version(), results},null,2));
}finally{await browser?.close();await server.close();}
