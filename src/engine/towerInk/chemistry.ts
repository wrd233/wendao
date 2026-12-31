import { LIVE, lookupCell, type Cell } from '../../data/v15Combat'
import type { Candidate } from './combatArbiter'
import { active, delta, distance, dot, inLane, offset, point, toward } from './geometry'
import type { BattlePart } from './moves'
import { attackOptions } from './primitives'
import { body, clearPath, enemyUid, nativeRoot, tactics, target, type Gate } from './tactics'
import { combatAttempt } from './observation'
import type { ArenaEnemy, ArenaState, Point } from './types'

export interface Volley {
  root:string
  kind:BattlePart
  donor:ArenaEnemy
  origin:Point
  axis:Point
  ring:Point
}
export function startVolley(s:ArenaState,kind:BattlePart,hits:ArenaEnemy[],axis:Point) {
  if(!hits.length || !s.setup.grandStage) return
  const all=active(s)
  const root=nativeRoot(s,'attack','player',s.player.hp,[...all.map(enemyUid),...(s.guardians??[]).map(g=>g.id)])
  if(!root) return
  combatAttempt(s).group=root
  const d=tactics(s)
  if(kind==='蛊') for(const h of hits) d.marks.set(h,h.venomUntil)
  const anchor=d.gate?.anchor??s.player
  const gathered=hits.filter(h=>d.gate?.members?.includes(h))
  const donor=[...(gathered.length?gathered:hits)].sort((a,b)=>distance(a,anchor)-distance(b,anchor)||a.id-b.id)[0]
  return {root,kind,donor,origin:point(s.player),axis,ring:point(s.orbit?.center??s.player)}
}
export function endVolley(s:ArenaState) {
  const a=combatAttempt(s)
  a.group=undefined
  a.parent=null
}

function matches(s:ArenaState,v:Volley,c:Cell,g:Gate,m:ArenaEnemy) {
  if(m.hp<=0||m.spawnTick>s.tick||!clearPath(s,v.origin,m)) return false
  const same=m===v.donor
  const pos=c.op.geometry
  const r=pos.maxRangeU,w=pos.widthOrRadiusU
  const a=v.origin,u=v.axis
  switch(pos.kind) {
    case 'lane': if(!inLane(m,v.donor,offset(v.donor,u,r),w)) return false; break
    case 'sector': if(distance(a,m)>r || dot(toward(a,m),u)<Math.cos(w*Math.PI/180)) return false; break
    case 'disc': if(distance(v.donor,m)>r) return false; break
    case 'annulus': if([m,v.donor].some(t=>distance(v.ring,t)<w||distance(v.ring,t)>r)) return false; break
    case 'hurtbox': if(distance(g.anchor,m)>w || distance(c.weaponFormId==='blade'?a:v.donor,g.anchor)>r ||
      (['blade','star','sword'].includes(c.weaponFormId)&&!inLane(g.anchor,a,offset(a,u,8),w))) return false
      break
    case 'returnLane': {
      const line=g.line
      if(!line || dot(delta(line,m),toward(line,g.anchor))<=0 ||
        !inLane(m,line,offset(line,toward(line,g.anchor),r),w) ||
        !inLane(v.donor,line,offset(line,toward(line,g.anchor),r),w) ||
        (c.weaponFormId!=='thunder' && Math.abs(dot(toward(line,g.anchor),u))<.94)) return false
      break
    }
    case 'deferOnHost': if(distance(m,g.anchor)>r) return false
  }
  switch(c.op.selection) {
    case 'otherGathered': case 'otherGatheredInRing': case 'otherGatheredWithOwnMark':
      return !same && !!g.members?.includes(v.donor) && g.members.includes(m) && distance(g.anchor,m)<=1.6
    case 'interruptibleSourceOrPart': case 'interruptibleSourceOrPartWithOwnMark':
      return !same && (tactics(s).casts.get(m)?.until??0)>s.tick
    case 'sameHostOpenHurtbox': case 'sameHostOpenHurtboxWithOwnMark':
      return same && m===g.host && m.poise===0 && s.tick<m.openUntil && !!g.partUID
    case 'rescueLineThreat': case 'rescueLineThreatWithOwnMark': case 'rescueLineThreatInRing':
      return !same && inLane(m,s.player,g.anchor,.85)
    case 'shelterEdgeEnemy': case 'shelterEdgeEnemyInRing': return !same && distance(m,g.anchor)<=2
    case 'sameHostOwnMark': return same
    case 'interceptedEmitter': case 'interceptedEmitterWithOwnMark': return !same && m===g.emitter
    case 'returnedCore': return m===g.host && !!g.partUID && (c.weaponFormId!=='star'||same)
  }
}

export type Transfer = (m:ArenaEnemy,base:number)=>void
export function synergy(s:ArenaState,v:Volley,budget:number,debit:(amount:number)=>void,deal:Transfer):Candidate|undefined {
  const d=tactics(s), g=d.gate, tick=s.tick
  if(!g || g.root===v.root || g.since>=tick || g.kit!==d.kit || !g.valid() || !(budget>0) ||
    !Number.isFinite(budget) || s.player.hp<=0 || v.donor.hp<=0) return
  const pair=LIVE.kits.find(k=>k.kitId===g.kit)!
  if(!pair.guardianIds.every(id=>s.guardians?.some(m=>m.id===id&&m.alive&&m.hp>0))) return
  const form=LIVE.forms.find(f=>f.arenaForm===s.config.form)!
  const cell=lookupCell(form.weaponFormId,g.kit)!
  const parts:readonly BattlePart[]=cell.allowedPartsByStance[s.config.stance==='甲'?'A':'B']
  const close=Math.min(g.until,g.since+cell.windowTicks)
  if(!parts.includes(v.kind)||cell.classification==='negative'&&!d.negative||
    tick+Math.max(...cell.op.delayTicks)>=close) return
  const poison=cell.weaponFormId==='gu'
  const list=active(s).filter(m=>matches(s,v,cell,g,m)&&(!poison || ((d.marks.get(m)??0)>tick && m.venomUntil===d.marks.get(m))))
    .sort((a,b)=>distance(a,g.anchor)-distance(b,g.anchor)||a.id-b.id)
  const chosen=[...new Set(list)].slice(0,cell.maxTargets)
  if(chosen.length<cell.maxTargets) return
  const epoch=d.phase
  return {priority:'synergy',cell,actor:body(s,'player',s.player.hp),close,cost:1,eligible:true,
    targets:chosen.map(m=>target(s,enemyUid(m),m.hp,g.anchor,m)),
    apply:emit=>{
      if(poison) for(const m of chosen) {
        d.marks.delete(m)
        m.venomUntil=0
      }
      cell.op.shareBps.forEach((bp,i)=>{
        const m=chosen[i%chosen.length],at=point(m),delay=cell.op.delayTicks[i]
        const slice=budget*bp/10000
        debit(slice)
        const apply=()=>{
          const before=m.hp
          const valid=d.phase===epoch && s.tick<close && g.valid() && s.enemies.includes(m) &&
            distance(m,at)<=m.radius && matches(s,v,cell,g,m)
          if(valid) deal(m,slice)
          emit({type:cell.observationType,targetUID:enemyUid(m),partUID:g.partUID,unit:'hp',
            before,after:m.hp,rejection:!valid?'TARGET_CHANGED':before===m.hp?'IMMUNE':undefined},s.tick)
        }
        if(delay) d.pending.push({due:tick+delay,apply})
        else apply()
      })
    }}
}

/** Pre-mitigation base budget of a single real contact. Never change poise,
 * other contacts, crit state or issue a child attack. */
export function divert(s:ArenaState,v:Volley,budget:number,broken:boolean,overflow:number,deal:Transfer) {
  const d=tactics(s)
  const choices=attackOptions(s,v.root,v.donor,broken,overflow,budget,deal)
  let retained=budget
  const c=synergy(s,v,budget,x=>{retained-=x},deal)
  if(c) choices.push(c)
  d.arbiter.resolve(v.root,s.tick,s.flow.wave,choices,d.kit,d.intent)
  return retained/budget
}
