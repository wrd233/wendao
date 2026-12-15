import { draw, ms, sequence, version, type Cursor, type PersonId, type Subject } from '../contracts'
import { advance, begin, type Trigger } from '../time'
import type { FateUse } from './fateEffects'

export * from './fateEffects'

// E1: order is part of the replay rules. Never derive it from a Map's insertion order.
export const FATES = Object.freeze([
  '天生剑胎', '万毒圣体', '先天五行灵体', '气运掠夺者', '雷劫道体', '丹道宗师', '万象老祖', '岁华行者',
] as const)
export type Fate = typeof FATES[number]
const seats = ['余韵', '天生', '宿缘'] as const
type Kind = typeof seats[number]
type Evidence = Readonly<{ fate: Fate; problem: string }>
type Bond = Readonly<{ fate: Fate; relation: string; unresolved: boolean; reachable: boolean }>

export interface FateInput {
  readonly actor: PersonId
  readonly life: number
  readonly seed: string
  readonly fruit: number
  /** Only authored, confirmed judgments and actual bonds from the prior life. */
  readonly evidence?: readonly Evidence[]
  readonly bonds?: readonly Bond[]
  readonly seen?: readonly Fate[]
  readonly knowledge?: readonly string[]
}

export interface FateSeat {
  readonly kind: Kind
  readonly fate: Fate
  readonly reason: string
}

export interface FateState extends Required<FateInput> {
  readonly seats: readonly FateSeat[]
  readonly cursor: Cursor
  readonly chosen: Fate | null
  readonly rerolls: number
  readonly circled: readonly Fate[]
  /** This body's actual uses, not persistent skills or property. */
  readonly uses: readonly FateUse[]
}

function checkName(fate: Fate) {
  if (!FATES.includes(fate)) throw Error('未知命格')
}

function uniqueNames(names: readonly Fate[]) {
  names.forEach(checkName)
  return FATES.filter(name => names.includes(name))
}

function reference(id: string) {
  if (!id.trim() || id !== id.trim()) throw Error('需要有效的实证或关系标识')
  return id
}

/** Read-only odds; neither previews nor inspecting these explanations trigger a draw. */
export function fatePool(
  { evidence = [], bonds = [] }: Pick<FateInput, 'evidence' | 'bonds'>,
  kind: Kind, excluded: readonly Fate[] = [],
) {
  const remaining = FATES.filter(name => !excluded.includes(name))
  if (kind === '余韵') {
    const supported = remaining.flatMap(fate => {
      const ids = [...new Set(evidence.filter(e => e.fate === fate).map(e => e.problem))].sort()
      return ids.length ? [{ fate, weight: 1 + Math.min(3, ids.length), reason: '前世实证：' + ids.join('、') }] : []
    })
    if (supported.length) return supported
  }
  if (kind === '宿缘') {
    const related = remaining.flatMap(fate => {
      const live = bonds.filter(b => b.fate === fate && b.reachable && b.unresolved)
      const ids = [...new Set(live.map(b => b.relation))].sort()
      return ids.length ? [{ fate, weight: 1, reason: '未了之缘：' + ids.join('、') }] : []
    })
    if (related.length) return related
  }
  const reason = { 余韵: '无可用前证，等权取一', 天生: '从余下命格中等权取一', 宿缘: '暂无可达的未了之缘，等权取一' }
  return remaining.map(fate => ({ fate, weight: 1, reason: reason[kind] }))
}

// Rejection sampling avoids even the 2^64 % sum bias for the seven-way seat.
function pick(pool: ReturnType<typeof fatePool>, sample: () => bigint) {
  const total = BigInt(pool.reduce((sum, entry) => sum + entry.weight, 0))
  const space = 1n << 64n
  const end = space - space % total
  let ticket = sample()
  while (ticket >= end) ticket = sample()
  let offset = Number(ticket % total)
  for (const entry of pool) {
    if (offset < entry.weight) return entry
    offset -= entry.weight
  }
  throw Error('天命空池')
}

function lineage({ actor, life }: FateInput): Subject {
  return `item:天命:${actor}:${life}`
}

function deal(state: FateState, trigger: Trigger, keep?: number) {
  // A later retained seat must be removed *before* the first draw.
  const taken = keep === undefined ? [] : [state.seats[keep].fate]
  return seats.map((kind, index) => {
    if (index === keep) return state.seats[index]
    const pool = fatePool(state, kind, taken)
    const { fate, reason } = pick(pool, () => trigger(lineage(state), kind))
    taken.push(fate)
    return { kind, fate, reason }
  })
}

/**
 * A local G03 agenda for this confirmed decision only. Ordinal ticks schedule
 * react(), never advance the character's clock or manufacture world receipts.
 * The enclosing G05 transaction persists this entire result, or none of it.
 */
function cast(state: FateState, keep?: number): FateState {
  const { actor, life, rerolls, cursor } = state
  const subject = lineage(state)
  const action = rerolls === 0 ? '兵解定三席' : '重推天命'
  const id = `${subject}:${rerolls}`
  const at = ms(BigInt(rerolls + 1))
  const seen = version(BigInt(rerolls))
  const draft = begin<FateState>({
    anchor: {
      schema: 1, world: 'world:命席', version: seen, assets: [], receipts: [],
      cursor: { ...cursor, completed: null },
    },
    command: {
      world: 'world:命席', operation: `op:${id}`, actor, seen,
      authority: { kind: 'direct', basis: '本人确认' },
      input: { subject, at, action, quantity: null },
    },
    events: [{ at, stage: 3, sequence: sequence(0n), event: `event:${id}`, action }],
    state,
  })
  const result = advance(draft, at, {
    react(view, _event, trigger) {
      const offered = deal(view.state, trigger, keep)
      const names = offered.map(s => s.fate)
      return {
        state: { ...view.state, seats: offered, seen: uniqueNames([...state.seen, ...names]) },
        detail: {
          kind: 'control', subject, where: '因果镜', condition: `第${life}世`,
          effect: names.join('、'), cost: rerolls ? '五道果' : '无', knownBy: [actor],
        },
      }
    },
  })
  if (result.kind !== 'ready' || !result.proposal) throw Error('天命未落笔')
  return { ...result.draft.state, cursor: result.draft.cursor }
}

/** Called by the confirmed new-life transition, never by page load or mirror preview. */
export function openFate(input: FateInput): FateState {
  const { actor, life, seed, fruit, evidence = [], bonds = [], seen = [], knowledge = [] } = input
  if (!Number.isSafeInteger(life) || life < 2) throw Error('初世不抽天命')
  if (!Number.isSafeInteger(fruit) || fruit < 0) throw Error('道果须为非负整数')
  const streams = seats.map(purpose => ({ lineage: lineage(input), purpose, triggered: draw(0n) }))
  return cast({
    actor, life, seed, fruit,
    evidence: evidence.map(({ fate, problem }) => {
      checkName(fate)
      return { fate, problem: reference(problem) }
    }),
    bonds: bonds.map(({ fate, relation, reachable, unresolved }) => {
      checkName(fate)
      if (typeof reachable !== 'boolean' || typeof unresolved !== 'boolean') throw Error('关系状态不明')
      return { fate, relation: reference(relation), reachable, unresolved }
    }),
    seen: uniqueNames(seen), knowledge: [...new Set(knowledge.map(reference))], uses: [],
    cursor: { completed: null, rules: 'rule:G11.E1.v1', random: { seed, streams }, carries: [] },
    seats: [], chosen: null, rerolls: 0, circled: [],
  })
}

function pending(state: FateState) {
  if (state.chosen !== null) throw Error('此身已经定命')
  if (state.seats.length !== 3 || uniqueNames(state.seats.map(s => s.fate)).length !== 3
    || state.seats.some((s, i) => s.kind !== seats[i] || !state.seen.includes(s.fate))
    || uniqueNames(state.seen).length !== state.seen.length
    || state.circled.length && (state.seen.length < 6 || state.circled.length !== 2 || uniqueNames(state.circled).length !== 2)
    || ![0, 1, 2].includes(state.rerolls) || !Number.isSafeInteger(state.fruit) || state.fruit < 0) {
    throw Error('命席记录不完整')
  }
  // At most one stream can have skipped a draw, on the first paid reroll.
  // Rejection sampling may legitimately have consumed additional words.
  const { completed, random, rules } = state.cursor
  const count = BigInt(state.rerolls + 1)
  const minimum = state.rerolls ? count - 1n : count
  if (random.seed !== state.seed || rules !== 'rule:G11.E1.v1'
    || completed?.event !== `event:${lineage(state)}:${state.rerolls}` || completed.at.value !== String(count)
    || random.streams.length !== seats.length || random.streams.some((s, i) =>
      s.lineage !== lineage(state) || s.purpose !== seats[i] || s.triggered.unit !== 'draw'
      || BigInt(draw(s.triggered.value).value) < minimum)
    || random.streams.filter(s => BigInt(s.triggered.value) < count).length > 1) {
    throw Error('天命游标不符')
  }
}

export function rerollFate(state: FateState, keep?: number, circle?: readonly Fate[]): FateState {
  pending(state)
  if (state.rerolls >= 2) throw Error('当世至多重推两次')
  if (keep !== undefined && (state.rerolls !== 0 || ![0, 1, 2].includes(keep))) {
    throw Error('仅首次重推可留一席')
  }
  if (state.fruit < 5) throw Error('重推须五道果')
  const prior = circle ? circleFates(state, circle) : state
  return cast({ ...prior, rerolls: prior.rerolls + 1, fruit: prior.fruit - 5 }, keep)
}

/** Two explicit, unoffered names; no blanket discount or implicit player choice. */
export function circleFates(state: FateState, names: readonly Fate[]): FateState {
  pending(state)
  if (uniqueNames(state.seen).length < 6) throw Error('见过六种天命方可圈定')
  if (state.circled.length) throw Error('本世已圈定')
  if (names.length !== 2 || uniqueNames(names).length !== 2 || state.seats.some(s => names.includes(s.fate))) {
    throw Error('须圈定两种不同的席外命格')
  }
  return { ...state, circled: [...names] }
}

export function designationPrice(state: FateState, name: Fate): 0 | 10 | 15 {
  checkName(name)
  if (state.seats.some(s => s.fate === name)) return 0
  return state.circled.includes(name) ? 10 : 15
}

export function chooseFate(state: FateState, name: Fate): FateState {
  pending(state)
  if (designationPrice(state, name) !== 0) throw Error('请从本次三席中择一')
  return { ...state, chosen: name }
}

export function designateFate(state: FateState, name: Fate): FateState {
  pending(state)
  const price = designationPrice(state, name)
  if (state.fruit < price) throw Error(`指定须${price}道果`)
  return { ...state, chosen: name, fruit: state.fruit - price, seen: uniqueNames([...state.seen, name]) }
}
