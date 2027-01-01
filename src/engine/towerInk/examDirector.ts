import { absoluteWindow, isOpen, lookupFloor, lookupWindow, type Exam, type Win } from '../../data/v15Combat'
import { active, boundedFor, clockwise, delta, distance, dot, inLane, offset, point, segmentDistance, toward } from './geometry'
import { lockAssault, registerCover, resolveAssault, type Assault } from './assault'
import { musterExam, type ExamResponse, type RedCircle } from './examStage'
import { arenaPhase, combatAttempt } from './observation'
import { body, clearPath, enemyUid, nativeRoot, tactics, target } from './tactics'
import { bindProjectile, interruptOption } from './primitives'
import type { ArenaEnemy, ArenaState, Point, Shot } from './types'
import type { BattlePart } from './moves'

interface Threat {
  attemptID:string
  wave:number
  marker:RedCircle
  source:ArenaEnemy
  root:string
  phase:string
  cycle:number
  due:number
  cancelled:boolean
  second:boolean
  counted:boolean
  group:ArenaEnemy[]
  firstContact?:number
  assault?:Assault
  projectile?:Shot
  returned?:{due:number,at:Point}
  passed?:boolean
  volley?:Shot[]
  hold:number
  disabled:Set<ArenaEnemy>
  requested?:number
  safe?:boolean
  reverseAt?:number
}
interface Director {
  exam:Exam
  win:Win
  batch:ArenaEnemy[]
  next:number
  second:boolean
  cycle:number
  seen:Set<string>
  metrics:Record<string,number>
  threat?:Threat
  previous?:Threat
  wasted:boolean
  partial:boolean
  attacks:number
  nextAttack:number
}
const directors=new WeakMap<ArenaState,Director>()
// Optional, read-only evidence for a recorded presentation. Ordinary
// diagnosis and practice runs retain the compact Wave 2 event stream.
const detailed = new WeakSet<ArenaState>()
export function traceExamContacts(s: ArenaState) { detailed.add(s) }
function report(s:ArenaState,t:Threat,type:string,before:number|null,after:number,unit:string,
  family='exam',native=false,uid:string|null=t.marker.targetUID,part:string|null=t.marker.partUID) {
  const r=t.marker
  combatAttempt(s).ledger.observe?.({rootEventID:t.root,parentID:native?null:t.root,causeID:native?null:t.root,
    tick:s.tick,origin:native?'native':'derived',sourceUID:native?enemyUid(t.source):'exam/director',targetUID:uid,
    phaseID:t.phase,partUID:part,castUID:r.castUID,family,type,before,after,unit,terminal:false,accepted:true,rejection:null})
}

export function startExam(s:ArenaState) {
  if(!s.exam) return
  const exam=lookupFloor(s.setup.floor)!
  const batch=musterExam(s,exam)
  directors.set(s,{exam,batch,win:lookupWindow(exam.questionId)!,cycle:0,second:false,wasted:false,partial:false,
    next:s.stageStartTick+exam.timing.firstTellTick,seen:new Set(),attacks:0,nextAttack:s.stageStartTick+168,
    metrics:Object.fromEntries(exam.autoPass.anyOf.map(a=>[a.metric,0]))})
}
function metric(s:ArenaState,d:Director,key:string,value:number,maximum=false) {
  d.metrics[key]=maximum?Math.max(value,d.metrics[key]):d.metrics[key]+value
  s.exam!.passed=d.exam.autoPass.anyOf.some(a=>d.metrics[a.metric]>=a.value)
}
function chooseSource(d:Director) {
  const live=d.batch.filter(e=>e.hp>0)
  switch(d.exam.questionId) {
    case 'Q1':return live.find(e=>!e.bossId)
    case 'Q2':return live.find(e=>e.archetype==='archer_spirit'||e.archetype==='shaman_lantern')
    case 'Q3':return live.find(e=>e.poise>0)
    case 'Q4':return live.filter(e=>e.bossId||e.archetype==='blink_assassin')[Number(d.second)]??live.find(e=>e.bossId||e.archetype==='blink_assassin')
    case 'Q5':return live[0]
    case 'Q6':return live.find(e=>e.archetype==='laser_obelisk')
    case 'Q7':return live.find(e=>e.archetype==='shaman_lantern'||e.archetype==='brood_mother')
    case 'Q8':return live.find(e=>e.bossId||e.archetype==='archer_spirit')
  }
}
function launch(s:ArenaState,d:Director) {
  const {tick,player:p}=s, hud=s.exam!, q=hud.questionId, w=d.win
  const [openTick,closeTick]=absoluteWindow(w,tick)
  const due=tick+({Q1:360,Q2:360,Q3:360,Q4:168,Q5:240,Q6:300,Q7:300,Q8:240})[q]
  const source=chooseSource(d)
  if(!source || due>s.stageStartTick+d.exam.timing.deadlineTicks) return
  if(q==='Q5') hud.phase++
  const castUID=d.exam.encounterId+'/'+d.cycle+'/'+Number(d.second)
  const partUID=['Q3','Q6','Q7','Q8'].includes(q)?'part/'+castUID+'/'+source.id:null
  const from=point(source),to=point(p)
  const marker:RedCircle={castUID,sourceUID:enemyUid(source),targetUID:enemyUid(source),partUID,windowId:w.windowId,
    tellTick:tick,openTick,closeTick,geometry:w.geometry,from,to,normal:toward(source,p),radius:source.radius,state:'tell'}
  const assault=q==='Q4'?lockAssault(s,source,marker,d.second):undefined
  const candidates=d.batch.filter(e=>e.hp>0 && !e.bossId)
  const group=q==='Q6'?candidates.filter(e=>e.archetype==='laser_obelisk'):
    q==='Q7'?candidates.filter(e=>e!==source&&e.archetype!=='brood_mother').slice(-2):
    q==='Q2'?candidates.filter(e=>e.archetype==='archer_spirit'||e.archetype==='shaman_lantern'):candidates
  if(q==='Q1') {marker.radius=1.6;marker.to=point(p)}
  if(q==='Q3') {marker.to=boundedFor(s,offset(source,marker.normal,4.2));marker.radius=.48}
  if(q==='Q5') {
    marker.normal={x:(d.cycle%2===0?1:-1)*(d.exam.placementWorld.mirrorX?-1:1),y:0}
    marker.to=offset(source,marker.normal,2.45)
  }
  if(q==='Q6'||q==='Q7')marker.to=point(source)
  if(q==='Q8')marker.radius=.7
  const kind=q==='Q8'?'projectile':'cast'
  const ids=['shot/'+castUID,'player',marker.targetUID,...d.batch.map(enemyUid),...(s.guardians??[]).map(g=>g.id)]
  const root=nativeRoot(s,kind,enemyUid(source),source.hp,ids,openTick,closeTick,true)
  if(!root) return
  const t:Threat={attemptID:combatAttempt(s).ledger.attemptID,wave:s.flow.wave,source,marker,root,due,phase:arenaPhase(s),cycle:d.cycle,second:d.second,assault,
    group,disabled:new Set(),hold:0,cancelled:false,counted:false}
  d.threat=t
  hud.redCircle=marker
  source.lastCastTick=tick
  if(q==='Q8') {
    const speed=distance(source,p)/96
    if(speed<=0) {d.threat=undefined;delete hud.redCircle;return}
    t.projectile={...from,source:source.id,vx:marker.normal.x*speed,vy:marker.normal.y*speed,until:due,damage:s.setup.enemy.attack*.52}
    bindProjectile(t.projectile,root,'shot/'+castUID,t.phase)
    s.shots.push(t.projectile)
    const st=tactics(s)
    st.core={uid:partUID!,enemy:source,until:due,received:0}
  }
  if(['Q2','Q4','Q6','Q7'].includes(q)) tactics(s).casts.set(source,{uid:castUID,until:closeTick})
  report(s,t,q==='Q4'?'assault.locked':'exam.tell',0,1,'cast',kind,true)
  if(q==='Q4'&&!d.second){ d.second=true;d.next=tick+360 }
  else {
    d.next=tick+d.exam.timing.repeatEveryTicks-(d.second?360:0)
    d.second=false
    d.cycle++
  }
}

export function currentExamResponse(s:ArenaState):ExamResponse|undefined {
  if(s.status!=='running'||s.chainTransition||!s.exam)return
  const t=directors.get(s)?.threat
  if(!t||t.cancelled||t.marker.state==='answered'||s.tick>=t.marker.closeTick||t.phase!==arenaPhase(s))return
  const {castUID,windowId,targetUID,partUID}=t.marker
  return {type:'examRespond',attemptID:combatAttempt(s).ledger.attemptID,waveID:s.flow.wave,phaseID:t.phase,
    castUID,rootEventID:t.root,windowId,targetUID,partUID}
}
export function requestExamResponse(s:ArenaState,input:ExamResponse) {
  const current=currentExamResponse(s),t=directors.get(s)?.threat
  if(!t||!current||!sameWindow(s,t)||!t.source.hp||!s.enemies.includes(t.source)||t.requested===s.tick||s.tick<s.exam!.responseReadyAt||
    !Object.keys(current).every(k=>current[k as keyof ExamResponse]===input[k as keyof ExamResponse])) return false
  if(t.projectile && !s.shots.includes(t.projectile))return false
  t.requested=s.tick
  s.tally.manual=true
  s.player.aim=point(t.source)
  return true
}
function sameWindow(s:ArenaState,t:Threat) {
  return t.phase===arenaPhase(s)&&!t.cancelled && t.marker.state!=='answered' && s.player.hp>0 &&
    isOpen(s.tick,[t.marker.openTick,t.marker.closeTick])
}
export function wantsExamStrike(s:ArenaState) {
  const t=directors.get(s)?.threat
  return t?.requested===s.tick && s.exam?.questionId!=='Q8' && t.source.hp>0
}

function witness(s:ArenaState,d:Director,t:Threat,before:number,after:number,unit:string,uid?:string) {
  if(t.marker.state==='answered') return
  // The counterstrike targets the attacker. The original assault.locked row
  // retains the victim, including a rear guardian or the player.
  const actor = detailed.has(s) && t.assault ? enemyUid(t.source) : uid
  report(s,t,d.win.witness,before,after,unit,'exam',false,actor)
  t.marker.state='answered'
  s.exam!.lastAnswerTick=s.tick
}
// A lethal hit presents its native pre-debit contact, never an already
// dead body or a reconstructed target from a previous tick.
function pay(s:ArenaState,d:Director,t:Threat,members:ArenaEnemy[],apply:()=>void,hits:ExamContact[]=[]) {
  const {player:p,tick}=s
  if(!sameWindow(s,t)||tick<s.exam!.responseReadyAt||!members.length)return
  const targets=members.map(e=>target(s,enemyUid(e),hits.find(h=>h.e===e)?.before??e.hp,p,e))
  if(t.projectile) targets[0]=target(s,'shot/'+t.marker.castUID,1,p,t.projectile)
  return tactics(s).arbiter.resolve(t.root,tick,s.flow.wave,[{priority:'exam',id:d.win.windowId,family:d.win.family,
    actor:body(s,'player',p.hp),targets,
    eligible:true,cost:12,close:t.marker.closeTick,apply:()=>{
      s.exam!.responseReadyAt=tick+12
      apply()
    }}])
}

export interface ExamContact { e:ArenaEnemy, before:number, poise:number, actual:number }
export function examContacts(s:ArenaState,kind:BattlePart,hits:ExamContact[]) {
  const d=directors.get(s),t=d?.threat
  if(!d||!t||!hits.length||t.phase!==arenaPhase(s)) return
  const {source:e,marker:r}=t,p=s.player,q=d.exam.questionId
  const live=hits.filter(h=>h.actual>0 && h.before>0)
  const hit=live.find(h=>h.e===e)
  if(q==='Q1') {
    const cohort=[...new Set(live.filter(h=>t.group.includes(h.e)&&distance(h.e,r.to)<=1.6).map(h=>h.e))]
    if(t.firstContact!==undefined && s.tick>t.firstContact && s.tick-t.firstContact<=240 &&
      live.some(h=>!h.e.hp&&t.group.includes(h.e))) s.exam!.mastery=true
    if(cohort.length>=3&&sameWindow(s,t)) {
      const nearest=cohort.sort((a,b)=>distance(p,a)-distance(p,b)||a.id-b.id).slice(0,3)
      pay(s,d,t,nearest,()=>{
        if (detailed.has(s)) for (const m of nearest) {
          const h = live.find(x => x.e === m)!
          report(s,t,'exam.evidence.live-hit',h.before,h.before-h.actual,'hp','exam',false,enemyUid(m))
        }
        t.firstContact=s.tick
        witness(s,d,t,0,nearest.length,'contacts',enemyUid(nearest[0]))
      },live)
    }
    return
  }
  if(!hit) return
  if(q==='Q3') {
    if(hit.poise>0 && !e.poise&&e.openUntil>s.tick) {
      if(!t.counted) metric(s,d,'realOpenings',1)
      t.counted=true
      t.firstContact=s.tick
      if(sameWindow(s,t)&&distance(e,p)<=1.7&&dot(toward(e,p),r.normal)>=Math.cos(40*Math.PI/180))
        pay(s,d,t,[e],()=>{
          if (detailed.has(s)) {
            report(s,t,'exam.evidence.shell',hit.poise,0,'poise')
            report(s,t,'exam.evidence.exposed',0,1,'open')
          }
          witness(s,d,t,hit.poise,0,'poise')
        },live)
    } else if(t.firstContact!==undefined&&s.tick>t.firstContact&&e.openUntil>s.tick) s.exam!.mastery=true
    return
  }
  if(q==='Q5') {
    const dist=distance(e,p)
    if(kind==='环'&&(dist<1.8||dist>3.2))return
    if(!isOpen(s.tick,[r.openTick,r.closeTick]))return
    if(dot(toward(e,p),r.normal)<Math.SQRT1_2||dist>2.45||!clearPath(s,p,e)) {
      d.wasted=true
      return
    }
    if(!d.seen.has(t.phase)) {
      d.seen.add(t.phase)
      metric(s,d,'distinctExposedPhasesHit',1)
      report(s,t,'exam.phase.exposed',hit.before,hit.before-hit.actual,'hp')
      s.exam!.mastery=d.seen.size===2 && d.cycle===2 && !d.wasted
    }
    if(dist<=2.4)pay(s,d,t,[e],()=>{
      if (detailed.has(s)) report(s,t,'exam.evidence.exposed-hit',hit.before,hit.before-hit.actual,'hp')
      witness(s,d,t,hit.before,hit.before-hit.actual,'hp')
    },live)
    return
  }
  if(!sameWindow(s,t)||!clearPath(s,p,e)) return
  if((q==='Q6'&&distance(p,e)<=4 || q==='Q7'&&distance(p,e)<=3.1) && !e.hp) {
    pay(s,d,t,[e],()=>{
      if (detailed.has(s)) report(s,t,'exam.evidence.part-life',hit.before,0,'hp')
      witness(s,d,t,hit.before,0,'hp')
      t.cancelled=true
    },live)
    return
  }
  if(!e.hp || tactics(s).casts.get(e)?.uid!==r.castUID)return
  if(q==='Q2' && (distance(p,e)>5.2||active(s).some(m=>m!==e&&m.role==='挡'&&inLane(m,p,e,.55)))) return
  if(q==='Q4' && distance(p,e)>1.35+1e-9) return
  if(q==='Q7' && distance(p,e)>3.1) return
  if(q==='Q2'||q==='Q4'||q==='Q7') pay(s,d,t,[e],()=>{
    t.cancelled=true
    s.tally.interrupts++
    tactics(s).casts.delete(e)
    if (detailed.has(s)) {
      report(s,t,'exam.evidence.cast-cancel',1,0,'cast','exam',false,enemyUid(e))
      if (q==='Q4') report(s,t,'exam.evidence.real-body-hit',hit.before,hit.before-hit.actual,'hp','exam',false,enemyUid(e))
    }
    if(q==='Q4')t.reverseAt=s.tick+24
    else witness(s,d,t,1,0,'cast')
  })
}

function steer(s:ArenaState,t:Threat) {
  const p=s.player, q=s.exam!.questionId,r=t.marker,e=t.source
  if(s.mode!=='auto'||t.cancelled||!e.hp) return
  if(s.setup.oldBossAwe && !e.bossId)return
  if(q==='Q4') {
    if(!t.assault?.victim) {
      const lateral=clockwise(r.normal)
      const sign=dot(delta(r.from,p),lateral)>=0?1:-1
      const origin=t.assault?.leap?r.to:offset(r.from,r.normal,1.35)
      const options=[sign,-sign].map(k=>offset(origin,lateral,k*(t.assault?.leap?1.6:1.2)))
      const dest=options.find(pos=>clearPath(s,p,pos))
      if(dest)p.destination=dest
    }
    return
  }
  if(q==='Q5') {
    const reach=s.config.form==='周天'?2.35:1.45
    p.destination=boundedFor(s,offset(e,r.normal,reach))
  }
  if(q==='Q6')p.destination=point(e)
  if(q==='Q3')p.destination=offset(e,r.normal,1.25)
  if(q==='Q2'||q==='Q7')p.destination=offset(e,toward(e,p),1.8)
  if(q!=='Q8')p.aim=point(e)
}

export function beforeExamInput(s:ArenaState) {
  if(!s.exam)return
  if(s.tick===s.stageStartTick+1) startExam(s)
  const d=directors.get(s)
  if(!d)return
  const prior=d.previous
  if(prior?.reverseAt===s.tick && prior.phase===arenaPhase(s))witness(s,d,prior,1,0,'cast')
  if(!d.threat && s.tick>=d.next && d.cycle<d.exam.timing.maxCycles) launch(s,d)
  const t=d.threat
  if(!t)return
  if(t.assault) {
    t.assault.previous=point(t.assault.victim??s.player)
    if(t.assault.cover)t.assault.coverPrevious=point(t.assault.cover)
  }
  const r=t.marker
  if(r.state!=='answered')r.state=s.tick<r.openTick?'tell':s.tick<r.closeTick?'open':'missed'
}
export function guideExam(s:ArenaState) {
  const t=directors.get(s)?.threat
  if(t) steer(s,t)
}

/** Exam formations spend the existing wave budget. They replace, rather than
 * stack with, the former hard-wall and signature attack schedulers. */
export function moveExamBody(s:ArenaState,e:ArenaEnemy) {
  const d=directors.get(s)
  if(!s.exam || !d || !d.batch.includes(e)) return false
  const q=d.exam.questionId,t=d.threat,p=s.player
  if(e.openUntil && e.openUntil<=s.tick) {e.openUntil=0;e.poise=e.maxPoise}
  if((e.stunUntil??0)>s.tick||s.frozenUntil>s.tick||t?.source===e&&q!=='Q1')return true
  const melee=q==='Q1'||q==='Q4'||q==='Q3'&&(!s.setup.grandStage!.isDomainBoss||!!e.bossId)
  if(melee || distance(p,e)>6) {
    const aim=q==='Q1'?(t?.marker.to??p):p
    const reach=q==='Q1'?.45:q==='Q3'?1.55:3
    const step=Math.min(distance(e,aim)-reach,s.setup.enemy.speed*(q==='Q1'?.025:.022))
    if(step>0)Object.assign(e,offset(e,toward(e,aim),step))
  }
  if(s.tick>=d.nextAttack && q!=='Q4') {
    const available=d.batch.filter(m=>m.hp>0)
    if(available[d.attacks%available.length]===e) {
      d.attacks++
      d.nextAttack=s.tick+(d.batch[0].bossId?342:300)
      const line=d.attacks%2===0
      s.hazards.push({source:e.id,shape:line?'line':'circle',from:point(e),to:line?
        offset(e,toward(e,p),12):point(p),start:s.tick,end:s.tick+88,radius:line?1.1:d.exam.role==='guest'?1.95:4.1,
        sequence:++e.sequence,white:line,
        // Towers that can fire their own separate lightning share the incoming budget.
        damage:s.setup.enemy.attack*(q==='Q6' && d.batch[0].bossId ? d.exam.formation[0].hpShareBps/10000:1),
        name:line?'贯穿':'震地'})
    }
  }
  return true
}

function returnBolt(s:ArenaState,d:Director,t:Threat) {
  const m=t.projectile!,st=tactics(s),core=st.core,r=t.marker
  if(t.returned) {
    if(t.returned.due===s.tick && core?.uid===r.partUID && core.enemy.hp>0 &&
      distance(t.returned.at,core.enemy)<=.45 && clearPath(s,r.to,core.enemy)) {
      // One pending delivery is settled. Contact stuns the core, it does not damage HP.
      if (detailed.has(s)) report(s,t,'exam.evidence.return-core-hit',1,0,'pending-delivery','exam',false,enemyUid(core.enemy))
      core.received++
      core.enemy.stunUntil=s.tick+36
      witness(s,d,t,core.received-1,core.received,'delivery')
    }
    return
  }
  if(core?.received && r.state!=='answered') {
    witness(s,d,t,0,core.received,'delivery')
    t.safe=true
  }
  if(!s.shots.includes(m)||m.blockable===false||(m.frozenUntil??0)>s.tick) return
  const next={x:m.x+m.vx,y:m.y+m.vy}
  r.to=point(m)
  const overlap=segmentDistance(s.player,m,next)
  if(!sameWindow(s,t))return
  // The live ray has actually passed the body plane without touching it.
  if(overlap>.43 && dot(delta(m,s.player),r.normal)>=0 && dot(delta(next,s.player),r.normal)<0)t.safe=true
  if(overlap>.7)return
  if(s.mode==='auto'||t.requested===s.tick||s.player.guardUntil>s.tick) {
    if(core?.enemy.hp && clearPath(s,m,core.enemy) && (s.tick>=s.player.ready.guard||s.player.guardUntil>s.tick))
      pay(s,d,t,[core.enemy],()=>{
        s.shots.splice(s.shots.indexOf(m),1)
        if (detailed.has(s)) report(s,t,'exam.evidence.projectile-intercept',1,0,'projectile','exam',false,'shot/'+r.castUID)
        s.player.guardUntil=s.tick
        s.player.ready.guard=Math.max(s.player.ready.guard,s.tick+432)
        s.tally.guards++
        t.safe=true
        t.returned={due:s.tick+18,at:point(core.enemy)}
      })
  }
  if(s.tick<s.player.dashUntil&&overlap>.43)t.safe=true
}

function firePair(s:ArenaState,t:Threat) {
  if(!t.source.hp||t.cancelled) return
  t.volley=[-.18,.18].map(angle=>{
    const u=toward(t.source,s.player)
    return {...point(t.source),source:t.source.id,until:t.due,
      vx:(u.x-angle*u.y)*.048,vy:(u.y+angle*u.x)*.048,damage:s.setup.enemy.attack*.35}
  })
  s.shots.push(...t.volley)
}

export function afterExamActions(s:ArenaState) {
  const d=directors.get(s),t=d?.threat
  if(!d||!s.exam)return
  // C4 victory belongs to the principal. Retiring the escorts is neither
  // damage nor a kill and cannot pay seals, kills or a second boss reward.
  if(d.batch[0].bossId && !d.batch[0].hp) {
    for(const escort of d.batch.slice(1)) if(escort.hp>0) {
      escort.escaped=true
      escort.hp=0
    }
    return
  }
  if(!t)return
  const {marker:r,source:e}=t,q=d.exam.questionId
  const p=s.player,tick=s.tick,elapsed=tick-r.tellTick
  if(t.phase!==arenaPhase(s)) {d.partial=true;d.threat=undefined;return}
  if(t.assault && (s.guardianOrder==='protect'||t.assault.victim&&s.mode==='auto'))
    registerCover(s,t.assault,r,t.root)
  if(sameWindow(s,t) && ['Q2','Q4','Q6','Q7'].includes(q) && e.hp>0) {
    const opt=interruptOption(s,e,r.castUID,r.closeTick,t.root,()=>{t.cancelled=true})
    if(opt)tactics(s).arbiter.resolve(t.root,tick,s.flow.wave,[opt])
  }
  if(t.reverseAt===tick)witness(s,d,t,1,0,'cast')
  if(q==='Q8')returnBolt(s,d,t)
  if(q==='Q2'&&tick===r.closeTick) firePair(s,t)
  if(q==='Q6') {
    if(distance(p,e)<=.8 && e.hp>0) {
      if(++t.hold===72) {
        t.disabled.add(e)
        t.cancelled=true
        e.stunUntil=t.due+1
      }
    } else t.hold=0
    if(elapsed<=240&&t.group.length===2&&t.group.every(m=>!m.hp||t.disabled.has(m)))s.exam.mastery=true
  }
  if(q==='Q3' && tick===r.closeTick && e.hp && e.poise>0 && !t.counted) {
    const end=boundedFor(s,offset(r.from,r.normal,4.2))
    const column=s.obstacles?.filter(o=>o.hp>0 && o.kind==='pillar' && o.until>tick &&
      segmentDistance(o,r.from,end)<=o.radius+r.radius).sort((a,b)=>distance(a,r.from)-distance(b,r.from))[0]
    if(column) {
      Object.assign(e,offset(r.from,r.normal,Math.max(0,distance(column,r.from)-column.radius-r.radius)))
      column.hp--
      e.poise=0
      e.openUntil=tick+360
      e.stunUntil=tick+120
      t.counted=true
      metric(s,d,'realOpenings',1)
    } else Object.assign(e,end)
  }
  if(q==='Q5'&&elapsed===96&&e.hp>0) {
    const heavy=s.setup.enemy.attack*1.6
    s.hazards.push({source:e.id,shape:'line',from:point(e),to:offset(e,toward(e,p),6),start:tick,end:tick+72,
      radius:.8,sequence:++e.sequence,white:true,damage:heavy,name:'换面重击'})
  }
  if(q==='Q4' && !t.cancelled && e.hp>0) Object.assign(e,r.from)
  if(tick!==t.due) return
  switch(q) {
    case 'Q1':metric(s,d,'cohortUniqueDefeats',t.group.filter(m=>!m.hp&&!m.escaped).length,true);break
    case 'Q2': {
      const stopped=t.group.filter(m=>!m.hp || m===e && t.cancelled).length
      metric(s,d,'remoteThreatsStopped',stopped,true)
      metric(s,d,'destroyedProjectileCount',t.volley?.filter(m=>m.blocked).length??0,true)
      if(stopped>=2)s.exam.mastery=true
      break
    }
    case 'Q3':if(!t.counted&&e.openUntil>tick&&e.poise===0)metric(s,d,'realOpenings',1)
      break
    case 'Q4': {
      const a=t.assault!,g=a.cover??a.victim
      const victims=[p,...(s.guardians??[])]
      const prior=victims.map(m=>[m.hp,m.shield+(m===p?(s.blueShield??0):0)])
      const outcome=t.cancelled?'cancelled':resolveAssault(s,a,e,r)
      const actual=outcome==='intercepted'?g:a.victim
      const body=actual??p,uid=actual?.id??'player'
      const [hp,shield]=prior[victims.indexOf(body)]
      report(s,t,'assault.'+outcome,hp,body.hp,'hp','assault',false,uid)
      report(s,t,'assault.shield',shield,body.shield+(body===p?(s.blueShield??0):0),'shield','assault',false,uid)
      t.passed=body.hp>0 && p.hp>0 && ['avoided','obstacle','absorbed','intercepted','cancelled'].includes(outcome)
      if(t.second && d.previous?.cycle===t.cycle) {
        metric(s,d,'resolvedSurvivedAssaults',Number(d.previous.passed)+Number(t.passed),true)
        if(d.previous.passed&&t.passed)s.exam.mastery=true
      }
      break
    }
    case 'Q5': break
    case 'Q6': {
      let n=0
      for(const m of t.group) {
        if(!m.hp || t.disabled.has(m)||m===e&&t.cancelled) {n++;continue}
        if(m===e) report(s,t,'exam.part.deadlineHp',m.maxHp,m.hp,'hpOfMax','exam.audit')
        s.hazards.push({source:m.id,from:point(m),to:point(p),shape:'line',radius:.65,
          start:tick,end:tick+72,sequence:++m.sequence,white:true,damage:s.setup.enemy.attack*.35,name:'护柱落雷'})
      }
      metric(s,d,'componentOrCastStops',n)
      break
    }
    case 'Q7': {
      if(!e.hp||t.cancelled||(t.group.length>=2&&t.group.every(m=>!m.hp&&!m.escaped))) {
        metric(s,d,'deniedSupplyRounds',1)
        if(d.metrics.deniedSupplyRounds>=2)s.exam.mastery=true
      } else {
        const patient=d.batch.find(m=>m!==e&&m.hp>0&&m.hp<m.maxHp)
        if(patient) {
          const amount=Math.min(e.hp*.12,patient.maxHp-patient.hp)
          patient.hp+=amount;e.hp-=amount
          report(s,t,'exam.supply.delivered',patient.hp-amount,patient.hp,'hp','exam',false,enemyUid(patient))
        }
      }
      break
    }
    case 'Q8': {
      if(t.safe||t.projectile?.blocked) metric(s,d,'liveVolleysAnswered',1)
      if(d.metrics.liveVolleysAnswered>=2)s.exam.mastery=true
      break
    }
  }
  s.exam.opportunities++
  d.previous=t
  d.threat=undefined
}

export function closeExam(s:ArenaState) {
  const d=directors.get(s),t=d?.previous
  if(!d||!t||d.partial||d.threat||t.phase!==arenaPhase(s))return
  const hud=s.exam!
  if(hud.questionId==='Q4'&&!t.second)return
  for(const [key,value] of Object.entries({opportunities:hud.opportunities,...d.metrics})){
    combatAttempt(s).ledger.observe?.({tick:s.tick,rootEventID:t.root,parentID:t.root,causeID:t.root,
      phaseID:t.phase,origin:'derived',family:'exam.audit',sourceUID:'exam/director',castUID:null,partUID:null,targetUID:null,
      type:'exam.final.'+hud.questionId+'.'+key,unit:'count',before:null,after:value,terminal:false,rejection:null,accepted:true})
  }
}

/** Presentation only. Keep the original identity through delayed receipts, even
 * after the response is no longer legal. Never create a ledger on read. */
export function readExamThreat(s: ArenaState) {
  const d = directors.get(s)
  const t = d?.threat ?? d?.previous
  if (!t || t.marker !== s.exam?.redCircle || t.phase !== arenaPhase(s)) return
  const r = t.marker
  const inflight = !!t.returned && s.tick < t.returned.due && t.marker.state !== 'answered'
  const live = !t.cancelled && t.source.hp > 0 && s.enemies.includes(t.source)
    && (!t.projectile || s.shots.includes(t.projectile))
  return {
    live, inflight, pending: !!t.reverseAt && s.tick < t.reverseAt,
    leap: t.assault?.leap, source: point(t.source), requested: t.requested,
    parts: s.exam.questionId === 'Q6' ? { total: t.group.length, left: t.group.filter(m => m.hp > 0).length } : undefined,
    context: { attemptID: t.attemptID, waveID: String(t.wave), phaseID: t.phase, castUID: r.castUID,
      rootEventID: t.root, windowId: r.windowId, targetUID: t.projectile ? 'shot/' + r.castUID : t.assault ? r.sourceUID : r.targetUID, partUID: r.partUID },
  }
}
