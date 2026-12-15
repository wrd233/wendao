import { propose, type Action, type Book, type Request, type Verdict } from '../assets'
import {
  available, draw, ms, pieces, readWorld, rightsOf, sequence, version,
  type PersonId, type Subject,
} from '../contracts'

export const TREASURE_OWNER = 'person:shenyan'
export const TREASURE_WORLD = 'world:G12'

export function requireGear(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function emptyBook(): Book {
  return { history: [], world: readWorld({
    schema: 1, world: TREASURE_WORLD, version: version(0n), receipts: [], assets: [],
    cursor: { rules: 'rule:G12', completed: null, carries: [], random: { seed: '12',
      streams: [{ lineage: 'batch:G12', purpose: '器法无掷骰', triggered: draw(0n) }] } },
  }) }
}

// Isolated scenario adapter. G04 supplies the positions' ordering, rights check and movement audit.
// These monotonically increasing logical stamps are not a source of effective tower seconds.
export function moveLot(book: Book, subject: Subject, count: number, action: Action, reason: string,
  actor: PersonId = TREASURE_OWNER): Book {
  requireGear(Number.isSafeInteger(count) && count > 0, '须为安全正整数件')
  const world = book.world
  const serial = BigInt(world.version.value) + 1n
  const stamp = BigInt(world.cursor.completed?.at.value ?? '0') + 1n
  const quantity = pieces(BigInt(count))
  const request: Request = {
    world: world.world, seen: world.version, rules: world.cursor.rules, subject, quantity,
    actor, operation: `op:G12-器账-${serial}`, action, reason, authority: { kind: 'direct', basis: '合成实物当事人' },
    position: { at: ms(stamp), sequence: sequence(serial), stage: 3, event: `event:G12-器账-${serial}` },
  }
  const proof: Verdict = action.kind === 'receive'
    ? { permitted: true, source: { subject, id: action.source, title: action.title,
      site: action.site, material: action.material, quantity } }
    : { permitted: true }
  const result = propose(book, request, proof)
  requireGear(result.kind === 'proposed', result.kind === 'rejected' ? result.reason : '重复实物操作')
  return result.preview
}

export function receiveLot(book: Book, subject: Subject, name: string, nature: string, count: number,
  site: string, reason: string): Book {
  return moveLot(book, subject, count, { kind: 'receive', site, material: { name, nature, unit: 'piece' },
    title: { kind: 'sole', owner: TREASURE_OWNER }, source: 'G12-来源-' + subject }, reason)
}

export function consumeLot(book: Book, subject: Subject, count: number, reason: string): Book {
  return moveLot(book, subject, count, { kind: 'consume', demand: 'G12-实耗-' + book.world.version.value }, reason)
}

export function stock(book: Book, subject: Subject) {
  const asset = book.world.assets.find(a => a.subject === subject)
  const rights = rightsOf(book.world.assets, subject, TREASURE_OWNER)
  if (asset?.state !== 'stock' || asset.title.kind !== 'sole' || !rights.owner || !rights.holder ||
      asset.quantity.unit !== 'piece' || !asset.users.includes(TREASURE_OWNER)) return { count: 0, locked: 0 }
  const count = Number(asset.quantity.value)
  requireGear(Number.isSafeInteger(count), '超出原型计量范围')
  return { count, locked: count - Number(available(asset).value) }
}
