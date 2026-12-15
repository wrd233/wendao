import { inspect } from '../assets'
import type { ItemId, PersonId } from '../contracts'
import {
  attendGrowth, closeFuel, newGateBook, newGrowth, originView, REALMS, setRoute, type GateBook, type Growth,
} from '../cultivation'
import {
  chooseFate, circleFates, designateFate, openFate, rerollFate,
  type Fate, type FateInput, type FateState,
} from './fate'
import { emptyFruitLedger, fruitReward, type FruitFacts, type FruitLedger } from './fruit'
import { quoteEstate, transferEstate, type Bequest, type Estate, type Seal } from './legacy'
import {
  compareStage, familiarPercent, insightCount, mortalStage, stageOf, startRoad, stepRoad,
  type Road, type RoadPlan, type Stage,
} from './road'

export type MirrorPlan = RoadPlan & Bequest
/** Certified input from owning domains, never editable fields in a signature command. */
export type ThisLife = Readonly<{
  person?: '凡身' | '真仙'
  busy?: readonly ('雷劫' | '大祭' | '战局')[]
  unresolvedPromises?: readonly string[]
  notes?: readonly string[]
  claims?: FruitFacts
  evidence?: FateInput['evidence']
  bonds?: FateInput['bonds']
}>

export type LifeReceipt = Readonly<{
  life: number; actor: PersonId; next: PersonId; peak: Stage; target: Stage
  signature: string; atMs: number; gain: number; fruitAfter: number
  before: string; after: string; estate: Estate; irreversible: true
  closing: readonly string[]; learned: GateBook['learned']
}>

export type Rebirth = Readonly<{
  growth: Growth; gates: GateBook; origin: PersonId; life: number; seed: string
  fruit: number; paid: FruitLedger; fate: FateState | null; road: Road | null
  peak: Stage; known: readonly number[]; seal: Seal | null
  current: ThisLife; archive: readonly LifeReceipt[]; irreversible: boolean
}>

export function newRebirth(growth: Growth, gates: GateBook, seed: number | string = 17): Rebirth {
  if ((typeof seed === 'number' && !Number.isSafeInteger(seed)) || !/^(0|[1-9][0-9]*)$/u.test(String(seed))) {
    throw Error('需要确定的世界种')
  }
  return {
    growth, gates, origin: growth.actor, life: 1, seed: String(seed), fruit: 0, paid: emptyFruitLedger(),
    fate: null, road: null, peak: stageOf(growth), known: [], seal: null,
    current: {}, archive: [], irreversible: false,
  }
}

function peakOf(state: Rebirth) {
  return compareStage(state.growth, state.peak) > 0 ? stageOf(state.growth) : stageOf(state.peak)
}

function name({ r, s }: Stage) {
  const row = REALMS[r]
  if (!row || row.segments.length < 2) return row?.name ?? '未定'
  return row.name + ([1, 3, 7].includes(r) ? ['一重', '二重', '极境'] : ['初期', '中期', '圆满'])[s]
}

export function eligibility(state: Rebirth) {
  const { growth, gates, current, fate } = state
  const blockers: string[] = []
  const visible = mortalStage(growth) && growth.r >= 5
  if (!visible) blockers.push('元婴起至大乘方可主动兵解')
  if (current.person === '真仙') blockers.push('真仙回凡另有归途')
  if (gates.actor !== null && gates.actor !== growth.actor) blockers.push('不可代用另一人的亲证')
  if (fate && !fate.chosen) blockers.push('此身天命尚未择定')
  for (const what of current.busy ?? []) blockers.push('本人' + what + '未结')
  for (const task of current.unresolvedPromises ?? []) blockers.push('承诺待亲自安排：' + task)
  return { visible, blockers, eligible: !blockers.length }
}

function reward(state: Rebirth) {
  const facts = state.current.claims ?? {}
  const proofs = state.gates.proofs.filter(p => p.actor === state.growth.actor && p.mode === '实事')
    .map(({ kind, event }) => ({ problem: kind, event, kind: '新证' as const }))
  return fruitReward(state.growth.r, state.paid, { ...facts, proofs: [...proofs, ...facts.proofs ?? []] })
}

function preference(state: Rebirth) {
  const matched: Partial<Record<GateBook['evidence'][number]['kind'], Fate>> = {
    回锋: '天生剑胎', 传导: '雷劫道体', 相生: '先天五行灵体', 交接: '万象老祖',
  }
  const evidence = state.gates.evidence.flatMap(p => {
    const fate = matched[p.kind]
    return fate && p.actor === state.growth.actor && p.mode === '实事' ? [{ fate, problem: p.kind }] : []
  })
  return [...evidence, ...state.current.evidence ?? []]
}

// Sort keys only, not arrays. G05 rehydrates canonical JSON with a different
// object-key order. No signature depends on how a UI serialized the proposal.
const canonical = (input: unknown) => JSON.stringify(input, (_key, x) =>
  x === null || typeof x !== 'object' || Array.isArray(x) ? x :
    Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])))

function estimate(target: Stage, peak: Stage) {
  let seconds = 0
  for (let r = 0; r <= target.r; ++r) {
    const row = REALMS[r]
    const qi = r === target.r ? row.segments.slice(0, target.s).reduce((a, b) => a + b, 0)
      : r === 0 ? row.q - 20 : row.q
    // The six points come after 1.0 and still use the starting qi rate.
    seconds += 10_000 * (qi / row.rate100 + (r === 1 && (r < target.r || target.s) ? 90 / REALMS[0].rate100 : 0))
      / familiarPercent(r, insightCount(peak))
  }
  return Math.ceil(seconds / 60)
}

export type MirrorPage = Readonly<{ title: string; lines: readonly string[] }>
export type RebirthPreview = Readonly<{
  plan: MirrorPlan; pages: readonly MirrorPage[]; gain: number; maxStones: number; estate: Estate
  signature: string; blockers: readonly string[]; canConfirm: boolean
}>

/** Pure four-page projection. No calls to the fate engine, no speculative rewards or locks. */
export function previewRebirth(state: Rebirth, options: MirrorPlan = {}): RebirthPreview {
  const { current, life, gates } = state
  const plan: MirrorPlan = JSON.parse(canonical(options))
  const g = closeFuel(state.growth)
  const peak = peakOf(state)
  const target = stageOf(plan.target ?? g)
  const { blockers } = eligibility(state)
  const next: PersonId = `${state.origin}:${life + 1}`
  const estate = quoteEstate(g, next, plan)
  blockers.push(...estate.blocked)
  const payout = reward(state)
  const origin = originView(g)
  const valid = mortalStage(target) && mortalStage(peak) && compareStage(target, peak) <= 0
  if (!valid) blockers.push('止境越过历世实绩')
  const road = valid ? startRoad(peak, state.known, gates, plan) : null
  const summary = [
    '第' + life + '世 · ' + name(g),
    '走过' + gates.passed.length + '道大关' + (gates.aspect ? '，丹成' + gates.aspect : ''),
    ...(current.notes ?? []).slice(0, 3),
  ]
  const named = estate.moves.filter(m => m.subject.startsWith('item:')).map(m =>
    (m.subject === 'item:g11-jade' ? '护身玉' : m.subject.slice(5) + '（' + m.name + '）') +
    (m.to === next ? '随身，复至' + name({ r: g.r, s: 0 }) + '解封' :
      '留给' + m.to.slice(7)))
  const pages = [
    { title: '镜中此身', lines: summary },
    { title: '继续或重来', lines: [
      '合镜可照旧修行，本次不动任何人与物。',
      '道果 +' + payout.gain + '（阶位 ' + payout.rank + '，新证 ' + payout.proof + '，新去处 ' + payout.first +
        '，深度 ' + payout.depth + '，劫数 ' + payout.challenge + '）',
      '真灵保留已证旧路与所悟。余韵、天生、宿缘三席只在落笔后揭晓。',
      valid ? '只凭自身复至' + name(target) + '约需 ' + estimate(target, peak) + ' 分钟，不含等待选择。' : '请重选止境。',
    ] },
    { title: '置行囊，留身后', lines: [
      ...named,
      '在手私财 ' + estate.privateStones + ' 石，至多携 ' + estate.maxStones + ' 石。真器与钱袋共用主传格。',
      '散货及余财留给' + estate.steward.slice(7) + '，' + estate.retained.length + ' 笔有约之物留原处。',
      '止于' + name(target) + '，沿' + (road?.aspect ?? '旧') + '相，不另燃石。',
      ...(target.r >= 9 && (!plan.emptyBoundary || !plan.useLaw) ? ['未预选空辟与沿用旧法，须在合体关前停。'] : []),
    ] },
    { title: '最后一页', lines: [
      '此身到此为止。气、识与当世丹相重来；带走 ' + (plan.carryStones ?? 0) + ' 石，新身另有 75 石。',
      ...(g.origin.debt ? ['未复亏损 ' + g.origin.debt + '，新身本源 ' + origin.nextBody +
        '。还需修养约 ' + Math.ceil(origin.recoveryQuarters / 240_000) + ' 分钟，不影响复境。'] : []),
      ...named, road?.status === 'running' ? '先照旧路修，醒来再定命。未选不先得其力。' : '新身在等你选命，复境钟已起算。',
      '此刻仍可取消；确认落笔后不可撤销。', ...blockers,
    ] },
  ]
  // Ordinary new harvests going to the same steward can settle in the fresh
  // quote. Ownership or custody changes on important items require re-confirmation.
  const signature = canonical({
    life, actor: g.actor, world: g.book.world.world, stage: stageOf(g), peak, target, plan, payout,
    fruit: state.fruit, oldGates: gates, known: state.known, current, seed: state.seed,
    debt: g.origin.debt,
    estate: { next, wallet: estate.privateStones, named, retained: estate.retained,
      items: g.book.world.assets.filter(a => a.subject.startsWith('item:')) },
  })
  return { plan, pages, gain: payout.gain, maxStones: estate.maxStones, estate, signature, blockers, canConfirm: !blockers.length }
}

export function cancelRebirth(state: Rebirth): Rebirth { return state }

/** E3: a sealed, in-place trial is not G04 free use. G12 owns any actual gear effects. */
export function inspectHeirloom(state: Rebirth, subject: ItemId) {
  const { growth: g, seal } = state
  const right = inspect(g.book, subject, g.actor)
  const sealed = seal?.subject === subject && right.owner && right.holder &&
    right.lot?.asset.state === 'stock' && right.lot.locks.some(l => l.operation === seal.lock)
  return {
    subject, owner: right.owner, holder: right.holder, known: right.known,
    original: right.lot?.asset.origin ?? null, inPlaceTrial: sealed,
    sealUntilRank: sealed ? seal.atRank : null, freeUse: right.use, dispose: right.dispose,
  }
}

/** Candidate for one irreversible G05 write, never publish an intermediate G04 book. */
export function confirmRebirth(state: Rebirth, preview: RebirthPreview): Rebirth {
  const actual = previewRebirth(state, preview.plan)
  if (!actual.canConfirm) throw Error(actual.blockers.join('；'))
  if (preview.signature !== actual.signature || !preview.canConfirm || preview.gain !== actual.gain) {
    throw Error('此身、道果或重要去向已变，请重读后再确认')
  }
  const { plan, estate } = actual
  const life = state.life + 1
  const old = closeFuel(state.growth)
  const peak = peakOf(state)
  const known = [...new Set([...state.known, ...state.gates.passed])].sort((a, b) => a - b)
  const road = startRoad(peak, known, state.gates, { ...plan, target: plan.target ?? stageOf(old) })
  const { book, seal } = transferEstate(old, estate, plan)
  const growth = newGrowth({ actor: estate.next, book, elapsedMs: old.elapsedMs, priorOrigin: old.origin })
  const gates = newGateBook(state.gates.learned)
  const payout = reward(state)
  const fruit = state.fruit + payout.gain
  const fate = openFate({
    actor: growth.actor, life, seed: state.seed, fruit, evidence: preference(state), bonds: state.current.bonds,
    seen: state.fate?.seen, knowledge: state.fate?.knowledge,
  })
  const receipt: LifeReceipt = {
    life: state.life, actor: old.actor, next: growth.actor, peak: stageOf(old), target: road.target,
    signature: '兵解:' + state.origin + ':' + state.life, atMs: old.elapsedMs,
    gain: payout.gain, fruitAfter: fruit, before: state.growth.book.world.version.value,
    after: growth.book.world.version.value, estate, irreversible: true,
    closing: actual.pages[0].lines, learned: [...state.gates.learned],
  }
  return {
    ...state, life, growth, gates, road, known, peak, fruit, paid: payout.next, fate, seal,
    archive: [...state.archive, receipt], current: {}, irreversible: true,
  }
}

export function advanceRebirth(state: Rebirth, elapsedMs: number): Rebirth {
  if (!state.road) throw Error('本世没有熟路授权')
  if (elapsedMs === 0) return state
  const progress = stepRoad(state.growth, state.gates, state.road, state.seal, elapsedMs)
  return { ...state, ...progress, irreversible: false }
}

function pending(state: Rebirth) {
  if (!state.fate || !state.road || state.fate.actor !== state.growth.actor ||
      state.fate.life !== state.life || state.fate.fruit !== state.fruit) throw Error('天命与此身不符')
  return state.fate
}

function applyFate(state: Rebirth, fate: FateState): Rebirth {
  let road = state.road!
  if (fate.chosen && road.status === 'await-fate') {
    const mismatch = road.needsFate && road.needsFate !== fate.chosen
    road = { ...road, status: mismatch ? 'blocked' : 'running', reason: mismatch ? '命格与旧约不符' : null }
  }
  return {
    ...state, fate, road, fruit: fate.fruit,
    growth: attendGrowth({ ...state.growth, fate: fate.chosen }), irreversible: false,
  }
}

/** Change only future permissions, never reissue progress, lost time or a fresh draw. */
export function amendRoad(state: Rebirth, plan: RoadPlan): Rebirth {
  const { road, gates, fate } = state
  if (!road || !fate || road.status === 'recovered') throw Error('没有可续的熟路')
  const target = stageOf(plan.target ?? road.target)
  if (compareStage(target, state.growth) <= 0 || compareStage(target, state.peak) > 0 || !mortalStage(target)) {
    throw Error('止境必须在当前段之后且不越旧峰')
  }
  const aspect = plan.aspect ?? road.aspect
  if (gates.aspect && gates.aspect !== aspect) throw Error('丹相终身不改')
  const route = plan.route ?? road.route
  const growth = route && state.growth.r >= 2 ? setRoute(state.growth, route) : state.growth
  if (plan.needsFate && fate.chosen && plan.needsFate !== fate.chosen) throw Error('此身命格不符')
  const waiting = !fate.chosen && (!plan.startEarly || !!plan.needsFate ||
    (aspect !== '混元' && !gates.learned.includes(aspect)))
  return {
    ...state, growth: attendGrowth(growth), irreversible: false,
    road: {
      ...road, target, aspect, route, needsFate: plan.needsFate ?? null, status: waiting ? 'await-fate' : 'running',
      emptyBoundary: plan.emptyBoundary ?? road.emptyBoundary, useLaw: plan.useLaw ?? road.useLaw,
      reason: waiting ? '在等你选命' : null,
    },
  }
}

export function chooseRebirthFate(state: Rebirth, name: Fate) {
  return applyFate(state, chooseFate(pending(state), name))
}
export function rerollRebirthFate(state: Rebirth, keep?: number, circle?: readonly Fate[]) {
  return applyFate(state, rerollFate(pending(state), keep, circle))
}
export function circleRebirthFates(state: Rebirth, names: readonly Fate[]) {
  return applyFate(state, circleFates(pending(state), names))
}
export function specifyRebirthFate(state: Rebirth, name: Fate) {
  return applyFate(state, designateFate(pending(state), name))
}
