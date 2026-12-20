/** Same unedited natural V21 mounted for every pair; no candidate state or pre-rolled item is given to a player. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve,join,isAbsolute,relative,sep} from 'node:path';
import {engine} from '../../V8-22B/combat/api.mjs';
const [input,out,...options]=process.argv.slice(2);
assert(isAbsolute(input??'')&&isAbsolute(out??'')&&relative(resolve('.'),out).startsWith('..'+sep),'use absolute, external output and source');
const hydrate=JSON.parse(await readFile(input,'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hydrate.seed,17); const source=JSON.parse(hydrate.bytes);
assert.equal(source.realmIndex,10);assert(source.bestTowerWave>=31);
const E=await engine(`export {createHuntJourney27} from './src/store/hunt27/journey';
export {useGameStore as store} from './src/store/useGameStore';
export {saveSession} from './src/store/saveSession';export {SAVE_KEY} from './src/engine/saveEngine';
export {readLifetime} from './src/engine/natalCraft/lifetime/core';`);
const get=E.store.getState;
function mount(){
  const db=new Map([[E.SAVE_KEY,hydrate.bytes]]);
  const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  globalThis.window={localStorage:storage};globalThis.localStorage=storage;
  Math.random=E.seededRandom(17);Date.now=()=>source.lastSavedAt;
  const load=E.saveSession.load();assert.equal(load.saveStatus,'ready');
  E.store.setState({...load.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false});
  return db;
}
const subjects=['relic_silk_sword','relic_iron_cleaver','relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'];
const rows=[];
for(const species of subjects)for(const strategy of ['auto','hold','step']){
 const db=mount(),ctl=new AbortController(),j=E.createHuntJourney27(get,{signal:ctl.signal,subscribe:E.store.subscribe});
 const prior=E.readLifetime(get()).items.filter(x=>x.species===species).map(x=>x.id);
 assert(j.track(species,'encounter'));const plan={form:'sword',stance:'A',auto:strategy==='auto'};
 const h=j.begin(plan);assert(h&&h.launch(),species+':begin/launch');
 const result=E.runInkDuel(h.setup,strategy==='step'?[{tick:1,input:{type:'move',x:.45,y:0}}]:[]);
 const accepted=h.settle(result);assert(accepted);
 const combat=j.details()?.combat;
 const before=get(),proofBefore=db.get(E.SAVE_KEY);
 const recipe=j.previewForge({method:'field',keep:'all'});
 assert.equal(db.get(E.SAVE_KEY),proofBefore,'no preview debit');
 const settled=recipe.ok?recipe.confirm(true):null;
 const after=get();
 if(recipe.ok){
   assert(settled.ok); assert(!recipe.confirm(true).ok); assert(!j.previewForge().ok);
   assert.equal(before.spiritStones-after.spiritStones,recipe.cost.stones);
   assert.equal((before.herbs[recipe.cost.material]??0)-(after.herbs[recipe.cost.material]??0),recipe.cost.units);
   assert.equal((after.relicLifetime?.smith?.n??0)-(before.relicLifetime?.smith?.n??0),1);
 }
 if(species==='relic_jiuxiao_armor')assert(!recipe.ok,'base has no armor smith recipe');
 if(!result.won||!combat?.achieved)assert(!recipe.ok);
 const stored=E.parseSave(db.get(E.SAVE_KEY));assert(stored);
 assert.deepEqual(stored.relicLifetime?.smith,after.relicLifetime?.smith);
 rows.push({species,strategy,floor:h.setup.floor,enemy:h.setup.enemy.name,originalsBefore:prior,
   firstOrigins:accepted.originalTransitions,tape:result.tape,won:result.won,ticks:result.ticks,
   rule:combat?.rule??null,achieved:!!combat?.achieved,evidence:combat?.observed??null,
   affordable:recipe.ok,blocked:recipe.ok?null:recipe.reason,cost:recipe.ok?recipe.cost:null,
   serial:stored.relicLifetime?.smith?.n??0,source:after.relicLifetime?.items.at(-1)?.source??null,
   balanceBefore:before.spiritStones,balanceAfter:after.spiritStones,inputSha256:hash(hydrate.bytes),
   savedSha256:hash(db.get(E.SAVE_KEY))});
 ctl.abort();
}
const projection={rows:rows.length,wins:rows.filter(x=>x.won).length,qualified:rows.filter(x=>x.achieved).length,
 smiths:rows.filter(x=>x.affordable).length,negative:rows.filter(x=>!x.achieved||!x.affordable).length};
assert.equal(rows.length,18);assert(projection.qualified>0&&projection.negative>0&&projection.smiths>0);
if(options.includes('--strict')){
 assert.deepEqual(new Set(rows.filter(x=>x.affordable).map(x=>x.species)),new Set(subjects.filter(s=>s!=='relic_jiuxiao_armor')),'all five native stocks have at least one accessible route');
 assert(rows.some(x=>x.species==='relic_earth_seal'&&x.strategy==='hold'&&x.achieved),'holding ground is actually feasible');
 assert(rows.some(x=>x.won&&!x.achieved),'a true victory may not meet the optional form');
}
function check(recorded,expected){
 assert.equal(recorded.length,expected.length,'case count');
 for(let i=0;i<expected.length;i++){
   const live=expected[i],old=recorded[i];
   assert.deepEqual(Object.keys(old).sort(),Object.keys(live).sort(),live.species+':fields');
   for(const key of Object.keys(live))assert.deepEqual(old[key],live[key],live.species+'/'+live.strategy+'.'+key);
 }
}
if(options.includes('--check')){
 const file=options[options.indexOf('--check')+1];assert(isAbsolute(file),'absolute rows.jsonl required');
 check((await readFile(file,'utf8')).trim().split('\n').map(x=>JSON.parse(x)),rows);
}
if(options.includes('--negative')){
 const bad=structuredClone(rows);const index=bad.findIndex(x=>x.affordable);
 assert(index>=0);bad[index].balanceAfter+=1;const x=bad[index];
 assert.throws(()=>check(bad,rows),e=>e.message.includes(x.species+'/'+x.strategy+'.balanceAfter'));
 projection.negativeControl=x.species+'/'+x.strategy+'.balanceAfter';
}
await mkdir(out,{recursive:false});await writeFile(join(out,'rows.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n');
await writeFile(join(out,'summary.json'),JSON.stringify(projection)+'\n');console.log(JSON.stringify(projection));
