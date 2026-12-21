import {preview} from 'vite';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {measure} from './metrics.mjs';
const [dist,out,dir,...subset]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}});
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
mkdirSync(out,{recursive:true});
const rows=[];
const key='wendao_changsheng_save_v1';
for(const task of (subset.length?subset:['thunder0','thunder4','thunder9','full','return','arms'])){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const p=await ctx.newPage();p.setDefaultTimeout(60000);
 const row={task,actions:[],shots:[],errors:[],ok:false};rows.push(row);
 p.on('pageerror',e=>row.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')row.errors.push(m.text())});
 const click=async s=>{row.actions.push(s);await p.locator(s).first().tap()};
 const shot=async n=>{
   const id=task+'-'+n;await p.waitForTimeout(450);await p.screenshot({path:out+'/'+id+'.jpg',quality:90});
   const data=await p.evaluate(measure);const text=await p.locator('.zz').innerText({timeout:1200}).catch(()=>null);
   row.shots.push({id,...data,text});
   assert.deepEqual(data.outer,[0,0]);assert(data.dialogs<=1);
 };
 try{
   const s=JSON.parse(readFileSync(dir+'/'+task+'.json'));
   s.unlockedSystems=[...new Set([...s.unlockedSystems,'gear'])];s.sceneIntrosSeen=s.unlockedSystems;
   await p.clock.setFixedTime(s.lastSavedAt);
   await p.addInitScript(({s,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(s))},{s,key});
   await p.goto(url);
   if(task==='return'){
     await click('.fate-sign');await click('button:text-is("择此命格")');
     await p.waitForTimeout(850);
     if(!await p.locator('.hub-mountain').isVisible())await click('button:has-text("归山")');
   }
   await p.waitForSelector('.hub-mountain');await p.waitForTimeout(850);
   const dock='[data-hub-entry=dock-gear]';
   if(await p.locator(dock).isVisible())await click(dock);
   else{await click('[data-hub-entry=gates]');await click('[data-route=gear]')}
   await p.waitForSelector('.zz');
   const exact=task==='detour'?s.relicLifetime.items.find(o=>o.source.startsWith('smith:plain:')).id:'r1';
   await click('[data-original="'+exact+'"]');
   await shot('item');
   await click('.zz .blade');
   if(task.startsWith('thunder')){
     const count=Number(task.slice(7));
     await p.locator('[data-rights="'+count+'"]').scrollIntoViewIfNeeded();
     await shot('annals');
     await click('[data-relic-tab=雷痕]');await shot('thunder');
     assert.equal(await p.locator('.zz article').count(),9);
     if(!count){
       const save=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).relicLifetime.items.find(o=>o.id==='r1').scars,key);
       const before=await save();
       await click('.zz article button:text-is("暂缓")');await shot('preview');assert.deepEqual(await save(),before);
       await click('[data-relic-confirm]');await shot('later');
       const after=await save();assert.equal(after[0].choice,'later');assert.deepEqual(after.slice(1),before.slice(1));
     }
   }else if(task==='detour'){
     const disk=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
     const original=await disk();
     const names=x=>x.relicLifetime.items.map(o=>o.id);
     const spare=x=>x.relicLifetime.items.find(o=>o.id===exact);
     assert(spare(original).locked);
     await click('.zz button:text-is("解锁")');await shot('unlock');await click('[data-confirm]');
     const unlocked=await disk();assert(!spare(unlocked).locked);assert.deepEqual(names(unlocked),names(original));
     await click('[data-custody] summary');await click('[data-custody] button');await shot('loss');
     await click('[data-cancel]');assert.deepEqual(names(await disk()),names(original));
     await click('[data-custody] summary');await click('[data-custody] button');await click('[data-confirm]');
     await shot('disposed');const after=await disk();assert.deepEqual(names(after),names(original).filter(k=>k!==exact));
     assert.equal(after.relicEssence,original.relicEssence+2);
     row.disposal={id:exact,before:names(original),after:names(after),credit:after.relicEssence-original.relicEssence};
     await click('.zz .blade');await click('button:has-text("寻器与余位")');
     await p.locator('[data-hunt] select').selectOption('relic_silk_sword');
     await p.locator('[data-hunt] button:has-text("第 5 层")').waitFor({timeout:12000});
     await p.locator('[data-hunt]').scrollIntoViewIfNeeded();await shot('route');await click('[data-hunt] button');
     await p.waitForSelector('.vt-gate[data-tower-floor="5"]');await shot('fifth');
     await click('[data-guide=tower-enter]');await p.waitForSelector('[data-outcome=win]',{timeout:180000});
     const reward=await disk();row.reward=reward.relicLifetime.items.filter(o=>o.species==='relic_silk_sword');
     assert.equal(row.reward.length,1);assert.match(row.reward[0].source,/tower:5.*missed-fourth/);await shot('recovered');
   }else if(task==='arms'){
     await click('.three-ways summary');await p.waitForSelector('[data-arm=borrow]');
     await p.locator('[data-arm=borrow]').scrollIntoViewIfNeeded();await shot('three');assert.doesNotMatch(row.shots.at(-1).text,/此法暂不可试/);assert.equal(await p.locator('[data-arm]').count(),3);
     const wallet=()=>p.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));return [s.spiritStones,s.relicEssence,s.relicLifetime.items.find(o=>o.id==='old:relic_wooden_sword').study26?.fitted??null]},key);
     row.before=await wallet();await click('[data-borrow]');await shot('price');assert.deepEqual(await wallet(),row.before);
     await click('[data-confirm]');await shot('paid');row.paid=await wallet();assert.deepEqual(row.paid,[3952,8,'silk-recall']);
     await click('[data-original="old:relic_wooden_sword"]');await click('[data-unfit]');await click('[data-confirm]');await shot('unfit');
     row.unfit=await wallet();assert.deepEqual(row.unfit,[3952,8,null]);
   }else{
     await click('button:has-text("寻器与余位")');await p.waitForSelector('[data-hunt]');
     await p.locator('[data-hunt]').scrollIntoViewIfNeeded();await shot('route');
     if(task==='full')assert.match(row.shots.at(-1).text,/尚有 0 个空位/);
     if(task==='return')assert.equal(await p.locator('.zz').getAttribute('data-phase'),'projection');
   }
   assert.deepEqual(row.errors,[]);row.ok=true;
 }catch(e){row.error=e.message.slice(0,260);await shot('failure').catch(()=>{})}
 finally{await ctx.close();writeFileSync(out+'/report.json',JSON.stringify(rows));console.log(task,row.ok,row.error||'')}
}
await browser.close();await server.close();assert(rows.every(r=>r.ok));
