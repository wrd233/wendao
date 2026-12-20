// Release controls for the actual skip checkpoint, secret hall, and atomic return.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {E as native,clock,get,mount,plan} from '../../V8-26B/research/fixture.mjs';
import {engine} from './runner.mjs';
const [checkpoint]=process.argv.slice(2);
assert(isAbsolute(checkpoint??''),'supply the frozen-base traditional-seed17 checkpoint-realm-10.json by absolute path');
const h=x=>createHash('sha256').update(x).digest('hex');
const proof=JSON.parse(await readFile(checkpoint,'utf8')),C=await engine();
assert.equal(proof.seed,17);assert.equal(proof.label,'realm-10');
const sha=h(proof.bytes);assert.equal(sha,'3a7c94d83974ab3b8f90ecdaf08ec088e8d125a2d560e01ed57677cd3a521280');
const past=C.parseSave(proof.bytes,proof.atMs);
assert(past);assert.equal(past.bestTowerWave,100);assert(!past.clearedSpecialFloors.includes(23));
const hall=s=>C.readRelicCatalog27(s).flatMap(({species,sources})=>sources.flatMap(r=>r.channel==='hall-advance'?
  [{species,state:r.state,rate:r.probability,gate:r.gate}]:[]));
const skipped=hall(past);assert.equal(skipped.length,11);assert(skipped.every(r=>r.state==='closed'&&r.rate===0));
function time(at){Date.now=()=>at;Math.random=C.seededRandom(17);}
function win(f){
  const p=get().beginInk(plan,f,'chosen');assert(p&&get().launchInk(p),'begin and launch '+f);
  const actual=native.runInkDuel(p);assert(actual.won,'actual victory '+f);
  return {staged:p,actual};
}
time(clock);
const fresh=C.createInitialState(clock,C.seededRandom(17)),pick=open=>Array.from({length:50},(_,i)=>i).find(i=>
  Boolean(C.towerHallTarget({...fresh,reincarnationCount:i},23))===open);
const near=i=>({...fresh,realmIndex:10,reincarnationCount:i,bestTowerWave:22,towerPeakWave:22,bodyTemperExp:2_000_000,
  daoUpgrades:{dao_sword_mult:12},unlockedSystems:C.REALMS[10].unlocksSystems});
const hitting=near(pick(true)),empty=near(pick(false)),opportunity=hall(hitting);
assert.deepEqual(opportunity,hall(empty));assert(opportunity.every(r=>r.state==='opportunity'&&r.rate===null));
const observed=[];
for(const [scenario,start]of [['hall-opens-with-lot',hitting],['hall-opens-without-lot',empty]]){
 time(clock);const d=mount(C.serializeSave(start,clock)),v=win(23);assert(get().settleInk(v.staged,v.actual));
 const replay=C.parseSave(d.raw(),clock),rows=hall(replay),issued=rows.filter(x=>x.state==='paid');
 assert(replay.clearedSpecialFloors.includes(23));assert.equal(issued.length,scenario==='hall-opens-with-lot'?1:0);
 const original=issued.length?C.readLifetime(replay).items.find(o=>o.id===issued[0].gate.objectId):null;
 if(issued.length)assert(original&&original.species===issued[0].species&&original.source.startsWith('tower:23:'));
 observed.push({scenario,save:h(d.raw()),ticks:v.actual.ticks,paid:issued.map(x=>x.species),source:original?.source??null,objectId:original?.id??null,
   deniedOtherLots:rows.filter(x=>x.state!=='paid').length});
}
const targets=['relic_thunder_box','relic_zhoutian_robe'],capacity=[];
for(const used of [511,510]){
 time(proof.atMs);const padded=JSON.parse(proof.bytes),book=padded.relicLifetime;
 while(book.items.length<used)book.items.push({...book.items[0],id:'catalog-pad-'+book.items.length,holder:null,phase:'absent',journal:undefined});
 const disk=mount(JSON.stringify(padded));
 const quotes=targets.map(species=>{const book=C.readRelicSources27(get(),species),dated=book.sources.find(x=>x.channel==='dated');
   assert(dated);assert.equal(dated.state,used===510?'recoverable':'closed');assert.equal(dated.gate.capacity.required,2);
   return {species,state:dated.state,rate:dated.probability,capacity:dated.gate.capacity};});
 const v=win(24),before=disk.raw(),accepted=get().settleInk(v.staged,v.actual);assert.equal(accepted,used===510);
 const after=disk.raw(),saved=C.parseSave(after,proof.atMs),rows=saved.relicLifetime.items;
 const credited=rows.filter(o=>targets.includes(o.species)&&o.source.startsWith('tower:24:')).map(o=>({species:o.species,id:o.id,source:o.source}));
 assert.equal(credited.length,used===510?2:0);if(!accepted)assert.equal(after,before);
 capacity.push({used,quotes,ticks:v.actual.ticks,accepted,credited,before:h(before),after:h(after)});
}
console.log(JSON.stringify({input:{sha256:sha,seed:17,realm:past.realmIndex,best:past.bestTowerWave},naturalSkipped:skipped,
  controlledBeforeBothLots:opportunity,observed,capacity},null,2));
