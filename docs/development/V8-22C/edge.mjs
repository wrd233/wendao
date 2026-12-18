import {setup,compileInputs} from '../V8-21B/browser-shared.mjs';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [dist,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const {fixtures,fixtureTime}=await compileInputs(out);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
const errors=[];
try{
 for(const phone of [false,true]){
  const label=phone?'phone':'desktop';
  const io=await setup(browser,origin,out,label,phone,fixtureTime,errors,[]);
  const {page:p,use,at,shot,stateAt}=io;
  p.setDefaultTimeout(30000);
  const seed=JSON.parse(fixtures['original-gold']),id='relic_shennian_mask';
  seed.ownedRelics.push(id);
  seed.relicStars[id]=5;
  seed.relicRefineLevels={...seed.relicRefineLevels,[id]:10};
  await io.importSave(JSON.stringify(seed));
  if(!await at('dialog[data-sheet="shell:curated"]').count() && !await at('.curated-card').first().waitFor({timeout:3000}).then(()=>true,()=>false))await use(p.getByRole('button',{name:/天机择宝，待择/}));
  const card=at('[data-item-id='+id+'].curated-card');
  await card.waitFor();
  const text=await card.innerText();
  console.log(label,text);
  assert.match(text,/星炼已满.*80.*5/);
  const before=await stateAt('max');
  await shot('full');
  await use(card.locator('.curated-choose-btn'));
  await card.waitFor({state:'detached'});
  await p.reload();await at('.hub-mountain').waitFor();
  const now=await stateAt('reloaded');
  assert.equal(now.relicRefineLevels[id],10);
  assert.equal(now.relicEssence,before.relicEssence+80);
  assert.equal(now.gacha.heavenShards,before.gacha.heavenShards+5);
  assert.equal(now.pendingCuratedPick,null);
  await io.context.close();
 }
 assert.deepEqual(errors,[]);
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.addInitScript(()=>{
   window.draws=0;
   for(const key of ['clearRect','drawImage','fillRect','stroke']){
     const old=CanvasRenderingContext2D.prototype[key];
     CanvasRenderingContext2D.prototype[key]=function(...args){if(this.canvas.isConnected)window.draws++;return old.apply(this,args)};
   }
 });
 await p.goto(origin);
 const tap=s=>p.locator(s).first().tap();
 await tap('[data-hub-entry=gates]');await tap('[data-route=combat]');
 await tap('[data-tower=options]');
 const auto=p.locator('[data-tower=auto]');
 if(await auto.getAttribute('aria-pressed')==='true')await auto.tap();
 assert.equal(await auto.getAttribute('aria-pressed'),'false');
 await tap('[data-guide=tower-enter]');
 await p.waitForSelector('[data-tower-flow=running]');
 await p.waitForSelector('[data-ink=mode][aria-pressed=false]');
 await tap('[data-ink=dash]');
 await p.waitForTimeout(250);
 await p.waitForFunction(()=>window.draws>0);
 await p.screenshot({path:out+'/manual.jpg'});
 console.log(await p.locator('body').innerText());
 async function hidden(value){
   await p.evaluate(v=>{
     Object.defineProperty(document,'hidden',{configurable:true,value:v});
     Object.defineProperty(document,'visibilityState',{configurable:true,value:v?'hidden':'visible'});
     document.dispatchEvent(new Event('visibilitychange'));
   },value);
 }
 const count=()=>p.evaluate(()=>window.draws);
 await hidden(true);await p.waitForTimeout(300);
 const start=await count();await p.waitForTimeout(1300);const end=await count();
 await hidden(false);await p.waitForTimeout(900);
 const resume=await count();
 console.log({start,end,resume});
 assert.equal(start,end);assert(resume>end);
 await p.screenshot({path:out+'/resume.jpg'});
 await p.close();
}finally{await browser.close();await server.close()}
