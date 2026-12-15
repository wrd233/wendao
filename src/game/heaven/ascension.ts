import type { Book } from '../assets'
import { validateThunder, type ThunderState } from './thunder'
import { newWatch, type Watch } from './abyssWatch'
import type { ItemId, PersonId, Subject, WorldId } from '../contracts'
import { newGrowth, REALMS } from '../cultivation'
import {
  emptyFruitLedger, fruitReward, openFate, stoneLimit,
  type FateState, type FruitFacts, type FruitLedger, type Stage,
} from '../rebirth'
import {
  abyssReward, guardianAt, TALENTS, talentCost, upperAttack, type DuelResult, type LayerResult,
  type Talent, type Talents,
} from './abyss'
import { canCarry, handover, trialBook, wallet } from './ascensionBook'

export * from './abyss'
export { settleAbyssWatch, type Watch } from './abyssWatch'
export { receive as receiveHeavenSupply } from './ascensionBook'

export type Inheritance = '空行' | '空核' | '铭器'
type Eligible = Readonly<{ subject: ItemId; installed: boolean; promised: boolean; willing: boolean; washing: boolean }>
export type HeavenCore = Eligible & Readonly<{
  empty: boolean; generation: number; qi: string; spirit: string; forge: string
}>
export type Inscribed = Eligible & Readonly<{ grade: string; inscription: string }>
export type MappedCore = Readonly<{
  originalGeneration: number; generation: 1; qi: string; spirit: string; forge: string
}>
/** Identifiers from certified mortal victories, real cores and learned laws.
 * These belong to the upstream record; never copy them out of a gate command. */
export type HeavenFacts = Readonly<{
  domains: readonly string[]; coreGeneration: number; laws: readonly string[]
}>
export type PaidFacts = HeavenFacts & Readonly<{ ascended: boolean }>
type Archive = Readonly<{
  kind: '登临' | '回凡'; actor: PersonId; next: PersonId; epoch: number; life: number
  subject: ItemId | null; heritage: Inheritance; mapped: MappedCore | null
  gain: number; carried: readonly Subject[]; retained: readonly Subject[]
  before: string; after: string; floor: number; rank: number; frontier: number
  carriedStones: number; dustSpent: number; dustScattered: number
}>

export type Ascension = Readonly<{
  actor: PersonId; book: Book; plane: '凡间' | '上界'; realm: 'r10.2' | 'r11' | 'r0'
  qi: number; spirit: number; stones: number; epoch: number; life: number; rebirths: number
  frontier: number; familiar: Stage | null; pending: readonly string[]; read: boolean
  core: HeavenCore; relic: Inscribed; heritage: Inheritance | null; mapped: MappedCore | null
  facts: HeavenFacts; paid: PaidFacts; source: number; dust: number; dao: number
  archive: readonly Archive[]; fruit: number; fruitPaid: FruitLedger; claims: FruitFacts; fate: FateState | null
  talents: Talents; rank: number; floor: number; peak: number; materials: number
  combatAttack: number; guardianSource: number; abyssSource: number
  lastLayer: LayerResult | null; lastDuel: DuelResult | null
  endless: boolean; inscriptions: boolean; watch: Watch
}>

function count(value: number, field: string) {
  if (!Number.isSafeInteger(value) || value < 0) throw Error('非法数量：' + field)
  return value
}

/** Standalone, synthetic r10.2 fixture. Prior E4 payment explains the 78−70 line.
 * The player still has to pass the actual formal trial on this save. */
export function newAscension(world: WorldId = 'world:G15'): Ascension {
  const actor = 'person:沈砚'
  const available = { installed: false, promised: false, willing: true, washing: false }
  return {
    book: trialBook(world, actor), actor, plane: '凡间', realm: 'r10.2', qi: REALMS[10].segments[2],
    spirit: REALMS[10].mindGate, stones: 7200, epoch: 0, life: 2, rebirths: 1,
    frontier: 1000, familiar: null, pending: [], read: false, archive: [],
    core: { ...available, subject: 'item:二代空核', generation: 2, empty: true, qi: '100', spirit: '1075', forge: '50' },
    relic: { ...available, subject: 'item:归云', grade: '玄天', inscription: '云归何处' },
    heritage: null, mapped: null, dust: 107, dao: 0, source: 0,
    facts: { domains: Array.from({ length: 10 }, (_, i) => '真胜-域' + (i + 1)),
      coreGeneration: 2, laws: ['流转', '生息'] },
    paid: { ascended: false, domains: [], coreGeneration: 0, laws: [] },
    fruit: 70, fruitPaid: fruitReward(10, emptyFruitLedger()).next, claims: {}, fate: null,
    talents: { 返照: 0, 四象: 0, 种庭: 0, 仙藏: 0, 推演: 0, 道体: 0 },
    rank: 0, floor: 0, peak: 0, combatAttack: 0, guardianSource: 0, abyssSource: 0,
    lastLayer: null, lastDuel: null, materials: 0, endless: false, inscriptions: false, watch: newWatch('17'),
  }
}

function union(prior: readonly string[], facts: readonly string[], limit = Number.MAX_SAFE_INTEGER) {
  if ([...prior, ...facts].some(id => typeof id !== 'string' || !id.trim() || id !== id.trim())) {
    throw Error('缺少真实事实编号')
  }
  return [...new Set([...prior, ...facts])].slice(0, limit)
}

export function quoteSource(facts: HeavenFacts, paid: PaidFacts) {
  const next: PaidFacts = {
    ascended: true,
    domains: union(paid.domains, facts.domains),
    coreGeneration: Math.min(5, Math.max(count(paid.coreGeneration, '已结核代'),
      count(facts.coreGeneration, '实核代'))),
    laws: union(paid.laws, facts.laws, 12),
  }
  const first = paid.ascended ? 0 : 60
  const domains = 2 * (next.domains.length - paid.domains.length)
  const core = 3 * (next.coreGeneration - paid.coreGeneration)
  const laws = 3 * (next.laws.length - paid.laws.length)
  if (domains < 0 || core < 0 || laws < 0) throw Error('已付凭据重复或越界')
  return { gain: first + domains + core + laws, first, domains, core, laws, next }
}

// Decimal rates stay exact and G05-safe, including a non-integral source
// rate. No binary floats or truncation at the presentation boundary.
function scale(rate: string) {
  if (typeof rate !== 'string' || !/^(0|[1-9]\d*)(?:\.\d+)?$/.test(rate)) throw Error('核速须为十进制')
  const [whole, fraction = ''] = rate.split('.')
  const digits = (BigInt(whole + fraction) * 62n).toString().padStart(fraction.length + 3, '0')
  const split = digits.length - fraction.length - 2
  const tail = digits.slice(split).replace(/0+$/, '')
  return digits.slice(0, split) + (tail ? '.' + tail : '')
}

export function mapCore(c: HeavenCore): MappedCore {
  if (!count(c.generation, '原代')) throw Error('诸核从一代开始')
  return { originalGeneration: c.generation, generation: 1,
    qi: scale(c.qi), spirit: scale(c.spirit), forge: scale(c.forge) }
}

function carriedItem(s: Ascension, choice: Inheritance) {
  if (choice === '空行') return null
  if (choice === '空核') return s.core
  if (choice === '铭器') return s.relic
  throw Error('须明选一份纪元传承')
}

export function previewAscension(s: Ascension, choice: Inheritance) {
  const item = carriedItem(s, choice)
  const blocked = [...s.pending]
  if (s.plane !== '凡间' || s.realm !== 'r10.2' || s.qi < REALMS[10].segments[2]) blocked.push('非大乘圆满')
  if (item) {
    if (item.installed) blocked.push('请先卸阵')
    if (item.promised) blocked.push('已许他人')
    if (item.washing) blocked.push('洗练未决')
    if (!item.willing) blocked.push('尚不愿同行')
    if (!canCarry(s.book, s.actor, item.subject, choice === '空核' ? '洞天原核' : '玄天真器')) {
      blocked.push('非在囊自有、可用且可处分的真品')
    }
  }
  if (choice === '空核' && !s.core.empty) blocked.push('只可携空核，不举界迁人')
  if (choice === '铭器' && (s.relic.grade !== '玄天' || !s.relic.inscription.trim())) blocked.push('须玄天真铭')
  const daoGain = Math.min(6, Math.floor(count(s.dust, '星尘') / 16))
  return { ...quoteSource(s.facts, s.paid), blocked, daoGain, dustScattered: s.dust - 16 * daoGain,
    subject: item?.subject ?? null, mapped: choice === '空核' && !blocked.length ? mapCore(s.core) : null }
}

/** Require a reproducible formal trial, not a flag or rehearsal. The G05
 * parent also binds it to this actor and the trusted D3 evidence. Never
 * charge the starting spirit gate a second time after the last strike. */
export function ascend(s: Ascension, heritage: Inheritance, trial: ThunderState): Ascension {
  if (trial?.status !== 'ready') throw Error('须正式渡过九劫')
  validateThunder(trial)
  if (trial.setup.spirit - trial.spent !== s.spirit) throw Error('渡劫实耗与余识不符')
  const q = previewAscension(s, heritage)
  if (q.blocked.length) throw Error(q.blocked.join('；'))
  const epoch = count(s.epoch + 1, '纪元')
  const actor: PersonId = `person:沈砚-仙-${epoch}`
  const { book, carried, retained } = handover(s.book, s.actor, actor, q.subject, 0, true)
  return {
    ...s, actor, book, plane: '上界', realm: 'r11', read: false, epoch,
    qi: 42000000, spirit: 9500, stones: 30000, frontier: 0,
    heritage, mapped: q.mapped, dust: 0, dao: s.dao + q.daoGain, paid: q.next, source: s.source + q.gain,
    floor: 0, lastDuel: null, lastLayer: null, combatAttack: upperAttack(s.rank, s.talents),
    archive: [...s.archive, { kind: '登临', actor: s.actor, next: actor, epoch, life: s.life,
      subject: q.subject, heritage, mapped: q.mapped, gain: q.gain, carried, retained, carriedStones: 0,
      before: s.book.world.version.value, after: book.world.version.value, floor: 0, rank: s.rank, frontier: s.frontier,
      dustSpent: 16 * q.daoGain, dustScattered: q.dustScattered }],
  }
}

export function previewReturn(s: Ascension, carryStones = 0, carryItem: ItemId | null = null) {
  const blocked = [...s.pending]
  if (s.plane !== '上界' || s.realm !== 'r11' || !s.epoch || !s.heritage) blocked.push('尚未登临')
  if (!s.read) blocked.push('本轮登临纸未读')
  const balance = wallet(s.book, s.actor)
  const maxStones = stoneLimit(balance)
  if (balance !== s.stones) blocked.push('私财与实账不符')
  if (!Number.isSafeInteger(carryStones) || carryStones < 0 || carryStones > maxStones) blocked.push('超出钱袋实额')
  if (carryItem !== null) {
    if (carryStones !== 0) blocked.push('主格不可并带')
    if (!canCarry(s.book, s.actor, carryItem, '玄天真器') &&
        !canCarry(s.book, s.actor, carryItem, '洞天原核') &&
        !canCarry(s.book, s.actor, carryItem, '上界真器')) blocked.push('非可携真物')
  }
  const fruit = fruitReward(11, s.fruitPaid, { ...s.claims, depth: 10 })
  return { ...fruit, blocked, maxStones, carryStones, carryItem }
}

export function returnMortal(s: Ascension, carryStones = 0, carryItem: ItemId | null = null): Ascension {
  const q = previewReturn(s, carryStones, carryItem)
  if (q.blocked.length || !s.heritage) throw Error(q.blocked.join('；') || '无登临史')
  const life = count(s.life + 1, '世数')
  const actor: PersonId = `person:沈砚-凡-${life}`
  const estate = handover(s.book, s.actor, actor, carryItem, carryStones, false)
  const growth = newGrowth({ actor, book: estate.book })
  const fruit = s.fruit + q.gain
  const fate = openFate({ actor, life, seed: s.book.world.cursor.random.seed, fruit })
  return {
    ...s, actor, life, book: growth.book, plane: '凡间', realm: 'r0', read: false, mapped: null,
    qi: growth.qi, spirit: growth.mind, stones: 75 + carryStones, combatAttack: 0,
    floor: 0, lastDuel: null, lastLayer: null, familiar: { r: 10, s: 2 },
    fruit, fruitPaid: q.next, claims: {}, fate,
    archive: [...s.archive, { kind: '回凡', actor: s.actor, next: actor, epoch: s.epoch, life,
      subject: carryItem, heritage: s.heritage, mapped: null, gain: q.gain, carried: estate.carried,
      retained: estate.retained, carriedStones: carryStones, before: s.book.world.version.value,
      after: growth.book.world.version.value, floor: s.floor, rank: s.rank, frontier: 0,
      dustSpent: 0, dustScattered: 0 }],
  }
}

/** Semantic checks in addition to G02 parsing and G05 command replay. */
export function validateAscension(s: Ascension) {
  for (const key of ['qi', 'spirit', 'stones', 'life', 'epoch', 'rebirths', 'floor', 'peak', 'rank',
    'combatAttack', 'source', 'abyssSource', 'guardianSource', 'dust', 'dao', 'materials', 'fruit'] as const) {
    count(s[key], key)
  }
  const upper = s.plane === '上界'
  const { deepMs, throughMs, daoMicros } = s.watch
  if (count(deepMs, '深守') > count(throughMs, '实守') || count(daoMicros, '道韵余量') >= 1000000 ||
    s.watch.cursor.random.seed !== s.book.world.cursor.random.seed) throw Error('实守记录失配')
  if (s.endless !== (s.rank === 5) || s.inscriptions !== (s.rank === 5) ||
    s.materials !== Math.floor(s.peak / 15) + Math.floor(deepMs / 21600000) || s.paid.ascended !== !!s.epoch ||
    s.archive.length !== 2 * s.epoch - Number(upper) ||
    s.life !== 1 + s.rebirths + s.epoch - Number(upper)) throw Error('未核实的解锁、世数或纪元')
  if (s.stones !== wallet(s.book, s.actor) || s.floor > s.peak || s.peak < s.rank * 15 ||
    s.peak > (guardianAt(s.rank)?.at ?? Number.MAX_SAFE_INTEGER) || (!upper && s.floor) ||
    (upper ? s.realm !== 'r11' || !s.epoch : s.plane !== '凡间' || s.realm === 'r11') ||
    s.combatAttack !== (upper ? upperAttack(s.rank, s.talents) : 0)) throw Error('上界边界或物量不符')
  let spent = 0
  for (const id of Object.keys(TALENTS) as Talent[]) {
    const n = count(s.talents[id], '天赋')
    if (n > TALENTS[id].max) throw Error('天赋越阶')
    for (let i = 0; i < n; i++) spent += talentCost(id, i)
  }
  let earned = s.peak > 0 ? 3 : 0
  const complete = Math.floor(s.peak / 15)
  for (let d = 1; d <= complete; d++) {
    const reward = abyssReward(d, Math.min(5, d - 1))
    if (reward === 1) { earned += complete - d + 1; break } // bounded even for a bad far-future cursor
    earned += reward
  }
  quoteSource(s.facts, s.paid) // reject duplicate or malformed evidence IDs
  const entry = (s.paid.ascended ? 60 : 0) + 2 * s.paid.domains.length +
    3 * (s.paid.coreGeneration + s.paid.laws.length)
  if (s.abyssSource !== earned || s.guardianSource !== 10 * s.rank * (s.rank + 1) ||
    entry + earned + s.guardianSource !== s.source + spent ||
    s.archive.filter(a => a.kind === '登临').length !== s.epoch ||
    s.archive.at(-1)?.next !== (s.epoch ? s.actor : undefined)) throw Error('仙源或纪元账不平')
}
