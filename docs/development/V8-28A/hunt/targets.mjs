/** Semantic reachability, not visual end-to-end: dereference every current source or refusal
 * through the public adapter, then ask the unmodified World Store to perform the named scene hop. */
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {E,get,reload,seedSave,clock} from './native.mjs';
const allSubjects=[...Object.keys(E.ore),...new Set(Object.values(E.ore))],summaries=[];
const saved=(s)=>E.serializeSave(s,clock);
const base=E.createInitialState(clock,E.seededRandom(1));
for(const [scenario,bytes] of [
 ['pure-first-life',saved(base)],
 ['advanced-history-with-missing-entry-flags',saved({...base,realmIndex:10,bestTowerWave:31,towerPeakWave:31})],
 ['funded-known-recipes-and-open-scenes',seedSave(1,10,31,{
    unlockedSystems:['meridian','combat','gear','arena','cave','clones','market','codex','sect','school','alchemy','refining','laws','prestige','talents'],
    historicalRelics:Object.keys(E.ore),herbs:Object.fromEntries(Object.values(E.ore).map(i=>[i,4]))})],
]){
 reload(bytes);const results=[],initial=get(),subjects=[...allSubjects,...E.readLifetime(initial).items.filter(o=>o.phase==='body').map(o=>o.id)];
 for(const subject of subjects){
  const book=E.readHuntRoutes28(get(),subject);assert(book.rows.length>0,subject);
  assert.equal(new Set(book.rows.map(r=>r.id)).size,book.rows.length);
  for(const row of book.rows){
   if(row.actions[0].kind==='track')continue; // separately replayed and accepted in field-proof
   const a=row.actions[0],inv=JSON.stringify([get().herbs,get().relicLifetime,get().spiritStones,get().towerInk]),before=get();
   const handoff=await E.actHuntRoute28(E.host,row.id,a.id);
   assert.equal(handoff.ok,a.enabled,'act must match read '+row.id);assert(Object.is(before,get()),'navigation only');
   const t=handoff.target??null;
   if(handoff.ok){assert(t||handoff.guide,'empty navigation');if(t&&!t.startsWith('shell:')){
    assert(get().unlockedSystems.includes(t),'unreachable '+row.id+' -> '+t);get().setActiveTab(t);assert.equal(get().activeTab,t);
   }}else assert(handoff.reason&&handoff.reason===a.reason,'refusal reason');
   assert.equal(JSON.stringify([get().herbs,get().relicLifetime,get().spiritStones,get().towerInk]),inv,'no-grant-on-navigation');
   results.push([subject,row.facts.source,handoff.ok,t,handoff.reason??null]);
  }
 }
 const kinds=rs=>Object.fromEntries([...new Set(rs)].sort().map(k=>[k,rs.filter(x=>x===k).length]));
 summaries.push({scenario,subjects:subjects.length,answers:results.length,navigable:results.filter(x=>x[2]).length,
  gaps:kinds(results.filter(x=>!x[2]).map(x=>x[4])),to:kinds(results.filter(x=>x[2]).map(x=>x[3]??'sheet')),economyMutations:0});
}
console.log(JSON.stringify(summaries));if(process.argv[2]==='--check'){
 const ref=process.argv[3]??new URL('./observed/targets.json',import.meta.url);
 assert.deepEqual(summaries,JSON.parse(await readFile(ref,'utf8')),'native route reachability changed');
}else if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(summaries,null,2)+'\n');
