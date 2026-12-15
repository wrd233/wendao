// H2 / L2: the two lines of tempering and the one inscription are separate.
// Inputs are a projection of one real item plus free stock, not G12 borrowed grades.
// A caller publishes the returned item and stock atomically; no clock, store or global RNG.
import type { GearForm } from '../treasures'
import type { CraftGrade } from './equipment-catalog.ts'

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RangeError(message)
}
function integer(n: number, min: number, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(n) && n >= min && n <= max, '器法数值越界')
  return n
}

const forms = ['御剑', '斩岳', '引雷', '千蛊', '星轨'] as const
function line<Name extends string>(name: Name, points: Record<string, number>, scope: string) {
  return Object.freeze({ name, points: Object.freeze(points), scope })
}
export const AFFIXES = Object.freeze([
  line('剑芒', { 暴: 6 }, '出手'),
  line('赤锋', { 暴威: 14 }, '暴击'),
  line('破甲', { 贯甲: 12 }, '甲抗'),
  line('御风', { 移速: 8, 闪避减冷: 4 }, '行步与闪避'),
  line('诛强', { 攻: 9 }, '王与高手'),
  line('纳灵', { 外供气: 3 }, '外供'),
  line('聚福', { 材料发现相对百分比: 7 }, '普通材料'),
  line('藏煞', { 异煞转化: 10 }, '有真丹毒'),
  line('归元', { 血: 16 }, '体'),
  line('镇心', { 减: 6 }, '实受伤'),
  line('行云', { 速: 6 }, '出手'),
  line('专劲', { 类伤: 10 }, '所刻兵形'),
])
export type AffixName = typeof AFFIXES[number]['name']
export type AffixPlan =
  | { readonly name: '专劲'; readonly form: GearForm }
  | { readonly name: Exclude<AffixName, '专劲'>; readonly form?: never }
export type Affix = AffixPlan & { readonly grade: CraftGrade }
export type AffixPair = readonly [Affix, Affix]
type AffixContext = Readonly<{
  form: GearForm; opponent?: '王' | '高手' | '寻常'; externalSupply?: boolean
  ordinaryMaterial?: boolean; hasRealToxin?: boolean
}>

function scalePoints(points: Readonly<Record<string, number>>, hundredths: number) {
  // Integer thousandths avoid e.g. 0.2A × 1.15 becoming 0.229A after truncation.
  return Object.fromEntries(Object.entries(points).map(([key, value]) =>
    [key, Math.floor(Math.round(value * 1000) * hundredths / 100) / 1000]))
}

export function affixEffect(affix: Affix, context: AffixContext) {
  const rule = AFFIXES.find(a => a.name === affix.name)
  const scale = { 灵: 50, 玄: 75, 天: 100 }[affix.grade]
  check(rule && typeof scale === 'number' && forms.includes(context.form), '未知纹、品阶或兵形')
  check(affix.name === '专劲' ? forms.includes(affix.form) : affix.form === undefined, '专劲须且仅可锁一形')
  let active = true
  switch (affix.name) {
    case '专劲': active = affix.form === context.form; break
    case '诛强': active = context.opponent === '王' || context.opponent === '高手'; break
    case '藏煞': active = context.hasRealToxin === true; break
    case '纳灵': active = context.externalSupply === true; break
    case '聚福': active = context.ordinaryMaterial === true; break
  }
  const points = scalePoints(rule.points, scale)
  return { ...affix, scope: rule.scope, points, active, applied: active ? points : {} }
}

function mode(low: number, middle: number, high: number, washStones: number, residue: number) {
  return Object.freeze({ weights: Object.freeze({ 灵: low, 玄: middle, 天: high }), washStones, residue })
}
export const WASH_MODES = Object.freeze({
  普通: mode(64, 30, 6, 0, 0), 炼洗: mode(35, 45, 20, 2, 0), 仙纹: mode(0, 55, 45, 4, 1),
})
export type WashMode = keyof typeof WASH_MODES
export function washQuote(kind: WashMode, locked = false) {
  check(Object.hasOwn(WASH_MODES, kind) && typeof locked === 'boolean', '洗练方式不明')
  const { washStones, residue } = WASH_MODES[kind]
  const price = (n: number) => locked ? Math.ceil(n * 145 / 100) : n
  return { stones: price(28), focus: price(90), washStones, residue }
}
export function washGrade(kind: WashMode, roll: number): CraftGrade {
  check(Object.hasOwn(WASH_MODES, kind), '洗练方式不明')
  const { 灵, 玄 } = WASH_MODES[kind].weights
  return integer(roll, 0, 99) < 灵 ? '灵' : roll < 灵 + 玄 ? '玄' : '天'
}
export const CUSTOM_QUOTE = Object.freeze({ stones: 360, focus: 720, washStones: 18, seconds: 900 })

// Each choice gets an unbiased bucket; the locked line is removed before drawing.
function sampler(seed: number) {
  let state = integer(seed, 0, 0xffffffff)
  return (size: number) => {
    const width = Math.floor(0x100000000 / size)
    do {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    } while (state >= size * width)
    return Math.floor(state / width)
  }
}

function trial(realm: number, minFocus: number, stones: number, sand: number, guardCost: number,
  seconds: number, percent: number, blows: number[]) {
  return Object.freeze({ realm, minFocus, stones, sand, guardCost, seconds, percent, blows: Object.freeze(blows) })
}
export const THUNDER_TRIALS = Object.freeze({
  清霆: trial(6, 620, 180, 10, 28, 300, 100, [6, 7, 8, 9, 10, 10, 12, 14, 16]),
  紫霄: trial(6, 1100, 360, 18, 46, 480, 115, [8, 9, 11, 12, 13, 14, 16, 18, 22]),
  业火: trial(7, 1850, 720, 30, 64, 720, 125, [11, 12, 14, 16, 18, 20, 22, 25, 30]),
})
export type ThunderTier = keyof typeof THUNDER_TRIALS

function seal<Name extends string>(id: string, name: Name, points: Record<string, number>,
  connection: '一田' | '凝石' | null = null) {
  return Object.freeze({ id, name, points: Object.freeze(points), connection })
}
export const THUNDER_INSCRIPTIONS = Object.freeze([
  seal('storm_etch', '霆鸣', { 雷伤: 10, 首暴落雷A: .2 }),
  seal('piercing_etch', '裂甲', { 剑真: 10 }),
  seal('reflux_etch', '回元', { 外供气: 4, 回识: 8 }),
  seal('venom_etch', '万蛊', { 毒: 12 }),
  seal('set_wildcard', '万象', {}),
  seal('moon_etch', '太阴', { 速: 10 }),
  seal('sun_etch', '太阳', { 通: 15 }),
  seal('blood_etch', '赤魄', { 血: 12 }),
  seal('verdant_etch', '青帝', { 一田工速: 12 }, '一田'),
  seal('cannon_etch', '垣枢', { 轨: 12 }),
  seal('blade_etch', '千锋', { 剑: 12 }),
  seal('gold_etch', '天钱', { 一处凝石工速: 12 }, '凝石'),
])
export type ThunderMark = Readonly<{ name: typeof THUNDER_INSCRIPTIONS[number]['name']; tier: ThunderTier }>

export function inscriptionEffect(mark: ThunderMark) {
  const rule = THUNDER_INSCRIPTIONS.find(x => x.name === mark.name)
  check(rule && Object.hasOwn(THUNDER_TRIALS, mark.tier), '未知铭文或雷阶')
  return { ...mark, points: scalePoints(rule.points, THUNDER_TRIALS[mark.tier].percent),
    wildcard: mark.name === '万象', connection: rule.connection, onceOnFirstCrit: mark.name === '霆鸣' }
}

// Call once per battlefield or connected work site. Production is local to the named
// connection. A single actual critical event can trigger one bolt, not one per item.
export function combineInscriptions(sources: readonly Readonly<{
  id: string; mark: ThunderMark; linked?: { type: '一田' | '凝石'; site: string }
}>[], site?: string) {
  const seen = new Set<string>()
  const points: Record<string, number> = {}
  let wildcard = false
  for (const { id, mark, linked } of sources) {
    check(id?.trim() && !seen.has(id), '一件只能有一枚生效印')
    seen.add(id)
    const effect = inscriptionEffect(mark)
    if (effect.connection && (!site || linked?.site !== site || linked.type !== effect.connection)) continue
    if (!effect.connection && site) continue
    wildcard ||= effect.wildcard
    for (const [key, n] of Object.entries(effect.points)) {
      const old = points[key] ?? 0
      points[key] = key === '首暴落雷A' ? Math.max(old, n) : Math.round((old + n) * 1000) / 1000
    }
  }
  return { points, wildcard }
}

export type TrueFrame = Readonly<{ capacity: number; trueStars: number; trueTemper: number }>
export function thunderResistance(frame: TrueFrame) {
  check([4, 6, 8].includes(frame.capacity), '未知胚承')
  const stars = integer(frame.trueStars, 1, 5), temper = integer(frame.trueTemper, 0, 10)
  check(stars === 5 || temper === 0, '未满真五星不能淬')
  return 2 * frame.capacity + stars + Math.floor(temper / 2)
}

export function previewThunder(frame: TrueFrame, tier: ThunderTier, guards: readonly number[]) {
  check(Object.hasOwn(THUNDER_TRIALS, tier), '未知雷阶')
  const rule = THUNDER_TRIALS[tier]
  const resistance = thunderResistance(frame)
  const planned = new Set(Array.from(guards, i => integer(i, 1, 9)))
  check(planned.size === guards.length, '同击不可重复护')
  const hits = []
  let spent = 0, passed = 0
  for (const [index, intensity] of rule.blows.entries()) {
    const step = index + 1
    const guarded = planned.has(step)
    const remaining = Math.max(0, intensity - (guarded ? 12 : 0))
    if (guarded) spent += rule.guardCost
    hits.push({ step, intensity, guarded, remaining, passed: remaining <= resistance })
    if (remaining > resistance) break
    passed++
  }
  const reserved = planned.size * rule.guardCost
  return { tier, resistance, hits, passed, mayReplace: passed === 9, reserved, spent,
    unlocked: reserved - spent, seconds: rule.seconds }
}

export type CraftStock = Readonly<{
  stones: number; focus: number; washStones: number; residue: number; sand: number
}>
export type CraftAuthority = Readonly<{
  actor: string; realm: number; swordRank?: number; soulLockedId?: string; natalId?: string
}>
type Decision =
  | { kind: '洗练'; pair: AffixPair; seed: number; mode: WashMode; lock: 0 | 1 | null }
  | { kind: '铭雷'; mark: ThunderMark }
  | { kind: '定作'; pair: AffixPair; remaining: number }
export type CraftItem = TrueFrame & Readonly<{
  id: string; owner: string; pair: AffixPair | null; mark: ThunderMark | null
  pending: Readonly<Decision> | null; revision: number; passedNine: boolean; needsConsent?: boolean
}>
export type Workshop = Readonly<{ item: CraftItem; stock: CraftStock }>
export type CraftUse = '战斗' | '转手' | '赠与' | '重铸' | '毁' | '寄存' | '洗练' | '定作' | '铭雷'

// This is a precondition for the item's outgoing G04 changes, not a grant of title.
export function assertCraftUse(item: CraftItem, action: CraftUse) {
  check(!item.pending || action === '战斗', '物上开工或待裁决，不得' + action)
  if (action !== '战斗') check(item.needsConsent !== true, '先与器灵商定')
}
function verifyPair(pair: AffixPair) {
  check(pair.length === 2 && pair[0].name !== pair[1].name, '双纹缺失或重名')
  for (const affix of pair) affixEffect(affix, { form: '御剑' })
}

function authority(item: CraftItem, who: CraftAuthority, action: '洗练' | '定作' | '铭雷') {
  check(item.id?.trim() && who.actor?.trim() && item.owner === who.actor, '须本人授权的真器')
  integer(who.realm, 0, 11)
  integer(item.revision, 0, Number.MAX_SAFE_INTEGER - 1)
  thunderResistance(item)
  assertCraftUse(item, action)
  if (item.pair) verifyPair(item.pair)
  if (item.mark) inscriptionEffect(item.mark)
  const lock = who.realm >= 2 && integer(who.swordRank ?? 0, 0, 7) >= 1 && who.soulLockedId === item.id
  if (action !== '铭雷') check(who.realm >= 4 || (lock && who.natalId === item.id), '未开洗练或非锁魂本命')
  return lock
}
function debit(stock: CraftStock, cost: Partial<CraftStock>) {
  const left = { ...stock }
  for (const key of ['stones', 'focus', 'washStones', 'residue', 'sand'] as const) {
    const n = cost[key] ?? 0
    check(integer(stock[key], 0) >= integer(n, 0), '实料不足：' + key)
    left[key] -= n
  }
  return left
}
function begin(state: Workshop, pending: Decision, cost: Partial<CraftStock>): Workshop {
  const stock = debit(state.stock, cost)
  const item = { ...state.item, pending, revision: state.item.revision + 1 }
  return { item, stock }
}
export function wash(state: Workshop, who: CraftAuthority, request: {
  mode: WashMode; seed: number; lock?: 0 | 1; preferredForm?: GearForm
}): Workshop {
  const { mode, seed, lock, preferredForm } = request
  const canLock = authority(state.item, who, '洗练')
  const quote = washQuote(mode, lock !== undefined)
  const draw = sampler(seed)
  const old = state.item.pair
  if (lock !== undefined) {
    check(canLock && old && (lock === 0 || lock === 1), '不具备该器锁一纹资格')
  }
  check(preferredForm === undefined || forms.includes(preferredForm), '未知偏好兵形')
  const kept = lock === undefined ? undefined : old?.[lock]
  const pool = AFFIXES.filter(x => x.name !== kept?.name)
  function next(i: number): Affix {
    if (kept && i === lock) return { ...kept }
    const { name } = pool.splice(draw(pool.length), 1)[0]
    const grade = washGrade(mode, draw(100))
    return name === '专劲' ? { name, grade, form: preferredForm ?? forms[draw(forms.length)] } : { name, grade }
  }
  return begin(state, { kind: '洗练', seed, mode, lock: lock ?? null, pair: [next(0), next(1)] }, quote)
}

export type CustomPattern = AffixPlan & Readonly<{ used: string; success: string; failure: string }>
export function orderAffixes(state: Workshop, who: CraftAuthority, plans: readonly [CustomPattern, CustomPattern]) {
  authority(state.item, who, '定作')
  check(plans.length === 2 && plans[0].name !== plans[1].name, '定作需两种不同纹')
  function engrave(p: CustomPattern): Affix {
    check(p.used?.trim() && p.success?.trim() && p.failure?.trim() && p.success.trim() !== p.failure.trim(),
      '须有实际使用和适用、失效对照')
    const affix: Affix = p.name === '专劲' ? { name: p.name, grade: '天', form: p.form } : { name: p.name, grade: '天' }
    affixEffect(affix, { form: '御剑' })
    return affix
  }
  return begin(state, { kind: '定作', pair: [engrave(plans[0]), engrave(plans[1])],
    remaining: CUSTOM_QUOTE.seconds }, CUSTOM_QUOTE)
}

// Work is effective elapsed input, not time read from the system. Never re-charge on resume.
export function workOnAffixes(state: Workshop, seconds: number) {
  const { item } = state, order = item.pending
  check(order?.kind === '定作', '没有已确认定作')
  verifyPair(order.pair)
  check(order.pair.every(a => a.grade === '天'), '定作必须直刻天档')
  const used = Math.min(integer(seconds, 0), integer(order.remaining, 1, CUSTOM_QUOTE.seconds))
  const remaining = order.remaining - used
  const updated: CraftItem = remaining ? { ...item, pending: { ...order, remaining } }
    : { ...item, pending: null, pair: order.pair }
  return { item: updated, stock: state.stock, used, unused: seconds - used }
}

export function inscribe(state: Workshop, who: CraftAuthority, mark: ThunderMark, guards: readonly number[]) {
  const { item } = state
  authority(item, who, '铭雷')
  inscriptionEffect(mark)
  const trial = previewThunder(item, mark.tier, guards)
  const rule = THUNDER_TRIALS[mark.tier]
  check(who.realm >= rule.realm && state.stock.focus >= Math.max(rule.minFocus, trial.reserved), '铭雷境界或神识未足')
  const cost = { focus: trial.spent, stones: rule.stones, sand: rule.sand }
  const next: Workshop = trial.mayReplace
    ? begin({ ...state, item: { ...item, passedNine: true } }, { kind: '铭雷', mark: { ...mark } }, cost)
    : { item: { ...item, revision: item.revision + 1 }, stock: debit(state.stock, cost) }
  return { ...next, trial }
}

// A decision always refers to an exact revision of the same physical item. An old
// click after a reload or a new wash cannot consume a newer proposal.
export function decideFinish(state: Workshop, actor: string, id: string, revision: number,
  choice: '保旧' | '换新'): Workshop {
  const { item, stock } = state
  const pending = item.pending
  check(item.owner === actor && item.id === id && revision === item.revision, '非本人、本物或已过时')
  check(pending && pending.kind !== '定作' && (choice === '保旧' || choice === '换新'), '没有可裁决的候选')
  if (choice === '保旧') return { stock, item: { ...item, pending: null } }
  if (pending.kind === '洗练') {
    verifyPair(pending.pair)
    if (pending.lock !== null) {
      const kept = item.pair?.[pending.lock], result = pending.pair[pending.lock]
      check(kept && result && kept.name === result.name && kept.grade === result.grade && kept.form === result.form,
        '候选擅改锁定纹')
    }
    return { stock, item: { ...item, pair: pending.pair, pending: null } }
  }
  check(pending.kind === '铭雷' && item.passedNine, '未有真九雷履历')
  inscriptionEffect(pending.mark)
  return { stock, item: { ...item, mark: pending.mark, pending: null } }
}
