import { ms, type Millis } from '../contracts'
import { checkedMillis } from '../time'
import type { Fate, FateState } from './fate'

const descriptions: Record<Fate, string> = {
  天生剑胎: '初授可试一次双轨回剑；锋路分光取主段四成，共享触发。',
  万毒圣体: '首试雾辨有效毒相；主动用毒前两层不添失衡。',
  先天五行灵体: '首府多看一条水路；首条实通的自然相生多传两成半，不越总源。',
  气运掠夺者: '普通异闻多查一处邻迹；定向寻物首次落空多记一步，不得实物。',
  雷劫道体: '首雷可看两种引向；每次护雷神识按七成向上取整。',
  丹道宗师: '生来辨火。首遇陌生药性可辨早散或迟发；常炉用时八成。',
  万象老祖: '传艺前比较说理与照做的难处；同行传讯用时四分之三。',
  岁华行者: '满效多六小时；每季可多留一处常见异象的回寻痕。',
}

/** Only pass the confirmed choice for real work. All rates are integer percentages. */
export function fateEffects(fate: Fate | null) {
  return {
    description: fate === null ? '尚未定命，三席均未生效。' : descriptions[fate],
    splitPercent: fate === '天生剑胎' ? 40 : 0,
    sharedTrigger: fate === '天生剑胎',
    freePoisonLayers: fate === '万毒圣体' ? 2 : 0,
    firstFlowPercent: fate === '先天五行灵体' ? 125 : 100,
    extraNearbyClues: fate === '气运掠夺者' ? 1 : 0,
    firstLightningDirections: fate === '雷劫道体' ? 2 : 1,
    lightningMindPercent: fate === '雷劫道体' ? 70 : 100,
    furnaceWorkPercent: fate === '丹道宗师' ? 80 : 100,
    teachingComparison: fate === '万象老祖',
    companionMessagePercent: fate === '万象老祖' ? 75 : 100,
    fullHoursBonus: fate === '岁华行者' ? 6 : 0,
  }
}

function natural(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('需要非负整数')
  return BigInt(n)
}

export function fateMindCost(fate: Fate | null, cost: number) {
  return Number((natural(cost) * BigInt(fateEffects(fate).lightningMindPercent) + 99n) / 100n)
}

/** Newly added imbalance for the active layers only. Splitting a dose never resets the two layers. */
export function fateImbalance(fate: Fate | null, prior: number, added: number) {
  natural(prior)
  natural(added)
  return Math.max(0, added - Math.max(0, fateEffects(fate).freePoisonLayers - prior))
}

/** Apply once to the full job; never to each elapsed slice. Non-ordinary jobs get no rebate. */
export function fateWorkTime(fate: Fate | null, job: '常炉' | '同行传讯' | '其他', duration: Millis): Millis {
  const { furnaceWorkPercent, companionMessagePercent } = fateEffects(fate)
  const percent = job === '常炉' ? furnaceWorkPercent : job === '同行传讯' ? companionMessagePercent : 100
  return ms((checkedMillis(duration) * BigInt(percent) + 99n) / 100n)
}

// A source reference identifies the actual lesson, search or phenomenon, not a granted asset.
// The source domain verifies that the event happened (e.g. the target was *not* found).
export type FateUse = Readonly<
  | { kind: '初授双轨' | '首试毒相' | '首府水路' | '陌药辨火'; ref: string }
  | { kind: '自然相生'; ref: string; connected: boolean }
  | { kind: '定向落空'; ref: string; search: string }
  | { kind: '存回寻痕'; ref: string; season: string; common: boolean; forfeited: boolean }
>

const required: Record<FateUse['kind'], Fate> = {
  初授双轨: '天生剑胎', 首试毒相: '万毒圣体', 首府水路: '先天五行灵体',
  自然相生: '先天五行灵体', 定向落空: '气运掠夺者', 陌药辨火: '丹道宗师', 存回寻痕: '岁华行者',
}

function sameOpportunity(a: FateUse, b: FateUse) {
  if (a.kind === '定向落空' && b.kind === '定向落空') return a.search === b.search
  if (a.kind === '存回寻痕' && b.kind === '存回寻痕') return a.season === b.season
  return a.kind === b.kind
}

/** Opportunity previews are queries. No repeats across saves and no retrospective grants. */
export function canUseFate(state: FateState, use: FateUse) {
  if (state.chosen !== required[use.kind] || !use.ref.trim() || use.ref.trim() !== use.ref) return false
  if (use.kind === '自然相生' && !use.connected) return false
  if (use.kind === '定向落空' && !use.search.trim()) return false
  if (use.kind === '存回寻痕' && (!use.common || use.forfeited || !use.season.trim())) return false
  return !state.uses.some(prior => sameOpportunity(prior, use))
}

export function useFate(state: FateState, use: FateUse) {
  if (!canUseFate(state, use)) throw Error('本次没有可用的天命机缘')
  return {
    state: {
      ...state, uses: [...state.uses, { ...use }],
      knowledge: [...new Set([...state.knowledge, use.ref])],
    } satisfies FateState,
    searchProgress: use.kind === '定向落空' ? 1 : 0,
  }
}

/** Quarter units preserve 1.25 exactly, including the last fraction at the source limit. */
export function fateFlowQuarters(state: FateState, link: string, baseFlow: number, source: number): bigint {
  const first = state.chosen === '先天五行灵体' && state.uses.some(use => use.kind === '自然相生' && use.ref === link)
  const available = natural(source) * 4n
  const requested = natural(baseFlow) * (first ? 5n : 4n)
  return available < requested ? available : requested
}
