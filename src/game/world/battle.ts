// P3–P4: verdicts only. A verdict is neither an inventory transaction nor a reward.
import { SPIRIT_VEINS } from '../../data/sect'

function count(value: number, label: string, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError('宗战：' + label)
  return value
}

export interface WarCause {
  readonly shortage: boolean
  readonly grievance: boolean
  readonly allies: boolean
  readonly attack: number
  readonly defense: number
  readonly strongRelief: boolean
  readonly mobilized: boolean
  readonly truce: boolean
  readonly lastDefeat?: { readonly replenished: boolean; readonly changedPlan: boolean }
}

export function assessWar(cause: WarCause) {
  // Compare integers, including at 4/5 and 6/5. No ratio rounding.
  const power = (n: number) => Number.isSafeInteger(n)
    ? BigInt(count(n, '力量')) * BigInt(scale) : BigInt(micros(n))
  const attacking = power(cause.attack)
  const defending = power(cause.defense)
  const components = {
    shortage: cause.shortage ? 3 : 0,
    grievance: cause.grievance ? 2 : 0,
    allies: cause.allies ? 1 : 0,
    strength: 5n * attacking < 4n * defending ? -4 : 5n * attacking >= 6n * defending ? 2 : 0,
    strongRelief: cause.strongRelief ? -2 : 0,
  }
  const score = Object.values(components).reduce((a, b) => a + b, 0)
  const defeat = cause.lastDefeat
  const blocked = cause.truce ? '停战约内' : !cause.mobilized || !attacking ? '不能动员'
    : defeat && (!defeat.replenished || !defeat.changedPlan) ? '败后未整备或未换法'
      : score < 4 ? '因由不足，试贸易或退' : null
  return { score, components, allowed: blocked === null, blocked }
}

export interface WarTarget {
  readonly id: string
  readonly distance: number
  readonly adjacent: boolean
  readonly cause: WarCause
}

export function chooseTarget(targets: readonly WarTarget[]) {
  return targets.filter(t => t.adjacent).map(t => ({
    id: t.id, distance: count(t.distance, '路程'), ...assessWar(t.cause),
  })).filter(t => t.allowed).sort((a, b) => b.score - a.score || a.distance - b.distance)[0] ?? null
}

export function supplyFront(front: {
  vein: string; arrived: boolean; won: boolean; holding: boolean; exercise?: boolean
  owned: readonly string[]; permits: readonly string[]
}) {
  const vein = SPIRIT_VEINS.find(v => v.id === front.vein)
  if (!vein) throw new RangeError('宗战：无此脉')
  const open = new Set([...front.owned, ...front.permits])
  const missing = vein.prerequisite.filter(id => !open.has(id))
  return {
    seconds: vein.seconds, recommendedSpirit: vein.spiritMin, missing,
    canIntervene: front.arrived,
    supplied: !front.exercise && front.arrived && front.won && front.holding && !missing.length,
  }
}

export interface WarMandate {
  role: 'leader' | 'commander' | 'elder' | 'guest' | 'independent'
  actor: string
  kind: 'line' | 'peak' | 'person' | 'ally' | 'team'
  id: string
  assigned: readonly string[]
  allies: readonly string[]
  busy: boolean
}

export function warMandate(order: WarMandate) {
  if (order.busy || !order.id || !order.actor) return false
  if (order.kind === 'ally') return order.allies.includes(order.id)
  if (order.kind === 'person' && order.actor === order.id) return true
  if (order.role === 'leader') return true
  if (!order.assigned.includes(order.id)) return false
  if (order.role === 'commander') return order.kind === 'line'
  if (order.role === 'elder') return order.kind === 'peak'
  return order.kind === 'team'
}

// The caller supplies actual post-defence damage once. No commander aura or
// equipment multiplier is reapplied. A carry belongs to exactly one group.
export interface Garrison {
  readonly defense: number
  readonly troops: number
  readonly generalHp: number
  readonly carry: number
}

const scale = 1_000_000
function micros(value: number) {
  const n = Math.round(value * scale)
  if (value < 0 || !Number.isSafeInteger(n) || n / scale !== value) throw new RangeError('宗战：实伤精度')
  return n
}

export function resolveImpact(group: Garrison, damage: number) {
  const unitHp = Math.ceil(count(group.defense, '脉防', 1) / 4)
  const unit = micros(unitHp)
  const troops = count(group.troops, '在场敌兵')
  const carry = micros(group.carry)
  if (carry >= unit || (!troops && carry)) throw new RangeError('宗战：兵损尾数')
  const hp = micros(group.generalHp)
  const amount = micros(damage)
  const absorbed = Math.min(amount, hp)
  const landed = count(amount - absorbed + carry, '实伤合计')
  const lost = Math.min(troops, Number(BigInt(landed) / BigInt(unit)))
  const remaining = troops - lost
  const rest = landed - lost * unit
  const next = {
    defense: group.defense, troops: remaining, generalHp: (hp - absorbed) / scale,
    carry: remaining ? rest / scale : 0,
  }
  return {
    next, unitHp, damage, absorbed: absorbed / scale, lost, remaining, carry: next.carry,
    discarded: remaining ? 0 : rest / scale,
  }
}

export function jadeBattle(hasGeneral: boolean) {
  const vein = SPIRIT_VEINS.find(v => v.id === 'jade_spring')!
  const first = resolveImpact({ defense: vein.defense, troops: 12, generalHp: hasGeneral ? 300 : 0, carry: 0 }, 480)
  const second = resolveImpact(first.next, 420)
  return { unitHp: first.unitHp, steps: [first, second], exercise: true, rewards: [] } as const
}

export type Casualties = Readonly<{ remainder: number; wounded: number; dead: number }>

// Only real ordinary followers in this deployment count. The fifth replaces
// a wound, it is not an additional sixth person. Named people need N3.
export function casualties(losses: number, deployed: number,
  previous: Casualties = { remainder: 0, wounded: 0, dead: 0 }, exercise = false): Casualties {
  const total = count(count(losses, '兵损') + count(previous.remainder, '余损'), '累计兵损')
  const already = count(count(previous.wounded, '伤休') + count(previous.dead, '阵亡'), '已伤亡')
  if (already > count(deployed, '随军人数') || previous.remainder >= 20 || previous.dead !== Math.floor(already / 5)) {
    throw new RangeError('宗战：伤亡记录')
  }
  if (exercise) return previous
  const affected = Math.min(deployed, already + Math.floor(total / 20))
  const dead = Math.floor(affected / 5)
  return { remainder: total % 20, wounded: affected - dead, dead }
}

export interface FallenSect {
  readonly kind: 'conquest' | 'rescue' | 'repel' | 'exercise'
  readonly defeated: boolean
  readonly mandate: boolean
  readonly territory: readonly string[]
  readonly agreedReturn: readonly string[]
  readonly residents: readonly string[]
  readonly covenants: readonly string[]
  readonly unpaid: number
  readonly privateGoods: readonly string[]
  readonly teachings: readonly string[]
  readonly independent: readonly string[]
}
export type Disposition = { kind: 'peace'; truceMonths: number } | { kind: 'receive' }
  | { kind: 'dissolve'; checkedBranches: readonly string[] }

export function decideFate(sect: FallenSect, verdict: Disposition) {
  if (sect.kind !== 'conquest' || !sect.defeated || !sect.mandate) throw new Error('无破宗处置权')
  if (verdict.kind === 'peace') {
    count(verdict.truceMonths, '停战期', 1)
    if (sect.agreedReturn.some(id => !sect.territory.includes(id))) throw new Error('不可返还别家土地')
  } else if (verdict.kind === 'dissolve') {
    if (sect.independent.some(id => !verdict.checkedBranches.includes(id))) throw new Error('先查独立分支')
  } else if (verdict.kind !== 'receive') throw new Error('未知处置')
  return {
    kind: verdict.kind, returned: verdict.kind === 'peace' ? [...sect.agreedReturn] : [],
    truceMonths: verdict.kind === 'peace' ? verdict.truceMonths : 0,
    inherited: verdict.kind === 'receive' ? {
      residents: [...sect.residents], covenants: [...sect.covenants], unpaid: count(sect.unpaid, '未了军费'),
    } : null,
    disbanded: verdict.kind === 'dissolve', independent: [...sect.independent],
    retainedTeachings: [...sect.teachings], unchangedPrivate: [...sect.privateGoods],
    privateTransfer: [] as string[], deaths: [] as string[],
  }
}

export type FieldObjective = 'break-sect' | 'defend-to-end' | 'stake-land' | 'vein' | 'repel' | 'escort' | 'rescue'
export interface FieldStakes {
  readonly objective: FieldObjective
  readonly persons: readonly string[]
  readonly pledged: readonly string[]
  readonly retreatClosesAt: number
  readonly gate: string
}

// P4: all named stakes are compared at the point of commitment, not when
// the preview was shown. A new participant or moved deadline requires review.
export function reviewStakes(now: FieldStakes, signed: FieldStakes | null, tick: number) {
  const withdraw = count(tick, '当前步') < count(now.retreatClosesAt, '退路封闭步')
  const atRisk = now.pledged.length > 0 || !!now.gate.trim() ||
    ['break-sect', 'defend-to-end', 'stake-land'].includes(now.objective)
  if (!atRisk) return { start: true, withdraw }
  const matches = (a: readonly string[], b: readonly string[]) => a.length === b.length &&
    new Set(a).size === a.length && a.every(v => v.trim() && b.includes(v))
  const start = !!signed && now.persons.length > 0 && !!now.gate.trim() && now.gate === signed.gate &&
    now.objective === signed.objective && now.retreatClosesAt === signed.retreatClosesAt &&
    matches(now.persons, signed.persons) && matches(now.pledged, signed.pledged)
  return { start, withdraw }
}

export function concludeField(result: {
  objective: FieldObjective; exercise: boolean; won: boolean; supplied: boolean; peopleSafe: boolean; reachedExit: boolean
}) {
  const rescued = result.peopleSafe && result.reachedExit
  const realWin = !result.exercise && (result.objective === 'rescue' ? rescued : result.won)
  return {
    realWin,
    openProduction: realWin && result.objective === 'vein' && result.supplied,
    disposition: realWin && result.objective === 'break-sect',
  }
}
