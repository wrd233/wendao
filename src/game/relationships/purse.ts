// E1/E3. The money is in the same G04 book as the sword. There is no
// mutable wallet: even the new body's one-off allowance needs a supply.
import {
  micros, sequence, type Amount, type BatchId, type OperationId, type Position,
} from '../contracts'
import { inspect, propose, reconcile, type Book, type Request, type Scope } from '../assets'

export const shen = 'person:沈砚'
export const house = 'person:药庐'
export const purse = 'batch:g08-purse'
export const deposit = 'batch:g08-house'
export const grant = 'batch:g08-allowance'
export const oldPurse = 900
const coin = { name: '灵石', nature: '通行', unit: 'micro' } as const
const micro = 1_000_000n
const stones = (value: number) => micros(BigInt(value) * micro)

function whole(amount: Amount) {
  const n = BigInt(amount.value)
  if (amount.unit !== 'micro' || n % micro || n / micro > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('g08:not-whole-stones')
  }
  return Number(n / micro)
}

function receive(book: Book, operation: OperationId, position: Position, subject: BatchId,
  source: string, site: string, count: number) {
  const title = { kind: 'sole', owner: shen } as const
  const quantity = stones(count)
  const result = propose(book, {
    world: book.world.world, seen: book.world.version, rules: book.world.cursor.rules,
    actor: shen, authority: { kind: 'direct', basis: source }, operation, position, subject,
    quantity, reason: source, action: { kind: 'receive', material: coin, source, site, title },
  }, { permitted: true, source: { id: source, subject, site, title, material: coin, quantity } })
  if (result.kind !== 'proposed') throw new Error('g08:invalid-money-source')
  return result
}

export function seedPurse(book: Book, position: Position) {
  return receive(book, 'op:purse', position, purse, '芦津·沈砚私财清点', '沈砚钱袋', oldPurse).preview
}

export function balance(book: Book, scope: Scope) {
  const result = reconcile(book, scope)
  if (!result.ok) throw new Error('g08:unbalanced:' + result.field)
  const row = result.rows.find(r => r.material.name === coin.name && r.material.nature === coin.nature)
  return row ? whole(row.closing.stock) : 0
}

function part(book: Book, parent: OperationId, key: string): OperationId {
  let op: OperationId = `op:g08-money:${key}:${parent.slice(3)}`
  while (book.world.receipts.some(r => r.command.operation === op)) op = `${op}:`
  return op
}

// One primary slot, either a sword or a chosen 300 stones (not the cap).
// The 75 is not a sale price. The batch retained by Shen keeps its identity;
// giving *all* 900 to the house needs no artificial zero-quantity child.
export function dividePurse(book: Book, at: Position, parent: OperationId, carryMoney: boolean) {
  const money = inspect(book, purse, shen)
  if (!money.owner || !money.holder || !money.dispose || !money.free || money.lot?.placement.kind !== 'stock') {
    throw new Error('g08:private-money-unavailable')
  }
  const before = whole(money.free)
  const limit = Number(4800n * BigInt(before) / (7200n + BigInt(before)))
  const selected = carryMoney ? 300 : 0
  if (before !== oldPurse || selected > limit) throw new Error('g08:over-capacity')
  const position = (i: bigint): Position => ({
    ...at, sequence: sequence(i), event: `event:g08-money:${i}:${parent.slice(3)}`,
  })
  const reason = '芦津·未携私财依约交给药庐'
  const request: Request = {
    world: book.world.world, rules: book.world.cursor.rules, seen: book.world.version,
    actor: shen, authority: { kind: 'direct', basis: reason }, reason,
    operation: part(book, parent, 'house'), position: position(1n),
    subject: purse, quantity: stones(before - selected), action: {
      kind: 'gift', to: house, site: '芦津药庐',
      ...(selected ? { split: { subject: deposit, position: position(2n) } } : {}),
    },
  }
  const sent = propose(book, request, { permitted: true })
  if (sent.kind !== 'proposed') throw new Error('g08:transfer-failed')
  const issued = receive(sent.preview, part(sent.preview, parent, 'grant'), position(3n), grant,
    '芦津·第二世初资·仅一次', '沈砚钱袋', 75)
  const next = issued.preview
  const carried = balance(sent.preview, { kind: 'sole', owner: shen })
  const medicineHouse = balance(next, { kind: 'sole', owner: house })
  const total = balance(next, { kind: 'sole', owner: shen })
  const allowance = whole(inspect(next, grant, shen).free!)
  if (carried !== selected || medicineHouse + carried !== before ||
      total !== carried + allowance || balance(next, 'world') !== before + allowance) {
    throw new Error('g08:unbalanced-settlement')
  }
  return {
    book: next, proposals: [sent.proposal, issued.proposal],
    account: { before, limit, carried, medicineHouse, allowance, stones: total },
  }
}
