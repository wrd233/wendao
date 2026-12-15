import { auditHistory, propose, type Action, type Book, type Lot, type Target } from '../assets'
import {
  available, ms, pieces, rightsOf, sequence, type Amount, type ItemId, type OperationId,
  type PersonId, type Position, type Subject,
} from '../contracts'
import type { Growth } from '../cultivation'

export type Bequest = Readonly<{
  carryStones?: number
  carryItem?: ItemId
  gift?: { subject: ItemId; to: PersonId }
  steward?: PersonId
}>
export type Seal = Readonly<{ subject: ItemId; lock: OperationId; atRank: number }>
type Share = Readonly<{ subject: Subject; name: string; quantity: Amount; to: PersonId; stone: boolean }>
export type Estate = Readonly<{
  next: PersonId
  steward: PersonId
  privateStones: string
  maxStones: number
  moves: readonly Share[]
  retained: readonly Subject[]
  blocked: readonly string[]
}>

/** E3: no rounding via Number for large wallets, no negative/unsafe numeric inputs. */
export function stoneLimit(amount: bigint | number | string) {
  if (typeof amount === 'number' && !Number.isSafeInteger(amount)) throw Error('灵石必须是安全整数')
  const w = BigInt(pieces(typeof amount === 'number' ? BigInt(amount) : amount).value)
  return Number(4800n * w / (7200n + w))
}

export function quoteEstate(g: Growth, next: PersonId, options: Bequest): Estate {
  const { world, history } = g.book
  const check = auditHistory(world, history)
  if (!check.ok) throw Error('旧业凭据不足：' + check.field)
  const lots = new Map<Subject, Lot>()
  for (const move of history) {
    for (const leg of move.legs) if (leg.after) lots.set(leg.subject, leg.after)
  }
  const { carryItem, carryStones = 0, steward = 'person:药庐', gift } = options
  const moves: Share[] = [], retained: Subject[] = [], blocked: string[] = []
  if (carryItem && carryStones) blocked.push('一主格只能携真器或钱袋')
  if (gift && gift.subject === carryItem) blocked.push('赠与和随持不能选同一实物')
  for (const to of gift ? [steward, gift.to] : [steward]) {
    if (!/^person:\S+$/u.test(to) || to === g.actor || to === next) blocked.push('不可把旧产另路交给新身')
  }
  if (g.actor === next || world.assets.some(a => rightsOf(world.assets, a.subject, next).owner || a.holder === next)) {
    blocked.push('新身身份已在世')
  }
  let wallet = 0n
  let remaining = Number.isSafeInteger(carryStones) && carryStones > 0 ? BigInt(carryStones) : 0n
  for (const a of world.assets) {
    const { subject, title } = a
    const right = rightsOf(world.assets, subject, g.actor)
    if (!right.owner && !right.holder) continue
    const free = available(a)
    const { material, site } = lots.get(subject)!
    if (!right.owner || !right.holder || !right.dispose || title.kind !== 'sole' || a.state !== 'stock' ||
        site !== '随身') {
      retained.push(subject)
      continue
    }
    if (free.value !== a.quantity.value) retained.push(subject) // only the locked portion stays
    const stone = material.name === '灵石' && material.nature === '通货' && material.unit === 'piece' &&
      subject.startsWith('batch:')
    if (stone) {
      const amount = BigInt(free.value)
      wallet += amount
      // Quote both legs now: the previous life's receipt must describe the
      // same private/steward split that G04 later records for this source lot.
      const carried = remaining < amount ? remaining : amount
      if (carried) moves.push({ subject, name: material.name, quantity: pieces(carried), to: next, stone })
      if (carried < amount) moves.push({
        subject, name: material.name, quantity: pieces(amount - carried), to: steward, stone,
      })
      remaining -= carried
      continue
    }
    const keep = subject === carryItem
    if (keep && (!subject.startsWith('item:') || /影|复刻|受托/.test(material.nature))) {
      blocked.push('只可主传真品')
    }
    const to = keep ? next : subject === gift?.subject ? gift.to : steward
    moves.push({ subject, name: material.name, quantity: free, to, stone })
  }
  for (const id of [carryItem, gift?.subject]) {
    if (id !== undefined && (!id.startsWith('item:') || !moves.some(m => m.subject === id))) {
      blocked.push(id + ' 不在本人可处分的实物中')
    }
  }
  const maxStones = stoneLimit(wallet)
  if (!Number.isSafeInteger(carryStones) || carryStones < 0 || carryStones > maxStones) {
    blocked.push('所携灵石不得超过 ' + maxStones + ' 石')
  }
  return { next, steward, privateStones: String(wallet), maxStones, moves, retained, blocked }
}

// Same G04 evidence stream across lives. A partial gift is a child batch; an item
// remains the same subject with its original acquisition fact, not a new reward.
function move(g: Growth, book: Book, subject: Subject, quantity: Amount,
  action: Action, reason: string) {
  const { world } = book
  const prev = world.cursor.completed
  const at = BigInt(g.epochMs) + BigInt(g.elapsedMs)
  if (prev && (BigInt(prev.at.value) > at || (BigInt(prev.at.value) === at && prev.stage > 3))) {
    throw Error('仍有未结旧事：请重读后再落笔')
  }
  const token = 'g11-legacy-' + world.version.value
  const seq = BigInt(prev?.sequence.value ?? '0') + 1n
  const position: Position = { at: ms(at), stage: 3, sequence: sequence(seq), event: `event:${token}` }
  const operation: OperationId = `op:${token}`
  const item = world.assets.find(a => a.subject === subject)
  if (!item) throw Error('原物已不在')
  if (action.kind === 'gift' && quantity.value !== item.quantity.value) {
    const split: Target = {
      subject: `batch:${token}`,
      position: { ...position, sequence: sequence(seq + 1n), event: `event:${token}-split` },
    }
    action = { ...action, split }
  }
  const result = propose(book, {
    world: world.world, actor: g.actor, operation, seen: world.version, position, rules: world.cursor.rules,
    authority: { kind: 'direct', basis: '已核因果镜本世署名' }, subject, quantity, reason, action,
  }, { permitted: item.title.kind === 'sole' && item.title.owner === g.actor && item.holder === g.actor })
  if (result.kind !== 'proposed') throw Error(result.kind === 'rejected' ? result.reason : '重复交割')
  return { book: result.preview, operation }
}

export function transferEstate(g: Growth, estate: Estate, plan: Bequest) {
  if (estate.blocked.length) throw Error(estate.blocked.join('；'))
  let book = g.book
  let seal: Seal | null = null
  for (const { subject, quantity, to, stone } of estate.moves) {
    const carry = to === estate.next
    book = move(g, book, subject, quantity, {
      kind: 'gift', to, site: carry ? '随身' : '留世',
    }, !carry ? '前世留交' : stone ? '主传钱袋，扣自上世私财' : '主传真身').book
    if (plan.carryItem && subject === plan.carryItem) {
      const locked = move({ ...g, actor: estate.next }, book, subject, quantity, {
        kind: 'reserve', use: 'consume', demand: '封护:' + book.world.version.value,
      }, '可试在位部分，未恢复真身承载前不可离身流通')
      book = locked.book
      seal = { subject: plan.carryItem, lock: locked.operation, atRank: Math.max(5, g.r) }
    }
  }
  return { book, seal }
}

export function releaseSeal(g: Growth, seal: Seal) {
  if (g.r < seal.atRank) throw Error('旧器尚未解封')
  return { ...g, book: move(g, g.book, seal.subject, pieces(1n), {
    kind: 'release', lock: seal.lock,
  }, '真身复境，解除封护').book }
}
