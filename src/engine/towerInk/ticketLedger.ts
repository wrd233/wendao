import type { ObservationWriter } from './observation'

export interface FamilyRule {
  readonly limit: number
  readonly hardLockTicks: number
  readonly actionTicks: number
  readonly maxTargets: number
  readonly range: number
  readonly protection?: 'control' | 'ward'
  readonly recoveryTicks?: number
}

export interface NativeEvent {
  readonly eventUID: string
  readonly kind: 'attack' | 'hit' | 'cast' | 'projectile'
  readonly parentID?: string | null
  readonly phaseID: string
  readonly sourceHp: number
  readonly actorUID?: string
  readonly eligibleActors?: readonly string[]
  readonly targetUIDs: readonly string[]
  readonly open: number
  readonly close: number
}

interface Body {
  readonly uid: string
  readonly hp: number
  readonly phaseID: string
}

export interface TicketRequest {
  readonly rootEventID: string
  readonly origin: 'native' | 'derived'
  readonly parentID?: string | null
  readonly tick: number
  readonly family: string
  readonly releaseTick?: number
  readonly actionTicks?: number
  readonly actor: Body
  readonly targets: readonly (Body & { distance: number, lineOfSight: boolean, hit: boolean })[]
}

interface Root {
  actors: Set<string>
  kind: NativeEvent['kind']
  targets: Set<string>
  open: number
  close: number
  spent: boolean
}

const uid = (v: string) => typeof v === 'string' && !!v && v === v.trim() && !/^-\d/.test(v)
const time = (v: number) => Number.isSafeInteger(v) && v >= 0
const positive = (v: number) => Number.isFinite(v) && v > 0
const count = (v: number) => Number.isSafeInteger(v) && v > 0

/** One ledger per attempt. Only simulation code issues native events, never the input tape. */
export class TicketLedger {
  private readonly rules = new Map<string, FamilyRule>()
  private readonly roots = new Map<string, Root>()
  private readonly issued = new Set<string>()
  private readonly families = new Map<string, { used: number, ready: number }>()
  private readonly protectedUntil = new Map<string, number>()
  private readonly nextAction = new Map<string, number>()
  private now = 0
  private terminal = false
  private phase: string

  constructor(readonly attemptID: string, phaseID: string, rules: Readonly<Record<string, FamilyRule>>,
    readonly observe?: ObservationWriter) {
    if (!uid(attemptID) || !uid(phaseID)) throw new RangeError('Invalid attempt')
    this.phase = phaseID
    for (const [family, rule] of Object.entries(rules)) {
      if (!uid(family) || !count(rule.limit) || !count(rule.maxTargets) || !count(rule.hardLockTicks)
        || !count(rule.actionTicks) || !Number.isFinite(rule.range) || rule.range < 0
        || (rule.protection && !count(rule.recoveryTicks!))) throw new RangeError('Invalid family rule')
      this.rules.set(family, { ...rule })
    }
  }

  get phaseID() { return this.phase }

  enterPhase(phaseID: string, tick: number) {
    if (this.terminal || !uid(phaseID) || !time(tick) || tick < this.now) return false
    this.now = tick
    if (phaseID !== this.phase) this.roots.clear()
    this.phase = phaseID
    return true
  }

  finish() {
    this.terminal = true
    this.roots.clear()
  }

  issueRootEvent(origin: 'native' | 'derived', sourceUID: string, tick: number, e: NativeEvent): string | null {
    if (this.terminal || origin !== 'native' || !uid(sourceUID) || !time(tick) || tick < this.now
      || !e || e.parentID != null || !positive(e.sourceHp) || !uid(e.eventUID) || this.issued.has(e.eventUID)
      || !['attack', 'hit', 'cast', 'projectile'].includes(e.kind) || e.phaseID !== this.phase
      || !time(e.open) || !time(e.close) || e.open < tick || e.close <= e.open
      || !uid(e.actorUID ?? sourceUID) || !Array.isArray(e.targetUIDs) || !e.targetUIDs.length
      || !e.targetUIDs.every(uid)) return null
    const actors = new Set(e.eligibleActors ?? [e.actorUID ?? sourceUID])
    if (!actors.size || ![...actors].every(uid)) return null
    const targets = new Set(e.targetUIDs)
    if (targets.size !== e.targetUIDs.length) return null
    const id = JSON.stringify([this.attemptID, e.eventUID])
    this.now = tick
    this.issued.add(e.eventUID)
    this.roots.set(id, { actors, kind: e.kind, targets, open: e.open, close: e.close, spent: false })
    return id
  }

  kindOfFamily(family:string) { return this.rules.has(family) }
  kindOf(root: string) { return this.roots.get(root)?.kind }

  preflight(req: TicketRequest) { return this.check(req, false) }

  consumeTicket(req: TicketRequest) { return this.check(req, true) }

  private check(req: TicketRequest, commit: boolean) {
    const { tick, rootEventID, actor, family, targets } = req
    const rule = this.rules.get(family)
    const root = this.roots.get(rootEventID)
    const team = this.families.get(family)
    const used = team?.used ?? 0
    const report = (rejection: string | null, target: string | null) => this.observe?.({
      tick: time(tick) ? tick : this.now, rootEventID, parentID: rootEventID || null, origin: 'derived',
      sourceUID: actor?.uid ?? '', targetUID: target, partUID: null, phaseID: this.phase, castUID: null,
      family, type: 'ticket', before: used, after: used + Number(!rejection), unit: 'uses',
      causeID: rootEventID || null, accepted: !rejection, rejection, terminal: this.terminal,
    })
    const reject = (rejection: string) => {
      if (commit) report(rejection, targets?.[0]?.uid ?? null)
      return { accepted: false as const, rejection }
    }
    if (this.terminal) return reject('TERMINAL')
    if (req.origin !== 'native' || req.parentID != null) return reject('DERIVED')
    if (!root) return reject('UNKNOWN_ROOT')
    if (!rule) return reject('UNKNOWN_FAMILY')
    if (!time(tick) || tick < this.now || tick < root.open || tick >= root.close) return reject('OUTSIDE_WINDOW')
    if (root.spent) return reject('SPENT')
    if (!actor || !root.actors.has(actor.uid) || actor.phaseID !== this.phase || !positive(actor.hp)) return reject('INVALID_ACTOR')
    if (!Array.isArray(targets) || !targets.length || targets.length > rule.maxTargets) return reject('TARGET_COUNT')
    const selected = new Set<string>()
    for (const t of targets) {
      if (!t || !root.targets.has(t.uid) || selected.has(t.uid) || t.phaseID !== this.phase || !positive(t.hp))
        return reject('INVALID_TARGET')
      if (!Number.isFinite(t.distance) || t.distance < 0 || t.distance > rule.range) return reject('RANGE')
      if (t.lineOfSight !== true || t.hit !== true) return reject('MISS')
      selected.add(t.uid)
    }
    if (used >= rule.limit) return reject('LIMIT')
    if (tick < (team?.ready ?? 0)) return reject('FAMILY_LOCK')
    if (tick < (this.nextAction.get(actor.uid) ?? 0)) return reject('ACTION_COST')
    const order = [...targets].sort((a, b) => a.distance - b.distance || (a.uid < b.uid ? -1 : 1))
    const keys = rule.protection ? order.map(t => rule.protection + ':' + t.uid) : []
    if (keys.some(key => tick < (this.protectedUntil.get(key) ?? 0))) return reject('IMMUNE')
    const ready = tick + rule.hardLockTicks
    const duration = req.actionTicks ?? rule.actionTicks
    if (!count(duration) || duration < rule.actionTicks || (req.releaseTick ?? tick) < tick) return reject('ACTION_COST')
    const actionAt = tick + duration
    const recover = (req.releaseTick ?? tick) + (rule.recoveryTicks ?? 0)
    if (![ready, actionAt, recover].every(time)) return reject('OVERFLOW')

    // Commit before exposing a child or invoking telemetry. Neither a new family nor a
    // changed wave may reuse this root. The child has no capability to credit energy.
    const targetUIDs = order.map(t => t.uid)
    const receipt = { accepted: true as const, origin: 'derived' as const, rootEventID, parentID: rootEventID,
      targetUIDs, actionAt, energy: 0 as const }
    if (!commit) return receipt
    this.now = tick
    root.spent = true
    this.families.set(family, { ready, used: used + 1 })
    this.nextAction.set(actor.uid, actionAt)
    for (const key of keys) this.protectedUntil.set(key, recover)
    report(null, targetUIDs[0])
    return receipt
  }
}
