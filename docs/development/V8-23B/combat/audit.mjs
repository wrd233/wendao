// Node 24. Runs only on manufactured public fixtures; never reads the browser, real saves or private storage.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
import {basic,wood,silk,ownedMaterials,practice} from '../../V8-22B/combat/scenario.mjs'
import {engine as equipment} from '../../V8-22B/equipment/runtime.mjs'
import {actualMaster} from './master.mjs'
import {rematchControls} from './controls.mjs'
import {arenaPair} from '../../V8-22B/equipment/duel-observer.mjs'
import {kit,testTower} from '../../V8-22B/equipment/rematch.mjs'
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const out=process.argv[2];if(!out)throw Error('Specify an evidence output directory outside the checkout')
await mkdir(out,{recursive:true})
const save=(n,x)=>writeFile(join(out,n),JSON.stringify(x,null,2)+'\n')
const E=await engine(`
 export * from './src/engine/natalCraft/lifetime/core';
 export * from './src/engine/natalCraft/lifetime/actions';
 export * from './src/engine/natalCraft/combat/formalForge';
 export * from './src/engine/natalCraft/identity';
 export * from './docs/development/V8-22B/identity/rites';
 export {useGameStore as store} from './src/store/useGameStore';
 export {autoSetup,autoHordeSetup} from './src/engine/towerFusion';
 export {passage} from './src/engine/towerPassage';
 export {computeDerivedStats} from './src/engine/modifierEngine';
 export {relicTrail} from './src/engine/towerInk/lifetime';
`)
const action=(s,a)=>{const r=E.applyLifetime(s,a);assert(r.ok,JSON.stringify([a,r.reason]));return {...s,...r.patch}}
const f=E.createNineStormRun(),p=practice(E,ownedMaterials(f.game),f.ledger)
const copy=p.game
const id=E.resolveOriginal(E.readLifetime(copy),wood).id
const sid=E.resolveOriginal(E.readLifetime(copy),silk).id
assert.equal(copy.relicLifetime.items.find(o=>o.id===id).scars.length,9)
const fixed=1996000140123, get=E.store.getState
const disk=[]
// A marked practice checkpoint lowers only eligibility of the next floor in this copy so the REAL frontier
// settlement exercises the newly formal personal method. We do not inject a learned method / fabricated scar.
const prepared=action({...copy,bestTowerWave:0,towerInk:{...copy.towerInk,conquered:[],seen:[],proofs:{},requested:null,trusted:null},
  mainTechniqueId:'tech_qingyun_sword',equippedTechniques:['tech_qingyun_sword']},{kind:'equip',id:sid})
E.store.setState({...prepared,saveEpoch:8701,saveStatus:'ready',saveNow:()=>disk.push(E.serializeSave(get(),fixed))})
const entry=get().beginInk({form:'sword',stance:'A',auto:true},1)
assert(entry&&get().launchInk(entry));const first=E.runInkDuel(entry);assert(first.won)
assert(get().settleInk(entry,first));assert.equal(get().settleInk(entry,first),false)
const learned=E.parseSave(disk.at(-1),fixed);assert(learned)
assert(learned.relicLifetime.methods.includes('silk-tether'))
let owner=action(learned,{kind:'equip',id})
owner=action(owner,{kind:'bind',id})
// Restore the published checked frontier for late-game experiments. This is NOT a natural unlock on the practice save.
owner={...owner,bestTowerWave:copy.bestTowerWave,towerPeakWave:copy.towerPeakWave}
await save('training-input-output.json',{status:'prepared frontier only, real actions',before:prepared,setup:entry,result:first,after:learned,
  cultivation:f.actions,thirdStrikeReloadWitness:f.actions.some(x=>x.proof?.midSave),admittedFrontier:copy.bestTowerWave})
const original=owner.relicLifetime.items.find(o=>o.id===id),scars=original.scars.map(o=>o.id)
function minted(mask,shape){
  let s=owner;for(const [i,rite] of scars.entries())s=action(s,{kind:mask&(1<<i)?'take':'decline',id,rite})
  if(shape){const q=E.quoteForge23(s,id,shape,'shape'+mask);assert(q.ok,q.reason)
    const c=E.confirmForge23(s,q,true);assert(c.ok);s={...s,...c.patch}}
  return s
}
const branchSpecs=[
 ['plain',0,null],['native',0,{...basic,payload:'native'}],
 ['ward',0,{...basic,payload:'native',trigger:'ward',aim:'threat',branches:1,tether:true}],
 ['early',1,basic],['last',256,basic],['hold',1,{...basic,hold:2}],['nine',511,basic],
 ['net',511,{...basic,trigger:'outward',aim:'crowd',branches:2,tether:true}]]
const rows=[],f61=[]
const plan={form:'sword',stance:'B',auto:true}
function run(floor,label,mask,shape,behavior=plan,tape=[]){
 const s=minted(mask,shape),before=hash(s),req={floor,plan:behavior,tape}
 const r=E.replayTower(s,req);assert.equal(hash(s),before)
 const setup=E.makeHordeSetup(s,behavior,floor)
 const paid=E.runInkDuel(setup,tape);assert.deepEqual(r.result,paid)
 const targets=r.trace.filter(e=>e.phase==='hit')
 const row={floor,label,mask,ticks:paid.ticks,outcome:paid.reason,hp:paid.hp,enemy:paid.enemyHp,
   hits:targets.length,misses:r.trace.filter(e=>e.phase==='miss').length,intercepts:r.metrics.interceptedThreats,
   exitedEndpoint:r.trace.filter(e=>e.why==='left-impact-area').length,crossed:r.trace.filter(e=>e.why==='crossed-trajectory').length,
   peak:r.metrics.peakFlights,logic:hash(r.log),trace:hash(r.trace),roster:hash(r.contract.roster),input:hash(tape)}
 rows.push(row);if(floor===61)f61.push(row)
 return {s,r,row,setup}
}
for(const floor of [61,41,42,50,55,59,60,62,63,64,65,66,67,68,69,70]){
 for(const args of branchSpecs)run(floor,...args)
 if(floor===61){
  for(let i=2;i<9;i++)run(floor,'n'+i,2**i-1,basic)
  for(let i=1;i<9;i++)run(floor,'one'+i,1<<i,basic)
  const x={...basic,branches:1,tether:true};run(floor,'r1',1,x);run(floor,'r2',1,{...x,route:'sealed'})
 }
}
assert.equal(rows.length,145)
const sealed=hash(rows.map(x=>[x.floor,x.label,x.mask,x.ticks,x.logic,x.hits,x.hp,x.enemy,x.outcome]))
assert.equal(sealed,'c47c29ac669e95a7ba13b77d197d6106aaad9963ae783965dc935b588ad6179c','independent supplied 145-fight control')
await save('formal-145.json',rows)
for(const floor of [61,62]){
 const a=rows.find(x=>x.floor===floor&&x.label==='early'),b=rows.find(x=>x.floor===floor&&x.label==='last')
 assert.deepEqual([a.ticks,a.logic,a.hits],[b.ticks,b.logic,b.hits])
}
assert.equal(f61.find(x=>x.label==='r1').logic,f61.find(x=>x.label==='r2').logic)
const transit=[{tick:12,input:{type:'point',x:3,y:2}},{tick:73,input:{type:'dash'}},{tick:219,input:{type:'point',x:-4,y:2}}]
const extra=[run(74,'never-tuned-group',1,basic),run(85,'single-old-king',511,branchSpecs.at(-1)[2]),
 run(41,'manual-displacement',1,{...basic,route:'crossing'}, {...plan,stance:'A',auto:false},transit)]
await save('held-out.json',extra.map(x=>x.row))
const prof=E.setPowerMode,sample=run(61,'snapshotted-net',511,branchSpecs.at(-1)[2])
const modes=[]
for(const name of ['rich','eco','still']){
 prof(name);const a=performance.now(),r=E.replayTower(sample.s,{floor:61,plan,profile:name})
 modes.push({name,logic:hash([r.log,r.trace,r.result]),drawBuckets:r.view.frames.length,logicalEvents:r.trace.length,
  maxFlights:r.metrics.peakFlights,cpuElapsedMs:Math.round(performance.now()-a)})
}
assert.equal(new Set(modes.map(r=>r.logic)).size,1);assert(modes.every(x=>x.maxFlights<=9))
await save('profile.json',modes)
for(const [label,series] of [['net',sample],['hold',run(61,'saved-hold',1,{...basic,hold:2})],['guard',run(61,'saved-guard',0,branchSpecs[2][2])],['displacement',extra[2]]]){
 const {s:before,r,row,setup}=series;await save('trace-'+label+'.json',{row,before,setup,result:r.result,nativeHits:r.log,relicEvents:r.trace})
}
const other=run(61,'proof-change',1,basic)
const aut=E.autoSetup(sample.s,plan,61);assert.deepEqual(aut,E.autoHordeSetup(sample.s,plan,61))
assert.notEqual(aut.fingerprint,E.autoSetup(other.s,plan,61).fingerprint)
const tower={...sample.s.towerInk,...plan,started:true,seen:[61],conquered:[61],proofs:{61:'stale'},requested:61,trusted:61}
const exact=E.runInkDuel(aut), passage=E.passage(sample.s,tower,E.computeDerivedStats(sample.s),61,0,30)
assert.equal(passage.allowed,exact.won);assert.equal(passage.simulatedTicks,exact.ticks)
const nopath=E.passage(sample.s,{...tower,trusted:null,conquered:[]},E.computeDerivedStats(sample.s),61,200,30);assert(!nopath.allowed)
await save('fresh-proof.json',{oldProof:'stale',newProof:aut.fingerprint,changed:other.setup.fingerprint,exact,passage,unentrusted:nopath})
const H=await equipment(),gold=H.parseSave(H.browserInputs().gold,H.fixtureTime),f40=[]
await rematchControls(H,gold,out)
for(const k of [wood,silk,'relic_roaring_sword']) {
 const v=testTower(H,kit(H,gold,k),{floor:40,plan:{form:'sword',stance:'A',auto:true},tape:[]});f40.push([k,v.result.ticks,v.result.won,v.logSHA256])
}
assert.deepEqual(f40.map(x=>x[1]),[1374,1134,1619])
const negative=['relic_iron_cleaver',silk].map(k=>testTower(H,kit(H,gold,k),{floor:40,plan:{form:'thunder',stance:'B',auto:false},tape:[]}))
assert(negative[0].openingAttack>negative[1].openingAttack&&!negative[0].result.won&&negative[1].result.won)
const o=kit(H,gold,wood);Object.assign(o,{realmIndex:6,spiritStones:8000,spirit:1400})
const ctx={floor:40,plan:H.plan,arena:{masterId:'lu_qingsong'}},cap={stones:6800,essence:80,spirit:260,seconds:1800,hearts:0,choices:1}
const ritual=H.projectEquipmentBudget(o,[{kind:'etch',id:wood,tier:'silver',payment:'stones',guards:Array(9).fill('spirit')}],cap,wood,ctx,487146)
assert.equal(ritual.state.relicInscriptions[wood]?.id,'storm_etch')
const variants=['as-shipped','omit-trigger-only'].map(etchVariant=>arenaPair(H,ritual.state,{master:'mo_xuanji',seed:17,assist:true,input:[],etchVariant}))
const issued=arenaPair(H,ritual.state,{master:'mo_xuanji',seed:17,assist:true,input:[]})
assert.notEqual(variants[0].summary.traceSha256,variants[1].summary.traceSha256)
assert.equal(variants[1].summary.observedTicks,885);assert.equal(variants[0].summary.observedTicks,884)
const issuedControls=[actualMaster(H,ritual.state,false,true),actualMaster(H,ritual.state,true,true)]
const untouched=actualMaster(H,ritual.state,false)
assert.equal(untouched.sha256,issuedControls[0].sha256)
assert(issuedControls[0].wrote&&issuedControls[0].firstWin)
assert(issuedControls[0].bolts.some(x=>x.damage>0))
assert.equal(issuedControls[1].bolts.length,0)
assert.notEqual(issuedControls[1].sha256,issuedControls[0].sha256)
assert(issuedControls[0].bolts.every((x,i,all)=>!i||x.when>=all[i-1].when+1))
await save('old-opponents.json',{f40,negative,mo:{ritual:ritual.ledger,installed:variants[0],removed:variants[1],realStore:issued,issuedControls,untouched}})
console.log(JSON.stringify({formal145:145,early:f61.find(x=>x.label==='early'),hold:f61.find(x=>x.label==='hold'),
 guard:f61.find(x=>x.label==='ward'),net:f61.find(x=>x.label==='net'),profiles:modes,mo:variants.map(v=>v.summary.observedTicks),F40:f40}))
