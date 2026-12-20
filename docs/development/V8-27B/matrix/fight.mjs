import assert from 'node:assert/strict'
import {E} from './runtime.mjs'
import {plan,when,rng,q,hash} from './protocol.mjs'
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),point=(x,y)=>({type:'point',x:q(clamp(x,-5.5,5.5)),y:q(clamp(y,-3.3,3.3))})
const first=xs=>xs.length?xs[0]:null
const cache=new Map()
export function setup(stock,arm,floor,policy,cacheOn=true){
 const token=[stock.family,stock.stage,arm,floor,policy==='entrusted'?'entrusted':policy==='none'||policy==='stand'?'manual':'auto'].join('/')
 if(cacheOn&&cache.has(token))return cache.get(token)
 const part=stock.parts[arm],g=E.parseSave(part.save,when);assert(g)
 const o=g.relicLifetime.items.find(i=>i.id===part.uid);assert(o&&o.source===part.src&&o.species=== (['old','borrow'].includes(arm)?'relic_wooden_sword':stock.species),'matrix-original-identity-mismatch')
 if(part.ablate){assert.equal(o.aspect27,part.facet);delete o.aspect27} // QA intervention, no charge/refund and no substitution of the original.
 const p={...plan,auto:policy!=='none'&&policy!=='stand'}
 const s=policy==='entrusted'?E.autoHordeSetup(g,p,floor):E.makeHordeSetup(g,p,floor)
 if(!part.ablate&&['facet1','facet2'].includes(arm))assert(s.living?.some(v=>v.objectId===part.uid&&v.aspect27===part.facet),'authentic mark not fitted')
 if(part.ablate)assert(!s.living?.some(v=>v.objectId===part.uid&&v.aspect27))
 if(arm==='borrow')assert(s.living.some(v=>v.objectId===part.uid&&v.study26?.originId===part.donor),'borrow provenance mismatch')
 if(cacheOn)cache.set(token,s);return s
}
export function tape(stock,floor,policy,rep){
 const seed=(Math.imul(rep,0x735a2d)^Math.imul(floor,0x45d9f3b))>>>0,random=rng(seed),events=[]
 const add=(t,i)=>events.push({tick:t,input:i})
 if(policy==='none'||policy==='entrusted')return events
 if(policy==='stand'){// Manual guard/art, no motion, not default auto or input-free. Same timing across builds.
  add(1,{type:'mode',mode:'manual'})
  for(let t=45+Math.floor(random()*60);t<12400;t+=180+Math.floor(random()*45)){add(t,{type:'guard'});add(t+40,{type:'q'});add(t+95,{type:'art'})}return events
 }
 if(policy==='blind'){
  for(let t=1;t<12400;t+=230+Math.floor(random()*130)){
   add(t,point(random()*9-4.5,random()*6-3));add(t+28,{type:'dash'});if(random()<.6)add(t+95,{type:'guard'});add(t+163,{type:'mode',mode:'auto'})
  }return events
 }
 // Pre-record ONE cue-informed tape on the ordinary item and replay exactly that list in all seven arms.
 // No alternative sees future rolls, an opponent's future health, invalid buttons or tailored release times.
 const a=E.createArena(setup(stock,'plain',floor,'read')),alt=rep===419,f=stock.family,period=alt?54:72
 while(a.status==='running'){
  const t=a.tick+1
  if(t===1||t%period===0){const p=a.player,targets=a.enemies.filter(e=>e.hp>0&&e.spawnTick<=a.tick)
   const near=targets.sort((u,v)=>Math.hypot(u.x-p.x,u.y-p.y)-Math.hypot(v.x-p.x,v.y-p.y)||u.id-v.id)[0]
   const warned=a.hazards.some(h=>h.end>=a.tick&&h.end-a.tick<=55)
   let i
   if(warned&&p.ready.guard<=a.tick)i={type:'guard'}
   else if(near&&(t===1||t%(period*3)===0)){
    const stand=['earth_seal','iron_cleaver','water_mirror','jiuxiao_armor'].includes(f)!==alt
    if(stand)i=t===1?point(0,0):{type:'q'}
    else {const sign=(Math.floor(t/(period*3))%2)?1:-1;i=point(near.x+(alt?2.4:1.05)*sign,near.y+sign*.75)}
   }else i={type:(t%(period*2)===0?'art':'q')}
   E.queueInput(a,i);add(t,i)
  }
  E.stepArena(a)
 }
 return events
}
const compact=e=>[e.tick,e.kind,e.phase,e.source,e.target,e.damage,e.actual,e.poise,e.hp,e.enemyHp,e.shield,e.broken,e.x,e.y]
export function fight(stock,arm,floor,policy,rep,t,details=false){
 const part=stock.parts[arm],s=setup(stock,arm,floor,policy),a=E.createArena(s)
 const roster=a.enemies.map(e=>[e.id,e.role,e.x,e.y,e.maxHp,e.maxPoise,e.spawnTick,e.wave??1])
 let n=0,activePeak=0,hazardPeak=0;while(a.status==='running'){
  const next=a.tick+1;while(t[n]?.tick===next)E.queueInput(a,t[n++].input);E.stepArena(a)
  if(a.tick%60===0){activePeak=Math.max(activePeak,a.enemies.filter(e=>e.hp>0&&e.spawnTick<=a.tick).length);hazardPeak=Math.max(hazardPeak,a.hazards.length)}
 }
 const z=E.inkResult(a),fact=E.readAspectCombat27(a,part.uid),trail=E.relicTrail(a),hits=a.log,study=trail.filter(e=>e.study26),touches=study.filter(e=>e.phase==='hit'&&e.amount>0)
 const observed=fact.ok?{releases:fact.releaseCount,charge:fact.abilityChargeSpent,hit:fact.contacts.filter(e=>e.amount>0).length,damage:q(fact.actualHealthDebited),stops:fact.interrupts,push:fact.displacements,expiry:fact.expiredMarks,first:first(fact.contacts.filter(e=>e.amount>0).map(e=>[e.tick,e.target,q(e.amount),e.why??null])),why:fact.observation}:null
 assert(!fact.ok||observed.damage>=0&&observed.hit<=fact.contacts.length)
 const info={arm,reason:z.reason,ticks:z.ticks,hp:q(z.hp),enemyHp:q(z.enemyHp),roster:hash(roster),trace:hash(hits.map(compact)),physics:hash(trail.map(e=>[e.tick,e.strand,e.root,e.phase,e.target,e.amount,e.from,e.at,e.to,e.enemyAt])),
  actions:z.tape.length,hits:hits.length,trail:trail.length,peak:a.livePeak??0,activePeak,hazardPeak,fact:observed,study:{hit:touches.length,damage:q(touches.reduce((s,h)=>s+h.amount,0)),emissions:study.filter(e=>e.phase==='launch').length}}
 assert(info.peak<=9);return details?{info,setup:s,roster,submitted:t,accepted:z.tape,native:hits,flights:trail,result:z,fact}:info
}
