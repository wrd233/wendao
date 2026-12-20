// Existing player interface only: no store imports, DOM injections, or free inventory edits.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { serving, pw, key, launchOptions, errorsFor } from '../../V8-25A/browser-common.mjs';
const [phase,dist,parent,checkpoint,device,atFloor='23']=process.argv.slice(2);
const floor=Number(atFloor),table={23:'relic_venom_gourd',26:'relic_earth_seal',29:'relic_jiuxiao_armor',31:'relic_water_mirror'};assert(Object.hasOwn(table,floor));
assert(['baseline','round1','round2','first'].includes(phase),'first-native: phase');
assert(dist&&isAbsolute(dist)&&parent&&isAbsolute(parent)&&checkpoint&&isAbsolute(checkpoint),'first-native: absolute paths');
assert(relative(process.cwd(),parent).startsWith('..'+sep),'first-native: evidence outside checkout');
assert(['desktop','phone'].includes(device),'first-native: device');
const phone=device==='phone',view=phone?{width:390,height:844}:{width:1280,height:800};
const file=(p)=>readFileSync(p), sha=b=>createHash('sha256').update(b).digest('hex');
const json=(f,x)=>writeFileSync(f,JSON.stringify(x,null,2)+'\n');
const original=file(checkpoint), record=JSON.parse(original);
const fresh=record.bytes, fixture=JSON.parse(fresh), target=table[floor];
assert.equal(record.seed,17,'natural.seed');assert.equal(record.label,'realm-10','natural.checkpoint');
assert.equal(fixture.realmIndex,10);assert.equal(fixture.bestTowerWave,100);
assert(!fixture.ownedRelics.includes(target));assert(!fixture.towerInk.conquered.includes(floor));
const rawDir=join(parent,phase,(floor===23?'hunt':'hunt-'+floor)+'-'+device);assert(!existsSync(rawDir),'refusing to overwrite a run');mkdirSync(rawDir,{recursive:true});
writeFileSync(join(rawDir,'input.v21.json'),fresh);
const {origin,server}=await serving(resolve(dist)); const browser=await pw.chromium.launch(launchOptions);
const ctx=await browser.newContext({viewport:view,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,locale:'zh-CN',timezoneId:'Asia/Shanghai',serviceWorkers:'block',recordVideo:{dir:rawDir,size:view},storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:fresh}]}]}});
const p=await ctx.newPage();
const log={phase,device,view,floor,species:target,browser:browser.version(),recording:'hunt.webm',script:'existing-gameplay-controls-only',naturalInput:{label:record.label,seed:record.seed,rawSha256:sha(fresh),checkpointSha256:sha(original),worldTime:fixture.lastSavedAt},html:sha(file(join(dist,'index.html'))),shots:[],actions:[],console:[],errors:[]};
const rate=()=>Date.now()-start,start=Date.now();errorsFor(p,log);
const get=k=>JSON.parse(k);
function snap(s){return {realm:s.realmIndex,highest:s.bestTowerWave,bouts:s.towerInk.bouts,saved:s.lastSavedAt,conquered:s.towerInk.conquered,earned:s.towerRewardWave,slots:s.relicLifetime.slots,items:s.relicLifetime.items.map(({id,species,source,obtained,owner,holder,phase})=>({id,species,source,obtained,owner,holder,phase})),owned:s.ownedRelics.slice(),stones:s.spiritStones,essence:s.relicEssence};}
const trusted=[];
await p.exposeBinding('__hunt27Pointer',(_,e)=>trusted.push(e));
await p.addInitScript(()=>document.addEventListener('pointerdown',e=>{
  const hit=e.target.closest?.('button,summary,input');
  window.__hunt27Pointer({trusted:e.isTrusted,kind:e.pointerType,at:[e.clientX,e.clientY],
    caption:hit?.innerText?.trim().slice(0,80)??'',label:hit?.getAttribute('aria-label')??null});
},true));
const action=async(l,why,op='click',value)=>{
 await l.waitFor({state:'visible',timeout:20000});
 const txt=(await l.textContent())?.trim(),prior=trusted.length;
 if(op==='fill'){await l.fill(value);log.actions.push({why,method:'input',value,caption:txt?.slice(0,100),atMs:rate()});return;}
 // Use physical input at an actually visible, unobscured control. CSS animation outside
 // the target never excuses a click through an overlay or synthetic JS dispatch.
 let pos=null;
 for(let n=0;n<100&&!pos;n++){
   pos=await l.evaluate(el=>{
     const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
     if(x<0||y<0||x>=innerWidth||y>=innerHeight){el.scrollIntoView({block:'center',behavior:'instant'});return null;}
     return el.contains(document.elementFromPoint(x,y))?{x,y,bounds:{x:b.x,y:b.y,width:b.width,height:b.height}}:null;
   });
   if(!pos)await p.waitForTimeout(60);
 }
 assert(pos,'no genuinely reachable hit target: '+why);
 if(phone)await p.touchscreen.tap(pos.x,pos.y);else await p.mouse.click(pos.x,pos.y);
 for(let n=0;n<40&&trusted.length===prior;n++)await p.waitForTimeout(30);
 const event=trusted.slice(prior).find(e=>e.trusted&&e.kind===(phone?'touch':'mouse'));
 assert(event,'no trusted input: '+why);
 log.actions.push({why,method:phone?'tap':'click',caption:txt?.slice(0,100),bounds:pos.bounds,event,atMs:rate()});
};
const shot=async(name)=>{
 const result=await p.evaluate(k=>({text:document.body.innerText,raw:localStorage.getItem(k),scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}),key);
 assert(result.raw,'primary missing: '+name);
 const jpeg=await p.screenshot({type:'jpeg',quality:78,scale:'css'});writeFileSync(join(rawDir,name+'.jpg'),jpeg);writeFileSync(join(rawDir,name+'.v21.json'),result.raw);
 const state=snap(get(result.raw));log.shots.push({name,jpg:name+'.jpg',sha256:sha(jpeg),save:name+'.v21.json',saveSha256:sha(result.raw),atMs:rate(),...state,screen:result.text,scroll:result.scroll});json(join(rawDir,'record.json'),log);
 return state;
};
async function closeKnownIntro(){
 const close=p.getByRole('dialog').getByRole('button',{name:/^(关闭|合卷|收起|我知道了|入塔|开始)[ ·]*$/}).first();
 if(await close.isVisible())await action(close,'close observed introductory sheet');
}
async function toTower(){
 const l=p.locator('[data-hub-entry=dock-combat]');await l.waitFor();await closeKnownIntro();await action(l,'hub tower');await p.locator('.vt-gate').waitFor();await closeKnownIntro();
}
async function targetFloor(){
 await action(p.locator('[data-tower=floor]').first(),'open official floor map');const detail=p.getByText('寻一位旧敌',{exact:true});await action(detail,'seek an old foe');
 const input=p.getByRole('textbox',{name:'重回层数'});await action(input,'select real floor', 'fill',String(floor));
 await action(p.getByRole('button',{name:/^赴约/}),'confirm floor selection');
 await p.locator('.vt-gate[data-tower-floor="'+floor+'"]').waitFor();
}
async function wearAndReturn(object){
 const options=p.locator('.vt-gate [data-tower=options]');
 if(!(await p.locator('[data-tower=prepare]').isVisible()))await action(options,'expand battle preparation');
 await action(p.locator('[data-tower=prepare]'),'open existing equipment drawer');
 const tile=p.locator('[data-kit-relic='+target+']');
 const change=p.locator('[data-kit=change]');
 await action(tile,'inspect the newly won body');
 await shot('kit-preview');
 await action(change,'confirm equipment in production drawer');
 await p.waitForFunction(([k,id])=>Object.values(JSON.parse(localStorage.getItem(k)).relicLifetime.slots).includes(id),[key,object.id]);
 const on=await shot('worn');assert(Object.values(on.slots).includes(object.id),'on-body matching UID');
 await action(tile,'select the same equipped body');await action(change,'remove body without disposing it');
 await p.waitForFunction(([k,id])=>!Object.values(JSON.parse(localStorage.getItem(k)).relicLifetime.slots).includes(id),[key,object.id]);
 const off=await shot('unworn');assert(!Object.values(off.slots).includes(object.id));assert(off.items.some(x=>x.id===object.id&&x.phase==='body'));
 const ready=p.locator('[data-tower=ready]');await action(ready,'return to tower using the preparation action');
}
async function bout(n){
 await targetFloor();await shot(n+'-selected');
 await action(p.locator('.vt-gate[data-tower-floor="'+floor+'"] [data-guide=tower-enter]'),'enter the chosen real floor');await p.locator('.tf-crossing h3').filter({hasText:'第 '+floor+' 层再破'}).waitFor({timeout:90000});
 // Stop the inter-floor transition before the next opponent. Record the actual production
 // victory text synchronously; post-stop screenshots also capture the settled disk contents.
 log.actions.push({why:'observed real victory',method:'read',caption:await p.locator('.tf-crossing').innerText(),atMs:rate()});
 await action(p.locator('.tf-crossing [data-tower=lobby]'),'stop before next opponent');
 await p.locator('.vt-gate').waitFor();const state=await shot(n+'-settled');
 return state;
}
try{
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 p.setDefaultTimeout(16000);await p.clock.install({time:new Date(fixture.lastSavedAt)});
 await p.addInitScript(seed=>{let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);},17);
 await p.goto(origin);await p.locator('.hub-mountain').waitFor();await shot('home');
 await toTower();const a=await bout('first');assert.equal(a.bouts,fixture.towerInk.bouts+1,'first: one actual bout');assert(a.conquered.includes(floor));
 const g=a.items.filter(x=>x.species===target);const expectedCount=phase==='round2'||(phase!=='baseline'&&floor===23)?1:0;
 assert.equal(g.length,expectedCount,'first: expected physical originals for this stage and floor');
 if(g.length){assert.equal(g[0].source,'tower:'+floor+':0:0:tower:'+floor+':recover27-'+target+':0','first.gourd.source');assert.equal(g[0].phase,'body');assert.equal(g[0].holder,'self');}
 await p.reload();await p.locator('.hub-mountain').waitFor();const restored=await shot('refresh');assert.deepEqual(restored.items.filter(x=>x.species===target),g);
 await toTower();if(g.length)await wearAndReturn(g[0]);const b=await bout('repeat');assert.equal(b.bouts,a.bouts+1,'repeat: one more actual bout');assert.deepEqual(b.items.filter(x=>x.species===target),g,'repeat: same body and source');assert.deepEqual(b.owned,a.owned,'repeat: no duplicate physical equipment');
 assert.equal(a.earned,fixture.towerRewardWave);assert.equal(b.earned,a.earned);
 assert(log.shots.every(s=>s.scroll[0]===view.width&&s.scroll[1]===view.height),'root overflow');
 assert.deepEqual(log.errors,[]);assert.deepEqual(log.console.filter(x=>x.type==='error'),[]);log.ok=true;
} catch(e){log.failure={message:e.message};await shot('failure').catch(()=>{});throw e;}
finally{
 await ctx.close();const video=p.video();if(video){await video.saveAs(join(rawDir,log.recording));await video.delete();}
 json(join(rawDir,'record.json'),log);await browser.close();await server.close();
}
console.log(JSON.stringify({phase,device,input:sha(fresh),html:log.html,steps:log.actions.length,photos:log.shots.length,ok:log.ok}));
