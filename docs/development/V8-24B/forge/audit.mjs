// Rebuild the nine witnessed rites and personally learned silk method; never use developer or browser saves.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {engine} from '../../V8-22B/combat/api.mjs'
import {wood,silk,ownedMaterials,practice} from '../../V8-22B/combat/scenario.mjs'
const args=process.argv.slice(2),dir=args.includes('--out')?resolve(args[args.indexOf('--out')+1]):null
if(dir)await mkdir(dir,{recursive:true})
const save=(name,data)=>dir?writeFile(join(dir,name+'.json'),JSON.stringify(data,null,2)+'\n'):Promise.resolve()
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const E=await engine(`
 export * from './src/engine/natalCraft/lifetime/core';
 export * from './src/engine/natalCraft/lifetime/actions';
 export * from './src/engine/natalCraft/combat/formalForge';
 export * from './src/engine/natalCraft/identity';
 export * from './docs/development/V8-22B/identity/rites';
 export {useGameStore as store} from './src/store/useGameStore';
 export * from './src/store/natalCraft/index';`)
assert.equal(typeof localStorage,'undefined')
const now=1996000140123,oldDate=Date.now,oldRandom=Math.random
Date.now=()=>now;Math.random=E.seededRandom(82242)
try{
const nine=E.createNineStormRun(),trained=practice(E,ownedMaterials(nine.game),nine.ledger)
const {store}=E, read=store.getState, pristine=trained.game,book=E.readLifetime(pristine)
const id=E.resolveOriginal(book,wood).id,sid=E.resolveOriginal(book,silk).id
function mount(game){store.setState({...game,saveEpoch:(read().saveEpoch??0)+1,saveStatus:'ready',saveNow:()=>{}})}
function takeState(){
 // JSON save/load strips store functions and verifies the game's V21 decoder before use.
 const st=E.parseSave(E.serializeSave(read(),now),now);assert(st);return st
}
function exchange(request){
 const q=E.previewOriginalAction23(request);assert(q.ok,JSON.stringify([request,q.reason]))
 const next=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(next.ok,next.reason)
 const duplicate=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(duplicate.ok&&duplicate.duplicate)
 return q.preview
}
const life=action=>exchange({type:'life',action})
// Late and early frontiers are manufactured controls for real actions, not a claim of a natural route.
mount({...pristine,bestTowerWave:0,towerInk:{...pristine.towerInk,conquered:[],seen:[],proofs:{},requested:null,trusted:null},
 mainTechniqueId:'tech_qingyun_sword',equippedTechniques:['tech_qingyun_sword']})
life({kind:'equip',id:sid})
const opening=read().beginInk({form:'sword',stance:'A',auto:true},1)
assert(opening&&read().launchInk(opening))
const victory=E.runInkDuel(opening);assert(victory.won&&read().settleInk(opening,victory))
assert(E.readLifetime(read()).methods.includes('silk-tether'))
life({kind:'equip',id});life({kind:'bind',id})
const owner={...takeState(),bestTowerWave:pristine.bestTowerWave,towerPeakWave:pristine.towerPeakWave}
const scars=E.resolveOriginal(E.readLifetime(owner),id).scars
assert.equal(scars.length,9);assert(scars.every(x=>x.choice==='open'))
const wallet=s=>[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0,s.herbs.corrosive_vine??0]
const basis={payload:'thunder',trigger:'return',aim:'origin',branches:1,tether:true,hold:0}
const builds=[
 ['wood',0,{...basis,payload:'native',trigger:'ward',aim:'threat'}],
 ['three',7,{...basis,branches:0,tether:false}],
 ['nine',511,{...basis,trigger:'outward',aim:'crowd',branches:2}],
 ['first',1,{...basis,branches:0,tether:false}],['last',256,{...basis,branches:0,tether:false}],
 ['steady',7,basis],['held',7,{...basis,hold:1}],['counter',7,{...basis,hold:1,timing:'counterbeat'}],
 ['fold',7,{...basis,route:'fold'}],['relay',7,{...basis,aim:'relay'}],
 ['relay-fold',7,{...basis,aim:'relay',route:'fold'}]
]
const setups={},charged=[]
for(const [label,mask,shape] of builds){
 mount(owner)
 scars.forEach((r,i)=>life({kind:mask&(1<<i)?'take':'decline',id,rite:r.id}))
 const before=wallet(read()),p=exchange({type:'forge',id,shape})
 const state=takeState(),build=E.activeForge23(state,id)
 assert(build&&build.sources.length===mask.toString(2).replaceAll('0','').length)
 const after=wallet(state);assert.equal(wallet(owner)[0]-before[0],build.sources.length*2)
 assert.equal(wallet(owner)[1]-before[1],build.sources.length)
 charged.push({label,mask,id,scars:scars.map(x=>x.id),shape,cost:p.forge.cost,starting:wallet(owner),afterChoices:before,installed:after,occupancy:build.occupancy})
 setups[label]=state
}
await save('choices-and-budgets',charged)
await save('nine-witnesses',{basis:'prepared progress, genuine actions and third-rite save/load',actions:nine.actions,
 paidPractice:{frontier:1,held:sid,opening:opening.fingerprint,result:victory.reason,method:'silk-tether'},original:id,owner})
// Keep all outcomes, including no-neighbour, no eligible wind-up, death and timeout.
const rows=[],samples=[]
const nativeThunder=new Set(['霆','余','导雷','点雷','接雷','踏雷','回雷','香火天威','天劫','影雷','星雷','弟子引雷','共鸣回引'])
const floors=[24,41,48,50,54,59,61,62,74,85,78,82] // Final two floors never used in design selection.
for(const floor of floors){
 for(const [name] of builds){
  const game=setups[name],plan={form:'sword',stance:'B',auto:true},before=sha(game)
  const r=E.replayTower(game,{floor,plan});assert.equal(sha(game),before,'trial wrote a save')
  const setup=E.makeHordeSetup(game,plan,floor), opening=E.createArena(setup)
  const opposite=sha([setup.floor,setup.enemy,opening.enemies.map(e=>[e.id,e.name,e.role,e.spawnTick,e.hp,e.x,e.y])])
  const live=E.runInkDuel(setup);assert.deepEqual(live,r.result)
  const events=r.trace.filter(e=>e.source==='forge'),hits=events.filter(e=>e.phase==='hit'&&e.amount>0)
  const by=why=>events.filter(e=>e.why===why).length,pulses=events.filter(e=>e.phase==='launch'&&!e.strand)
  const stormHits=r.log.filter(h=>h.actual>0&&h.target&&(nativeThunder.has(h.kind)||h.kind.includes('留雷')))
  for(const hit of hits)assert(r.log.some(h=>h.tick===hit.tick&&h.target===hit.target&&h.kind===hit.mechanism&&h.actual===hit.amount),'derived contact without native damage')
  if(name==='wood'){assert.equal(stormHits.length,0,'native-only form unexpectedly caused thunder damage')}
  assert(r.metrics.peakFlights<=9)
  const row={floor,name,mask:builds.find(b=>b[0]===name)[1],end:r.result.reason,ticks:r.result.ticks,health:r.result.hp,
    damageTaken:r.metrics.damageTaken,enemyRemaining:r.result.enemyHp,hits:hits.length,targeted:[...new Set(hits.map(x=>x.target))].length,
    thunderDamage:Math.round(stormHits.reduce((n,h)=>n+h.actual,0)*100)/100,damageKinds:r.metrics.damageByKind,
    roots:pulses.length,intercepts:r.metrics.interceptedThreats,peak:r.metrics.peakFlights,turns:by('fold-at-seal'),returnHits:by('folded-sweep'),
    counterRoots:pulses.filter(e=>e.why==='stored-beat-met-threat').length,missingNeighbour:by('no-neighbour'),emptyReturn:by('empty-return'),
    trace:sha(r.trace),logic:sha(r.log),openingEnemy:opposite,roster:sha(r.contract.roster)}
  rows.push(row)
  if([41,59,61,62].includes(floor)&&['wood','three','nine','counter','fold','relay'].includes(name)){
    samples.push({floor,name,row,events:events.slice(0,26),firstTurn:events.find(e=>e.why==='fold-at-seal'),
      firstReturn:events.find(e=>e.why==='folded-sweep'),firstCounter:events.find(e=>e.why==='stored-beat-met-threat'),
      firstRealHit:hits[0],lastRealHit:hits.at(-1)})
  }
 }
}
await save('all-battles',rows);await save('event-samples',samples)
for(const f of floors){
 const r=(n)=>rows.find(x=>x.floor===f&&x.name===n)
 assert.equal(r('first').logic,r('last').logic)
 assert.equal(new Set(rows.filter(row=>row.floor===f).map(row=>row.openingEnemy)).size,1,'opposing opening changed between choices')
}
assert(rows.some(r=>r.name==='fold'&&r.returnHits>0),'fold failed to hit any second body')
assert(rows.some(r=>r.name==='counter'&&r.counterRoots>0&&r.hits>0),'no stored beat met a real threat')
assert(rows.some(r=>r.name==='relay'&&r.hits>0)&&rows.some(r=>r.name==='relay'&&r.missingNeighbour>0),'relay lacked positive or negative controls')
const at=(f,n)=>rows.find(r=>r.floor===f&&r.name===n)
assert(at(61,'counter').intercepts>0,'stored warning produced no actual interruption')
assert(at(50,'wood').intercepts>0&&at(50,'wood').ticks>at(50,'three').ticks&&at(50,'wood').ticks>at(50,'nine').ticks)
assert(at(48,'three').ticks<Math.min(at(48,'wood').ticks,at(48,'nine').ticks))
assert(at(62,'nine').end==='won'&&at(62,'three').end==='timeout'&&at(62,'wood').end==='timeout')
// Two freely chosen authentic sources have distinct records and undo locks but equal conductance.
mount(owner)
for(const rite of [scars[0].id,scars[8].id])life({kind:'take',id,rite})
const a={type:'forge',id,shape:basis,sourceIds:[scars[0].id]}
const pre=wallet(read()),old=exchange(a),first=wallet(read())
const same=E.previewOriginalAction23({...a,shape:{...basis,route:'sealed',timing:'steady'}})
assert(!same.ok&&same.reason==='unchanged')
const switched=exchange({...a,sourceIds:[scars[8].id]}),last=wallet(read())
const denied=E.previewOriginalAction23({type:'life',action:{kind:'undo',id,rite:scars[8].id}})
assert(!denied.ok&&denied.reason==='sealed-or-installed')
life({kind:'undo',id,rite:scars[0].id})
const reuse={pre,first,last,firstFee:old.forge.cost,rethreadFee:switched.forge.cost,remains:E.activeForge23(read(),id).sources,
 closedUndo:denied.reason,priorUndo:wallet(read()),equivalent:same.reason}
if(args.includes('--negative'))reuse.last[2]-=1 // Corrupt a copy of the receipt, not game state; validator must stop.
assert.deepEqual(reuse.first,reuse.last,'source-only rethread consumed housing twice')
await save('same-charge-source-switch',reuse)
// Other carrier with its own use record, and a newly paid same-species original; both can shape
// native material but cannot consume the nine-witness owner's source ID. Neither physical swap grants new rights.
const cross=[]
for(const group of ['new-bamboo','silk']){
 const home=setups.nine
 mount({...home,bestTowerWave:0,towerInk:{...home.towerInk,conquered:[],seen:[],proofs:{},requested:null,trusted:null}})
 let peer=sid
 if(group==='new-bamboo'){
  const previous=new Set(E.listOriginals23().items.map(o=>o.id))
  exchange({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}})
  peer=E.listOriginals23().items.find(x=>x.species===wood&&!previous.has(x.id)).id
 }
 life({kind:'equip',id:peer})
 assert(!E.activeForge23(read(),id),'old installation followed the species instead of its original')
 const first=read().beginInk({form:'sword',stance:'A',auto:true},1);assert(first&&read().launchInk(first))
 const win=E.runInkDuel(first);assert(win.won&&read().settleInk(first,win))
 life({kind:'switch',id:peer})
 const missing=E.previewOriginalAction23({type:'forge',id:peer,shape:basis,sourceIds:[scars[0].id]})
 assert(!missing.ok&&missing.reason==='source-not-taken')
 const noThunder=E.previewOriginalAction23({type:'forge',id:peer,shape:basis})
 assert(!noThunder.ok&&noThunder.reason==='no-storm')
 exchange({type:'forge',id:peer,shape:{...basis,payload:'native',aim:'relay',route:'fold'}})
 const restored=takeState(),fit=E.activeForge23(restored,peer);assert(fit&&fit.shape.route==='fold'&&!fit.sources.length)
 const r=E.replayTower(restored,{floor:41,plan:{form:'sword',stance:'B',auto:true}})
 assert(r.trace.some(e=>e.objectId===peer&&e.amount>0))
 cross.push({group,peer,species:fit.species,oldId:id,firstVictory:win.reason,invalidBorrow:missing.reason,ownRightsAbsent:noThunder.reason,
  oldScars:E.resolveOriginal(E.readLifetime(restored),id).scars.length,newScars:E.resolveOriginal(E.readLifetime(restored),peer).scars.length,
  realHit:r.trace.find(e=>e.objectId===peer&&e.amount>0),floor41:r.result.reason,ticks:r.result.ticks})
}
await save('other-originals',cross)
const route=n=>rows.filter(r=>r.name===n),summary={source:'V21 Store confirmations + native tower',battles:rows.length,
 controls:{wood:route('wood'),three:route('three'),nine:route('nine')},rootCount:{counter:route('counter').reduce((n,r)=>n+r.counterRoots,0),
 foldHits:route('fold').reduce((n,r)=>n+r.returnHits,0),relayMisses:route('relay').reduce((n,r)=>n+r.missingNeighbour,0)},
 fingerprint:sha(rows.map(r=>[r.name,r.floor,r.logic,r.trace,r.ticks]))}
assert.equal(summary.fingerprint,'ee95616843f9328f9f43e518841621de536b3d0fd715d0e0075a09cd8d07f3a6','fixed source, input, geometry or committed result changed')
await save('summary',summary);console.log(JSON.stringify({battles:summary.battles,details:summary.rootCount,sha:summary.fingerprint}))
}finally{Date.now=oldDate;Math.random=oldRandom}
