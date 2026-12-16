import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { preview } from 'vite';
import { api, mainKey, connect, digest } from './browser-profile.mjs';
import { power } from './browser-power.mjs';

const phase=process.argv[2] ?? 'final';
assert(['baseline','round1','final'].includes(phase));
const baseline=phase==='baseline';
const dist=resolve(process.env.V8_DIST||'dist');
const dir=await mkdtemp(join(tmpdir(),'v812-'+phase+'-'));
console.log('evidence',dir);
const require=createRequire(import.meta.url);
const pw=process.env.PW_PATH || 'playwright';
const {chromium}=require(pw);
const report={phase,node:process.version,playwright:require(pw+'/package.json').version,
  html:digest(await readFile(join(dist,'index.html'))),
  assets:digest((await readdir(join(dist,'assets'))).sort().join('\n')),
  worker:baseline ? null : digest(await readFile(join(dist,'sw.js'))),
  profiles:[],errors:[],warnings:[],server:[],heads:[]};
const server=await preview({...(baseline&&{configFile:false}),build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const network=[];
server.httpServer.prependListener('request',(req,res)=>{
  const path=new URL(req.url,origin).pathname;
  network.push(path);
  if(path===api) {
    // Browser inspector bodies can disappear on reload. Read the public
    // revision + summary at the HTTP boundary without changing the bytes.
    const end=res.end;
    res.end=function(data,...rest) {
      const {rev,summary}=JSON.parse(String(data));
      report.heads.push({rev,summary});
      return end.call(this,data,...rest);
    };
    res.on('finish',()=>report.server.push([req.method,res.statusCode]));
  }
});

async function boot(io) {
  const {page,resources,hub,step,main,side,open,shut,snap}=io;
  const cold=new Set();
  for(const pass of baseline ? ['cold'] : ['cold','controlled','repeat']) {
    const start=resources.length, serve=network.length;
    if(pass==='cold') await page.goto(origin,{waitUntil:'domcontentloaded'});
    else await page.reload({waitUntil:'domcontentloaded'});
    await hub();
    const hubMs=await page.evaluate(()=>Math.round(performance.now()));
    await page.waitForFunction(k=>!!localStorage.getItem(k),mainKey);
    await page.waitForLoadState('load');
    await wait(500);
    const n=network.slice(serve);
    const batch=resources.slice(start);
    const doc=batch.find(r=>r.path==='/');
    assert(doc?.loaderId,'missing navigation response');
    const diagnostics={hubMs,htmlNetwork:n.filter(x=>x==='/').length};
    for(const prefix of ['assets','art']) {
      const matches=p=>p.startsWith('/'+prefix+'/');
      const all=batch.filter(r=>r.loaderId===doc.loaderId && matches(r.path));
      // Do not silently omit optional hover/idle chunks: list them apart
      // from previously requested URLs, whose cache policy we can verify.
      if(pass==='cold') for(const r of all) cold.add(r.path);
      const seen=all.filter(r=>cold.has(r.path));
      const extras=all.filter(r=>!cold.has(r.path)).map(r=>[r.path,r.source]);
      diagnostics[prefix]={...(extras.length&&{extras,allRequests:all.length,allCache:all.filter(r=>r.source==='cache-storage').length}),requests:seen.length,sw:seen.filter(r=>r.sw).length,
        cache:seen.filter(r=>r.source==='cache-storage').length,network:n.filter(url=>seen.some(r=>r.path===url)).length};
    }
    step(pass,diagnostics);
    if(pass==='cold') {
      assert.equal(diagnostics.assets.sw,0);
      const save=await main();
      assert.deepEqual([save.schemaVersion,save.realmIndex,save.unlockedMeridians],[21,0,['dantian']]);
      assert.equal(await side(),null);
      if(!baseline) {
        await page.waitForFunction(()=>navigator.serviceWorker?.controller?.state==='activated');
        assert.equal(await page.evaluate(()=>new URL(navigator.serviceWorker.controller.scriptURL).pathname),'/sw.js');
        await wait(500); // idle worker has a brief turn to warm visible art
      }
    } else {
      assert(diagnostics.htmlNetwork>0);
      assert(diagnostics.assets.requests>0 && diagnostics.assets.cache>0);
      if(pass==='repeat') assert(diagnostics.art.cache>0);
      if(phase==='final') {
        assert(diagnostics.art.requests>0);
        assert.equal(diagnostics.assets.cache,diagnostics.assets.requests);
        assert.equal(diagnostics.assets.network,0);
        assert.equal(diagnostics.art.cache,diagnostics.art.requests);
      }
    }
  }
  await open();
  await snap('case');
  await shut();
}

const devices=[];
try {
  for(const phone of [false,true]) {
    const io=await connect(chromium,{phone,origin,dir,report});
    devices.push(io);
    await boot(io);
  }
  if(!baseline) {
    const {exchange}=await import('./browser-cloud.mjs');
    await exchange(...devices);
  }
  for(const io of devices) await power(io);
  assert.deepEqual(report.errors,[]);
  report.completed=true;
} catch(e) {
  // Do not print selectors containing typed text or response contents.
  for(const {info,page} of devices) {
    const surface=await page.evaluate(()=>({
      scene:document.querySelector('[data-scene]')?.getAttribute('data-scene'),
      buttons:Array.from(document.querySelectorAll('button')).filter(x=>x.checkVisibility())
        .map(x=>x.dataset.cloud||x.getAttribute('aria-label')||x.innerText.slice(0,10)).slice(-20),
    })).catch(()=>({}));
    console.log('last',info.label,surface);
  }
  console.error(e.stack.split('\n').slice(0,14).join('\n'),report.errors);
  process.exitCode=1;
} finally {
  await Promise.allSettled(devices.map(io=>io.close()));
  await server.close();
  await writeFile(join(dir,'browser-'+phase+'.json'),JSON.stringify(report,null,2)+'\n');
}
