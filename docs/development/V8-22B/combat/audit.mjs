import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {init,basic,scribe,bench,practice,ownedMaterials,genuineRite,behavior,wood,blade} from './scenario.mjs'
const out=resolve(process.argv[2]??join(tmpdir(),'wendao-natal-duel-audit'))
await mkdir(out,{recursive:true})
const data=(x)=>JSON.stringify(x)
const sha=(x)=>createHash('sha256').update(typeof x==='string'?x:data(x)).digest('hex')
const save=async(name,content)=>{await writeFile(join(out,name),typeof content==='string'?content:JSON.stringify(content,null,2)+'\n')}
const e=await init()
const q=(floor,stance='A',auto=false,form='sword')=>({floor,plan:{form,stance,auto}})
const summary=r=>({won:r.result.won,reason:r.result.reason,ticks:r.result.ticks,hp:r.result.hp,enemyHp:r.result.enemyHp,
 metrics:r.metrics,reachable:r.contract.couldEnterFromThisV21,setup:r.contract.medicineFingerprint,mapSeed:812,
 rosterSha:sha(r.contract.roster),logSha:sha(r.log),traceSha:sha(r.trace),outgoing:r.trace.filter(x=>x.phase==='launch').length,
 hit:r.trace.filter(x=>x.phase==='hit').length,
 missed:r.trace.filter(x=>x.phase==='miss').reduce((a,x)=>(a[x.why]=(a[x.why]??0)+1,a),{}),
 nativeThunder:Object.fromEntries(Object.entries(r.metrics.damageByKind).filter(([k])=>/雷|霆/.test(k)&&!k.includes('留雷'))),
 experimentalThunder:Object.fromEntries(Object.entries(r.metrics.damageByKind).filter(([k])=>k.includes('留雷'))),
 creditedFrom:r.trace[0]?.objectId??null,unconsumedTail:r.unconsumedTail})
const admitted=new Set()
const provenance=[],carrierResults=[]
for(const spec of Object.keys(behavior)){
 const f=genuineRite(e,spec), {game,ledger,who,object,setup,shape}=f
 const single=e.activeShape(game,ledger,setup.workshop,who,object)
 assert.deepEqual(single.sources,[f.attempt])
 const replay=q(85,'A',true,spec===blade?'blade':'sword')
 const r=e.replayBoundTower(game,ledger,setup.workshop,who,object,replay)
 const hit=r.trace.find(x=>x.phase==='hit')
 assert(hit && r.contract.couldEnterFromThisV21)
 const launched=r.trace.find(x=>x.phase==='launch');assert(launched)
 const name=e.RELIC_MAP[spec].name
 provenance.push({species:spec,name,original:object,slot:e.RELIC_MAP[spec].slot,sourceType:'refinery',attempt:f.attempt,attemptScope:ledger.header.scope,
  strokes:f.rite,terminal:f.terminal,paidForRealRefining:f.paid,afterTakeBudget:ledger.budget,trace:'actual fixed seed ignition; independent alternative world per body'})
 const group=e.replayBoundTower(game,ledger,setup.workshop,who,object,q(76,'A',true,spec===blade?'blade':'sword'))
 carrierResults.push({spec,name,shape,body:e.CARRIERS[spec],firstLaunch:launched,firstHit:hit,group:summary(group),boss:summary(r)})
 // Count the actual free composition lattice; deliberately include illegal child feedback and insufficient capacity.
 const labGame=ownedMaterials(game)
 const combinations={valid:0,invalid:0,reason:{}}
 for(const trigger of ['outward','return','impact','reflection','reservoir','ward','child-impact'])
 for(const payload of ['native','thunder'])for(const aim of ['origin','crowd','threat'])for(const branches of [0,1,2])
 for(const hold of [0,1,2])for(const tether of [false,true])for(const route of ['sealed','crossing']){
   const s={trigger,payload,aim,branches,hold,tether,route}
   const v=e.shapeFromLedger(labGame,ledger,who,object,s)
   if(v.ok){combinations.valid++;admitted.add(spec+data(s))}else{combinations.invalid++;for(const reason of v.issues)combinations.reason[reason]=(combinations.reason[reason]??0)+1}
 }
 carrierResults.at(-1).composition=combinations
}
await save('six-carriers.json',{provenance,carrierResults,admissibleWithoutBorrowedMethods:admitted.size})
const f=e.createNineStormRun(),p=practice(e,ownedMaterials(f.game),f.ledger)
const game=p.game, gameBytes=e.serializeSave(game,game.lastSavedAt), gameDigest=sha(gameBytes)
await save('nine-after-v21.json',gameBytes)
await save('nine-untouched-history.json',e.serializeIdentity(p.ledger))
const wanted={
 plain:{mask:0,shape:null},
 rapid:{mask:16,shape:{...basic}},
 charged:{mask:16,shape:{...basic,hold:2}},
 timber:{mask:0,shape:{...basic,payload:'native',trigger:'ward',aim:'threat',branches:1,tether:true}},
 singleNine:{mask:511,shape:{...basic}},
 net:{mask:511,shape:{...basic,trigger:'outward',aim:'crowd',branches:2,tether:true}},
 // Not a listed prescription: one flexible strand starts outbound, acquires a locked threat, then crosses one beat later.
 thread:{mask:16,shape:{...basic,route:'crossing',aim:'crowd',tether:true,branches:1}},
 odd:{mask:16,shape:{...basic,trigger:'outward',aim:'threat',branches:1,tether:true,hold:1}},
}
const live={}
for(const [key,c] of Object.entries(wanted)){
 const l=e.chooseNine(p.ledger,c.mask),facts=e.readCraftFacts(l,f.objectId)
 assert.equal(facts.scars.length,9)
 const binding=c.shape?scribe(e,game,l,f.objectId,f.hero,c.shape,'stamp:'+key):null
 live[key]={ledger:l,binding,decisions:c.mask,facts}
}
const matrix={}
for(const [key,x] of Object.entries(live)){
 matrix[key]={decisions:x.decisions,scars:x.facts.scars,sources:x.facts.activeThunderSources,
  form:wanted[key].shape,herbs:x.binding?.workshop.spent??{},eligible:x.facts.owner===f.hero,matches:{}}
 for(const req of [q(41),q(42),q(61,'B',true),q(30,'A',true),q(39),q(1,'A',true)]){
  const r=e.replayTower(game,{...req,build:x.binding?.build})
  const keyfloor=req.floor+'/'+req.plan.stance+'/'+(req.plan.auto?'auto':'manual')
  matrix[key].matches[keyfloor]=summary(r)
  assert(r.contract.couldEnterFromThisV21)
  const assessed=r.contract.roster.reduce((n,z)=>n+z.maxHp,0)-r.result.enemyHp
  assert(Math.abs(Object.values(r.metrics.damageByKind).reduce((a,b)=>a+b,0)-assessed)<.03)
  if(!x.decisions)assert.deepEqual(summary(r).experimentalThunder,{})
 }
}
const frontier='61/B/auto',rescue='41/A/manual'
assert.deepEqual(['plain','rapid','charged','timber'].map(k=>matrix[k].matches[frontier].won),[false,true,false,true])
assert(matrix.charged.matches[frontier].missed['left-impact-area']>0)
assert(!matrix.plain.matches[rescue].won&&matrix.rapid.matches[rescue].won)
const physical=e.replayTower(game,{...q(41),build:live.thread.binding.build})
const crossings=physical.trace.filter(h=>h.phase==='hit'&&h.why==='crossed-trajectory')
assert(crossings.length>0)
for(const h of crossings){assert(physical.log.some(i=>i.tick===h.tick&&h.target===i.target&&h.amount===i.actual));assert(Math.hypot(h.at.x-h.enemyAt.x,h.at.y-h.enemyAt.y)<.9)}
await save('bent-path-intersections.json',{floor:41,request:q(41),shape:wanted.thread.shape,hitCount:crossings.length,firstFive:crossings.slice(0,5)})
assert.equal(matrix.rapid.sources.length,1);assert.equal(matrix.singleNine.sources.length,9);assert.equal(matrix.timber.sources.length,0)
assert(!live.singleNine.binding.build.shape.branches&&!live.singleNine.binding.build.shape.tether)
await save('nine-same-enemy.json',{labels:'same protagonist and clean V21 snapshot, independent sidecar choices and certified silk practice',v21sha256:gameDigest,
 mapPlacementSeed:812,policy:p.ledger.header.policy,methods:e.readPersonMethods(p.ledger,f.hero),matrix})
// Separate, recorded group/moving/single-boss arrangements. Never put this instrument on a render tick.
const controlled=bench(e), pairs=[]
for(const spec of [
 [q(1,'A',true),{kind:'equipment',slot:'weapon',item:blade}],
 [q(29,'B',false,'blade'),{kind:'equipment',slot:'weapon',item:blade}],
 [q(24,'A',false),{kind:'operator',auto:true}],
 [q(5,'A',true),{kind:'form',form:'blade'}],
 [q(5,'A',false),{kind:'stance',stance:'B'}],
 [q(5,'A',false),{kind:'input',tape:[{tick:278,input:{type:'guard'}}]}],
]){
 const result=e.compareOldEnemy(controlled,spec[0],spec[1]);assert(result.ok)
 pairs.push({fixture:'isolated early V21 (frontier explicitly not claimed)',req:spec[0],change:spec[1],outcome:result.betterOutcome,delta:result.changed,before:summary(result.before),after:summary(result.after)})
}
assert.equal(pairs[0].outcome,'slower'); assert.equal(pairs[1].outcome,'turned-win')
let trained={...controlled}
const growth=[]
for(let i=0;i<2;i++){const receipt=e.grantTreasure(trained,{kind:'relic',itemId:wood,rarity:e.RELIC_MAP[wood].rarity});trained={...trained,...receipt.nextState};growth.push(receipt.result)}
const afterGrowth=e.compareOldEnemy(trained,q(29,'B',false,'blade'),{kind:'equipment',slot:'weapon',item:blade})
assert(afterGrowth.ok);pairs.push({fixture:'after two actual duplicate grants; loan included by makeHordeSetup',growth,stars:trained.relicStars,
 before:summary(afterGrowth.before),after:summary(afterGrowth.after),outcome:afterGrowth.betterOutcome})
await save('ordinary-one-axis.json',pairs)
// Full internal state equality EVERY fixed step; includes enemy positions, all pending hazards, future mobs, logs, moments, AI and RNG accumulators.
const parity=[]
for(const req of [q(4,'A',true),{...q(5,'B',false),tape:[{tick:67,input:{type:'aim',x:3,y:0}},{tick:278,input:{type:'guard'}}]}]){
 const native=e.createArena(e.makeHordeSetup(controlled,req.plan,req.floor))
 const session=e.startReplay(controlled,req)
 let steps=0
 while(native.status==='running'){
  for(const row of (req.tape??[]).filter(h=>h.tick===native.tick+1))e.queueInput(native,row.input)
  e.stepArena(native);e.stepReplay(session)
  assert.deepEqual(session.arena,native)
  steps++
 }
 const r=e.finishReplay(session);assert.deepEqual(r.result,e.runInkDuel(native.setup,req.tape))
 parity.push({floor:req.floor,plan:req.plan,completeStatesCompared:steps,terminal:r.result.reason,terminalDigest:sha(r.result),logDigest:sha(r.log)})
}
await save('native-step-parity.json',parity)
// Run actual device preferences and their paint cadence in this disposable Node process; computations remain 120Hz, not 30/60Hz.
const times=[], frozenHashes=[]
const metric=(a)=>{const n=[...a].sort((i,j)=>i-j);return {median:n[Math.floor(n.length*.5)],p95:n[Math.min(n.length-1,Math.floor(n.length*.95))],max:n.at(-1)}}
for(const mode of ['rich','eco','still']){
 e.setPowerMode(mode); const profile=e.powerProfile(),tickProfile=new e.PaintCadence(),request={...q(61,'B',true),build:live.net.binding.build}
 const state=e.startReplay(game,request),cpu=[];let painted=0,peakEvents=0,offset=0,budget=0,part=performance.now()
 while(state.arena.status==='running'){
  const t=performance.now();e.stepReplay(state);budget+=performance.now()-t
  if(tickProfile.due(state.arena.tick*1000/120)){
   const view=e.traceView(state.channel.log.slice(offset),mode);peakEvents=Math.max(peakEvents,...view.frames.map(v=>v.events.length))
   offset=state.channel.log.length;painted++;cpu.push(budget);budget=0
  }
 }
 if(budget)cpu.push(budget)
 const r=e.finishReplay(state,mode),sha256=sha([r.result,r.metrics,r.trace,r.log]);frozenHashes.push(sha256)
 times.push({mode,fps:profile.fps,dpr:profile.dpr,ink:profile.ink,simHz:120,wallMs:performance.now()-part,paints:painted,
  cpuMsPerPaintWindow:metric(cpu),physicalTickCount:r.result.ticks,peakSimultaneousSparks:r.metrics.peakFlights,
  peakNativeEffects:r.metrics.peakEffects,peakRealBodies:r.metrics.peakEnemies,peakSampledNewTraceEvents:peakEvents,
  logicSHA256:sha256,starts:state.channel.counter,droppedForPhysicalCap:state.channel.overflow})
}
assert.equal(new Set(frozenHashes).size,1); e.setPowerMode(null)
await save('power-profiles.json',{node:process.version,measurement:'wall-clock sim CPU per scheduled paint, not GPU/electrical power; load dependent',times})
// A lighter timeline suitable for an offline viewer. Every position is sampled from the real simulation, not redrawn from its result.
const frames={},tight=r=>({tick:r.arena.tick,unit:r.arena.player.hp,max:r.arena.player.maxHp,
 hero:[r.arena.player.x,r.arena.player.y],
 mobs:r.arena.enemies.filter(x=>x.spawnTick<=r.arena.tick&&x.hp>0).map(x=>[x.id,x.role,x.x,x.y,x.hp,x.maxHp,Math.max(0,x.openUntil-r.arena.tick)]),
 hazards:r.arena.hazards.map(h=>[h.shape,h.from.x,h.from.y,h.to.x,h.to.y,h.radius,h.end,h.white,h.barrage]),
 flights:r.channel.flights.map(f=>({from:f.from,via:f.via,to:f.to,start:f.start,end:f.arrives,target:f.target,kind:f.mechanism,root:f.root,strand:f.id})),
 shots:r.arena.shots.map(s=>[s.x,s.y])})
for(const [key,req,window] of [['rapid',q(41),[120,720]],['charged',q(61,'B',true),[760,1420]],['timber',q(41),[120,720]],['net',q(39),[130,760]],['thread',q(41),[130,760]],['singleNine',q(30,'A',true),[30,600]]]){
 const r=e.startReplay(game,{...req,build:live[key].binding.build})
 const frame=[]
 while(r.arena.status==='running'&&r.arena.tick<window[1]){
  e.stepReplay(r);if(r.arena.tick>=window[0]&&!(r.arena.tick%4))frame.push(tight(r))
 }
 frames[key]={req,from:window[0],to:window[1],frames:frame,trace:r.channel.log.filter(v=>v.tick>=window[0]&&v.tick<=window[1])}
}
await save('frames.json',JSON.stringify(frames))
assert.equal(sha(e.serializeSave(game,game.lastSavedAt)),gameDigest)
console.log(JSON.stringify({out,six:carrierResults.length,genuineChoices:Object.keys(matrix).length,rosterHash:matrix.rapid.matches[frontier].rosterSha,
 nativeSteps:parity.map(x=>x.completeStatesCompared),profileHash:frozenHashes[0],frameSeries:Object.keys(frames),gate:'passed'},null,2))
