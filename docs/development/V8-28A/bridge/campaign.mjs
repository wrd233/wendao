import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {archivedOpening} from './legacy.mjs'
import {E,R,clock,plan,get,mount,table,hash,pretty,held,getOwned,load,opened,native,readTime,reset,setTime,newFrontier} from './model.mjs'
const kinds=new Set(['frontier','recovery','repeat','legacy-held','legacy-unknown'])
const wrong=(a,b,m)=>assert.deepEqual(a,b,m)
export async function produce(root){
 const files=new Map(),cases=[],journeys=[],negatives=[],near=[],oldRows=[],discarded=[]
 const keep=(path,raw)=>{assert(!files.has(path),'duplicate file '+path);files.set(path,raw);return path}
 const write=(path,obj)=>keep(path,pretty(obj))
 const add=(id,kind,species,floor,raw,history)=>{
  assert(kinds.has(kind));const p=E.parseSave(raw,JSON.parse(raw).lastSavedAt);assert(p);const o=getOwned(p,species)
  const save=keep('states/'+id+'.v21.json',raw)
  cases.push({id,kind,species,floor,objectId:o.id,source:o.source,save,sha256:hash(raw)})
  const keeper=E.readLifetime(p).slots.weapon
  const arms=keeper&&R.readTreasureChoices27(p,{sourceId:o.id,keeperId:keeper})
  journeys.push({id,...history,observations:arms?Object.fromEntries(Object.entries(arms).map(([k,v])=>[k,v.ok?
     {ok:true,sourceId:v.sourceId,keeperId:v.keeperId,price:v.price,sourceEvidence:v.sourceEvidence}: {ok:false,reason:v.reason}])):null})
  return o
 }
 const repeat=(id,species,sourceFloor,raw,fightFloor=sourceFloor)=>{
  const d=load(raw),before=getOwned(get(),species),pre=d.raw(),q=opened(fightFloor),result=E.runInkDuel(q)
  assert(result.won&&get().settleInk(q,result),'repeat not physically won')
  const firstPaid=d.raw();assert.equal(get().settleInk(q,result),false);assert.equal(d.raw(),firstPaid,'ticket paid twice')
  const b=getOwned(get(),species);wrong([b.id,b.source,b.aspect27??0,b.innate],[before.id,before.source,before.aspect27??0,before.innate],id+' identity after reload/rematch')
  add(id,'repeat',species,sourceFloor,firstPaid,{reusedUid:true,pre:hash(pre),fightAt: fightFloor,won:true,ticks:result.ticks,fingerprint:q.fingerprint,refusedSameTicket:true})
 }
 // All 31 contiguous frontier victories start from the unedited native initial state.
 // Turn the background tower off for this route so it cannot cross an opportunity between fights.
 const path=newFrontier();write('journeys/frontier.json',path.turns)
 for(const [f,sp] of table){
  const input=path.byFloor.get(f);assert(!held(E.parseSave(input.before),sp).length)
  add('frontier-'+f,'frontier',sp,f,input.after,{path:'new-17-31-foreground',initial:'unmodified-new-save',pre:hash(input.before),fight:path.turns[f-1]})
 }
 // A real fork before F4: let the online patrol cross it, then consciously fight the fifth king.
 const pre=path.byFloor.get(4).before,d=load(pre)
 if(!get().towerAuto.enabled)get().toggleTowerAuto()
 let waited=0
 for(;waited<900&&get().bestTowerWave<4;waited++){setTime(readTime()+1000);get().tick(1)}
 assert.equal(get().bestTowerWave,4);get().saveNow();const noSilk=d.raw()
 assert.equal(held(get(),table[0][1]).length,0);assert(R.eligibleMissedFourth(get()))
 const s5=native(5,{tape:[{tick:1,input:{type:'q'}}]});const silk=getOwned(get(),table[0][1]);assert(silk.source.includes('tower:5:missed-fourth:'))
 const silkRaw=d.raw();add('recovery-silk','recovery',table[0][1],5,silkRaw,{path:'live-patrol-over-fourth',nominalFloor:4,pre:hash(noSilk),waitedSeconds:waited,fight:s5,alsoReceived:held(get(),table[1][1]).map(o=>o.source)})
 repeat('repeat-silk',table[0][1],5,silkRaw)
 // A genuine, shipped multi-life regression journey, not a hand-set flag. This life had
 // no paid iron, but the first life's absent namesake is deliberately left in the history.
 const oldIron=readFileSync(join(root,'docs/development/V8-25A/lives/law-stall-seed17.v21.json'),'utf8')
 assert.equal(hash(oldIron),'2236404476c7dd585c4c9204e418f61a1d8d59c73193282725e47b5aba380909')
 const i=load(oldIron);assert(!held(get(),table[1][1]).length);assert.equal(R.readRecovery27(get(),5,table[1][1]).status,'recoverable')
 const absentOld=E.readLifetime(get()).items.find(x=>x.species===table[1][1]&&x.phase==='absent')
 assert(absentOld);const i5=native(5,{tape:[{tick:1,input:{type:'q'}}]});const ironRaw=i.raw()
 const iron=add('recovery-iron','recovery',table[1][1],5,ironRaw,{path:'later-life-first-personal-king',nominalFloor:5,pre:hash(oldIron),priorAbsentUid:absentOld.id,fight:i5})
 assert(iron.id!==absentOld.id&&iron.source.includes(':king:'))
 repeat('repeat-iron',table[1][1],5,ironRaw)
 // Frozen, naturally reached golden-core archive: all four target originals are truly missing.
 const wrapper=JSON.parse(gunzipSync(readFileSync(join(root,'docs/development/V8-27A/arena/seed17-golden-core.json.gz'))))
 const anchor=wrapper.bytes;assert.equal(hash(anchor),'7875b18005520eae2f58f2e62adcd684bc1d98802d3ba60d25b62d2500a5b0cf')
 for(const [f,sp] of table.slice(2)){
  const bank=load(anchor),before=get();assert.equal(held(before,sp).length,0)
  assert.equal(R.readRecovery27(before,f,sp).status,'recoverable')
  const row=native(f),saved=bank.raw(),o=add('recovery-'+f,'recovery',sp,f,saved,{path:'old-earned-54-revisit',pre:hash(anchor),fight:row})
  assert(o.source.includes(':recover27-'+sp+':'));assert.equal(get().bestTowerWave,before.bestTowerWave)
  repeat('repeat-'+f,sp,f,saved)
 }
 // These are DIFFERENT historical records: a proved old owned UID; and a genuinely
 // old writer that never knew a UID. Same species ≠ licence to invent a tower floor.
 load(anchor);add('legacy-held','legacy-held',table[0][1],4,anchor,{writer:'shipped-v27a-seed17',originProven:true})
 const historic=await archivedOpening(root,clock);assert.equal(hash(historic.raw),'bf1c59a4d06e32c8d3e6b56215ed4e1984403e079ff3b016ecfd5a8a6fa0b64b')
 const unknown=add('legacy-unknown','legacy-unknown',table[0][1],0,historic.raw,{writer:historic.oldRev,originProven:false,recorded:historic.turns})
 assert.equal(unknown.source,'unknown');oldRows.push({held:hash(anchor),unknown:hash(historic.raw),writerTree:historic.tree})
 // A distinct, intermediate V21 really retained only a year+floor note. It must
 // neither be called unknown nor promoted to a signed original transaction.
 const partial=await archivedOpening(root,clock,'partial')
 assert.equal(hash(partial.raw),'761c603e08bc20d5618f1578f5be9c2573a3047954adb904fd23247df4c8a488')
 const p=getOwned(E.parseSave(partial.raw,clock),table[0][1]);assert.equal(p.source,'tower:4:year:1')
 keep('controls/legacy-partial-year.v21.json',partial.raw);oldRows.push({partial:hash(partial.raw),source:p.source,writerTree:partial.tree})
 // Create a legitimate, independently held same-species original with the native paid smith.
 // The owner of a later forged body cannot silently credit it as the historical first find.
 {
  const bank=load(anchor),a=get(),sp=table[0][1],original=getOwned(a,sp)
  const cmd={type:'growth',action:{kind:'smith',species:sp,method:'plain',keep:'all'}}
  const quote=E.previewOriginalAction23(cmd);assert(quote.ok)
  const accepted=E.commitOriginalAction23(quote.ticket,{deliberate:true});assert(accepted.ok)
  const twin=held(get(),sp).find(x=>x.id!==original.id);assert(twin&&twin.source!==original.source)
  assert.equal(a.spiritStones-get().spiritStones,12)
  const file=keep('controls/paid-namesake.v21.json',bank.raw())
  write('controls/paid-namesake.json',{file,species:sp,frontierUid:original.id,forgedUid:twin.id,frontier:original.source,forged:twin.source,price:{stones:12,material:'corrosive_vine',units:a.herbs.corrosive_vine-get().herbs.corrosive_vine},sha256:hash(bank.raw())})
 }
 // Four ways to miss the F23 opportunity vs the native, six-family actual award files.
 // Clock slices are capped and real. Do NOT equate online/offline crossing with a victory or item gain.
 for(const method of ['active-patrol','offline-single','offline-segments','left-after-launch']){
  const raw=path.byFloor.get(23).before;let bank=load(raw)
  assert.equal(get().bestTowerWave,22);assert(!held(get(),table[2][1]).length)
  const numberOfItems=E.readLifetime(get()).items.length;const started=readTime()
  if(method==='left-after-launch'){
   const issued=opened(23),won=E.runInkDuel(issued);assert(won.won);get().leaveInk(issued)
   assert.equal(get().settleInk(issued,won),false)
  } else {
   if(!get().towerAuto.enabled)get().toggleTowerAuto()
   if(method==='active-patrol')for(let i=0;i<3600&&get().bestTowerWave<23;i++){setTime(readTime()+1000);get().tick(1)}
   else {
    get().saveNow()
    for(const seconds of method==='offline-single'?[600]:[300,300]){
     const start=JSON.parse(bank.raw()).lastSavedAt
     const end=start+seconds*1000;setTime(end)
     const after=R.resumeCultivation(E.parseSave(bank.raw(),start),end);bank=mount(E.serializeSave(after,end))
    }
   }
   assert(get().bestTowerWave>=23,'missed floor not physically crossed: '+method)
  }
  assert.equal(held(get(),table[2][1]).length,0)
  const crossed=get().bestTowerWave;const prior=R.readRecovery27(get(),23,table[2][1]).status
  const r=native(23),object=getOwned(get(),table[2][1])
  discarded.push({method,started,elapsedSeconds:(readTime()-started)/1000,beforeCount:numberOfItems,crossed,prior,after:object.id,source:object.source,fight:{won:r.won,ticks:r.ticks},snapshot:keep('opportunities/'+method+'.v21.json',bank.raw())})
 }
 // Strictly labelled constructed boundary: fill unrelated absent ledger slots only.
 for(const used of [511,512]){
  const z=JSON.parse(anchor),b=z.relicLifetime,template=b.items[0]
  while(b.items.length<used)b.items.push({...template,id:'bridge-capacity-'+b.items.length,holder:null,phase:'absent',journal:undefined})
  const bank=load(JSON.stringify(z)),cap=R.readHuntCapacity27(get(),23);assert.equal(cap.canAccept,used===511)
  const q=opened(23),pre=bank.raw(),r=E.runInkDuel(q);assert(r.won)
  const accepted=get().settleInk(q,r);assert.equal(accepted,used===511);assert.equal(E.readLifetime(get()).items.length,512)
  if(!accepted){assert.equal(bank.raw(),pre);assert.equal(held(get(),table[2][1]).length,0)}
  const stem='controls/capacity-'+used
  keep(stem+'-before.v21.json',pre);keep(stem+'-after.v21.json',bank.raw())
  near.push({kind:'capacity',configuredUnrelatedAbsentRows:true,used,actualRequired:cap.required,accepted,pre:hash(pre),post:hash(bank.raw()),awarded:held(get(),table[2][1]).length})
 }
 // Primary-key rejection must never publish an item transiently.
 {
  const bank=load(anchor),q=opened(23),r=E.runInkDuel(q);assert(r.won)
  const before=bank.raw(),published=[],off=E.store.subscribe(s=>{if(held(s,table[2][1]).length)published.push(true)})
  bank.breakDisk();assert.equal(get().settleInk(q,r),false);off()
  assert.equal(bank.raw(),before);assert.equal(published.length,0);assert.equal(held(get(),table[2][1]).length,0)
  negatives.push({id:'primary-save-rejected',result:r.reason,durable:false,observedPublication:0,sha256:hash(before)})
  keep('failures/primary-write-rejected.v21.json',before)
 }
 // A token for the previous life cannot collect in the new one. Rebirth is a real
 // official action in the isolated replay host, not incrementing a generation number.
 {
  const bank=load(oldIron),q=opened(5),r=E.runInkDuel(q,[{tick:1,input:{type:'q'}}]);assert(r.won)
  const life=get().reincarnationCount;assert(get().performReincarnation());assert.equal(get().reincarnationCount,life+1)
  const clean=bank.raw();assert.equal(get().settleInk(q,r),false);assert.equal(bank.raw(),clean)
  negatives.push({id:'previous-life-award',won:true,newLife:life+1,oldLife:life,changedBytes:false,granted:false,sha256:hash(clean)})
  keep('failures/after-rebirth.v21.json',clean)
 }
 // Find the first actual missed target loss on a fixed preregistered tape; count
 // unsuccessful searches honestly. No synthetic victory flags or damage are modified.
 const blind={form:'sword',stance:'A',auto:false};let found=false;const attempted=[]
 for(const [f,sp] of table){
  const bank=load(path.byFloor.get(f).before),q=opened(f,blind),pre=bank.raw(),r=E.runInkDuel(q,[])
  assert(get().settleInk(q,r),'native blind outcome rejected');attempted.push({f,won:r.won,ticks:r.ticks})
  if(r.won)continue
  assert.equal(held(get(),sp).length,0);assert.equal(get().bestTowerWave,f-1)
  negatives.push({id:'real-defeat-no-payout',input:'manual-stationary',floor:f,species:sp,reason:r.reason,pre:hash(pre),after:hash(bank.raw()),attempted});keep('failures/real-defeat.v21.json',bank.raw());found=true;break
 }
 assert(found,'a real failed encounter is required')
 write('controls/boundaries.json',near);write('controls/four-opportunities.json',discarded);write('failures/results.json',negatives)
 write('journeys/transactions.json',journeys)
 const manifest={cases}
 write('manifest.json',manifest)
 const audit={version:1,base:'7b56af1abd1c46eb0532b5cd1229b96af355169a',totals:{frontier:6,recovery:6,repeat:6,legacyHeld:1,legacyUnknown:1,missedRoutes:discarded.length},authorities:['awardOrigin23','collectWithOrigin','noteAward23','beginInk','launchInk','settleInk'],input:{newFrontierSeed:17,newFrontierCount:path.turns.length,naturalLegacyInputs:[hash(anchor),hash(oldIron)],historicWriter:oldRows},controlled:near,failures:negatives,combinedCurrentB:false,combinedCurrentC:false}
 write('audit.json',audit)
 return {files,manifest,audit}
}
