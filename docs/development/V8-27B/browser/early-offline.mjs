// Fresh early game + zero-byte disconnect. No extension, real profile, server account or fake save mutation.
// Differs from the F5-save unvisited probe: this fixture was captured after walking home, before first tower entry.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const [tree,dist,save,out]=process.argv.slice(2);
assert([tree,dist,save,out].every(p=>path.isAbsolute(p))&&!fs.existsSync(out));
const {frozenOrigin26}=await import(pathToFileURL(path.join(tree,'docs/development/V8-26B/browser/frozen-http.mjs')));
const req=createRequire(path.join(tree,'package.json')),pw=req(process.env.PW_PATH);
const key='wendao_changsheng_save_v1',fixture=fs.readFileSync(save,'utf8'),early=JSON.parse(fixture),sha=b=>createHash('sha256').update(b).digest('hex');
assert(early.towerInk.bouts===0&&early.unlockedMeridians.includes('qi_1'));
fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(path.join(out,'early.v21.json'),fixture);
const browser=await pw.chromium.launch({executablePath:process.env.CHROME,args:['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader']});
async function run(dev,when){
 const phone=dev==='phone',vp=phone?{width:390,height:844}:{width:1280,height:800},dir=path.join(out,dev+'-'+when);fs.mkdirSync(dir);
 const host=await frozenOrigin26(dist),origin=host.origin,ctx=await browser.newContext({viewport:vp,isMobile:phone,hasTouch:phone,locale:'zh-CN',serviceWorkers:'allow',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:fixture}]}]}}),p=await ctx.newPage(),row={dev,when,chromium:browser.version(),start:sha(fixture),resources:[],errors:[],inputs:[],checkpoints:[]};let phase='early-online';
 p.setDefaultTimeout(5500);await p.clock.setFixedTime(new Date(early.lastSavedAt));
 await p.exposeBinding('__t27',(_,z)=>row.inputs.push([phase,...z]));
 await p.addInitScript(()=>document.addEventListener('pointerdown',e=>__t27([e.isTrusted,e.pointerType,e.target.closest('button')?.innerText??'']).catch(()=>{}),true));
 p.on('console',m=>{if(m.type()==='error')row.errors.push([phase,'console',m.text()]);});p.on('pageerror',e=>row.errors.push([phase,'page',String(e)]));p.on('requestfailed',q=>row.errors.push([phase,'request',new URL(q.url()).pathname,q.failure()?.errorText]));p.on('response',r=>row.resources.push([phase,new URL(r.url()).pathname,r.status(),r.fromServiceWorker()]));
 const l=s=>p.locator(s).first(),visible=(s,ms=3000)=>l(s).waitFor({state:'visible',timeout:ms}).then(()=>true,()=>false);
 async function tap(s){const n=row.inputs.length;await l(s)[phone?'tap':'click']();for(let i=0;i<25&&row.inputs.length===n;i++)await p.waitForTimeout(30);assert(row.inputs.slice(n).some(x=>x[1]&&x[2]===(phone?'touch':'mouse')));}
 async function shot(label){
   const r=await p.evaluate(k=>({online:navigator.onLine,text:document.body.innerText.slice(0,2400),save:localStorage.getItem(k),tick:Number(document.querySelector('[data-ink-duel]')?.dataset.tick??-1),canvas:!!document.querySelector('[data-ink=canvas]'),outcome:document.querySelector('[data-outcome]')?.dataset.outcome||null}),key);
   const disk=JSON.parse(r.save);fs.writeFileSync(path.join(dir,label+'.v21.json'),r.save);const img=await p.screenshot({path:path.join(dir,label+'.jpg'),type:'jpeg',quality:72});row.checkpoints.push({label,online:r.online,text:r.text,store:sha(r.save),photo:sha(img),bouts:disk.towerInk.bouts,best:disk.bestTowerWave,tick:r.tick,canvas:r.canvas,outcome:r.outcome});return r;
 }
 const preload=paths=>({panel:paths.some(q=>/\/CombatPanel-[^/]+\.js$/.test(q)),arena:paths.some(q=>/\/InkDuel-[^/]+\.js$/.test(q)),prep:paths.some(q=>/\/TowerPreparation-[^/]+\.js$/.test(q))});
 await ctx.tracing.start({screenshots:false,snapshots:false,sources:false});let cur;
 try{
  await p.goto(origin);assert(await visible('.hub-quest-slip'));await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});if(when==='settled'){await p.waitForLoadState('networkidle');await p.waitForTimeout(2400);}
  await shot('00-never-in-tower');row.servedBefore=host.servedPaths();row.cacheBefore=await p.evaluate(async()=>(await Promise.all((await caches.keys()).map(async k=>(await(await caches.open(k)).keys()).map(q=>new URL(q.url).pathname)))).flat());row.preloaded=preload([...row.servedBefore,...row.cacheBefore]);
  cur=host.cut();phase='offline-reload';await ctx.setOffline(true);await p.reload();row.hub=await visible('.hub-quest-slip',5000);const sh=await shot('01-offline-home');assert(!sh.online);
  phase='offline-first-fight';row.route=false;row.combat=false;row.settled=false;
  if(row.hub){await tap('.hub-quest-slip');row.route=await visible('[data-guide=tower-enter]',4200);if(row.route){await tap('[data-guide=tower-enter]');row.combat=await p.waitForFunction(()=>!!document.querySelector('[data-ink=canvas]')&&Number(document.querySelector('[data-ink-duel]')?.dataset.tick??0)>0,null,{timeout:6500}).then(()=>true,()=>false);}}
  await shot('02-first-entry');
  if(row.combat){row.settled=await visible('[data-try-relic][data-pick=true]',200000);await shot('03-offline-result');}
  row.physicalCut=host.restore(cur);cur=null;assert.equal(row.physicalCut.sentBytes,0);phase='reconnected';await ctx.setOffline(false);await p.reload();row.backHub=await visible('.hub-quest-slip',12000);await shot('04-returned');assert(row.backHub);await tap('.hub-quest-slip');row.backGate=await visible('[data-guide=tower-enter]',12000);assert(row.backGate);await shot('05-online-gate-restored');row.completedObservation=true;
 }finally{if(cur!==null&&cur!==undefined)row.failedCut=host.restore(cur);await ctx.tracing.stop({path:path.join(dir,'input-trace.zip')}).catch(()=>{});await ctx.close();await host.close();fs.writeFileSync(path.join(dir,'receipt.json'),JSON.stringify(row,null,2)+'\n');}
 return {dev,when,...row.preloaded,hub:row.hub,route:row.route,combat:row.combat,settled:row.settled,zero:row.physicalCut.sentBytes,back:row.backHub,gateRestored:row.backGate,errors:row.errors.length,ledgers:row.checkpoints.map(c=>[c.label,c.bouts,c.best])};
}
const reports=[];try{for(const when of ['immediate','settled'])reports.push(...await Promise.all(['desktop','phone'].map(d=>run(d,when))));}finally{await browser.close();}
console.log(JSON.stringify(reports));
