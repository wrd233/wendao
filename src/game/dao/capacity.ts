/** F2: the views of home, travel and battle all spend this SAME allowance. */
export const DAOS = Object.freeze(['剑', '丹', '阵', '宗', '商', '星', '脉'] as const)
export type Dao = typeof DAOS[number]
export type Path = Dao | '通'
export const PATHS = Object.freeze([...DAOS, '通'] as const)
export const HEIGHTS = Object.freeze(['行路', '入门', '精通', '大师', '宗师', '大宗师', '无上大宗师', '尊者'] as const)
const HEIGHT = [1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 7, 7]
const BUDGET = [0, 0, 1, 1, 2, 3, 4, 4, 5, 7, 9, 10]
const COST = { 普法: 0, 定法: 0, 原位: 0, 轻改: 1, 借: 1, 印: 1, 通余: 1, 权柄: 2, 法: 2, 双处: 3, 立法: 3 }

export function bodyLimits(r: number, talent = false) {
  if (!Number.isInteger(r) || r < 0 || r >= HEIGHT.length) throw RangeError('境界不在 0–11')
  return { height: HEIGHT[r], budget: BUDGET[r], slots: r < 9 ? 0 : Math.min(4, r - 7 + Number(talent && r >= 10)) }
}

export type DaoUse = Readonly<{
  /** Stable identity of the effect, not its display label. */
  key: string; kind: keyof typeof COST; dao?: Dao; level?: number
  target?: string; channel?: string; known?: boolean; sealed?: boolean
}>
export type BodyPlan = Readonly<{
  r: number; main: Path | null; anchor: boolean; tiers: Readonly<Partial<Record<Dao, number>>>
  uses: readonly DaoUse[]; talent?: boolean; sealCount?: number
}>

/**
 * Pure review of a proposed complete frame, given the caller's certified facts.
 * The result is never itself a mastery award. Supply live delayed effects too.
 */
export function auditCapacity(plan: BodyPlan) {
  const { r, tiers, main, anchor, uses, talent } = plan
  const { budget, slots, height } = bodyLimits(r, talent)
  const sealCount = plan.sealCount ?? 2
  if (!Number.isInteger(sealCount) || sealCount < 0 || sealCount > 6) throw Error('印席数无效')
  if (main !== null && !PATHS.includes(main)) throw Error('未识别的主修')
  for (const tier of Object.values(tiers)) {
    if (!Number.isInteger(tier) || tier < 0 || tier > 7) throw RangeError('造诣不在 0–7')
  }
  const problems = new Set<string>()
  const laws = new Set<string>(), seals = new Set<string>(), originals = new Set<string>()
  const borrowed = new Map<string, string>(), formulas = new Map<string, string>()
  const charges = new Map<string, number>()
  for (const use of uses) {
    const { key, kind, dao, target = '', channel = '', level = 0 } = use
    if (!Object.hasOwn(COST, kind) || !key.trim() || !Number.isInteger(level) || level < 0
        || (dao !== undefined && !DAOS.includes(dao))) throw Error('无效的承载依据')
    if (!dao && (kind === '权柄' || kind === '双处' || kind === '印')) problems.add('缺本门')
    const rank = dao ? tiers[dao] ?? 0 : 0
    const required = Math.max(level, kind === '印' ? 4 : kind === '权柄' || kind === '双处' ? 3 : kind === '借' || kind === '轻改' ? 1 : 0)
    if (required > Math.min(height, rank)) problems.add('过阶')
    if (use.known === false && !(kind === '权柄' && dao === main && anchor && r >= 5)) problems.add('无权开新')
    if (kind === '通余' && (main !== '通' || r < 5)) problems.add('未立万象')
    if (kind === '印') seals.add(key)
    if ((kind === '普法' || kind === '定法') && !use.sealed && level >= 3) problems.add('仍须本人')
    if (kind === '法' || kind === '立法') {
      laws.add(key)
      if (!channel.trim()) problems.add('力源不明')
      const previous = formulas.get(channel)
      if (previous !== undefined && previous !== key) problems.add('同力两改')
      formulas.set(channel, key)
    }
    if (kind === '借' || kind === '原位') {
      if (!channel.trim() || !target.trim()) problems.add('借位不明')
      if (kind === '原位') originals.add(channel)
      else {
        if (borrowed.has(channel) && borrowed.get(channel) !== target) problems.add('借位相争')
        borrowed.set(channel, target)
      }
    }
    const identity = JSON.stringify([dao ?? '', key, channel, target])
    charges.set(identity, Math.max(charges.get(identity) ?? 0, COST[kind]))
  }
  for (const key of originals) if (borrowed.has(key)) problems.add('一位两用')
  const used = [...charges.values()].reduce((a, b) => a + b, 0)
  if (laws.size > slots) problems.add('律满')
  if (seals.size > sealCount) problems.add('印满')
  if (used > budget) problems.add('超身')
  const issues = [...problems].sort()
  return {
    ok: !issues.length, used, budget, remaining: budget - used, laws: laws.size, slots,
    issues, verdict: issues.join('·') || '可用',
  }
}

/** Synthetic loadout for the isolated trial: seven proven, simultaneous branches, no novelist bonuses. */
export function tryLoadout(selected: readonly Dao[], r = 8) {
  return auditCapacity({
    r, main: null, anchor: false, tiers: Object.fromEntries(DAOS.map(d => [d, 7])),
    uses: selected.map(dao => ({ key: dao + '道旧证', dao, level: 3, target: '故岸', kind: '权柄' })),
  })
}

export function preserveRemainder(input: Readonly<{
  source: '力' | '库存' | '钱' | '时间' | '生命'; amount: number; spent: number
  target: string; nextTarget: string; phases: number; derived: boolean
}>) {
  const { amount, spent, source, target, nextTarget, phases, derived } = input
  if (![amount, spent].every(Number.isSafeInteger) || spent < 0 || spent > amount) throw Error('实余量无效')
  if (source !== '力' || derived || !target.trim() || target !== nextTarget || phases !== 1) return 0
  return Math.min(amount - spent, Math.floor(amount / 5))
}

export function sealSlots(history: Readonly<{
  reaches: readonly number[]; aspiration?: boolean; historic?: number; oldCauldron?: boolean
  complete?: boolean; independentThunder?: boolean; thirdGeneration?: boolean
}>) {
  const { historic = 0, reaches, aspiration, complete, independentThunder, thirdGeneration } = history
  if (!Number.isInteger(historic) || historic < 0 || historic > 6) throw Error('旧席须为合法实得数')
  const count = [6, 8, 10].filter(r => reaches.includes(r)).length
  const common = Math.max(historic, Math.min(5, 2 + count + Number(!!aspiration)))
  return history.oldCauldron || (common === 5 && complete && (independentThunder || thirdGeneration)) ? 6 : common
}
