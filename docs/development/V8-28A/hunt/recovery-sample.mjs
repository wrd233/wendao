// Controlled comparison: fixed late-game gates and four omitted awards, but 64 freshly generated worlds,
// a genuine battle witness and all four recoveries are issued by the unmodified production Store. No player saves.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {engine} from '../../V8-22B/combat/api.mjs';
const E=await engine("export {useWorldStore as host} from './src/store/worldStore';export {SAVE_KEY} from './src/engine/saveEngine';export {saveSession} from './src/store/saveSession';export {worldSeed27} from './src/engine/treasures27/aspect';export {readRecovery27} from './src/engine/battleRewards/recovery27'");
const time=1798471800000, plan={form:'sword',stance:'A',auto:true}, floors=[23,26,29,31], names=['relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'];
Date.now=()=>time;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const get=E.host.getState, all=[];
for(let seed=1;seed<=64;seed++){
 Math.random=E.seededRandom(seed);const fresh=E.createInitialState(time,E.seededRandom(seed));
 const disk=new Map([[E.SAVE_KEY,E.serializeSave({...fresh,realmIndex:10,bestTowerWave:31,towerPeakWave:31,unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat'])]},time)]]);
 globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};globalThis.window={localStorage};
 const state=E.saveSession.load();assert.equal(state.saveStatus,'ready');E.host.setState({...state.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false});
 function fight(f){const setup=get().beginInk(plan,f);assert(setup&&get().launchInk(setup));const r=E.runInkDuel(setup);assert(r.won&&get().settleInk(setup,r));return r;}
 assert(fight(1).won);
 const key=E.worldSeed27(get()),terrain=fresh.caveLeylines.slice(0,3).map(p=>[p.row,p.col,p.kind]);
 const receipts=[];
 for(const [i,k] of names.entries()){
  const f=floors[i];assert.equal(E.readRecovery27(get(),f,k).status,'recoverable');
  const {ticks}=fight(f),o=get().relicLifetime.items.find(x=>x.species===k&&x.phase==='body');
  assert(o?.source.includes(':recover27-'+k+':'));const stored=E.parseSave(disk.get(E.SAVE_KEY),time);
  assert.equal(stored.relicLifetime.items.find(x=>x.id===o.id).source,o.source);
  receipts.push({f,species:k,id:o.id,source:o.source,aspect:o.aspect27??0,ticks});
 }
 all.push({seed,key,terrain,receipts,outcomeFingerprint:digest(receipts.map(r=>[r.f,r.aspect,r.ticks]))});
}
const ps=all.flatMap(x=>x.receipts.map(r=>r.aspect));
const summary={worlds:64,distinctTerrain:new Set(all.map(x=>JSON.stringify(x.terrain))).size,distinctWorldKeys:new Set(all.map(x=>x.key)).size,
 distinctOutcomeTraces:new Set(all.map(x=>x.outcomeFingerprint)).size,receipts:ps.length,aspects:[0,1,2].map(k=>ps.filter(x=>x===k).length),
 allPlain:all.filter(x=>x.receipts.every(r=>!r.aspect)).length,receiptHash:digest(all)};
assert.equal(summary.distinctWorldKeys,64);
console.log(JSON.stringify(summary));if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({scope:'controlled-four-attested-recoveries',summary,worlds:all})+'\n');
