import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {E,get,now,sha,common,plan,field,reset,wear,strip,objectOf,snapshot,tx,life,tick} from './fixtures.mjs'
const dir=process.argv[2];if(!dir?.startsWith('/'))throw Error('absolute external evidence path required')
await mkdir(dir,{recursive:true})
const prev=Date.now;Date.now=()=>now
try {
 const raw=common(),base={...raw,daoTiers:{...raw.daoTiers,alchemy_sage:2}}
 // Both use one dose, but the original four-piece can preserve the individual charge.
 reset({...base,battlePillSlots:['battle_fury',null],pills:{...base.pills,battle_fury:4}})
 for(const sp of ['danhuo_fan','danhuo_robe','sun_furnace'])wear(sp)
 let three=snapshot();wear('danhuo_beads');let four=snapshot()
 assert(E.activeGearSets(four).some(k=>k.id==='danhuo'&&k.four))
 let floor
 for(let journey=0;journey<12&&!floor;journey++){
  for(let n=1;n<=90;n++){
   const a=E.inkMedicine(three,n),b=E.inkMedicine(four,n)
   if(a.used.length&&sha(a.used)===sha(b.used)&&a.spent.length>b.spent.length){floor=n;break}
  }
  if(!floor){
    // Advance the real bout counter in the shared three-piece world; no fake RNG, refunds or forced preservation.
    reset(three);const start=get().beginInk(plan(),1);assert(start&&get().launchInk(start))
    const result=E.runInkDuel(start);assert(get().settleInk(start,result))
    three=snapshot();wear('danhuo_beads');four=snapshot()
  }
 }
 assert(floor,'a real per-floor seeded preservation case')
 const oldSetup=[three,four].map(s=>E.makeHordeSetup(s,plan(),floor))
 assert.deepEqual(oldSetup[0].pills,oldSetup[1].pills)
 const refused=E.compareOriginalTrial23(three,four,{floor,plan:plan()})
 assert.deepEqual(refused,{ok:false,reason:'different-opponent-or-supplies'})
 const report={medicine:{floor,three:E.inkMedicine(three,floor),four:E.inkMedicine(four,floor),
  oldNames:oldSetup[0].pills,refused}}
 // Use an unchanged-name change, so equal outcome in both hands is NOT "higher rating = better".
 reset({...base,battlePillSlots:['battle_fury',null]});wear('wooden_sword')
 const elder=objectOf('wooden_sword'),smith=()=>tx({type:'growth',action:{kind:'smith',species:elder.species,method:'plain',keep:'all'}}).receipt.target
 const first=smith(),twin=smith(),sword={id:first};assert(twin&&first&&new Set([twin,first,elder.id]).size===3);life('equip',sword.id)
 const q=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:twin}});assert(q.ok)
 const world=E.serializeSave(get(),now),draftPlan=plan(),bad=E.beginOriginalTrial23({floor:1,plan:draftPlan,tape:[tick(14400,'move',{x:777,y:0})]},q.ticket)
 assert.deepEqual(bad,{ok:false,reason:'invalid-tape'})
 const close=E.beginOriginalTrial23({floor:1,plan:draftPlan},q.ticket);assert(close.ok&&E.cancelOriginalTrial23(close.trial))
 assert.deepEqual(E.recheckOriginalTrial23(close.trial,'before'),{ok:false,reason:'closed'})
 const replay=E.beginOriginalTrial23({floor:1,plan:draftPlan,tape:[tick(14400,'dash')]},q.ticket);assert(replay.ok)
 const unchanged=E.serializeSave(get(),now)===world;assert(unchanged)
 assert(replay.before.unusedInputs===1&&replay.after.unusedInputs===1&&!replay.matchesSubmittedTape)
 const firstDigest=sha(replay.before.result),otherDigest=sha(replay.after.result)
 assert.equal(firstDigest,otherDigest)
 // Surface objects are editable, private authorizations must not alias them.
 replay.encounter.plan.form='star';replay.keys.after=replay.keys.before
 assert.deepEqual(E.recheckOriginalTrial23(replay.trial,'before'),{ok:true})
 assert.deepEqual(E.recheckOriginalTrial23(replay.trial,'after'),{ok:false,reason:'different-opening'})
 assert(E.commitOriginalAction23(q.ticket,{deliberate:true}).ok)
 assert.deepEqual(E.recheckOriginalTrial23(replay.trial,'after'),{ok:true})
 const id0=E.listOriginals23().slots.weapon
 const real=E.prepareOriginalRematch24(replay.trial,'after');assert(real.ok);assert(real.launch())
 const blocked=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:sword.id}})
 assert.deepEqual(blocked,{ok:false,reason:'battle-active'})
 const actual=field(real.setup,[]),done=real.settle(actual.result);assert.deepEqual(done,{ok:true,comparison:'matched-prefix'})
 report.ticket={ids:[sword.id,twin],equipped:id0,saveUnchangedDuringTrial:unchanged,
   sameInThisOneEncounter:firstDigest===otherDigest,unusedSuffix:1,badInput:bad,blockedDuringBattle:blocked,
   honestConclusion:'matched-prefix, not proof of equal performance with all inputs/enemies',paidAndSettled:done,
   netMedicine:replay.encounter.medicine,enemies:replay.encounter.roster,before:replay.before.facts,after:replay.after.facts}
 // One side reaches terminal before a genuine prescribed input; on the other side that input is consumed.
 reset(base);wear('wooden_sword')
 const alter=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:objectOf('silk_sword').id}});assert(alter.ok)
 let asymmetric
 for(const floor of [40,41,59,61,75]){
  const a=E.beginOriginalTrial23({floor,plan:plan()},alter.ticket);assert(a.ok)
  const [lo,hi]=[a.before.result.ticks,a.after.result.ticks].sort((x,y)=>x-y)
  E.cancelOriginalTrial23(a.trial)
  if(hi-lo<2)continue
  const tape=[tick(Math.floor((lo+hi)/2),'guard')]
  const b=E.beginOriginalTrial23({floor,plan:plan(),tape},alter.ticket);assert(b.ok)
  assert.deepEqual([b.before.unusedInputs,b.after.unusedInputs].sort(),[0,1]);assert(!b.matchesSubmittedTape)
  asymmetric={floor,tape,before:{ticks:b.before.result.ticks,status:b.before.facts.status,used:b.before.inputsUsed},
    after:{ticks:b.after.result.ticks,status:b.after.facts.status,used:b.after.inputsUsed},conclusion:'not-the-entire-same-input'}
  E.cancelOriginalTrial23(b.trial);break
 }
 assert(asymmetric);report.asymmetric=asymmetric;E.cancelOriginalAction23(alter.ticket)
 // A different prepared opponent is a new encounter. Expire the opaque handles on an isolated monotonic clock.
 reset(base);wear('wooden_sword')
 const c=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:objectOf('silk_sword').id}});assert(c.ok)
 const t=E.beginOriginalTrial23({floor:1,plan:plan()},c.ticket);assert(t.ok)
 const real2=get().beginInk(plan(),2);assert(real2)
 const different=E.originalOpeningKey23(get(),real2)!==t.keys.before;get().leaveInk(real2);assert(different)
 const clock=performance.now.bind(performance),pd=Object.getOwnPropertyDescriptor(performance,'now')
 Object.defineProperty(performance,'now',{configurable:true,value:()=>clock()+300_010})
 try{
  const expired=E.recheckOriginalTrial23(t.trial,'before'),payment=E.commitOriginalAction23(c.ticket,{deliberate:true})
  assert.deepEqual(expired,{ok:false,reason:'expired'});assert.deepEqual(payment,{ok:false,reason:'expired'})
  report.clocks={simulatedClockOnly:true,trialMillis:300000,quoteMillis:120000,expired,payment,differentFloorRejectedByOpening:different}
 }finally{if(pd)Object.defineProperty(performance,'now',pd);else delete performance.now}
 await writeFile(join(dir,'ticket-controls.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({medicine:report.medicine.refused,twin:report.ticket.sameInThisOneEncounter,actual:done,clock:report.clocks}))
}finally{Date.now=prev}
