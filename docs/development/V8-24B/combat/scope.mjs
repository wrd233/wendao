import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {engine as equipment} from '../../V8-22B/equipment/runtime.mjs'
import {arenaPair} from '../../V8-22B/equipment/duel-observer.mjs'
import {E,get,now,sha,common,specs,configure,plan,field,reset,wear,strip,objectOf,snapshot,life} from './fixtures.mjs'
const dest=process.argv[2];if(!dest?.startsWith('/'))throw Error('absolute external evidence path required')
await mkdir(dest,{recursive:true});const put=(name,data)=>writeFile(join(dest,name),JSON.stringify(data)+'\n')
const prior=Date.now;Date.now=()=>now
try{
const base=common(),combos=[],controls=[['split-storm','qingming_case','jiuxiao_spear'],
  ['storm-venom','jiuxiao_spear','venom_gourd'],['orbit-split','zhoutian_ruler','qingming_case']]
for(const [name,x,y] of controls){
 const baseIds=[x,y].map(k=>'relic_'+k)
 const sets=baseIds.map(k=>E.RELIC_MAP[k].gearSet);assert(sets.every(Boolean)&&sets[0]!==sets[1])
 for(const mode of ['both','first','second','neither']){
  reset(base);for(const sp of (mode==='both'?[x,y]:mode==='first'?[x]:mode==='second'?[y]:[]))wear(sp)
  const state=snapshot(),sources=[];const ranks=E.resolveGearMechanisms(state,(...v)=>sources.push(v))
  const samples=[]
  for(const floor of [41,61,75]){
   reset(state);const setup=get().beginInk(plan(),floor);assert(setup&&get().launchInk(setup))
   const a=E.createArena(setup),batches=[]
   while(a.status==='running'){
    const old=a.log.length,storm=a.flow.stormAt,split=a.flow.splitAt,early=a.flow.triggerAt
    E.stepArena(a)
    const hits=a.log.slice(old).filter(h=>h.actual>0&&h.target>0)
    let landing=[]
    if(name==='split-storm'&&storm>a.tick&&hits.some(h=>h.kind==='分剑'&&h.critical))
      landing=hits.filter(h=>h.kind==='链雷')
    if(name==='storm-venom'&&a.flow.triggerAt>early&&hits.some(h=>h.kind==='链雷'))
      landing=hits.filter(h=>h.kind==='毒爆')
    if(name==='orbit-split'&&a.flow.splitAt===split&&hits.some(h=>h.kind==='星阵'))
      landing=hits.filter(h=>h.kind==='分剑')
    if(landing.length)batches.push({tick:a.tick,primarySealReady:{storm,split,venom:early},
      observed:hits.map(({kind,target,actual,critical})=>({kind,target,actual,critical})),contacts:landing.length})
   }
   const result=E.inkResult(a);assert(get().settleInk(setup,result))
   samples.push({floor,opening:setup.fingerprint,result,ticks:a.tick,batches})
  }
  combos.push({name,mode,sets,pieces:baseIds,slots:E.readLifetime(state).slots,sources,ranks,samples})
 }
 const here=combos.filter(r=>r.name===name)
 const count=r=>r.samples.reduce((s,x)=>s+x.batches.length,0)
 assert(count(here[0])>0,name+' no joint effects')
 assert(here.slice(1).every(x=>count(x)===0),name+' false attribution')
}
await put('cross-sets.json',combos)
const H=await equipment(),ring=[]
for(const b of specs){
 const state=configure(base,b)
 const args={master:'lu_qingsong',seed:17,assist:true,input:[]}
 const a=arenaPair(H,state,args)
 assert(a.observerParity&&a.entry==='real-store-createMasterDuel')
 const cross={build:b.id,scope:'arena/native-equipped-form',master:args.master,form:a.stats.actualForm,
  result:a.summary,effects:a.metrics,settled:a.settlement,unobserved:'tower trajectory / tower joint seal'}
 if(b.forge){
  reset(state);life('release',objectOf(b.sp).id);const off=snapshot()
  const c=arenaPair(H,off,args);cross.released={sha:c.summary.traceSha256,ticks:c.summary.observedTicks,
    verifiedSameTrace:a.summary.traceSha256===c.summary.traceSha256}
  // Removing a contract can legitimately change ordinary numeric stats for the bamboo weapon.
  // No tower-only matrix damage is added into arena. A different arena checksum alone is NOT proof of an arena branch.
 }
 ring.push(cross)
}
// Merely wearing the core in the artifact seat was not enough with no matching main manual.
for(const [id,tool,weapon,expected] of [['venom','venom_gourd','jiuyou_blade','venom_aura'],['orbit','star_cannon','zhoutian_ruler','orbit_array']]){
 const next={...base,...E.collectRelics(base,['relic_'+weapon])};reset(next);wear(tool);wear(weapon)
 const a=arenaPair(H,snapshot(),{master:'lu_qingsong',seed:17,assist:true,input:[]})
 assert(a.observerParity&&a.entry==='real-store-createMasterDuel'&&a.stats.actualForm===expected)
 ring.push({build:id+'-paired-weapon',scope:'arena/native-equipped-form',form:expected,result:a.summary,effects:a.metrics,settled:a.settlement})
}
await put('arena-scope.json',ring)
const rites=[]
for(const [kind,field,action] of [['breakthrough','tribulation','guardTribulation'],['refinery','refiningTrial','defendRefinement'],['ascension','ascensionTrial','defendAscension']]){
 const r=E.makeRiteFixture('relic_wooden_sword',kind,{withReload:true})
 const start=E.parseSave(E.serializeSave(r.started,now),now);assert(start)
 const controls=[]
 for(const use of [false,true]){
  reset(start);const open=get()[field];assert(open&&open.relicCharges>0)
  get().tick(open.strikeTimeLeft-.3)
  const before=get()[field];if(use)get()[action]('relic')
  const guarded=get()[field];assert.equal(guarded.guard,use?'relic':null)
  get().tick(guarded.strikeTimeLeft+.000001)
  const landed=get()[field];assert(landed?.lastHit)
  controls.push({guard:use,startingHP:before.hp,charged:before.relicCharges-guarded.relicCharges,afterHP:landed.hp,hit:landed.lastHit})
 }
 assert(controls[1].charged===1&&controls[0].charged===0&&controls[1].afterHP>controls[0].afterHP)
 rites.push({kind,origin:'prepared eligibility then native started rite, actual first strike in duplicate disposable worlds',
  startingOpening:start[field],controls,fullRiteWitness:r.ledger.completed[0],midwayReloaded:!!r.midway})
}
await put('rite-scope.json',rites)
console.log(JSON.stringify({react:combos.filter(x=>x.mode==='both').map(r=>[r.name,r.samples.map(x=>[x.floor,x.batches.length])]),
 arena:ring.map(r=>[r.build,r.form,r.result.result,r.result.observedTicks,r.released?.verifiedSameTrace])}))
}finally{Date.now=prior}
