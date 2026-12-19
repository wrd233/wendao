// Real production Chromium and canvas. The timed hidden state is deliberately
// controlled; a real pagehide on final navigation provides a separate witness.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { argument, makeDir, pw, key, serving, launchOptions, json, sum, gpuIndependentSetup, errorsFor } from '../V8-25A/browser-common.mjs';

const {phase,dist,dir}=argument(),folder=makeDir(dir,'power');
const fixture=process.env.V826_POWER_INPUT;
assert(path.isAbsolute(fixture??''),'V826_POWER_INPUT: absolute synthetic V21 derived from recorded fifth floor');
const input=fs.readFileSync(fixture,'utf8'),prior=JSON.parse(input);
assert.equal(prior.bestTowerWave,5);
fs.writeFileSync(path.join(folder,'input.v21.json'),input,{flag:'wx'});
const {server,origin}=await serving(dist),browser=await pw.chromium.launch(launchOptions);
const modes=process.env.V826_POWER_MODES?.split(',')??['rich','eco','still'];
const report={phase,fixture:sum(input),html:sum(fs.readFileSync(path.join(dist,'index.html'))),chromium:browser.version(),rows:[]};
try {
 for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) for(const mode of modes) {
  const phone=device==='phone',ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,locale:'zh-CN',
    serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:input},{name:'wendao:ink-power',value:mode}]}]}});
  const p=await ctx.newPage(),row={device,width,height,mode,errors:[],console:[]};
  report.rows.push(row);
  errorsFor(p,row);
  try {
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await gpuIndependentSetup(p,{seed:17,at:prior.lastSavedAt});
   await p.addInitScript(() => {
    const actual=Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;
    const count=window.__power26={draws:0,duringHide:0,override:false,events:[]};
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>count.override||actual.call(document)});
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function (...args) {
      if(this.canvas.matches('[data-ink=canvas]') && args.length===3 && args[1]===0 && args[2]===0){
        count.draws++; if(document.hidden)count.duringHide++;
      }
      return draw.apply(this,args);
    };
    document.addEventListener('visibilitychange',e=>count.events.push({kind:e.type,trusted:e.isTrusted,hidden:document.hidden}));
    addEventListener('pagehide',e=>sessionStorage.setItem('__power26departure',JSON.stringify({trusted:e.isTrusted,hidden:actual.call(document)})));
   });
   const at=s=>p.locator(s).first();
   const click=async a=>{a=typeof a==='string'?at(a):a;await a.waitFor();await a[phone?'tap':'click']();};
   await p.goto(origin);
   await at('.hub-fixed-dock').waitFor();
   assert.equal(await at('html').getAttribute('data-ink-power'),mode);
   const direct=at('[data-hub-entry=combat]:visible,[data-hub-entry=dock-combat]:visible');
   if(await direct.isVisible())await click(direct);
   else {await click('[data-hub-entry=gates]:visible');await click('[data-route=combat]:visible');}
   const intro=at('.scene-intro-enter:visible');
   if(await intro.waitFor({timeout:900}).then(()=>true,()=>false))await click(intro);
   await click('[data-tower=floor]');
   const map=at('dialog[data-sheet="combat:atlas"]');
   if(await at('[data-post="5"]').isVisible())await click('[data-post="5"]');
   else {
    await click(map.locator('summary').filter({hasText:'寻一位旧敌'}));
    await map.getByLabel('重回层数').fill('5');
    await click(map.locator('button[type=submit]'));
   }
   await at('.vt-gate[data-tower-floor="5"]').waitFor();
   await click('[data-guide=tower-enter]');
   const sample=()=>p.evaluate(()=>({ ...window.__power26, hidden:document.hidden,
     tick:Number(document.querySelector('[data-ink-duel]')?.dataset.tick??-1),clock:performance.now()}));
   const flag=v=>p.evaluate(on=>{window.__power26.override=on;document.dispatchEvent(new Event('visibilitychange'));},v);
   await p.waitForFunction(()=>window.__power26.draws>8,null,{timeout:25000});
   row.before=await sample();
   const shot=async name=>{const file=device+'-'+mode+'-'+name+'.jpg';const b=await p.screenshot({path:path.join(folder,file),type:'jpeg',quality:75,scale:'css'});return {file,sha256:sum(b)};};
   row.images=[await shot('active')];
   await flag(true); row.hiddenStart=await sample();
   await p.waitForTimeout(1100); row.hiddenEnd=await sample();
   assert(row.hiddenEnd.hidden && row.hiddenStart.hidden && row.hiddenEnd.clock-row.hiddenStart.clock>=1000,'power.hidden.interval');
   assert.equal(row.hiddenEnd.draws,row.hiddenStart.draws,'power.hidden.draws');
   assert.equal(row.hiddenEnd.tick,row.hiddenStart.tick,'power.hidden.ticks');
   await flag(false);
   const resume=at('[data-ink=resume]');
   if(await resume.isVisible())await click(resume);
   await p.waitForFunction(n=>window.__power26.draws>n,row.hiddenEnd.draws,{timeout:5000});
   row.resumed=await sample();
   assert.equal(row.resumed.duringHide,0);
   row.images.push(await shot('resumed'));
   const done=at('[data-outcome="win"],[data-outcome="loss"]');
   await done.waitFor({timeout:90000});
   row.result=await done.evaluate(e=>({outcome:e.dataset.outcome,ticks:Number(e.dataset.ticks),hp:Number(e.dataset.remainingHp),foe:Number(e.dataset.remainingEnemyHp)}));
   row.images.push(await shot('settled'));
   const raw=await p.evaluate(k=>localStorage.getItem(k),key);
   row.save=device+'-'+mode+'-final.v21.json';row.sha= sum(raw);
   fs.writeFileSync(path.join(folder,row.save),raw,{flag:'wx'});
   await p.goto(origin);await at('.hub-fixed-dock').waitFor();
   row.departure=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('__power26departure')));
   assert(row.departure?.trusted,'power.native.pagehide');
   assert.deepEqual(row.errors,[]);
   row.ok=true;
  }catch(e){row.failure=String(e);throw e;}
  finally{json(path.join(folder,'record.json'),report);await ctx.close();}
 }
 const normalized=report.rows.map(x=>x.result);
 for(const result of normalized)assert.deepEqual(result,normalized[0],'power.same-input.same-battle-result');
 report.ok=true;
 json(path.join(folder,'record.json'),report);
} finally {await browser.close();await server.close();}
