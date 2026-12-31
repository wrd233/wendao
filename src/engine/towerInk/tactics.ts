import type { GuardianId } from '../../data/starGuardians'
import { LIVE, lookupNode, type Kit, type Node } from '../../data/v15Combat'
import { CombatArbiter } from './combatArbiter'
import { distance, inLane, inside, point } from './geometry'
import { arenaPhase, combatAttempt } from './observation'
import type { NativeEvent } from './ticketLedger'
import type { ArenaEnemy, ArenaGuardian, ArenaState, Point } from './types'

export interface CombatPlan {
  profiles?: Partial<Record<GuardianId,Node['nodeKey']>>
  kit?: Kit
  negative?: boolean
  intent?: Node['primitiveId']
}

export interface Gate {
  kit: Kit
  root: string
  since: number
  until: number
  anchor: Point
  valid: () => boolean
  members?: ArenaEnemy[]
  host?: ArenaEnemy
  emitter?: ArenaEnemy
  line?: Point
  partUID?: string
}
interface Tactics {
  phase: string
  arbiter: CombatArbiter
  nodes: Map<GuardianId, Profile>
  kit?: Kit
  negative: boolean
  intent?: Node['primitiveId']
  gate?: Gate
  seam?: { pos: Point, until: number, host: ArenaEnemy, snap: number }
  marks: Map<ArenaEnemy,number>
  pending: { due:number, apply:()=>void }[]
  footprint?: Point & { tick:number }
  core?: { enemy:ArenaEnemy, uid:string, until:number, received:number }
  casts: Map<ArenaEnemy,{ uid:string, until:number }>
  orderTick?: number
}
export const endTactics = (s:ArenaState) => sessions.delete(s)
const sessions = new WeakMap<ArenaState,Tactics>()
export type Profile = NonNullable<ReturnType<typeof lookupNode>>
export function profileFor(g: ArenaGuardian,key:Node['nodeKey']) {
  const level = key.startsWith('G') ? g.guLevel : key.startsWith('A') ? g.apertureCount : g.engraveLevel
  const n = lookupNode(g.id,key)
  return n && g.rank >= n.unlockRealmIdx && level >= Number(key.slice(1)) ? n : lookupNode(g.id,'G0')!
}

/** Frozen before the first tick. Only the deployed, effective roster is eligible. */
export function configureCombat(s:ArenaState,plan:CombatPlan={}) {
  if (sessions.has(s)) throw RangeError('战斗已开始')
  const nodes = new Map<GuardianId, Profile>()
  for (const g of s.guardians ?? []) {
    const spec=s.setup.starSquad?.members.find(m=>m.id===g.id)
    const effective=spec ? {...g,guLevel:spec.guLevel,apertureCount:spec.apertureCount,engraveLevel:spec.engraveLevel}:g
    const key = plan.profiles?.[g.id] ?? (effective.guLevel >= 20 ? 'G20' : effective.guLevel >= 10 ? 'G10' : 'G0')
    nodes.set(g.id,profileFor(effective,key))
  }
  const pairs = LIVE.kits.filter(k => k.guardianIds.every(id => nodes.has(id)))
  const kit = plan.kit ? pairs.find(k=>k.kitId===plan.kit)?.kitId : pairs.length === 1 ? pairs[0].kitId : undefined
  const attempt = combatAttempt(s)
  attempt.ledger.enterPhase(arenaPhase(s),s.tick)
  const session:Tactics = { nodes, kit, phase:arenaPhase(s), negative:!!plan.negative, intent:plan.intent,
    marks:new Map(), casts:new Map(), pending:[], arbiter:new CombatArbiter(attempt.ledger) }
  sessions.set(s,session)
  return session
}

export function tactics(s:ArenaState) {
  const data = sessions.get(s) ?? configureCombat(s)
  const phase = arenaPhase(s)
  if(data.phase !== phase) {
    data.phase = phase
    data.arbiter.ledger.enterPhase(phase,s.tick)
    data.marks.clear()
    data.casts.clear()
    data.gate = data.seam = data.footprint = data.core = undefined
    data.pending.length = 0
  }
  return data
}
export function advanceTactics(s:ArenaState) {
  const d=tactics(s)
  if(d.pending.length) {
    const jobs=d.pending
    d.pending=[]
    for(const j of jobs) if(j.due===s.tick) j.apply(); else if(j.due>s.tick) d.pending.push(j)
  }
  if (d.nodes.has('hong_lian') && s.tick%120===1) d.footprint={...point(s.player),tick:s.tick}
}
export function arm(s:ArenaState,gate:Omit<Gate,'since'>) {
  const d=tactics(s)
  if (gate.kit===d.kit) d.gate={...gate,since:s.tick}
}
export const enemyUid = (e:ArenaEnemy) => 'enemy/'+e.id
export function clearPath(s:ArenaState,from:Point,to:Point) {
  return inside(to,s) && !s.obstacles?.some(o=>o.kind==='pillar' && o.hp>0 && inLane(o,from,to,o.radius))
}
export function body(s:ArenaState,uid:string,hp:number) { return {uid,hp,phaseID:arenaPhase(s)} }
export function target(s:ArenaState,uid:string,hp:number,from:Point,to:Point) {
  return { ...body(s,uid,hp), distance:distance(from,to), hit:true, lineOfSight:clearPath(s,from,to) }
}
export function nativeRoot(s:ArenaState,kind:NativeEvent['kind'],source:string,hp:number,
  targets:string[],open=s.tick,close=open+1,examTell=false) {
  const d = tactics(s)
  const attempt = combatAttempt(s)
  const root = d.arbiter.ledger.issueRootEvent('native',source,s.tick,{
    eventUID:kind+'/'+ ++attempt.serial,kind,sourceHp:hp,phaseID:d.phase,open,close,
    eligibleActors:['player',...d.nodes.keys()],targetUIDs:[...new Set(targets)],
  })
  if (root) {
    attempt.last=root
    // C4 publishes a richer native tell with the true caster and part.
    // Other offers may be fully intercepted and have no later HP row.
    if(!examTell) attempt.ledger.observe?.({
      tick:s.tick,rootEventID:root,parentID:null,causeID:null,origin:'native',phaseID:d.phase,
      family:kind,type:'native.'+kind,sourceUID:source,targetUID:targets.length===1?targets[0]:null,
      partUID:null,castUID:null,before:null,after:null,unit:'event',accepted:true,rejection:null,terminal:false,
    })
  }
  return root
}

