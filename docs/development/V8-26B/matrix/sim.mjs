import assert from 'node:assert/strict'
import {E,P,get,opening} from './stock.mjs'
import {round,hash,rng,seedFor} from './cases.mjs'
const policyFor=i=>i%2?'practised':'occasional'
export function duel(setup,seed,policy,recipe,details=false){
 const a=E.createArena(setup),basic=policy==='none'?[]:policy==='idle'?[{tick:1,input:{type:'mode',mode:'manual'}}]:P.tapeFor(seed,policy==='blind'?'occasional':['adaptive','fixed-adaptive'].includes(policy)?'practised':policy)
 let cursor=0,shotPeak=0,observedWhite=0,marks=0,activePeak=0,adapted=0,built=[],nextRead=0;let peakChaser=0,lastChaser=new Map();const path=[],windows=new Set(),r=rng(seed^0x13a9461),events=[]
 // Adaptive operator reads only currently visible issued warnings, opponent positions and its own equipment.
 // A cast that is never emitted cannot trigger an input. Its response time is not the opponent's future HP.
 const reacting=policy==='adaptive',reaction=12+Math.floor(r()*15)
 while(a.status==='running'){
  const t=a.tick+1
  while(basic[cursor]?.tick===t){
    const x=basic[cursor++].input
    E.queueInput(a,x);if(reacting)built.push({tick:t,input:x})
  }
  if(reacting&&a.tick>=nextRead&&a.tick>1&&a.tick%12===0){
    // No future simulation or enemy HP oracle. All tests are current cues: telegraph geometry, active shots,
    // current hand/ward, active opponent coordinates and motion of one's own already-launched strand.
    const k=recipe.key,p=a.player,ready=p.ready,dx=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y)
    const near=a.enemies.filter(e=>e.spawnTick<=a.tick&&e.hp>0).sort((x,y)=>dx(x,p)-dx(y,p)||x.id-y.id)
    const alarm=a.hazards.filter(h=>h.end>=a.tick&&h.end-a.tick<=reaction).sort((x,y)=>x.end-y.end)[0]
    const nearShot=a.shots.find(sh=>dx(sh,p)<=1.7&&(p.x-sh.x)*sh.vx+(p.y-sh.y)*sh.vy>0)
    const point=(x,y)=>({type:'point',x:round(Math.max(-7,Math.min(7,x))),y:round(Math.max(-7,Math.min(7,y)))})
    const hand=a.living?.find(l=>l.spec.study26?.key===k)
    let input=null,pause=42
    if(k==='mirror-turn'&&ready.guard<=a.tick&&(nearShot||alarm&&!alarm.white))input={type:'guard'}
    else if(k==='silk-recall'&&near[0]&&hand?.channel.flights.some(f=>!f.returning)){
     const e=near[0],r=Math.max(.1,dx(e,p)),sgn=a.tick%5<2?-1:1
     input=point(p.x+.95*(e.x-p.x)/r-1.65*sgn*(e.y-p.y)/r,p.y+.95*(e.y-p.y)/r+1.65*sgn*(e.x-p.x)/r);pause=88
    }else if(k==='iron-set'&&near[0]&&dx(near[0],p)<3.9&&!alarm&&!nearShot&&a.tick-p.lastMove<25){input=point(p.x,p.y);pause=112}
    else if(k==='seal-pin'&&alarm&&!alarm.barrage&&ready.guard<=a.tick){input={type:'guard'};pause=66}
    else if(k==='gourd-cache'&&near.length>=2&&!alarm){
      const j=near.slice(1,5).find(z=>dx(near[0],z)<2.6)
      if(j){input=point((near[0].x+j.x)/2-.8,(near[0].y+j.y)/2+.45);pause=144}
    }else if(k==='robe-answer'&&alarm){
      if(p.shield>0&&!alarm.white){input=point(p.x,p.y);pause=96}
      else if(alarm.white&&ready.guard<=a.tick)input={type:'guard'}
    }else if(!k&&alarm?.white&&ready.guard<=a.tick)input={type:'guard'}
    if(!input&&nearShot&&ready.dash<=a.tick&&k!=='mirror-turn'&&(k!=='robe-answer'||p.shield<=0))input={type:'dash'}
    if(input){E.queueInput(a,input);built.push({tick:t,input});adapted++;nextRead=a.tick+pause}
  }
  E.stepArena(a)
  if(a.tick===1||a.tick===12||a.tick===24||a.tick===48||a.tick===96||a.tick===144)path.push([a.player.x,a.player.y])
  if(a.tick%12===0){
   shotPeak=Math.max(shotPeak,a.shots.length)
   if(a.hazards.some(h=>h.white&&h.end-a.tick>=0&&h.end-a.tick<=30))observedWhite++
   if(a.forecast.now)windows.add(a.forecast.now)
   let act=0,marked=false
   for(const e of a.enemies)if(e.spawnTick<=a.tick&&e.hp>0){
    act++;if(e.markUntil>a.tick)marked=true
    if(e.role==='追'){const xy=lastChaser.get(e.id);if(xy)peakChaser=Math.max(peakChaser,10*Math.hypot(e.x-xy[0],e.y-xy[1]));lastChaser.set(e.id,[e.x,e.y])}
   }
   activePeak=Math.max(activePeak,act);if(marked)marks++
  }
 }
 const z=E.inkResult(a),facts=E.trialBattleFacts24(a),trail=E.relicTrail(a)
 const hits=trail.filter(e=>e.phase==='hit'&&(e.amount??0)>0)
 const shots=a.log.filter(e=>e.kind==='血潮').length
 const info={reason:z.reason,ticks:z.ticks,hp:z.hp,enemyHp:z.enemyHp,damage:facts.damage,taken:facts.damageTaken,
  killed:facts.defeated,standing:facts.standingIds.length,reserve:facts.reserveIds.length,hits:facts.hits,
  incoming:facts.incomingContacts,landedRoots:new Set(hits.map(e=>[e.lane,e.root].join(':'))).size,contacts:hits.length,
  misses:trail.filter(e=>e.phase==='miss').length,forgeDamage:round(hits.reduce((n,e)=>n+e.amount,0)),
  breaks:a.log.filter(x=>x.broken).length,parries:facts.parried,intercepts:facts.intercepted,guardedDamageGap:round(a.log.filter(e=>e.kind==='来'&&e.phase==='护').reduce((s,e)=>s+Math.max(0,e.damage-e.actual),0)),
  studied:{emissions:trail.filter(e=>e.study26&&e.phase==='launch').length,events:trail.filter(e=>e.study26).length,hits:hits.filter(e=>e.study26).length,damage:round(hits.filter(e=>e.study26).reduce((s,e)=>s+e.amount,0)),intercepted:a.log.filter(e=>e.intercept26).length},
  abilities:{shortPaidHits:a.log.filter(e=>e.target>0&&e.actual>0&&['露','群','会','隙','渡','真'].includes(e.phase)).length,poiseOpenHits:a.log.filter(e=>e.target>0&&e.actual>0&&e.phase==='空门').length,peakObservedChaserSpeed:round(peakChaser),volleyEmissions:shots,shotPeakSampled:shotPeak,activePeakSampled:activePeak,markedIntervals:marks,whiteLast30Sampled:observedWhite,terrainTags:[...windows]},
  play:{adapted,tape:hash(basic),path:hash(path),applied:hash(z.tape),used:z.tape.length},native:hash(a.log),physical:hash(trail),
  // Exclude lesson IDs, labels, source descriptions and narrative reasons. A renamed flight is not a new trajectory.
  contactShape:hash(a.log.map(e=>[e.tick,e.kind,e.phase,e.source,e.target,e.damage,e.actual,e.poise,e.hp,e.enemyHp,e.shield,e.broken,e.x,e.y])),
  trajectoryShape:hash(trail.map(e=>[e.tick,e.lane,e.root,e.strand,e.phase,e.target,e.from,e.via,e.to,e.at,e.enemyAt??null,e.amount,e.pressure25?.poise??null,e.pressure25?.broken??null])),
  peak:a.livePeak??0,ideal:a.decisions.filter(v=>v.risk>0).length}
 assert(Math.abs(facts.damage+z.enemyHp-a.enemies.reduce((n,e)=>n+e.maxHp,0))<.02)
 assert(info.killed+info.standing+info.reserve===a.enemies.length)
 assert(a.livePeak===undefined||a.livePeak<=9)
 return {info,z,a,trail,extra:details?{inputs:z.tape,controls:reacting?built:basic,decisions:a.decisions,log:a.log,trail,result:z,setup,path}:undefined}
}
export function runOpened(setup,meta,arm,block,rep,policy,keep=false){
 const p=policy??policyFor(rep),salt=['adaptive','fixed-adaptive'].includes(p)?'adaptive':p==='blind'?'blind':block,seed=seedFor(salt,meta.floor,rep,p==='fixed-adaptive'?'adaptive':p),{info,z,extra}=duel(setup,seed,p,arm,keep)
 return {row:{block,floor:meta.floor,realm:meta.realm,build:arm.id,rep,policy:p,seed,enemy:meta.enemyDigest,...info},z,extra}
}
export function firstDiff(left,right){
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),streams=['log','trail','inputs','decisions']
 const cuts={}
 for(const key of streams){const a=left[key],b=right[key];let i=0;while(i<Math.min(a.length,b.length)&&eq(a[i],b[i]))i++
  if(i<a.length||i<b.length)cuts[key]={index:i,tick:([a[i]?.tick??a[i]?.at,b[i]?.tick??b[i]?.at].filter(Number.isFinite).sort((a,b)=>a-b)[0]??null),left:a[i]??null,right:b[i]??null}
 }
 return cuts
}
