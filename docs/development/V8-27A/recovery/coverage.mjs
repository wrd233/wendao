// Paid originals, multi-award admission, active/idle crossing and upper worlds.
// Read the engine and official Store; never give a projected item and count it as an earned one.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,isAbsolute,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {E,get,mount,plan,clock} from '../../V8-26B/research/fixture.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
const rights=await engine("export * from './src/engine/battleRewards/recovery27';export * from './src/engine/battleRewards/tower';export {resumeCultivation} from './src/engine/saveEngine'")
const [route,out]=process.argv.slice(2);assert(isAbsolute(route)&&isAbsolute(out)&&!out.startsWith(resolve('.')+'/'));await mkdir(out,{recursive:false})
const root=async key=>JSON.parse(await readFile(join(route,'checkpoint-'+key+'.json'),'utf8')).bytes, raw=await root('realm-10')
const h=s=>createHash('sha256').update(s).digest('hex'),logs=[]
let now=JSON.parse(raw).lastSavedAt;Date.now=()=>now;Math.random=E.seededRandom(17)
const originals=()=>E.readLifetime(get()).items, own=()=>originals().filter(o=>o.phase==='body'&&o.holder==='self')
const count=(id)=>own().filter(o=>o.species===id).length
const save=async(name,bytes)=>{await writeFile(join(out,name),bytes,{flag:'wx'});return {path:name,sha256:h(bytes)}}
function fight(f,style=plan,tape=[]){
 const setup=get().beginInk(style,f,'chosen');assert(setup&&get().launchInk(setup),'open '+f);
 const r=E.runInkDuel(setup,tape),accepted=get().settleInk(setup,r);return {r,accepted,fingerprint:setup.fingerprint}
}
const all=Object.values(E.RELIC_MAP).filter(x=>rights.towerRelicFloor(x.id)), floors=[...new Set(all.map(x=>rights.towerRelicFloor(x.id)))].sort((a,b)=>a-b)
const sourceRows=[]
for(const floor of floors.filter(x=>x<=100)){
 const disk=mount(raw), ids=all.filter(x=>rights.towerRelicFloor(x.id)===floor).map(x=>x.id)
 const before=new Map(own().map(o=>[o.id,o.source])),st=Object.fromEntries(ids.map(id=>[id,rights.readRecovery27(get(),floor,id).status]))
 const {r,accepted,fingerprint}=fight(floor);assert(accepted)
 const additions=own().filter(o=>!before.has(o.id)).map(o=>({species:o.species,id:o.id,source:o.source}))
 const expected=ids.filter(id=>st[id]==='recoverable'&&floor>=6&&r.won)
 assert.deepEqual(additions.filter(o=>o.source.includes(':recover27-')).map(o=>o.species).sort(),expected.toSorted())
 const replayed=mount(disk.raw());assert.equal(h(replayed.raw()),h(disk.raw()));const again=fight(floor);assert(again.accepted)
 assert.deepEqual(own().map(o=>[o.id,o.source]),[...before,...additions.map(o=>[o.id,o.source])])
 const snapshot=await save('floor-'+floor+'-after.json',disk.raw());
 await save('floor-'+floor+'-replay.json',JSON.stringify({floor,plan,result:r,opening:fingerprint,input:h(raw)}));
 sourceRows.push({floor,st,accepted,reason:r.reason,ticks:r.ticks,fingerprint,additions,duplicate:0,snapshot})
}
// Frozen per-species expectations for this exact natural fixture; an implementation that
// incorrectly reports all rows paid cannot validate itself by agreeing with its own ledger.
const expected=JSON.parse(await readFile(new URL('./seed17-expected.json',import.meta.url),'utf8'));
assert.deepEqual(Object.fromEntries(sourceRows.map(x=>[x.floor,x.additions.map(o=>o.species)])),expected,
 'seed17 per-floor original identity mismatch')
assert(sourceRows.some(x=>x.additions.length>=2),'no real double-source admission')
logs.push({id:'all-mortal',sourceRows})
// On a shared floor, BOTH independently owned bodies must fit. Rejecting a second item must not publish the first.
for(const size of [510,511]){
 const x=JSON.parse(raw),b=x.relicLifetime
 while(b.items.length<size)b.items.push({...b.items[0],id:'pad-'+b.items.length,holder:null,phase:'absent',journal:undefined})
 const input=JSON.stringify(x);assert(E.parseSave(input));const d=mount(input),capacity=rights.readHuntCapacity27(get(),24);
 assert.deepEqual(capacity,{used:size,required:2,free:512-size,reserved:0,canAccept:size===510});const s=get().beginInk(plan,24);assert(s&&get().launchInk(s))
 const before=d.raw(),r=E.runInkDuel(s);assert(r.won);const ok=get().settleInk(s,r);assert.equal(ok,size===510)
 assert.equal(get().relicLifetime.items.length,size===510?512:511)
 if(!ok)assert.equal(d.raw(),before)
 logs.push({id:'multi-capacity-'+size,capacity,ok,items:get().relicLifetime.items.length,after:h(d.raw())})
}
// A controlled host starts new at zero. All 22 preceding wins are real, never dial a late character's best floor down.
now=clock;
const opening=E.createInitialState(clock,E.seededRandom(17)),d=mount(E.serializeSave({...opening,realmIndex:6,
 unlockedSystems:[...new Set([...opening.unlockedSystems,'combat'])]},clock))
for(let f=1;f<=22;f++){const v=fight(f);assert(v.accepted&&v.r.won)}
if(!get().towerAuto.enabled)get().toggleTowerAuto();get().saveNow();const pre=d.raw();assert.equal(get().bestTowerWave,22)
// The visible capacity reservation must not identify the deterministic prize of a still-closed hall.
const publicQuote=rights.readHuntCapacity27(get(),23),seen=new Set(),opaque=[];
for(let i=0;i<128&&seen.size<2;i++){
 const control={...get(),reincarnationCount:i},hidden=!!rights.towerHallTarget(control,23);
 if(seen.has(hidden))continue;seen.add(hidden);
 const quote=rights.readHuntCapacity27(control,23);assert.deepEqual(quote,publicQuote);assert.equal(quote.reserved,1)
 opaque.push({life:i,hiddenExistsForAuditOnly:hidden,publicQuote:quote});
}
assert.equal(seen.size,2);logs.push({id:'unopened-hall-same-reservation',opaque});
for(const mode of ['frontier','active','offline-whole','offline-segments']){
 now=JSON.parse(pre).lastSavedAt;const disk=mount(pre)
 if(mode==='frontier'){assert(fight(23).r.won)}else if(mode==='active'){for(let t=0;t<120&&get().bestTowerWave<23;t++){now+=1e3;get().tick(1)}get().saveNow()}
 else {
   const slices=mode==='offline-whole'?[600]:[300,300];let bytes=pre
   for(const s of slices){const at=JSON.parse(bytes).lastSavedAt;const z=rights.resumeCultivation(E.parseSave(bytes),at+s*1000);bytes=E.serializeSave(z,at+s*1000);now=at+s*1000;mount(bytes)}
 }
 assert(get().bestTowerWave>=23,mode+' failed to cross')
 const before=count('relic_venom_gourd');assert.equal(before,mode==='frontier'?1:0)
 const v=fight(23);assert(v.r.won&&v.accepted);assert.equal(count('relic_venom_gourd'),1)
 const o=own().find(q=>q.species==='relic_venom_gourd');logs.push({id:mode,before,after:1,source:o.source,ticks:v.r.ticks,frontier:get().bestTowerWave})
}
// From the actual 26B ascension checkpoint: if rank gates lock some stages, say so instead of moving them.
const upper=await root('ascension');now=JSON.parse(upper).lastSavedAt;mount(upper);const upperRows=[]
for(const f of [101,102,103,104]){const v=fight(f);upperRows.push({floor:f,reason:v.r.reason,ticks:v.r.ticks,accepted:v.accepted});if(!v.r.won)break}
if(get().bestTowerWave===104){
 if(!get().towerAuto.enabled)get().toggleTowerAuto()
 for(let i=0;i<240&&get().bestTowerWave<105;i++){now+=1000;get().tick(1)}
 const f=105,id='relic_taichu_edge',was=rights.readRecovery27(get(),f,id).status
 const v=fight(f);assert(v.accepted);upperRows.push({floor:f,was,reason:v.r.reason,items:own().filter(o=>o.species===id).map(o=>[o.id,o.source])})
 if(v.r.won&&(was==='recoverable'||was==='frontier'))assert.equal(count(id),1)
}
logs.push({id:'natural-upper',upperRows,source:await save('upper-before.json',upper),max:get().bestTowerWave})
await writeFile(join(out,'result.json'),JSON.stringify({start:h(raw),logs},null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({mortal:sourceRows.length,first:sourceRows.flatMap(o=>o.additions).length,proofs:logs.map(o=>o.id),upper:upperRows}))
