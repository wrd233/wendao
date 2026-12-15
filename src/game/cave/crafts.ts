import type { ItemId, Millis, PersonId } from '../contracts'
import { integer } from './work'

type Frame = '凡胚' | '精炼' | '古法'
type Tool = '兵形' | '药锄' | '傀' | '炉' | '阵眼'
type Trait = '冷持' | '同调' | '耐热'
export type ForgePlan = {
  frame: Frame; tool: Tool; trait?: Trait; material?: '寒铁' | '双生枝' | '火晶'
  earthFire: number; condition?: string; redirect?: string; intention?: string
}
const traits = { 冷持: '寒铁', 同调: '双生枝', 耐热: '火晶' }

// The carrying-cost preview is kept separate from paying for the blank.
// Cold metal remains an ore input even if there is not enough heat to retain
// the trait. A capacity violation may be previewed, never made permanent.
export function forgeQuote(plan: ForgePlan, recast = false) {
  integer(plan.earthFire, '地火股数')
  const refined = plan.frame !== '凡胚', ancient = plan.frame === '古法'
  const capacity = ancient ? 8 : refined ? 6 : 4
  const lostCold = plan.material === '寒铁' && plan.earthFire < 2
  if (plan.trait && traits[plan.trait] !== plan.material) throw Error('缺实际材性')
  const trait = lostCold ? null : plan.trait ?? null
  const load = 2 + (trait ? 2 : 0) + Number(!!plan.condition) + Number(!!plan.redirect) + (plan.intention ? 2 : 0)
  const ore = 2 + (refined ? 4 : 0) + (ancient ? 8 : 0)
  const bill = {
    矿: ore - (plan.material === '寒铁' ? 2 : 0), 寒铁: plan.material === '寒铁' ? 2 : 0,
    枝: 1, 双生枝: Number(plan.material === '双生枝'), 火晶: Number(plan.material === '火晶'),
    石: 18 + (refined ? 60 : 0) + (ancient ? 120 : 0) + (recast ? 60 : 0),
  }
  const workSeconds = 120 + (refined ? 300 : 0) + (ancient ? 600 : 0) + (recast ? 300 : 0)
  return { capacity, load, previewOnly: load > capacity, trait, lostCold, bill, workSeconds }
}
export type Core = { id: ItemId; stars: number; temper: number; writing: string }
export type ToolPiece = { core: Core; plan: ForgePlan; capacity: number; trait: Trait | null; inscriptions: string[] }

export function forge(plan: ForgePlan, stock: Record<string, number>, source: Core | ToolPiece) {
  const recast = 'core' in source
  const quote = forgeQuote(plan, recast)
  if (quote.previewOnly) throw Error('超承只可试影')
  const left = { ...stock }
  for (const [key, n] of Object.entries(quote.bill)) {
    if (!n) continue
    if (integer(left[key] ?? 0, key) < n) throw Error('缺料:' + key)
    left[key] -= n
  }
  const item: ToolPiece = {
    core: recast ? source.core : source,
    plan, capacity: quote.capacity, trait: quote.trait, inscriptions: recast ? source.inscriptions : [],
  }
  return { item, stock: left, workSeconds: quote.workSeconds }
}

// Nine immutable trial intensities from L2's cited source. Prices and
// thresholds follow L2. The focus threshold is NOT an additional payment.
const thunder = {
  清霆: { realm: 6, min: 620, fee: 180, sand: 10, cost: 28, seconds: 300, blows: [6, 7, 8, 9, 10, 10, 12, 14, 16] },
  紫霄: { realm: 6, min: 1100, fee: 360, sand: 18, cost: 46, seconds: 480, blows: [8, 9, 11, 12, 13, 14, 16, 18, 22] },
  业火: { realm: 7, min: 1850, fee: 720, sand: 30, cost: 64, seconds: 720, blows: [11, 12, 14, 16, 18, 20, 22, 25, 30] },
}
export function inscription(item: ToolPiece, tier: keyof typeof thunder, guards: number[],
  wallet: { realm: number; stones: number; sand: number; focus: number }) {
  const rule = thunder[tier]
  if (new Set(guards).size !== guards.length) throw Error('一击只可护一次')
  guards.forEach(step => integer(step, '护序', 1, 9))
  if (integer(wallet.realm, '境界') < rule.realm || integer(wallet.focus, '神识') < Math.max(rule.min, guards.length * rule.cost)
      || integer(wallet.stones, '灵石') < rule.fee || integer(wallet.sand, '业砂') < rule.sand) throw Error('铭雷门槛或备料不足')
  const resistance = 2 * item.capacity + integer(item.core.stars, '真星') + Math.floor(integer(item.core.temper, '真淬') / 2)
  let spent = 0, passed = 0
  for (const blow of rule.blows) {
    const protect = guards.includes(passed + 1)
    if (protect) spent += rule.cost
    if (blow - (protect ? 12 : 0) > resistance) break
    passed++
  }
  return {
    item, passed, mayReplace: passed === 9, resistance, spent, unlocked: guards.length * rule.cost - spent,
    seconds: rule.seconds,
    wallet: { ...wallet, focus: wallet.focus - spent, stones: wallet.stones - rule.fee, sand: wallet.sand - rule.sand },
  }
}

export type Seal = {
  id: ItemId; maker: PersonId; holder: PersonId; type: '常符' | '重符'
  sealed: number; fired: { battle: string; at: Millis; amount: number; missed: boolean } | null
}
export type SealBook = { seals: Seal[] }
type Paper = { paper: number; sand: number; lotus: number; focus: number }
type Spell = {
  id: ItemId; maker: PersonId; type: Seal['type']; qualified: boolean; nested: boolean
  power: number; effect: number; castFocus: number
}

export function sealSpell(book: SealBook, input: Spell, materials: Paper) {
  if (book.seals.some(s => s.id === input.id)) throw Error('重号符')
  if (!input.qualified || input.nested) throw Error('须本人会使且不可套符')
  const heavy = input.type === '重符'
  const cost = (heavy ? 240 : 60) + integer(input.castFocus, '原术耗识')
  const left = {
    paper: materials.paper - Number(!heavy), sand: materials.sand - Number(!heavy),
    lotus: materials.lotus - Number(heavy), focus: materials.focus - cost,
  }
  Object.entries(left).forEach(([key, value]) => integer(value, key + '余量'))
  const cap = integer(input.power, '制者A', 1) * (heavy ? 3 : 1)
  const seal: Seal = {
    id: input.id, maker: input.maker, holder: input.maker, type: input.type, fired: null,
    sealed: Math.min(integer(cap, '符上限'), integer(input.effect, '实效', 1)),
  }
  return { book: { seals: [...book.seals, seal] }, materials: left, workSeconds: heavy ? 180 : 60, seal }
}

function existing(book: SealBook, id: ItemId, who: PersonId) {
  const seal = book.seals.find(s => s.id === id)
  if (!seal || seal.fired || seal.holder !== who) throw Error('符不存在、已耗或非持有人')
  return seal
}

function replace(book: SealBook, next: Seal) {
  return { seals: book.seals.map(s => s.id === next.id ? next : s) }
}

// Called after a G04 transfer, so knowledge of the spell is never inherited.
export function handSeal(book: SealBook, id: ItemId, actor: PersonId, to: PersonId) {
  return replace(book, { ...existing(book, id, actor), holder: to })
}

export function releaseSeal(book: SealBook, id: ItemId, actor: PersonId, request: {
  battle: string; at: Millis; channel: number; ground: boolean; freeStreams: number
  triggered: boolean; missed?: boolean
}) {
  const seal = existing(book, id, actor)
  const { battle, at, ground, triggered, missed = false } = request
  const free = integer(request.freeStreams, '未占股')
  if (!triggered) return { book, released: 0, landed: 0, freeStreams: free }
  if (!battle || book.seals.some(s => s.fired?.battle === battle)) throw Error('每战一张')
  if (ground && !free) throw Error('地眼须独占一股')
  const cap = integer(request.channel, '受者F') * (ground ? 4 : 3)
  const released = Math.min(seal.sealed, integer(cap, '释放口'))
  const fired = { battle, at, amount: released, missed }
  return { book: replace(book, { ...seal, fired }), released, landed: missed ? 0 : released,
    freeStreams: free - Number(ground) }
}

export type WorkBranch = {
  id: string; root: string; parent: string | null; author: PersonId; change: string; reason: string
  invalidWhen: string; testedBy: PersonId[]
}

export function recordWork(tree: WorkBranch[], entry: Omit<WorkBranch, 'root'>): WorkBranch[] {
  const parent = tree.find(prior => prior.id === entry.parent)
  if ((entry.parent !== null && !parent) || !entry.id || tree.some(w => w.id === entry.id)) throw Error('缺父本或重号')
  if (![entry.change, entry.reason, entry.invalidWhen].every(value => value.trim())) throw Error('作品缺改处、缘由或失效条件')
  return [...tree, { ...entry, testedBy: [...new Set(entry.testedBy)], root: parent?.root ?? entry.id }]
}
