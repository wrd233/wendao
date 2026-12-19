// Run the same V21 public Store against either checkout selected by cwd.
// Anonymous localStorage only. A controlled input is identified explicitly.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {resolve,relative} from 'node:path'
import {pathToFileURL} from 'node:url'
const [mode='candidate',out]=process.argv.slice(2)
if(!['candidate','base'].includes(mode)||out&&!relative(process.cwd(),resolve(out)).startsWith('..'))throw Error('expected candidate|base and external output')
const {engine}=await import(pathToFileURL(resolve('docs/development/V8-22B/combat/api.mjs')))
const e=await engine(`
export * from './src/engine/loadoutPreview'
export * from './src/engine/natalCraft/lifetime/core'
export * from './src/engine/natalCraft/lifetime/actions'
export * from './src/engine/natalCraft/growth/battle'
export * from './src/store/saveSession'
export {prepareWorld} from './docs/development/V8-22B/identity/rites'
export {useGameStore as store} from './src/store/useGameStore'
export {SAVE_KEY} from './src/engine/saveEngine'
`)
const now=1780056000000,wood='relic_wooden_sword',silk='relic_silk_sword'
Date.now=()=>now
const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem(k,v){if(k===e.SAVE_KEY&&storage.fail)throw Error('injected full disk');m.set(k,v)}}
globalThis.window={localStorage:storage,matchMedia:()=>({matches:false})};globalThis.localStorage=storage
const gs=e.store.getState,initial=gs()
const sha=raw=>createHash('sha256').update(raw).digest('hex')
const book=s=>s.relicLifetime??e.readLifetime(s)
const snap=s=>({weapon:s.equippedBySlot.weapon,slot:book(s).slots.weapon??null,carriers:e.readGrowthBattle(s.relicLifetime?s:{...s,relicLifetime:book(s)}).carriers.map(o=>o.id),
 used:Object.fromEntries(book(s).items.map(o=>[o.id,o.used])),source:Object.fromEntries(book(s).items.map(o=>[o.id,o.source])),bouts:s.towerInk.bouts,stones:s.spiritStones,essence:s.relicEssence,owned:s.ownedRelics,saveStatus:s.saveStatus})
const plan={form:'sword',stance:'A',auto:true},focusId='old:'+wood
function mount(seed,extra){
 Math.random=e.seededRandom(seed)
 const game=e.createInitialState(now,e.seededRandom(seed));m.clear();m.set(e.SAVE_KEY,e.serializeSave({...game,...extra},now))
 const loaded=e.saveSession.load();assert.equal(loaded.saveStatus,'ready')
 e.store.setState({...initial,...loaded.state,saveEpoch:seed,saveStatus:'ready',soundEnabled:false},true)
}
function choice(id,method='confirm'){
 const ctx={plan,floor:5,saveEpoch:gs().saveEpoch},p=e.previewLoadout(gs(),{kind:'owned',id},ctx)
 assert.equal(p.status,'ready');assert(p.action)
 const decide=e.equipDecision(p.action,gs),result=decide(method)
 assert.equal(decide('confirm'),'closed')
 return result
}
function bout(floor,auto,io=[]){
 const before=snap(gs()),p=gs().beginInk({...plan,auto},floor);assert(p,'floor not available '+floor)
 const preview=e.runInkDuel(p,io);assert.deepEqual(snap(gs()).used,before.used,'preview wrote history')
 assert(gs().launchInk(p));const v=e.runInkDuel(p,io);assert.deepEqual(v,preview);assert(gs().settleInk(p,v))
 assert.equal(gs().settleInk(p,v),false,'duplicate settlement')
 const after=snap(gs()),reloaded=snap(e.parseSave(m.get(e.SAVE_KEY),now))
 return {floor,auto,opening:p.player,fingerprint:p.fingerprint,inputs:v.tape,ticks:v.ticks,won:v.won,lastHit:v.lastHit,hp:v.hp,enemyHp:v.enemyHp,before,after,reloaded}
}
const report={mode,controlled:'fresh seeded V21 with real store cultivation and public floor launches. No simulated elapsed browser time. Separate low-health/high-floor save only for a no-contact control.',seeds:[]}
let fifthRaw
for(const [seed,way] of [[17,'equip'],[42,'keep'],[73,'undo']]){
 mount(seed);let attempts=0
 do{gs().manualMeditate();gs().tick(1);gs().unlockMeridian('qi_1');attempts++}while(!gs().unlockedMeridians.includes('qi_1')&&attempts<80)
 assert(gs().unlockedMeridians.includes('qi_1'));const line={seed,way,meditations:attempts,opening:[],rematch:[]}
 for(let f=1;f<=5;f++){const v=bout(f,true);assert(v.won);line.opening.push(v)}
 const b=book(gs()),r=b.items.find(x=>x.species===silk);assert(r)
 line.before=snap(gs());assert.equal(line.before.used[r.id],0);if(seed===17)fifthRaw=m.get(e.SAVE_KEY)
 if(way!=='keep'){assert.equal(choice(silk),'equipped');line.afterSwitch=snap(gs());if(way==='undo')assert.equal(choice(wood),'equipped')}
 else assert.equal(choice(silk,'keep'),'keep')
 line.immediate=snap(gs());line.diskImmediate=snap(e.parseSave(m.get(e.SAVE_KEY),now))
 for(const auto of [true,false,false])line.rematch.push(bout(5,auto))
 line.end=snap(gs());line.reopened=snap(e.parseSave(m.get(e.SAVE_KEY),now))
 const id=way==='equip'?r.id:focusId,credit=line.rematch.filter(x=>!!x.lastHit).length
 if(mode==='base'&&way==='equip'){assert.deepEqual(line.immediate.carriers,[]);assert.equal(line.end.used[r.id],0)}
 else{
  assert.equal(line.immediate.slot,id);assert.deepEqual(line.immediate.carriers,[id])
  assert.equal(line.end.used[id]-line.before.used[id],credit)
  for(const row of line.rematch){assert.equal(row.after.used[id]-row.before.used[id],+!!row.lastHit);assert.deepEqual(row.after.used,row.reloaded.used)}
 }
 assert.deepEqual(line.rematch.map(x=>x.won),[true,false,false])
 line.oathAtStartingRealm=e.applyLifetime(gs(),{kind:'bind',id:r.id}).ok
 line.oathAtEligibleRealm=e.applyLifetime({...gs(),realmIndex:2},{kind:'bind',id:r.id}).ok
 if(mode==='candidate')assert.equal(line.oathAtEligibleRealm,way==='equip'&&credit>0)
 report.seeds.push(line)
}
if(mode==='candidate'){
 const freshFifth=()=>{m.set(e.SAVE_KEY,fifthRaw);const loaded=e.saveSession.load();assert(loaded.state);e.store.setState({...initial,...loaded.state,saveEpoch:201,saveStatus:'ready',soundEnabled:false},true)}
 const entrances=[];const row=(label,steps,expected)=>{
  freshFifth();const before=snap(gs());const returns=steps.map(f=>f());const immediate=snap(gs()),reloaded=snap(e.parseSave(m.get(e.SAVE_KEY),now))
  assert.deepEqual(immediate.carriers,expected?[expected]:[]);assert.equal(immediate.slot,expected)
  const applied=bout(5,true),tallyAfter=snap(gs());assert.deepEqual(reloaded.used,immediate.used)
  for(const id of Object.keys(before.used))assert.equal(tallyAfter.used[id]-before.used[id],+(expected===id&&!!applied.lastHit))
  entrances.push({label,returns:returns.map(x=>x??null),before,immediate,readAfterAction:reloaded,battle:applied})
 }
 row('bag-direct-swap',[()=>gs().equipRelicSlot('weapon',silk)],'r1')
 row('armory-direct-unequip',[()=>gs().equipRelicSlot('weapon',null)],null)
 row('armory-cleared-seat-toggle',[()=>gs().toggleEquipRelic(wood),()=>gs().toggleEquipRelic(silk)],'r1')
 row('same-kind-worn-toggle-off',[()=>gs().equipRelicSlot('weapon',silk),()=>gs().toggleEquipRelic(silk)],null)
 row('ineligible-locked-slot',[()=>{const x=gs().equipRelicSlot('armor',silk);assert.equal(x,false);return x}],focusId)
 row('switch-then-restore-before-fight',[()=>gs().equipRelicSlot('weapon',silk),()=>gs().equipRelicSlot('weapon',wood)],focusId)
 report.entrances=entrances
 // An already issued battle cannot substitute a lookalike loadout/participant
 // during the interval between its ticket and the actual opening.
 freshFifth();const original=gs().beginInk(plan,5);assert(original);assert(gs().equipRelicSlot('weapon',silk))
 assert.equal(gs().launchInk(original),false);gs().leaveInk(original);assert.equal(snap(gs()).used.r1,0)
 const passed=bout(5,true);assert.equal(passed.after.used.r1,1)
 report.staleTicket={oldOpening:original.fingerprint,launch:false,newOpening:passed.fingerprint,committed:passed.after}
 // During a real breakthrough a dismount erases the original's start witness.
 // No late entrant, even after re-equipping the same body, gets that opportunity.
 freshFifth();const base=e.prepareWorld(e.parseSave(fifthRaw,now),'breakthrough',1);m.set(e.SAVE_KEY,e.serializeSave(base,now));const loaded=e.saveSession.load();e.store.setState({...initial,...loaded.state,saveEpoch:202,saveStatus:'ready',soundEnabled:false},true)
 gs().attemptBreakthrough();const stamp=structuredClone(gs().tribulation.companion23);assert.deepEqual(stamp.objects,[focusId])
 assert(gs().equipRelicSlot('weapon',silk));assert.deepEqual(gs().tribulation.companion23.objects,[])
 assert(gs().equipRelicSlot('weapon',wood));gs().saveNow();const during=e.parseSave(m.get(e.SAVE_KEY),now)
 assert.deepEqual(during.tribulation.companion23.objects,[]);e.store.setState({...initial,...during,saveEpoch:203,saveStatus:'ready',soundEnabled:false},true)
 for(let k=0;k<24&&gs().tribulation;k++){const t=gs().tribulation;gs().tick(Math.max(0,t.strikeTimeLeft-.39));gs().guardTribulation('spirit');gs().tick(gs().tribulation.strikeTimeLeft+.000001)}
 assert(!gs().tribulation&&gs().realmIndex===2);const after=e.readLifetime(gs())
 assert(after.items.every(o=>o.scars.length===0));gs().saveNow()
 report.riteRemoved={stamp,inProgress:during.tribulation.companion23,returnedSeat:during.relicLifetime.slots.weapon,
   post:{realm:gs().realmIndex,rites:after.rites,rights:Object.fromEntries(after.items.map(o=>[o.id,o.scars.length]))},
   reloadedRights:e.readLifetime(e.parseSave(m.get(e.SAVE_KEY),now)).items.map(o=>[o.id,o.scars.length])}
}
// Legally aim the blade away from every enemy. Let the exact native input tape
// resolve the defeat, then submit that result to the unmodified verifier.
mount(17,{bestTowerWave:4,towerPeakWave:4,unlockedSystems:['combat']})
const w=snap(gs()),ctrl=gs().beginInk({...plan,auto:false},5);assert(ctrl&&gs().launchInk(ctrl))
const arena=e.createArena(ctrl)
while(arena.status==='running'){if(arena.tick%20===0)e.queueInput(arena,{type:'aim',x:-9,y:-5});e.stepArena(arena,1)}
const missed=e.inkResult(arena);assert.equal(missed.lastHit,'');assert.equal(missed.won,false)
assert(gs().settleInk(ctrl,missed));assert.deepEqual(w.used,snap(gs()).used)
report.zeroContact={opening:ctrl.player,result:missed,before:w,after:snap(gs())}
// Genuine persistence failure in the two public writers, not a simulated success.
mount(17);gs().manualMeditate();for(let i=0;i<20&&!gs().unlockedMeridians.includes('qi_1');i++){gs().tick(1);gs().manualMeditate();gs().unlockMeridian('qi_1')}for(let f=1;f<=5;f++)bout(f,true)
const before=snap(gs()),raw=m.get(e.SAVE_KEY);storage.fail=true
const result=choice(silk);report.failed={source:'results',result,durableUnchanged:m.get(e.SAVE_KEY)===raw,immediate:snap(gs()),canOpen:!!gs().beginInk(plan,5),recovered:snap(e.parseSave(m.get(e.SAVE_KEY),now))}
assert.equal(result,'save-unconfirmed');assert.equal(report.failed.durableUnchanged,true);assert.equal(report.failed.canOpen,false)
if(mode==='candidate')assert.equal(report.failed.immediate.slot,before.slot)
storage.fail=false;e.store.setState({...initial,...e.saveSession.load().state,saveStatus:'ready'},true);storage.fail=true
const shortcut=gs().equipRelicSlot('weapon',silk);report.directFailed={source:'legacy direct bag/armory',shortcut,immediate:snap(gs()),durableUnchanged:m.get(e.SAVE_KEY)===raw,canOpen:!!gs().beginInk(plan,5),recovered:snap(e.parseSave(m.get(e.SAVE_KEY),now))}
assert.equal(report.directFailed.durableUnchanged,true);assert.equal(report.directFailed.canOpen,false);assert.equal(report.directFailed.recovered.slot,before.slot)
storage.fail=false
if(out)writeFileSync(resolve(out),JSON.stringify(report,null,2)+'\n')
console.log(mode,report.seeds.map(l=>[l.seed,l.immediate.slot,l.immediate.carriers,l.end.used,l.rematch.map(m=>[m.ticks,m.won,m.lastHit])]),'write failure',result,sha(JSON.stringify(report)))
