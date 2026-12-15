import type { EventId, PersonId } from '../contracts'
import { ASPECTS, aspectCandidates, recordAspect, type Aspect, type AspectEvidence } from './aspects'
import { proofFor, type GateProof } from './gates-evidence'
import { solveMirror, type MirrorChoice, type MirrorResult } from './gates-mirror'
import { isOrdinaryTarget, ordinaryThunder, type OrdinaryTarget, type Thunder, type ThunderPlan } from './gates-thunder'
import {
  equippedRelics, growthView, hasCircuit, landGate, REALMS, spendGateMind, useTalisman, type Growth,
} from './growth'

export { recordGateProof, type GateProof } from './gates-evidence'
export { solveMirror, type MirrorChoice, type MirrorResult } from './gates-mirror'
export * from './gates-thunder'

export type GatePlan = ThunderPlan & {
  readonly mirror?: MirrorChoice
  readonly aspect?: Aspect
}

export type GateReceipt = {
  readonly target: OrdinaryTarget
  readonly atMs: number
  readonly mindThreshold: number
  readonly mindAtEntry: number
  readonly reservedAtEntry: number
  readonly proof: EventId | null
  readonly mirror: MirrorResult | null
  readonly thunder: Thunder | null
  readonly aspect: Aspect | null
  readonly outcome: '镜失' | '镜成' | '退雷' | '落境'
}

export type GateBook = {
  readonly actor: PersonId | null
  readonly passed: readonly OrdinaryTarget[]
  readonly mirrored: readonly OrdinaryTarget[]
  readonly aspect: Aspect | null
  readonly learned: readonly Aspect[]
  readonly proofs: readonly GateProof[]
  readonly evidence: readonly AspectEvidence[]
  readonly history: readonly GateReceipt[]
}

export function newGateBook(learned: readonly Aspect[] = []): GateBook {
  if (learned.some(a => !Object.hasOwn(ASPECTS, a))) throw new Error('未知丹相')
  return {
    actor: null, passed: [], mirrored: [], aspect: null, learned: [...new Set(learned)],
    proofs: [], evidence: [], history: [],
  }
}

function passed(book: GateBook, target: OrdinaryTarget, aspect: Aspect | null): GateBook {
  if (target === 4 && !aspect) throw new Error('须本人定丹相')
  if (aspect && (target !== 4 || book.aspect !== null)) throw new Error('丹相选定，终此身不改')
  return {
    ...book, passed: [...book.passed, target], aspect: aspect ?? book.aspect,
    learned: aspect && !book.learned.includes(aspect) ? [...book.learned, aspect] : book.learned,
  }
}

/**
 * E2: called only after the restoration service has verified an earlier real
 * passage and the current incarnation has paid its qi. No new personal proofs.
 */
export function restoreGateBook(book: GateBook, target: number, aspect?: Aspect): GateBook {
  if (!isOrdinaryTarget(target)) throw new Error('此处不可代渡')
  if (target !== 4 && aspect !== undefined) throw new Error('只在凝丹选相')
  if (book.passed.includes(target)) {
    if (aspect !== undefined && book.aspect !== aspect) throw new Error('丹相选定，终此身不改')
    return book
  }
  const chosen = target === 4 ? aspect ?? '混元' : null
  if (chosen && chosen !== '混元' && !book.learned.includes(chosen)) throw new Error('尚未悟得此相，不能代选')
  return passed(book, target, chosen)
}

export type GateResult = {
  readonly growth: Growth
  readonly gates: GateBook
  readonly success: boolean
  readonly mirror: MirrorResult | null
  readonly thunder: Thunder | null
  readonly receipt: GateReceipt
}

function admission(g: Growth, book: GateBook): OrdinaryTarget {
  const target = g.r + 1
  if (!isOrdinaryTarget(target)) throw new Error('不是普通大关，九霄仙劫不可代渡')
  if (g.s !== 2 || !Number.isSafeInteger(g.qi) || !Number.isSafeInteger(g.lockedQi) || g.lockedQi < 0
    || g.qi - g.lockedQi < REALMS[g.r].segments[2]) throw new Error('最后一重可调气不足')
  if (!Number.isSafeInteger(g.mind) || g.mind < REALMS[g.r].mindGate) throw new Error('当前关前识不足')
  if (book.actor !== null && book.actor !== g.actor) throw new Error('不得代用他人经历')
  if (book.passed.includes(target)) throw new Error('本关已落境')
  if (!hasCircuit(g)) throw new Error('小周天尚未贯通')
  return target
}

function applicable(target: OrdinaryTarget, choice: MirrorChoice) {
  return (target === 4 || target === 5) && (target === 5) === (choice === '分用' || choice === '偏用')
}

function review(g: Growth, book: GateBook, plan: GatePlan, mirrorOnly = false): GateReceipt {
  const target = admission(g, book)
  const proof = proofFor(g, book, target)
  const answered = book.mirrored.includes(target)
  const prior = answered ? book.history.find(e => e.target === target && e.mirror?.success)?.mirror : null
  if (answered && (!prior || !applicable(target, prior.choice) || !solveMirror(prior.choice).success)) {
    throw new Error('没有可复核的问心记录')
  }
  let mirror: MirrorResult | null = null
  if (target !== 2 && !proof && !answered) {
    if (target !== 4 && target !== 5) throw new Error('尚缺本关实际改变之证')
    const choice = plan.mirror
    if (!choice || !applicable(target, choice)) {
      throw new Error(target === 4 ? '请选择合流镜案' : '请选择分念镜案')
    }
    mirror = solveMirror(choice)
    if (mirror.talismans > 0 && growthView(g).talismans < mirror.talismans) throw new Error('缺少实有护符，可改为中留')
  } else if (mirrorOnly || (plan.mirror !== undefined && plan.mirror !== prior?.choice)) {
    throw new Error('本关已有实证或无需再问心')
  }
  if (plan.aspect !== undefined && (target !== 4 || book.aspect !== null || !aspectCandidates(book).includes(plan.aspect))) {
    throw new Error('此时不可选该丹相，须有本人实证或旧悟')
  }

  const base = {
    target, atMs: g.elapsedMs, mindThreshold: REALMS[g.r].mindGate, mindAtEntry: g.mind,
    reservedAtEntry: growthView(g).lockedMind, proof, mirror, aspect: null, thunder: null,
  }
  if (mirrorOnly) return { ...base, outcome: mirror?.success ? '镜成' : '镜失' }
  if (plan.guards?.length) {
    const equipped = equippedRelics(g)
    if (!plan.guards.every(guard => equipped.includes(guard.id))) throw new Error('护器须实际在手并可用')
  }
  if (mirror && !mirror.success) return { ...base, outcome: '镜失' }
  const thunder = ordinaryThunder(target, plan, g.fate === '雷劫道体')
  if (g.mind < thunder.mindLocked) throw new Error('本次拟用神识不足')
  if (target === 4 && plan.aspect === undefined) throw new Error('凝丹前须亲自选相')
  return { ...base, thunder, aspect: plan.aspect ?? null, outcome: thunder.success ? '落境' : '退雷' }
}

function result(growth: Growth, gates: GateBook, receipt: GateReceipt): GateResult {
  const { mirror, thunder, outcome } = receipt
  return { growth, gates, success: outcome === '落境' || outcome === '镜成', mirror, thunder, receipt }
}

export function previewGate(g: Growth, book: GateBook, plan: GatePlan): GateResult {
  return result(g, book, review(g, book, plan))
}

function settle(g: Growth, book: GateBook, receipt: GateReceipt): GateResult {
  const { target, mirror, thunder } = receipt
  let gates: GateBook = {
    ...book, actor: g.actor, history: [...book.history, receipt],
    mirrored: mirror?.success ? [...book.mirrored, target] : book.mirrored,
  }
  const ready = mirror?.talismans ? useTalisman(g) : g
  if (!thunder) return result(ready, gates, receipt)
  if (!thunder.success) return result(spendGateMind(ready, thunder.mindSpent), gates, receipt)

  // B1: the mountain self-defense route is a real interruption, not a practice
  // screen. It supplies an alternative to the first fight, never a second item.
  if (target === 2 && thunder.hits.every(hit => hit.blocked === 0)) {
    gates = recordAspect(g, gates, {
      actor: g.actor, event: `event:g11-自守:${g.actor}:${g.elapsedMs}`, mode: '实事', kind: '护断',
      by: '自守', threat: thunder.total, endured: 100 - thunder.remaining,
    })
  }
  const landed = landGate(ready, thunder.mindSpent)
  return result(landed, passed(gates, target, receipt.aspect), receipt)
}

/** Stop before the storm. A later attempt must recheck the current threshold. */
export function attemptMirror(g: Growth, book: GateBook, mirror: MirrorChoice): GateResult {
  return settle(g, book, review(g, book, { mirror }, true))
}

/** One accepted operation. Nothing is debited on rejection or during presentation. */
export function attemptGate(g: Growth, book: GateBook, plan: GatePlan): GateResult {
  return settle(g, book, review(g, book, plan))
}
