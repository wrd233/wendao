// H2 / L2 / M1. Only an intent crosses G05. Never accept a client item,
// random sample, elapsed work, stock, provenance, or replacement as input.
import {
  AFFIXES, CUSTOM_QUOTE, THUNDER_TRIALS, affixEffect, decideFinish, inscribe,
  orderAffixes, wash, workOnAffixes, type Affix, type AffixName, type CraftItem,
  type CraftStock, type CustomPattern, type ThunderMark, type WashMode, type Workshop,
} from '../../game/content'
import type { ItemId, OperationId, PersonId } from '../../game/contracts'
import { growthView, spendMind, type Growth } from '../../game/cultivation'
import type { GearForm, GearSlot } from '../../game/treasures'
import { canonical, ensure, equal } from '../storage/format'
import { ActivityBook, count, lots, wallet } from './activitiesBook'
import { forgeCatalog, type ForgePiece } from './g20-forge-catalog'
import type { Grand } from './grand'
import { personalPaused } from './personal'

export { forgeBoost, forgeCatalog, type ForgePiece } from './g20-forge-catalog'

export type ForgeRequest =
  | { craft: '洗练'; mode: WashMode; lock: 0 | 1 | null; form: GearForm }
  | { craft: '定作'; pair: readonly [AffixName, AffixName]; form: GearForm }
  | { craft: '铭雷'; mark: ThunderMark; guards: readonly number[] }

type MaterialName = '业砂' | '洗练石'
type Supply = { material: MaterialName; count: number }
type Intent = ForgeRequest | { craft: '备料'; plan: Supply } | { craft: '保旧' | '换新' }
  | { craft: '佩用' | '收起'; seat: GearSlot }
  | { craft: '试纹'; name: AffixName; form: GearForm }
export type ForgeAction = Readonly<{
  kind: 'forge'; actor: PersonId; id: ItemId; revision: number; custody: string; intent: Intent; quote: string
}>
type Job = Readonly<{
  operation: OperationId; actor: PersonId; id: ItemId; remainingMs: number
} & ({ kind: '备料'; plan: Supply } | { kind: '定作' } |
  { kind: '铭雷'; outcome: CraftItem; passed: number })>
type Rack = Partial<Record<GearSlot, { actor: PersonId; id: ItemId | null; custody: string }>>
export type ForgeState = Readonly<{
  revision: number; items: Readonly<Record<string, CraftItem>>; job: Job | null; note: string
  observations: Readonly<Record<string, OperationId>>; rack: Rack
}>

function stateOf(game: Grand): ForgeState {
  return game.forge ?? { revision: 0, items: {}, job: null, note: '', observations: {}, rack: {} }
}
export function forgeBusy(game: Grand, id?: string) {
  const { items, job } = stateOf(game)
  return !!(job && (!id || id === job.id)) ||
    Object.values(items).some(item => item.pending && (!id || id === item.id))
}

export function forgeStock(game: Grand): CraftStock {
  const g = game.personal.self.growth
  return {
    stones: count(g.book, g.actor, '灵石', wallet), focus: growthView(g).availableMind,
    washStones: count(g.book, g.actor, '洗练石', wallet), residue: count(g.book, g.actor, '仙纹余材', wallet),
    sand: count(g.book, g.actor, '业砂', wallet),
  }
}

export function materialPlan({ material, count: quantity }: Supply) {
  ensure(material === '业砂' || material === '洗练石', '此料不可自制')
  ensure(Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 30, '每单一至三十份')
  const sand = material === '业砂'
  const ore = quantity * (sand ? 1 : 2), wood = sand ? quantity : 0
  // One local slope and its adjacent forest, one harvest per line every
  // 600 effective seconds. Never touch the same line twice for one order.
  return { ore, wood, seconds: ore * 600 + quantity * (sand ? 180 : 240) }
}

function deliver(ledger: ActivityBook, job: Job & { kind: '备料' }) {
  const { material, count: total } = job.plan
  const { ore, wood } = materialPlan(job.plan)
  const workshop = '山下公砧'
  const source = job.operation
  for (const [name, n] of [['精矿', ore], ['木枝', wood]] as const) {
    if (!n) continue
    const id = `batch:公坡-${name}:${source}` as const
    ledger.receive(job.actor, id, workshop, { name, nature: '公坡自用', unit: 'piece' }, n, '公坡与邻林各守六百秒一份')
    ledger.move(job.actor, id, n, { kind: 'consume', demand: source + ':' + name }, material + '实投' + name + '×' + n)
  }
  ledger.receive(job.actor, `batch:砧-${material}:${source}`, wallet,
    { name: material, nature: '实制自用', unit: 'piece' }, total, `${source} · 投${ore}矿${wood}枝制${material}`)
}

const materialKeys = { washStones: '洗练石', sand: '业砂', residue: '仙纹余材' } as const
function debit(g: Growth, cost: CraftStock, op: OperationId, purpose: string) {
  const ledger = new ActivityBook(g)
  ledger.pay(g.actor, 'person:公砧', cost.stones, purpose + '实付工费')
  for (const key of ['washStones', 'sand', 'residue'] as const) {
    let need = cost[key]
    if (!need) continue
    const label = materialKeys[key]
    for (const lot of lots(ledger.book, g.actor, label, wallet)) {
      if (!need) break
      const n = Math.min(need, lot.free)
      ledger.move(g.actor, lot.id, n, { kind: 'consume', demand: op + ':' + lot.id }, purpose + '实耗' + label + '×' + n)
      need -= n
    }
    ensure(need === 0, label + '不足，预留或他人实持不可挪用')
  }
  return { ...(cost.focus ? spendMind(g, cost.focus) : g), book: ledger.book }
}

function washSeed(game: Grand, item: CraftItem) {
  // Opening and cancelling do not reroll. The seed is advanced by a real
  // revision of this physical item, never by UI choices, timers or retries.
  const source = canonical([game.personal.self.seed, item.id, item.revision])
  let seed = 2166136261
  for (const ch of source) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0
  return seed
}

export function swatch(name: AffixName, form: GearForm) {
  ensure(AFFIXES.some(a => a.name === name), '纹样未入册')
  const template: Affix = name === '专劲' ? { name, form, grade: '天' } : { name, grade: '天' }
  const applied = affixEffect(template, { form, opponent: '王', externalSupply: true,
    ordinaryMaterial: true, hasRealToxin: true })
  const other = affixEffect(template, { form: form === '御剑' ? '斩岳' : '御剑', opponent: '寻常' })
  const label = (points: Record<string, number>) => Object.entries(points).map(([k, n]) => k + ' +' + n).join('、')
  return { key: name === '专劲' ? name + ':' + form : name, success: applied.scope + ' · ' + label(applied.applied),
    failure: other.active ? '卸去此纹 · 不再加点' : '失去触发条件 · 不加点' }
}

function pattern(game: Grand, name: AffixName, form: GearForm): CustomPattern {
  const sample = swatch(name, form)
  const used = stateOf(game).observations[sample.key]
  ensure(used, '须先亲试「' + name + '」的适用与失效')
  const evidence = { used, success: sample.success, failure: sample.failure }
  return name === '专劲' ? { ...evidence, name, form } : { ...evidence, name }
}

const emptyCost: CraftStock = { stones: 0, focus: 0, washStones: 0, residue: 0, sand: 0 }
type Step = {
  item: CraftItem; cost: CraftStock; seconds: number; result: string
  passed?: number; observe?: string
}
export function forgeCost(cost: CraftStock) {
  return [cost.stones && cost.stones + ' 石', cost.focus && cost.focus + ' 识',
    cost.washStones && cost.washStones + ' 洗练石', cost.sand && cost.sand + ' 业砂', cost.residue && cost.residue + ' 仙纹余材']
    .filter(Boolean).join('、') || '不耗石识'
}

function proposeForge(game: Grand, piece: ForgePiece, intent: Intent): Step {
  const { id, name, auth, item, blocked } = piece
  const state = stateOf(game)
  const { growth: g } = game.personal.self
  ensure(!personalPaused(game), '关口未定，先回修行')
  ensure(!blocked, blocked)
  ensure(!state.job, '公砧尚有工单')
  const stock = forgeStock(game)
  const before: Workshop = { item, stock }
  const same = { cost: emptyCost, seconds: 0, item }
  if (intent.craft === '换新' || intent.craft === '保旧') {
    const after = decideFinish(before, g.actor, id, item.revision, intent.craft)
    return { ...same, item: after.item, result: name + ' · ' + intent.craft + '，不另收工费。' }
  }
  if (intent.craft === '收起' || intent.craft === '佩用') {
    const on = intent.craft === '佩用'
    ensure(on ? !piece.seat && intent.seat === piece.native && piece.mayWear : !!piece.seat && piece.seat === intent.seat,
      '此位不合，或兵形已变')
    return { ...same, result: intent.craft + name + ' · ' + intent.seat + '。' }
  }
  ensure(!item.pending, '先裁定旧纹或新纹')
  if (intent.craft === '试纹') {
    const { key, success, failure } = swatch(intent.name, intent.form)
    ensure(!state.observations[key], '已经试过此纹')
    return { ...same, observe: key, result: key + ' · ' + success + '；' + failure + '。' }
  }
  if (intent.craft === '备料') {
    ensure(g.r >= 2, '筑基后可用公砧')
    const { ore, wood, seconds } = materialPlan(intent.plan)
    return { ...same, seconds, result: `已许开采${ore}矿${wood}枝，${seconds} 工秒后交${intent.plan.material}×${intent.plan.count}。` }
  }
  let next: Workshop, seconds = 0, passed: number | undefined
  switch (intent.craft) {
    case '洗练':
      ensure(intent.lock === null || intent.lock === 0 || intent.lock === 1, '只能锁定一条实纹')
      next = wash(before, auth, { mode: intent.mode, seed: washSeed(game, item), preferredForm: intent.form,
        ...(intent.lock !== null ? { lock: intent.lock } : {}) })
      break
    case '定作':
      ensure(intent.pair.length === 2, '定作只描两纹')
      next = orderAffixes(before, auth, [pattern(game, intent.pair[0], intent.form), pattern(game, intent.pair[1], intent.form)])
      seconds = CUSTOM_QUOTE.seconds
      break
    case '铭雷': {
      ensure(Array.isArray(intent.guards) && intent.guards.length <= 9, '护雷次序有误')
      const result = inscribe(before, auth, intent.mark, intent.guards)
      next = result
      seconds = THUNDER_TRIALS[intent.mark.tier].seconds
      passed = result.trial.passed
      break
    }
    default: throw Error('公砧不识此令')
  }
  const cost: CraftStock = { stones: stock.stones - next.stock.stones, focus: stock.focus - next.stock.focus,
    washStones: stock.washStones - next.stock.washStones, residue: stock.residue - next.stock.residue,
    sand: stock.sand - next.stock.sand }
  return { item: next.item, cost, seconds, ...(passed !== undefined ? { passed } : {}),
    result: name + ' · ' + intent.craft + '实付 ' + forgeCost(cost) + (seconds ? '，待 ' + seconds + ' 工秒。' : '，待择新旧。') }
}

// Fold only recognised input. In particular never persist extra keys from
// an imported mark or material order, even if its author recalculated a quote.
function checkIntent(intent: Intent) {
  const exact = (value: object, names: string[]) => ensure(value && Object.keys(value).length === names.length
    && names.every(key => Object.hasOwn(value, key)), '工单另夹字段或有缺项')
  switch (intent.craft) {
    case '铭雷':
      exact(intent, ['craft', 'mark', 'guards'])
      exact(intent.mark, ['name', 'tier'])
      break
    case '洗练': exact(intent, ['craft', 'mode', 'form', 'lock']); break
    case '定作':
      exact(intent, ['craft', 'pair', 'form'])
      ensure(Array.isArray(intent.pair), '定作须双纹')
      break
    case '试纹': exact(intent, ['craft', 'name', 'form']); break
    case '收起': case '佩用': exact(intent, ['craft', 'seat']); break
    case '换新': case '保旧': exact(intent, ['craft']); break
    case '备料':
      exact(intent, ['craft', 'plan'])
      exact(intent.plan, ['material', 'count'])
      break
    default: throw Error('公砧不识此令')
  }
}

export function forgePreview(game: Grand, id: ItemId, intent: Intent) {
  checkIntent(intent)
  const piece = forgeCatalog(game).pieces.find(p => p.id === id)
  ensure(piece, '实物已不在本人手中')
  const plan = proposeForge(game, piece, intent)
  const action: ForgeAction = { kind: 'forge', actor: game.personal.self.growth.actor, id,
    revision: stateOf(game).revision, custody: piece.custody, intent: structuredClone(intent),
    quote: canonical({ ...plan, intent }) }
  return { action, plan }
}

function withState(game: Grand, forge: ForgeState, growth: Growth): Grand {
  return { ...game, forge, latest: forge.note, personal: { ...game.personal, self: { ...game.personal.self, growth } } }
}

export function applyForge(game: Grand, action: ForgeAction, op: OperationId): Grand {
  const { intent, id, actor } = action
  const state = stateOf(game)
  ensure(actor === game.personal.self.growth.actor && action.revision === state.revision, '工单已过时，请重读')
  const { plan, action: calculated } = forgePreview(game, id, intent)
  // G05 attaches its own wall sample. Compare the entire quote and guards,
  // excluding only that envelope field. No UI-supplied debit or output is applied.
  const { sampledWall: _wall, ...observed } = action as ForgeAction & { sampledWall?: number }
  ensure(equal(calculated, observed), '器号、交接或报价有变，请重读')
  const growth = debit(game.personal.self.growth, plan.cost, op, intent.craft)
  const common = { operation: op, actor, id, remainingMs: plan.seconds * 1000 }
  const job: Job | null = intent.craft === '备料' ? { ...common, kind: '备料', plan: { ...intent.plan } }
    : intent.craft === '定作' ? { ...common, kind: '定作' }
    : intent.craft === '铭雷' ? { ...common, kind: '铭雷', outcome: plan.item, passed: plan.passed! } : null
  const items = job?.kind === '铭雷' || job?.kind === '备料' || plan.observe ? state.items :
    { ...state.items, [id]: plan.item }
  const observations = plan.observe ? { ...state.observations, [plan.observe]: op } : state.observations
  const rack = intent.craft === '收起' || intent.craft === '佩用'
    ? { ...state.rack, [intent.seat]: { actor, id: intent.craft === '佩用' ? id : null, custody: action.custody } } : state.rack
  return withState(game, { revision: state.revision + 1, items, observations, rack, job, note: plan.result }, growth)
}

// C1 provides already settled, effective work milliseconds. No Date.now(),
// no second timer, no partial delivery on opening or submitting an order.
export function advanceForge(game: Grand, effectiveMs: number): Grand {
  const state = game.forge, job = state?.job
  if (!state || !job || !effectiveMs) return game
  ensure(Number.isSafeInteger(effectiveMs) && effectiveMs > 0, '工时越界')
  const g = game.personal.self.growth
  ensure(g.actor === job.actor, '工单原主已变')
  const remainingMs = Math.max(0, job.remainingMs - effectiveMs)
  if (remainingMs) {
    const seconds = Math.ceil(job.remainingMs / 1000) - Math.ceil(remainingMs / 1000)
    const items = job.kind === '定作' && seconds ? { ...state.items, [job.id]:
      workOnAffixes({ item: state.items[job.id], stock: forgeStock(game) }, seconds).item } : state.items
    return { ...game, forge: { ...state, items, job: { ...job, remainingMs } } }
  }
  const next = { ...state, job: null, revision: state.revision + 1 }
  if (job.kind === '备料') {
    const ledger = new ActivityBook(g)
    deliver(ledger, job)
    return withState(game, { ...next, note: `公砧已交${job.plan.material}×${job.plan.count}，矿枝用讫。` },
      { ...g, book: ledger.book })
  }
  const current = forgeCatalog(game).pieces.find(p => p.id === job.id)
  ensure(current, '原物不在，拒绝替换同型')
  const item = job.kind === '铭雷' ? job.outcome :
    workOnAffixes({ item: current.item, stock: forgeStock(game) }, Math.ceil(job.remainingMs / 1000)).item
  const note = job.kind === '定作' ? '两条天纹已照单刻成。'
    : job.passed === 9 ? '九击已过，择旧铭或新铭。' : `第 ${job.passed + 1} 击失守，保器留旧铭。`
  return withState(game, { ...next, items: { ...state.items, [job.id]: item }, note }, g)
}
