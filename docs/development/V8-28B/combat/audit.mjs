import assert from 'node:assert/strict';import {readFileSync,readdirSync,mkdtempSync,rmSync,cpSync,mkdirSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
import {E,engineHash,sources,read,put,hash,wood,get,mount,tape,plan,play,roster,item,families,held} from './engine.mjs';import {criteria,inputs} from './natural.mjs';import {strictSpec,strictLive} from './strict.mjs';import {historical} from './archive.mjs';
export const here=dirname(fileURLToPath(import.meta.url));
const sum=(xs,f)=>xs.reduce((n,r)=>n+Number(f(r)),0),w=(a,b)=>!a.won&&b.won;
export const view=(xs)=>({
 groups:xs.length,oldWins:sum(xs,x=>x.z[0].won),directWins:sum(xs,x=>x.z[1].won),shapeWins:sum(xs,x=>x.z[2].won),
 directRescue:sum(xs,x=>w(x.z[0],x.z[1])),directHarm:sum(xs,x=>w(x.z[1],x.z[0])),shapeRescue:sum(xs,x=>w(x.z[0],x.z[2])),
 oldOnly:sum(xs,x=>x.z[0].won&&!x.z[1].won&&!x.z[2].won),directOnly:sum(xs,x=>!x.z[0].won&&x.z[1].won&&!x.z[2].won),shapeOnly:sum(xs,x=>!x.z[0].won&&!x.z[1].won&&x.z[2].won),
 allLost:sum(xs,x=>x.z.slice(0,3).every(o=>!o.won)),directLosesToShaped:sum(xs,x=>w(x.z[1],x.z[2])),directSlowerWhenBothWin:sum(xs,x=>x.z[0].won&&x.z[1].won&&x.z[1].ticks>x.z[0].ticks),directLowerHpWhenBothWin:sum(xs,x=>x.z[0].won&&x.z[1].won&&x.z[1].hp<x.z[0].hp),facetFlips:sum(xs,x=>x.z[3]&&w(x.z[3],x.z[1])?1:0),facetTradeoff:sum(xs,x=>x.z[3]&&w(x.z[1],x.z[3])?1:0),
 markedArms:sum(xs,x=>!!x.z[1].fact),positiveNativeDebit:sum(xs,x=>(x.z[1].fact?.actual??0)>0),noNativeTrigger:sum(xs,x=>x.z[1].fact?.why==='no-proven-trigger'),
 observedStanceEffects:sum(xs,x=>x.z[1].fact?.stance?.length??0),failedTurns:xs.find(x=>!x.z[1].won&&x.z[0].won)?.floor??null,
});
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const parse=raw=>E.parseSave(raw,JSON.parse(raw).lastSavedAt);
export function attest(s){assert.equal(s.won,s.reason==='won','termination mismatch');assert(Number.isInteger(s.ticks)&&s.ticks>0&&s.ticks<=18000,'tick mismatch');assert(Number.isFinite(s.enemyHp)&&s.enemyHp>=0&&Number.isFinite(s.hp)&&s.hp>=0,'terminal HP invalid');assert(!s.won||s.enemyHp===0,'winning enemy HP mismatch');assert(s.reason!=='slain'||s.hp===0,'loss HP mismatch');assert(digest(s.result)&&digest(s.nativeTrace)&&digest(s.flights)&&digest(s.acceptedTape),'invalid native digest');if(s.fact){assert(s.fact.actual>=0&&s.fact.release>=0,'aspect attribution');assert(s.fact.first.every(v=>v[2]>0),'fake damaging hit')}}
export function validateRecord(row,context){
 const {stock,family}=context,mark=stock.found[family+'/'+row.facet];assert(mark,'unknown facet');assert.equal(row.id,mark.id,'wrong item UID');assert.equal(row.origin,mark.src,'wrong source');assert.equal(row.seed,mark.seed,'wrong world seed');assert.equal(row.world,mark.world,'wrong world key');assert.equal(row.species,'relic_'+family,'wrong species');assert.equal(row.tape,hash(tape(row.p,row.floor,row.rep)),'wrong input');assert(digest(row.roster),'invalid opponent');assert.equal(row.z.length,4);row.z.forEach(attest);assert.equal(row.z[1].fact?.id??null,row.facet?row.id:null,'unwitnessed original');assert.equal(row.z[3].fact,null);if(!row.facet)assert.equal(row.z[1].result,row.z[3].result,'plain counterfactual changed');return true;
}
export function replayGrid(out,row){
 const f=row.species.substring(6),fork=read(join(out,'fork',f+'-'+row.facet+'-'+row.growth+'.json.gz'));
 assert.equal(row.id,fork.id,'wrong item UID');assert.equal(row.origin,fork.src,'wrong source');assert.deepEqual(row.budget,fork.budget);
 const states=fork.raw.map(parse),inc=states[1],control=structuredClone(inc);const target=item(control,fork.id);
 assert(held(target)&&target.id===row.id&&target.source===fork.src);const manifest=control.relicLifetime.items.find(o=>o.id===fork.id);delete manifest.aspect27;
 for(const [arm,s] of [...states,control].entries()){
  const o=E.makeHordeSetup(s,plan(row.p),row.floor);assert.equal(roster(o),row.roster,'wrong opponent');assert.equal(hash(o),row.start[arm],'wrong opening');const who=arm===1||arm===3?row.id:wood;
  assert.deepEqual(play(o,tape(row.p,row.floor,row.rep),who).sample,row.z[arm],'native outcome differs');
 }return true;
}
const files=(dir,prefix='')=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]).sort();
const checkedFiles=out=>files(out).filter(p=>p.endsWith('.json')||p.endsWith('.gz')).filter(p=>!['summary.json','manifest.json'].includes(p)&&!p.startsWith('backup/'));
export function seal(out){put(join(out,'manifest.json'),Object.fromEntries(checkedFiles(out).map(p=>[p,hash(readFileSync(join(out,p)))])));}
export function audit(out,opts={}){
 const m=read(join(out,'manifest.json'));assert.deepEqual(Object.keys(m),checkedFiles(out),'missing or unexpected evidence');for(const [p,val] of Object.entries(m))assert.equal(hash(readFileSync(join(out,p))),val,'evidence file changed: '+p);
 const engines=read(join(out,'engine.json'));assert.equal(engines.id,engineHash,'current source closure differs');assert.deepEqual(engines.sources,sources,'source files differ');
 for(const p of Object.keys(m).filter(k=>/^input\/[0-9a-f]{64}\.json\.gz$/.test(k)))assert.equal(hash(JSON.stringify(read(join(out,p)))),p.slice(6,70),'original V21 byte hash differs');
 if(opts.replay!==false)historical(out,false);
 const stock=read(join(out,'stock.json'));assert.equal(Object.keys(stock.found).length,18);const ids=new Set();
 for(const w of stock.worlds){const f=read(join(out,w.path));assert.equal(hash(f.raw),w.bytes);assert.equal(hash(f.rows),w.trace);assert.equal(f.rows.length,31);assert.equal(E.readLifetime(parse(f.raw)).worldSeed27,w.world);ids.add(w.world);}
 assert.equal(ids.size,stock.worlds.length);const grid=[],boss=[],byFamily={},examples=[];
 for(const family of families){const a=read(join(out,'grid',family+'.json.gz')),b=read(join(out,'boss',family+'.json.gz'));
  for(const [kind,rows,n] of [['grid',a,352],['boss',b,96]]){assert.equal(rows.length,n,'missing rows');const keys=new Set();
   for(const row of rows){assert.equal(row.name,kind);assert(!keys.has([row.floor,row.growth,row.p].join('/')),'duplicate scenario');keys.add([row.floor,row.growth,row.p].join('/'));validateRecord(row,{stock,family});
    if(kind==='grid')assert(row.floor>=32&&row.floor<=75&&row.growth===0&&row.p>=0&&row.p<8);
    else assert([40,45,50,55,60,65].includes(row.floor)&&[0,3].includes(row.growth)&&row.facet===2&&row.p>=0&&row.p<8);}
  }
  grid.push(...a);boss.push(...b);byFamily[family]={grid:view(a),boss:view(b),facets:[0,1,2].map(f=>view(a.filter(x=>x.facet===f)))};
  const chosen=[b.find(x=>w(x.z[3],x.z[1])),a.find(x=>w(x.z[1],x.z[0])),a.find(x=>x.z.slice(0,3).every(s=>!s.won))].filter(Boolean);
  if(opts.replay!==false)for(const r of chosen)replayGrid(out,r);
  examples.push(...chosen.map(r=>({family,id:r.id,origin:r.origin,facet:r.facet,world:r.world,seed:r.seed,growth:r.growth,floor:r.floor,p:r.p,name:r.name,roster:r.roster,arms:r.z.map(z=>[z.reason,z.ticks,z.hp,z.enemyHp,z.fact?.actual??null,z.fact?.turned??null,z.fact?.ward??null])})));
 }
 const lock=read(join(out,'near-lock.json.gz')),near=files(join(out,'near')).filter(n=>n.endsWith('.json.gz')).flatMap(n=>read(join(out,'near',n))).sort((a,b)=>a.i-b.i);assert.equal(lock.source,engineHash);assert.equal(lock.criteria,hash(criteria));assert.equal(new Set(lock.probes.map(e=>e.key)).size,lock.probes.length,'duplicate probe');const chosen=lock.probes.filter(e=>e.eligible);
 assert.equal(chosen.length,lock.selected.length);assert.equal(near.length,lock.selected.length,'missing settlements');assert(near.length>=300,'fewer than 300 locked losses');
 for(const [i,r] of near.entries()){
  const l=lock.selected[i],p=chosen[i];assert(l.key===p.key&&l.key===r.key&&i===r.i,'wrong preregistered ordering');assert(l.ratio<=.30||l.remaining<=1);assert(l.damage>0&&l.reason!=='won','not genuine old loss');assert.equal(r.roster,l.roster,'wrong opponent');assert.equal(r.id,l.target.id,'wrong item UID');assert.equal(r.src,l.target.src,'wrong source');assert.equal(r.seed,l.seed,'wrong world seed');assert.equal(r.z[0].result,l.old,'different old outcome');assert.equal(r.z[0].opening,l.opening,'different old opening');
  assert.equal(r.z.length,3);for(const arm of r.z){attest(arm);assert(digest(arm.afterSave)&&arm.usedAfter===arm.usedBefore+1,'settled identity did not receive exactly one use');}
 }
 const strictL=read(join(out,'strict-lock.json.gz')),hpRows=read(join(out,'strict-settled.json.gz'));
 assert.equal(strictL.criteria,hash(strictSpec));assert.equal(strictL.source,engineHash);assert.equal(strictL.selected.length,hpRows.length);assert(hpRows.length>=300,'fewer than 300 real <=30% losing openings');
 assert.equal(new Set(strictL.selected.map(e=>e.geometry)).size,hpRows.length,'duplicate physical near-loss');
 for(const [i,r] of hpRows.entries()){
  const l=strictL.selected[i];assert.equal(i,r.i);assert.equal(l.key,r.key);assert(l.eligible&&l.hpNear&&l.novel&&l.ratio>0&&l.ratio<=.30&&l.enemyHp/l.maxHp===l.ratio&&l.reason!=='won','not an actual HP near-loss');
  assert.equal(l.tape,hash(l.submitted));assert.equal(l.roster,r.roster);assert.equal(l.old,r.z[0].result);assert.equal(l.native,r.z[0].nativeTrace);assert.equal(l.target.id,r.id);assert.equal(l.target.src,r.src);assert.equal(r.z.length,3);
  for(const arm of r.z){attest(arm);assert(arm.usedAfter===arm.usedBefore+1&&digest(arm.afterSave),'formal use must advance exactly once');}
 }
 if(opts.replay!==false)strictLive(out,[...new Set([0,hpRows.length-1,...families.map(f=>hpRows.find(r=>r.species==='relic_'+f&&r.z[1].won)?.i)].filter(x=>x!==undefined))]);
 const attribution=read(join(out,'strict-attribution.json.gz'));assert.equal(attribution.length,hpRows.length);
 for(const [i,e] of attribution.entries()){const r=hpRows[i];assert.equal(e.i,i);assert.equal(e.id,r.id);assert.equal(e.src,r.src);assert.equal(e.direct,r.z[1].result);assert.equal(e.roster,r.roster);attest(e.off);assert.equal(e.off.fact,null);
  if(!e.facet)assert.equal(e.off.result,r.z[1].result);assert.equal(e.oldPhysical.length,2);for(const z of e.oldPhysical){attest(z);assert(digest(z.confirmed));assert(z.spent.some(v=>v.change===-1),'unpaid shape arm');}
 }
 const r1=read(join(out,'r1-easy','near-lock.json.gz'));assert.equal(r1.probes.length,18000);assert.equal(r1.selected.length,0);assert(r1.probes.every(e=>e.reason==='won'),'misstated easy negative');
 const asc=files(join(out,'ascent')).map(n=>read(join(out,'ascent',n)));assert.equal(asc.length,48);let acceptedSteps=0;
 for(const branch of asc){let floor=branch.base.best;for(const step of branch.rows){assert.equal(step.floor,floor+1,'skipped floor');assert.equal(step.old,floor);assert.equal(step.roster.length,64);if(step.reason==='won')floor++;assert.equal(step.after,floor,'frontier appeared without win');acceptedSteps++;}assert.notEqual(branch.rows.at(-1).reason,'won');}
 const occupied=families.map(f=>read(join(out,'occupied',f+'.json.gz')));
 for(const sp of occupied){const initial=parse(sp.common);assert(item(initial,sp.heldOriginal.id).enhance>=5,'missing maintained incumbent');assert.equal(sp.paidUpkeep.length,5);assert(sp.paidUpkeep.every(t=>t.debit.changes.some(d=>d.change<0)),'unpaid incumbent');assert.equal(sp.rows.length,64);
  for(const r of sp.rows){assert.equal(r.displaced,sp.heldOriginal.id);assert.notEqual(r.id,r.displaced);assert.equal(new Set(r.z.map(z=>z.enemy)).size,1);r.z.forEach(attest);}
 }
 const intercept=Object.fromEntries(['water_mirror','silk_sword'].map(f=>[f,read(join(out,'intercepts',f+'.json.gz'))]));for(const [f,c] of Object.entries(intercept)){
  assert.equal(c.rows.length,162);assert(c.samples.length>0);for(const q of c.samples){assert(q.direct.fact.turned>0);assert.equal(q.ablateOnlyAspect.fact,null);assert(digest(q.end));}
 }
 const history=read(join(out,'history-replay.json.gz')),archives=read(join(out,'history.json.gz'));assert.equal(history.length,189);assert.equal(archives.population.length,96);assert.equal(new Set(archives.population.map(x=>x.world)).size,24);
 for(const [i,x] of history.entries()){const d=archives.hist[i];assert.equal(d.route,x.route);assert.equal(d.d.sourceId,x.source);assert.equal(d.d.before.digest,x.old);assert.equal(d.d.after.digest,x.direct);assert.equal(d.d.species,x.species);assert.equal(d.d.aspect,x.facet);}
 const late=[17,42,73].map(n=>read(join(out,'late',n+'.json.gz')));for(const rr of late)for(const s of rr.rows){assert.equal(new Set(s.z.map(z=>z.roster)).size,1);for(const arm of s.z){attest(arm.s);assert(digest(arm.settled));}}
 const cnt=(a,f)=>a.reduce((b,x)=>{const k=f(x);b[k]=(b[k]??0)+1;return b;},{});
 return {status:'measured',engine:engineHash,matrixRows:grid.length,bossRows:boss.length,physicalBirths:stock.worlds.length,frontierSettlements:stock.worlds.length*31,frontierKinds:18,
 grid:view(grid),boss:view(boss),byFamily,examples,physicalB:Object.fromEntries(families.map(f=>[f,cnt([...grid,...boss].filter(r=>r.species==='relic_'+f).flatMap(r=>r.z[1].fact?.stance??[]),event=>event[2])])),targetedIntercepts:Object.fromEntries(Object.entries(intercept).map(([f,c])=>[f,{trials:c.rows.length,withActualIntercept:c.rows.filter(r=>r.fact.turned>0).length,confirmedStore:c.samples.length,missing:sum(c.rows,r=>r.fact.turned===0)}])),occupied:{groups:occupied.length*64,byFamily:Object.fromEntries(occupied.map(x=>[x.family,view(x.rows)]))},
 easyNegative:{probeCount:r1.probes.length,allOldWins:true},frontierGeneration:{worlds:new Set(asc.map(a=>a.seed)).size,paths:asc.length,acceptedSteps},
 strictNear:{...view(hpRows),facetDelta:{marked:sum(hpRows,r=>!!r.facet),onlyFacetRescues:sum(hpRows,(r)=>r.z[1].won&&!attribution[r.i].off.won),facetLost:sum(hpRows,r=>!r.z[1].won&&attribution[r.i].off.won)},alternativeOldSword:{groups:attribution.length,settlements:attribution.length*2,paidOneGrassEach:true,physicalWins:[0,1].map(j=>sum(attribution,r=>r.oldPhysical[j].won))},parameters:strictSpec,eligible:hpRows.length,formalSettlements:hpRows.length*3,probes:strictL.probes.length,sourceWorlds:new Set(strictL.selected.map(x=>x.world)).size,duplicatePhysicsExcluded:strictL.repeatedPhysics,floorCounts:cnt(hpRows,x=>x.floor),quantiles:[0,.1,.5,.9,1].map(q=>strictL.selected.map(x=>x.ratio).sort((a,b)=>a-b)[Math.round(q*(hpRows.length-1))]),byFamily:Object.fromEntries(families.map(f=>[f,view(hpRows.filter(r=>r.species==='relic_'+f))]))},
 bossPressureNotHpNear:{...view(near),eligible:near.length,formalSettlements:near.length*3,probes:lock.probes.length,oldWon:lock.probes.filter(x=>x.reason==='won').length,oldLost:lock.probes.filter(x=>x.reason!=='won').length,sourceWorlds:new Set(near.map(x=>x.world)).size,sourceAnchors:new Set(lock.selected.map(x=>x.sha)).size,byFamily:Object.fromEntries(families.map(f=>[f,view(near.filter(r=>r.species==='relic_'+f))])),cadences:cnt(lock.selected,x=>x.p+'/'+x.rep),selectedFloors:cnt(near,x=>x.floor),selectedOnlyNoPopulationRate:true},
 historic:{offers:archives.hist.length,unchangedAlreadyWon:sum(history,r=>r.oldWon),directWon:sum(history,r=>r.newWon),fasterOrBetter:sum(history,r=>r.good),rescued:sum(history,r=>!r.oldWon&&r.newWon),untried:archives.suppression,actualFamilies:cnt(history,r=>r.species+'/'+r.facet),ordinaryPopulation:cnt(archives.population.flatMap(x=>x.drops),d=>d[0]+'/'+d[1]),distinctWorlds:new Set(archives.population.map(x=>x.world)).size},
 late:{groups:sum(late,x=>x.rows.length),formal:sum(late,x=>x.rows.length*3),seeds:late.map(x=>[x.seed,x.realm,x.requested,x.selected,x.rows.length]),summary:view(late.flatMap(x=>x.rows).map(r=>({...r,z:r.z.map(a=>a.s)})))},checksummedEvidence:Object.keys(m).length};
}
export function negative(out){
 const stock=read(join(out,'stock.json')),family='silk_sword',specimen=read(join(out,'boss',family+'.json.gz'))[0];
 const cases=[['uid','wrong item UID',x=>x.id+='-sibling'],['source','wrong source',x=>x.origin='smith:field:99'],['seed','wrong world seed',x=>x.seed++],['opponent','wrong opponent',x=>x.roster='a'.repeat(64)],['termination','termination mismatch',x=>x.z[0].won=!x.z[0].won],['inputs','wrong input',x=>x.tape='b'.repeat(64)]];
 const root=mkdtempSync(join(tmpdir(),'v828b-combat-negative-')),caught=[];try{
  for(const [name,msg,mutate] of cases){const p=join(root,name+'.json.gz');put(p,specimen);const row=read(p);mutate(row);put(p,row);assert.throws(()=>{const bad=read(p);validateRecord(bad,{stock,family});replayGrid(out,bad);},new RegExp(msg));caught.push([name,msg]);}
 }finally{rmSync(root,{recursive:true,force:true})}return caught;
}
