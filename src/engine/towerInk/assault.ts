import { grandStageThreatMult } from '../../data/grandTowerContract'
import { boundedFor, delta, distance, dot, offset, point, segmentDistance, sweptDistance, toward } from './geometry'
import { body, tactics, target } from './tactics'
import { takeHit } from './exchange'
import { damageGuardian } from './guardians'
import type { ArenaEnemy, ArenaGuardian, ArenaState, Point } from './types'
import type { RedCircle } from './examStage'

export interface Assault {
  victim?:ArenaGuardian
  cover?:ArenaGuardian
  previous:Point
  coverPrevious?:Point
  leap:boolean
}

export function lockAssault(s:ArenaState,e:ArenaEnemy,r:RedCircle,second:boolean):Assault {
  const victim=second?undefined:s.guardians?.find(g=>g.alive&&(g.role==='healer'||g.role==='support'))
  const aim=victim??s.player
  r.targetUID=victim?.id??'player'
  const leap=e.bossId==="tiger_king"
  r.from=e.bossId?point(e):boundedFor(s,offset(aim,toward(aim,e),-1.35))
  r.normal=toward(r.from,aim)
  r.to=leap?point(aim):boundedFor(s,offset(r.from,r.normal,e.bossId?Math.min(4.2,distance(r.from,aim)+.8):2.8))
  r.radius=leap?(second?1:.82):.42
  if(!e.bossId) Object.assign(e,r.from)
  return {victim,previous:point(aim),leap}
}
function entry(r:RedCircle,p:Point,radius:number) {
  const u=delta(r.from,p), projection=dot(u,r.normal)
  return Math.max(0,projection-Math.sqrt(Math.max(0,radius**2-(dot(u,u)-projection**2))))
}
export function registerCover(s:ArenaState,a:Assault,r:RedCircle,root:string) {
  if(a.cover || s.tick<r.openTick || s.tick>=r.closeTick) return
  const guard=s.guardians?.filter(g=>g!==a.victim&&g.alive&&g.role==='tank'&&(g.plantedUntil??0)<=s.tick &&
    segmentDistance(g,r.from,r.to)<=.74 && entry(r,g,.74)<entry(r,a.victim??s.player,.7))
    .sort((g,h)=>entry(r,g,.74)-entry(r,h,.74)||g.id.localeCompare(h.id))[0]
  if(!guard) return
  const victim=a.victim??s.player
  tactics(s).arbiter.resolve(root,s.tick,s.flow.wave,[{
    priority:'native',family:'intercept',id:'cover',actor:body(s,guard.id,guard.hp),
    targets:[target(s,r.targetUID,victim.hp,guard,victim)],close:r.closeTick,cost:r.closeTick-s.tick+1,
    eligible:distance(guard,victim)<=2.4,apply:()=>{
      guard.plantedUntil=r.closeTick+1
      a.cover=guard
      a.coverPrevious=point(guard)
    },
  }])
}
const cooldowns=new WeakMap<ArenaState,Map<string,number>>()
export function resolveAssault(s:ArenaState,a:Assault,e:ArenaEnemy,r:RedCircle,reference?:number) {
  const victim=a.victim??s.player, guard=a.cover
  if(!e.hp||!victim.hp||!s.enemies.includes(e)||a.victim&&(!a.victim.alive||!s.guardians?.includes(a.victim))) return 'cancelled'
  const first=entry(r,victim,a.victim ? .74:.7)
  const block=guard?.alive && sweptDistance(guard,a.coverPrevious??guard,r.from,r.to)<=.74 &&
    entry(r,guard,.74)<first ? guard:undefined
  const limit=block?entry(r,block,.74):a.leap?distance(r.from,r.to):first
  const pillar=s.obstacles?.filter(o=>o.hp>0 && o.until>s.tick && o.kind==='pillar' &&
    segmentDistance(o,r.from,r.to)<=o.radius+.42 && entry(r,o,o.radius+.42)<=limit)
    .sort((u,v)=>entry(r,u,u.radius+.42)-entry(r,v,v.radius+.42)||u.id-v.id)[0]
  const travel=pillar?entry(r,pillar,pillar.radius+.42):block?limit:distance(r.from,r.to)
  Object.assign(e,boundedFor(s,offset(r.from,r.normal,travel)))
  if(pillar){ pillar.hp--; return 'obstacle' }
  if(!block && (a.leap?segmentDistance(r.to,victim,a.previous):sweptDistance(victim,a.previous,r.from,r.to))
    > r.radius+(a.victim ? .32:s.player.radius)+1e-9) return 'avoided'
  const g=block??a.victim
  if(!g && s.player.guardUntil>s.tick) {
    s.player.guardUntil=s.tick
    s.tally.counters++
    return 'absorbed'
  }
  const key=g?.id??'player'
  const locks=cooldowns.get(s)??new Map<string,number>()
  if((locks.get(key)??0)>s.tick) return 'rejected'
  locks.set(key,s.tick+240)
  cooldowns.set(s,locks)
  const raw=.21*(reference??s.setup.enemy.attack/(.12*grandStageThreatMult(s.setup.grandStage!.slot)))
  const actor=g??s.player, before=actor.hp
  if(g) damageGuardian(s,g,Math.min(raw*(s.setup.barrier?.suppression.damageTakenMult??1),g.maxHp*.30))
  else takeHit(s,e,'鬼影背刺',raw,'hazard',.30)
  return block?'intercepted':actor.hp<before?'hit':'absorbed'
}

