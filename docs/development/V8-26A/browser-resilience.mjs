// Restart the browser process, not just a tab. Seed only the first disposable profile.
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {argument,inputs,pairedInput,pw,launchOptions,key,t,H,serving,makeDir,json,sum,gpuIndependentSetup,errorsFor} from '../V8-25A/browser-common.mjs';
const {phase,dist,dir}=argument(),{server,origin}=await serving(dist),engine=await inputs();
async function restart(phone){
 const name=phone?'phone':'desktop',folder=makeDir(dir,name+'-restart'),view=phone?{width:390,height:844}:{width:1280,height:800},profile=fs.mkdtempSync(path.join(tmpdir(),'v826-restart-'));
 const initial=pairedInput(phase,name+'-restart',engine.old());fs.writeFileSync(path.join(folder,'input.v21.json'),initial);
 const log={phase,view,synthetic:true,steps:[],errors:[],console:[],inputSha:sum(initial),html:sum(fs.readFileSync(path.join(dist,'index.html'))) };
 try{
  for(const [i,hour] of [8,7,8,9].entries()){
   const ctx=await pw.chromium.launchPersistentContext(profile,{...launchOptions,hasTouch:phone,isMobile:phone,viewport:view,locale:'zh-CN',timezoneId:i===1?'America/Los_Angeles':'Asia/Shanghai',serviceWorkers:'block'});
   try{
    const p=await ctx.newPage();await gpuIndependentSetup(p,{seed:42,at:t+hour*H});errorsFor(p,log);
    if(i===0){await p.route('**/__seed__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await p.goto(origin+'/__seed__');await p.evaluate(([k,raw])=>{if(localStorage.getItem(k))throw Error('profile is not empty');localStorage.setItem(k,raw)},[key,initial]);}
    await p.goto(origin);await p.locator('.hub-mountain').waitFor();await p.waitForTimeout(420);
    const screen=await p.locator('body').innerText(),shot='boot-'+i+'-'+hour+'h.jpg';const img=await p.screenshot({path:path.join(folder,shot),type:'jpeg',quality:75,scale:'css'});
    await p.goto('about:blank');const fromDisk=(await ctx.storageState()).origins.find(r=>r.origin===origin)?.localStorage.find(r=>r.name===key)?.value;assert(fromDisk,'no actual primary persisted');
    const s=JSON.parse(fromDisk);fs.writeFileSync(path.join(folder,'boot-'+i+'-'+hour+'h.v21.json'),fromDisk);
    log.steps.push({i,hour,shot,photoSha:sum(img),sha256:sum(fromDisk),anchor:s.lastSavedAt,serial:s.sweepSerial,stones:s.spiritStones,herbs:s.herbs,pills:s.pills,screen});json(path.join(folder,'record.json'),log);
   }finally{await ctx.close()}
  }
  const a=log.steps;assert.equal(a[0].serial,120,'restart.first.eight.sweeps');assert.equal(a[0].stones,571,'restart.first.eight.stones');
  assert.deepEqual(a.map(row=>row.serial),[120,120,120,135],'restart.exact.sweeps');
  assert.deepEqual(a.map(row=>row.stones),[571,571,571,633],'restart.exact.stones');
  for(const f of ['serial','stones','herbs','pills'])assert.deepEqual(a[2][f],a[0][f],'restart.second.eight.'+f);
  assert.equal(a[2].anchor,t+8*H);
  assert.deepEqual(log.errors,[]);log.ok=true;
 }catch(e){log.failure=e.stack;throw e}
 finally{json(path.join(folder,'record.json'),log);fs.rmSync(profile,{recursive:true,force:true})}
}
async function quotaAndOffline(phone,mode){
 const name=(phone?'phone':'desktop')+'-'+mode,folder=makeDir(dir,name+'-resilience'),view=phone?{width:390,height:844}:{width:1280,height:800};
 const browser=await pw.chromium.launch(launchOptions),raw=pairedInput(phase,name+'-resilience',engine.fresh(17)),ctx=await browser.newContext({locale:'zh-CN',hasTouch:phone,isMobile:phone,viewport:view,serviceWorkers:'allow',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:raw},{name:'wendao:ink-power',value:mode}]}]}});
 fs.writeFileSync(path.join(folder,'input.v21.json'),raw);const p=await ctx.newPage(),log={phase,name,view,mode,actions:[],errors:[],console:[],html:sum(fs.readFileSync(path.join(dist,'index.html'))),input:sum(raw)};
 try{
  errorsFor(p,log);await gpuIndependentSetup(p,{seed:17,at:t});await p.goto(origin);const at=s=>p.locator(s).first(),btn=at('[data-guide=dantian]');
  await btn.waitFor();await p.waitForFunction(()=>navigator.serviceWorker.controller!=null,{},{timeout:24000});assert.equal(await at('html').getAttribute('data-ink-power'),mode);
  // PWA needs immutable published resources; no interception of HTTP responses or replacement cache.
  await p.waitForFunction(async()=>{const ks=await caches.keys();for(const k of ks){const urls=await(await caches.open(k)).keys();if(urls.some(v=>new URL(v.url).pathname==='/index.html'||new URL(v.url).pathname==='/'))return true}return false},{},{timeout:18000});
  // Recovery itself is a lazy screen. Exercise the supported warmed-offline path
  // by actually opening it before disconnecting; the cold-offline failure is retained separately.
  const settings=p.getByRole('button',{name:'存档与设置'});
  await settings[phone?'tap':'click']();
  const savedModal=p.locator('dialog[data-sheet="shell:save"]');await savedModal.waitFor();
  await savedModal.getByRole('button',{name:'关闭'}).first()[phone?'tap':'click']();
  await savedModal.waitFor({state:'detached'});await p.waitForLoadState('networkidle');
  await ctx.setOffline(true);await p.reload();await btn.waitFor({timeout:20000});log.offline=await p.evaluate(()=>!navigator.onLine);assert(log.offline);
  fs.writeFileSync(path.join(folder,'offline-before.v21.json'),await p.evaluate(k=>localStorage.getItem(k),key));
  const before=await p.evaluate(k=>localStorage.getItem(k),key);
  await p.evaluate(key=>{window.__quotaFailures=0;const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key){window.__quotaFailures++;throw new DOMException('Synthetic save quota','QuotaExceededError')}return write.call(this,k,v)}},key);
  await btn[phone?'tap':'click']();await p.waitForFunction(()=>window.__quotaFailures>0);log.actions.push('manual breath with rejected main-key write');
  const rejected=await p.evaluate(k=>({raw:localStorage.getItem(k),failures:window.__quotaFailures}),key);assert.equal(rejected.raw,before,'quota.overwrote.primary');log.rejectedPrimarySha=sum(rejected.raw);log.failures=rejected.failures;
  await p.screenshot({path:path.join(folder,'write-refused.jpg'),type:'jpeg',quality:75,scale:'css'});
  const modal=p.locator('dialog[data-sheet="shell:save"]');await modal.waitFor();log.diagnostic=await modal.innerText();assert.match(log.diagnostic,/不可写/);
  // The quota fault remains active through pagehide. The next document gets the real Storage implementation.
  const reload=modal.getByRole('button',{name:'读取最新存档'});await reload[phone?'tap':'click']();await btn.waitFor();await modal.waitFor({state:'detached'});
  const postReload=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert(!postReload.mainQuest.meditate,'uncommitted lesson survived fresh read');log.actions.push('read last committed primary in production recovery dialog');
  await btn[phone?'tap':'click']();log.actions.push('actual manual breath after fresh read');
  await p.goto('about:blank');const real=(await ctx.storageState()).origins.find(x=>x.origin===origin).localStorage.find(x=>x.name===key).value;
  assert(JSON.parse(real).mainQuest.meditate);fs.writeFileSync(path.join(folder,'recovered.v21.json'),real);
  await p.goto(origin);await btn.waitFor();const last=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(last.mainQuest.meditate,JSON.parse(real).mainQuest.meditate);log.confirmed=last.mainQuest.meditate;log.recoveredInput={quest:last.mainQuest,owned:last.ownedRelics,slots:last.relicLifetime?.slots??last.equippedBySlot,herbs:last.herbs,stones:last.spiritStones};
  await p.screenshot({path:path.join(folder,'offline-reopened.jpg'),type:'jpeg',quality:75,scale:'css'});assert.deepEqual(log.errors,[]);log.ok=true;
 }catch(e){log.failure=e.stack;await p.screenshot({path:path.join(folder,'failure.jpg'),type:'jpeg',quality:65}).catch(()=>{});throw e}
 finally{json(path.join(folder,'record.json'),log);await ctx.close();await browser.close()}
}
try{if(!process.env.V8_ONLY||process.env.V8_ONLY==='restart'){for(const phone of [false,true])await restart(phone)}if(!process.env.V8_ONLY||process.env.V8_ONLY==='resilience'){for(const mode of ['rich','eco','still'])for(const phone of [false,true])await quotaAndOffline(phone,mode)}}
finally{await server.close()}
