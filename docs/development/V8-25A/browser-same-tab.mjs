// Same live document. Modes are explicit; a controlled visibility event is NOT a native tab switch.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {argument,makeDir,pw,launchOptions,key,serving,json,sum,t,H,errorsFor} from './browser-common.mjs';
const {phase,dist,dir}=argument(),fixed=process.env.V825_BASE_INPUTS;
assert(fixed,'V825_BASE_INPUTS names the original baseline phase');
const mode=process.env.V8_TAB_MODE||'controlled';assert(['native-tabs','native-bfcache','controlled'].includes(mode));
const {server,origin}=await serving(dist),browser=await pw.chromium.launch({...launchOptions,headless:!process.env.V8_HEADED,ignoreDefaultArgs:['--disable-back-forward-cache']});
async function study(phone){
 const pauseHour=Number(process.env.V825_PAUSE_HOUR||7);assert([7,8].includes(pauseHour));
 const tag=(phone?'phone':'desktop')+(pauseHour===8?'-same-clock':'-same-tab'),folder=makeDir(dir,tag),view=phone?{width:390,height:844}:{width:1280,height:800};
 const original=fs.readFileSync(path.join(fixed,(phone?'phone':'desktop')+'-restart','input.v21.json'),'utf8');
 const ctx=await browser.newContext({viewport:view,hasTouch:phone,isMobile:phone,serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:original}]}]}});
 const companion=mode==='native-tabs'?await ctx.newPage():null;if(companion)await companion.goto(origin+'/favicon.svg');
 const p=await ctx.newPage(),log={phase,tag,mode,pauseHour,view,chromium:browser.version(),input:sum(original),html:sum(fs.readFileSync(path.join(dist,'index.html'))),steps:[],events:[],errors:[],console:[]};errorsFor(p,log);
 const cdp=await ctx.newCDPSession(p);await cdp.send('Page.enable');cdp.on('Page.backForwardCacheNotUsed',e=>(log.evictions??=[]).push(e.notRestoredExplanations.map(x=>x.reason)));
 const wall='v825-qa-foreground-clock',ev='v825-qa-native-pages',sample=async(label,expectedTime)=>{
  const raw=await p.evaluate(k=>localStorage.getItem(k),key);assert(raw);
  const a=JSON.parse(raw);let image=null;
  if(new URL(p.url()).pathname==='/'&&!['left-eight','saved-at-rolled-seven'].includes(label)){const img=await p.screenshot({path:path.join(folder,label+'.jpg'),type:'jpeg',quality:76,scale:'css'});image=sum(img);}
  fs.writeFileSync(path.join(folder,label+'.v21.json'),raw);log.steps.push({label,expectedTime,sha256:sum(raw),image,paid:a.lastSavedAt,serial:a.sweepSerial,stones:a.spiritStones,herbs:a.herbs,pills:a.pills});
  log.events=await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)||'[]'),ev);json(path.join(folder,'record.json'),log);
 };
 try{
  await p.addInitScript(({w,ek,t,H})=>{
   const at=()=>Number(localStorage.getItem(w)??(t+8*H));const Real=Date;
   window.Date=new Proxy(Real,{get:(o,k)=>k==='now'?at:Reflect.get(o,k),construct:(o,args)=>Reflect.construct(o,args.length?args:[at()]),apply:()=>new Real(at()).toString()});
   let seed=42;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   if(location.pathname==='/'){
    const token=crypto.randomUUID();window.__sameTabToken=token;
    const save=e=>{const rows=JSON.parse(sessionStorage.getItem(ek)||'[]');rows.push({event:e.type, trusted:e.isTrusted, persisted:e.persisted??null,hidden:document.hidden,at:at(),token});sessionStorage.setItem(ek,JSON.stringify(rows));};
    window.addEventListener('pagehide',save);window.addEventListener('pageshow',save);document.addEventListener('visibilitychange',save);
   }
  },{w:wall,ek:ev,t,H});
  await p.goto(origin);await p.locator('.hub-mountain').waitFor();const token=await p.evaluate(()=>window.__sameTabToken);await sample('opened-eight',8);
  const time=(hour,page=p)=>page.evaluate(([k,n])=>localStorage.setItem(k,String(n)),[wall,t+hour*H]);
  async function signal(hidden){await p.evaluate(hidden=>{if(hidden){Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});}else{Reflect.deleteProperty(document,'hidden');Reflect.deleteProperty(document,'visibilityState');}document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));},hidden);}
  async function leave(h){
    await time(h);
    if(mode==='native-bfcache'){await p.goto(origin+'/favicon.svg');await p.waitForURL('**/favicon.svg');}
    else if(companion){await companion.bringToFront();await p.waitForFunction(()=>document.hidden,undefined,{polling:100,timeout:4000});}
    else await signal(true);
  }
  async function wake(h){
    await time(h,companion??p);
    if(mode==='native-bfcache'){await p.goBack({waitUntil:'commit'});await p.locator('.hub-mountain').waitFor();}
    else if(companion){await p.bringToFront();await p.waitForFunction(()=>!document.hidden,undefined,{polling:100,timeout:4000});}
    else await signal(false);
    assert.equal(await p.evaluate(()=>window.__sameTabToken),token,'same live document, no reload ('+JSON.stringify(log.evictions??[])+')');
  }
  await leave(8);await sample('left-eight',8);await wake(9);await sample('paid-nine',9);
  await leave(pauseHour);await sample(pauseHour===8?'saved-at-repeat-eight':'saved-at-rolled-seven',pauseHour);await wake(10);await sample('returned-ten',10);
  if(mode==='controlled'){await signal(false);const now=await p.evaluate(k=>localStorage.getItem(k),key);assert.equal(sum(now),log.steps.at(-1).sha256,'repeated native listener must not issue or overwrite');log.duplicateUnchanged=true;}
  if(mode==='native-bfcache')assert(log.events.filter(e=>e.event==='pageshow'&&e.trusted&&e.persisted&&e.token===token).length>=2,'same-tab.native-BF-cache');
  else{for(const h of [8,pauseHour])assert(log.events.some(e=>e.event==='visibilitychange'&&e.hidden&&e.trusted===!!companion&&e.at===t+h*H&&e.token===token));for(const h of [9,10])assert(log.events.some(e=>e.event==='visibilitychange'&&!e.hidden&&e.trusted===!!companion&&e.at===t+h*H&&e.token===token));}
  // Separate trusted real navigation: unlike controlled mode, these lifecycle notifications are generated by Chromium.
  await p.goto(origin+'/favicon.svg');log.events=await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)||'[]'),ev);
  assert(log.events.some(e=>e.event==='pagehide'&&e.trusted&&e.token===token));
  const steps=log.steps;assert.equal(steps[0].serial,120);assert.equal(steps[2].serial,135);assert.equal(steps[3].serial,135);
  if(phase==='round2'){assert.equal(steps[4].serial,150,'same-tab.legitimate-tenth-hour');assert.equal(steps[4].stones,695,'same-tab.legitimate-tenth-hour-stones');}
  log.incrementAtTen={sweeps:steps[4].serial-steps[2].serial,stones:steps[4].stones-steps[2].stones};
  assert.deepEqual(log.errors,[]);log.ok=true;
 }catch(e){log.failure=e.message;throw e}finally{json(path.join(folder,'record.json'),log);await ctx.close()}
}
try{for(const name of (process.env.V8_DEVICES||'desktop,phone').split(','))await study(name==='phone')}
finally{await browser.close();await server.close()}
