import type { EventId, PersonId } from '../contracts'
import { DAOS, PATHS, auditCapacity, bodyLimits, type Dao, type DaoUse, type Path } from './capacity'
import { adjustments, possibleProofs, resolveTrial, type Stance } from './trials'

type Source = Readonly<{ actor: PersonId; event: EventId; dao: Dao; rule: string; site: string }>
export type Demonstration =
  | Readonly<{ kind: '根基对照'; repeat: EventId }>
  | Readonly<{ kind: '解压'; pressure: string; consequence: string }>
  | Readonly<{ kind: '脱凭'; removed: string; replacement: string }>
  | Readonly<{ kind: '全程'; constraints: readonly string[]; stages: readonly string[] }>
  | Readonly<{ kind: '界线'; other: string; counter: string; substitute: string }>
  | Readonly<{ kind: '极致'; stance: Stance; circumstance: number; answer: Stance }>

type Act = Source & Readonly<{
  step: '行'; mode: '实事' | '试影'; executor: PersonId
  choice: string; alternative: string; baseline: string; effect: string
  mandate?: Readonly<{ choice: string; signal: string; observed: string }>
}>
type Insight = Source & Readonly<{ step: '悟'; run: EventId; reason: string }>
type Certificate = Source & Readonly<{ step: '证'; insight: EventId; proof: Demonstration }>
export type DaoEvent = Act | Insight | Certificate
  | (Source & Readonly<{ step: '缘'; source: string }>)
  | (Source & Readonly<{ step: '传'; version: string; by: PersonId; proof: EventId; result: string }>)

type RecordEntry = DaoEvent & Readonly<{ life: number }>
export type DaoHistory = Readonly<{
  actor: PersonId; r: number; life: number; ranks: Readonly<Record<Dao, number>>
  main: Path | null; anchor: EventId | null; electedAfter: number
  uses: readonly DaoUse[]; log: readonly RecordEntry[]
  principles: readonly Insight[]; certificates: readonly Certificate[]
}>

const text = (s: string) => typeof s === 'string' && s.trim().length > 0
const named = (s: string) => /^person:\S+$/u.test(s)
const valid = (s: string) => /^event:\S+$/u.test(s)
const differs = (a: string, b: string) => text(a) && text(b) && a.trim() !== b.trim()
const varies = (a: readonly string[]) => a.every(text) && new Set(a.map(s => s.trim())).size >= 2
const sameCase = (a: Source, b: Source) =>
  a.dao === b.dao && a.rule === b.rule && a.site === b.site && a.actor === b.actor

export function beginDao(actor: PersonId, r = 0): DaoHistory {
  bodyLimits(r)
  if (!named(actor)) throw Error('须有具名修行者')
  return {
    actor, r, life: 1, main: null, anchor: null, uses: [], electedAfter: 0,
    ranks: { 剑: 0, 丹: 0, 阵: 0, 宗: 0, 商: 0, 星: 0, 脉: 0 }, log: [], principles: [], certificates: [],
  }
}

export function currentRank(h: DaoHistory, dao: Dao) {
  return Math.min(h.ranks[dao], bodyLimits(h.r).height)
}

export function setDaoRealm(h: DaoHistory, r: number): DaoHistory {
  bodyLimits(r)
  if (r < h.r) throw Error('换世另验，不得倒写境界')
  return { ...h, r }
}
export function nextDaoLife(h: DaoHistory, next = h.actor): DaoHistory {
  if (!named(next) || !Number.isSafeInteger(h.life + 1)) throw Error('新身无效')
  return {
    ...h, actor: next, r: 0, life: h.life + 1, main: null, anchor: null, electedAfter: h.log.length, uses: [],
  }
}

/** The origin supplies a real contrast, not a number of purchases, XP, or a requested rank. */
function demonstrated(fact: Certificate, action: Act) {
  const e = fact.proof
  switch (e.kind) {
    case '根基对照':
      if (valid(e.repeat) && ![action.event, fact.event, fact.insight].includes(e.repeat)) return 2
      break
    case '解压':
      if (text(e.pressure) && text(e.consequence)) return 3
      break
    case '脱凭':
      if (differs(e.removed, e.replacement)) return 4
      break
    case '全程':
      if (varies(e.constraints) && varies(e.stages)) return 5
      break
    case '界线':
      if (differs(fact.site, e.other) && differs(e.counter, e.substitute)) return 6
      break
    case '极致': {
      const trial = possibleProofs(fact.dao)
      if (trial.roots.some(root => root.join(',') === e.stance.join(','))
        && adjustments(fact.dao, e.stance, e.answer) <= 1
        && resolveTrial(fact.dao, e.circumstance, e.answer).every(Boolean)) return 7
      break
    }
  }
  throw Error('尚缺可复核的根基、反例或实用差异')
}

/**
 * F1. Accept domain-certified events, not player-provided rank changes. A completed
 * contrast is one unit; no requirement to revisit all lower ranks. An encounter can
 * precede action, and a direct observation need not wait for the official name.
 */
export function addDaoEvent(h: DaoHistory, incoming: DaoEvent): DaoHistory {
  const e = structuredClone(incoming)
  if (e.actor !== h.actor || !valid(e.event) || !DAOS.includes(e.dao) || !text(e.rule) || !text(e.site)) {
    throw Error('本人、道门或原事依据不符')
  }
  const prior = h.log.find(v => v.event === e.event)
  const entry = { ...e, life: h.life }
  if (prior) {
    if (JSON.stringify(prior) !== JSON.stringify(entry)) throw Error('同一原事不得改签')
    return h
  }
  const log = [...h.log, entry]
  const ranked = (rank: number) => ({ ...h.ranks, [e.dao]: Math.max(rank, h.ranks[e.dao]) })
  switch (e.step) {
    case '行':
      if (!['试影', '实事'].includes(e.mode) || !named(e.executor) || !differs(e.choice, e.alternative)
        || !differs(e.baseline, e.effect)) throw Error('无备选或无真实差别，不计因果')
      if (e.executor !== h.actor && (!e.mandate || e.mandate.choice !== e.choice
        || !text(e.mandate.signal) || e.mandate.signal !== e.mandate.observed)) throw Error('徒弟自行择法，不记作本人')
      return { ...h, log }
    case '缘':
      if (!text(e.source)) throw Error('缺可追的来处')
      return { ...h, log }
    case '悟': {
      const run = h.log.find(f => f.event === e.run)
      if (!run || run.step !== '行' || !sameCase(e, run) || !text(e.reason)) throw Error('只见结果，尚不能解释差异')
      if (h.principles.some(p => p.run === e.run)) throw Error('同一差异已有解释')
      return { ...h, log, ranks: ranked(1), principles: [...h.principles, e] }
    }
    case '证': {
      const insight = h.principles.find(i => i.event === e.insight)
      const actionIndex = h.log.findIndex(v => v.event === insight?.run)
      const run = h.log[actionIndex]
      if (!insight || !sameCase(e, insight) || !run || run.step !== '行' || run.mode !== '实事' || !sameCase(e, run)
        || h.certificates.some(c => c.insight === e.insight)) throw Error('只认本人实证，试影或旧证不得重领')
      const rank = demonstrated(e, run)
      const anchor = h.main === e.dao && actionIndex >= h.electedAfter && run.life === h.life
        && run.executor === h.actor ? run.event : h.anchor
      return { ...h, log, anchor, ranks: ranked(rank), certificates: [...h.certificates, e] }
    }
    case '传': {
      const source = h.certificates.find(c => c.event === e.proof)
      if (!source || source.dao !== e.dao || source.rule !== e.rule || !text(e.version)
        || !named(e.by) || e.by === h.actor || !text(e.result)) throw Error('须有可传的本领与对方实际后果')
      return { ...h, log }
    }
    default: throw Error('造诣不能买入或指定')
  }
}

type MainContext = Readonly<{
  danger?: boolean; engaged?: boolean
  /** Independent source references from the same completed ordinary assembly. */
  common?: { actor: PersonId; event: EventId; sources: readonly string[]; effect: string; mode: '实事' | '试影' }
}>
export function reviewMain(h: DaoHistory, wanted: Path | null, purpose: string, context: MainContext = {}) {
  const issues: string[] = []
  if (h.r < 5) issues.push('元婴方可立道')
  if (context.engaged || context.danger) issues.push('亲身战局或险事未结')
  const active = h.uses.filter(u => ['权柄', '双处', '立法', '通余'].includes(u.kind)).map(u => u.key)
  if (active.length) issues.push('先交接或收法')
  if (wanted !== null) {
    if (!PATHS.includes(wanted) || !text(purpose)) issues.push('须亲选当场可行的一件事')
    if (wanted === '通') {
      const c = context.common
      const actual = c && c.actor === h.actor && c.mode === '实事' && valid(c.event) && text(c.effect)
        && c.sources.every(text) && new Set(c.sources.map(s => s.trim())).size >= 3
      if (!actual && DAOS.filter(d => h.ranks[d] >= 2).length < 2) issues.push('须两门有证或三法真接')
    } else if (h.ranks[wanted] < 2) issues.push('本门须有二阶')
  }
  return { ok: !issues.length, issues, active, wanted, purpose }
}

export function selectMain(h: DaoHistory, wanted: Path | null, purpose: string, context: MainContext = {}): DaoHistory {
  if (h.main === wanted) return h
  const review = reviewMain(h, wanted, purpose, context)
  if (!review.ok) throw Error(review.issues.join('·'))
  return { ...h, main: wanted, anchor: null, electedAfter: h.log.length }
}

/** Work milliseconds are paid once, rounded up only for this complete personal phase. */
export function researchTime(h: DaoHistory, dao: Dao, personal: number, external: number, research = true) {
  if (![personal, external, personal + external].every(Number.isSafeInteger) || personal < 0 || external < 0) {
    throw RangeError('工时范围无效')
  }
  return (research && h.main === dao && h.anchor ? personal - Math.floor(personal / 5) : personal) + external
}

/** Apply only the complete active set, never just the open tab's selection. */
export function applyMethods(h: DaoHistory, uses: readonly DaoUse[]): DaoHistory {
  const check = auditCapacity({ r: h.r, main: h.main, anchor: !!h.anchor, tiers: h.ranks, uses })
  if (!check.ok) throw Error(check.verdict)
  for (const u of uses) {
    if (!['权柄', '双处', '印', '轻改', '借'].includes(u.kind)) continue
    if (!h.certificates.some(c => c.dao === u.dao && c.rule === u.key && (u.known === false || c.site === u.target))) {
      throw Error('尚未亲证这条做法与适用处')
    }
  }
  return { ...h, uses: structuredClone(uses) }
}
