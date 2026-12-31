import { LIVE, type Cell, type Family, type Kit, type Node } from '../../data/v15Combat'
import type { TicketLedger, TicketRequest, FamilyRule } from './ticketLedger'

const limits = LIVE.synergyLimits
function teamRule(family: Family): FamilyRule {
  const policy = LIVE.familyLimits[family]
  const nodes = LIVE.nodes.filter(n => n.family === family)
  const ward = ['intercept', 'anchor', 'rescue', 'tempo', 'movement'].includes(family)
  return {
    limit: policy.maxChargesPerBattle, hardLockTicks: policy.hardLockTicks, actionTicks: 1,
    maxTargets: Math.max(...nodes.map(n => n.maxTargets), ...LIVE.windows.filter(w => w.family === family).map(w => w.maxAffectedTargets)),
    range: Math.max(5.2, ...nodes.map(n => n.maxRangeWorld)),
    protection: ward ? 'ward' : 'control', recoveryTicks: policy.targetRecoveryTicks,
  }
}
export const combatRules: Record<string, FamilyRule> = {
  ...Object.fromEntries((Object.keys(LIVE.familyLimits) as Family[]).map(k => [k, teamRule(k)])),
  synergy: { limit: limits.capPerBattle, hardLockTicks: limits.hardLockTicks, actionTicks: 1,
    maxTargets: 2, range: Math.max(...LIVE.cells.map(c => c.op.geometry.maxRangeU)) },
}

export interface Change {
  type: string
  before: number
  after: number
  unit: string
  targetUID?: string
  castUID?: string
  partUID?: string
  rejection?: string
}
type Action = { priority: 'exam' | 'native', family: Family, id: string }
  | { priority: 'guardian', node: Node }
  | { priority: 'synergy', cell: Cell }
export type Candidate = Action & {
  actor: TicketRequest['actor']
  targets: TicketRequest['targets']
  close: number
  cost: number
  releaseTick?: number
  eligible: boolean
  // Called only once, for the paid winner. Delayed actions publish at delivery.
  apply: (emit: (change: Change, at?: number) => void) => void
}
const rank = { exam: 0, native: 1, guardian: 2, synergy: 3 }
const label = (c: Candidate) => c.priority === 'guardian' ? c.node.primitiveId
  : c.priority === 'synergy' ? c.cell.synergyId : c.id
const compare = (a: string,b: string) => a < b ? -1 : a > b ? 1 : 0

/** One arbiter for the entire attempt. Rejecting a higher priority actor must
 * leave the same native occurrence available to the next legal candidate. */
export class CombatArbiter {
  private readonly usage = new Map<string, { total: number, ready: number, wave: number, count: number }>()
  private busy = false
  constructor(readonly ledger: TicketLedger) {}

  resolve(rootEventID: string, tick: number, wave: number, candidates: readonly Candidate[], kit?: Kit, intent?: string) {
    if (this.busy || !Number.isSafeInteger(wave) || wave < 0) return
    const kind = this.ledger.kindOf(rootEventID)
    const prefs = kit && kit in LIVE.preferences ? LIVE.preferences[kit as keyof typeof LIVE.preferences] : []
    function preference(c: Candidate) {
      if (intent === label(c)) return -1
      const i = prefs.findIndex(p => p.prefer === label(c))
      return i < 0 ? prefs.length : i
    }
    const ordered = candidates.filter(c => c.eligible && Number.isSafeInteger(c.close) && tick < c.close)
      .sort((a,b) => rank[a.priority] - rank[b.priority] || preference(a) - preference(b)
        || a.close - b.close || compare(a.actor.uid,b.actor.uid) || compare(label(a),label(b)))
    for (const c of ordered) {
      const node = c.priority === 'guardian' ? c.node : undefined
      const cell = c.priority === 'synergy' ? c.cell : undefined
      const family = c.priority === 'guardian' ? c.node.family : c.priority === 'synergy' ? 'synergy' : c.family
      const key = cell?.synergyId ?? c.actor.uid + '/' + label(c)
      const used = this.usage.get(key)
      const count = (k: string) => { const u = this.usage.get(k); return u?.wave === wave ? u.count : 0 }
      if (node && (kind !== LIVE.nativeKinds[node.rootTrigger] || c.targets.length > node.maxTargets
        || c.targets.some(t => t.distance > node.maxRangeWorld) || tick < (used?.ready ?? 0)
        || !Number.isSafeInteger(tick + node.cooldownTicks) || (used?.total ?? 0) >= node.maxChargesPerBattle)) continue
      if (cell && (kind !== 'attack' || kit !== cell.kitId || c.targets.length > cell.maxTargets
        || count('synergy') >= limits.capPerWave || count(key) >= cell.maxProcsPerWave
        || (used?.total ?? 0) >= cell.maxProcsPerBattle)) continue
      const req: TicketRequest = { origin: 'native', rootEventID, tick, family, actor: c.actor, targets: c.targets,
        actionTicks: c.cost, releaseTick: c.releaseTick }
      if (!this.ledger.preflight(req).accepted) continue
      this.busy = true
      try {
        const paid = this.ledger.consumeTicket(req)
        if (!paid.accepted) return
        this.usage.set(key, { total: (used?.total ?? 0) + 1, ready: tick + (node?.cooldownTicks ?? 0),
          wave, count: count(key) + 1 })
        if (cell) this.usage.set('synergy', { total: 0, ready: 0, wave, count: count('synergy') + 1 })
        const phaseID = c.actor.phaseID
        c.apply((change, at = tick) => {
          if (!change.rejection && change.before === change.after) return
          this.ledger.observe?.({ ...change, tick: at, rootEventID, parentID: rootEventID, origin: 'derived',
            sourceUID: c.actor.uid, targetUID: change.targetUID ?? paid.targetUIDs[0], phaseID,
            partUID: change.partUID ?? null, castUID: change.castUID ?? null, family, causeID: rootEventID,
            accepted: !change.rejection, rejection: change.rejection ?? null, terminal: true })
        })
        return { ...paid, id: label(c) }
      } finally { this.busy = false }
    }
  }
}
