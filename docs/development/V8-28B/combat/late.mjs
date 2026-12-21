/** Additional actual growth states, NOT a random new find or independent 30-day cohort. */
import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {readFileSync,existsSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {pathToFileURL} from 'node:url';
import {E,read,put,hash,item,held,families,wood,get,mount,plan,play,tape,roster} from './engine.mjs';import {arms} from './stock.mjs';
export function late(out,external=null){
 let all=[];for(const seed of [17,42,73]){
  const p=join(out,'late-input',seed+'.v21.json.gz');if(!existsSync(p)){assert(external,'supply economic --full output from the same candidate');const bytes=gunzipSync(readFileSync(join(external,seed+'-old','day-7.v21.json.gz'))).toString();put(p,bytes);}
  const bytes=gunzipSync(readFileSync(p)).toString();
  const base=join(out,'late-input',seed+'-origin.json.gz');
  if(external){const ev=read(join(external,seed+'-old','events.json.gz')),stamp=ev.snapshots.find(s=>s.label==='day-7');assert.equal(stamp.sha,hash(bytes),'day-seven archive hash/final economic run mismatch');put(base,{version:ev.version,world:ev.key,seed:ev.seed,policy:ev.policy,sha:stamp.sha,days:ev.days,drops:ev.drops.filter(d=>d.at<=7*86400000)});}
  assert.equal(read(base).sha,hash(bytes),'same live economy provenance required');
  let disk=mount(bytes,seed),s=get(),b=E.readLifetime(s);assert(b.contract===wood&&held(item(s,wood)));const floor=s.bestTowerWave+1,possible=E.openInkFloor(s,floor),selected=possible?floor:s.bestTowerWave;
  const excluded=[];const eligible=b.items.filter(o=>{if(!families.includes(o.species.replace('relic_','')))return false;const q=E.readTreasureChoices27(s,{sourceId:o.id,keeperId:wood}).equip;
   if(!held(o)||!o.source.startsWith('tower:')||!q.ok||!q.action){excluded.push({id:o.id,src:o.source,why:!held(o)?'not-held':!o.source.startsWith('tower:')?'unknown-or-not-tower':(q.reason??'no-seat-change')});return false;}return true;
  });let rows=[];const source=read(base);
  for(const o of eligible)assert(source.drops.some(d=>d.id===o.id&&d.species===o.species&&d.source===o.source&&d.aspect===(o.aspect27??0)),'object did not arrive under that UID/source in the live history');
  for(const o of eligible){const f=arms(bytes,o.id,seed);assert.deepEqual(f.budget,[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0]);for(let p=0;p<8;p++){
   const z=[];for(let i=0;i<3;i++){disk=mount(f.raw[i],seed);assert(E.openInkFloor(get(),selected));
    const pre=get(),q=get().beginInk(plan(p),selected,'chosen');assert(q&&get().launchInk(q));const {final,sample}=play(q,tape(p,selected,0),i===1?o.id:wood);
    assert(get().settleInk(q,final));assert(!get().settleInk(q,final));z.push({s:sample,roster:roster(q),opening:hash(q),settled:hash(disk())});}
   assert.equal(new Set(z.map(o=>o.roster)).size,1);rows.push({floor:selected,p,id:o.id,src:o.source,facet:o.aspect27??0,species:o.species,z});}}
  const ctx={seed,anchor:hash(bytes),world:b.worldSeed27,realm:s.realmIndex,peak:s.bestTowerWave,requested:floor,selected,refusal:possible?null:'world-limit-or-locked',excluded,rows};put(join(out,'late',seed+'.json.gz'),ctx);all.push([seed,eligible.length,rows.length]);
 }console.log('realistic day-seven extra',all);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)late(resolve(process.argv[2]),process.argv[3]?resolve(process.argv[3]):null);
