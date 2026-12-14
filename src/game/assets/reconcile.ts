import { version, type Amount, type Title, type Version } from '../contracts'
import { checked } from './history'
import type { Book, Lot, Material, Movement, Problem, Recipe } from './model'
import { emptyIndex, record } from './transition'
import { amount, canonical, explain, person, requireThat, sameTitle } from './values'

export type Scope = Title | 'world'
type Bins = 'stock' | 'inProcess' | 'inTransit' | 'otherHeld'
type Flows = 'stockIn' | 'returned' | 'stockOut' | 'created' | 'consumed' | 'destroyed' | 'received' | 'sent'
type Counts<K extends string> = Record<K, bigint>
type Totals<K extends string> = Readonly<Record<K, Amount>>
export type Balance = Readonly<{
  material: Material
  opening: Totals<Bins>
  closing: Totals<Bins>
  flows: Totals<Flows>
}>
type Conversion = Readonly<{ event: Movement['request']['position']['event']; recipe: Recipe }>
type Ledger = { ok: true; rows: readonly Balance[]; conversions: readonly Conversion[] } | Problem
type Row = { material: Material; opening: Counts<Bins>; closing: Counts<Bins>; flows: Counts<Flows> }
const bins = (): Counts<Bins> => ({ stock: 0n, inProcess: 0n, inTransit: 0n, otherHeld: 0n })
const total = (b: Counts<Bins>) => b.stock + b.inProcess + b.inTransit + b.otherHeld
const bin = { stock: 'stock', 'in-process': 'inProcess', 'in-transit': 'inTransit', loan: 'otherHeld' } as const

function measured<K extends string>(unit: Amount['unit'], values: Counts<K>): Totals<K> {
  const result = {} as Record<K, Amount>
  for (const k in values) result[k] = amount(unit, values[k])
  return result
}

function validateScope(scope: Scope) {
  if (scope === 'world') return
  if (scope.kind === 'sole') return person(scope.owner)
  const seen = new Set<string>()
  let n = 0n
  let d = 1n
  for (const share of scope.shares) {
    requireThat(!seen.has(person(share.owner)) && typeof share.numerator === 'string' &&
      typeof share.denominator === 'string' && /^[1-9]\d*$/.test(share.numerator) &&
      /^[1-9]\d*$/.test(share.denominator), 'invalid-scope')
    seen.add(share.owner)
    n = n * BigInt(share.denominator) + d * BigInt(share.numerator)
    d *= BigInt(share.denominator)
  }
  requireThat(scope.kind === 'shared' && seen.size >= 2 && n === d, 'invalid-scope')
}

// Stock is checked via physical legs. Total mass is independently checked via named economic effects.
// from = v means "open immediately after accepted version v"; rejections never move the cut.
export function reconcile(book: Book, scope: Scope = 'world', from: Version = version(0n)): Ledger {
  const result = checked(book.world, book.history)
  if (!result.ok) return result
  try {
    validateScope(scope)
    requireThat(from.unit === 'version' && typeof from.value === 'string' &&
      BigInt(version(from.value).value) <= BigInt(book.world.version.value), 'invalid-opening-version')
    const includes = (lot: Lot) => scope === 'world' || sameTitle(scope, lot.asset.title)
    const rows = new Map<string, Row>()
    const conversions: Conversion[] = []
    function row(material: Material): Row {
      const key = canonical(material)
      const present = rows.get(key)
      if (present) return present
      const made = { material, opening: bins(), closing: bins(), flows: {
        stockIn: 0n, returned: 0n, stockOut: 0n, created: 0n, consumed: 0n, destroyed: 0n, received: 0n, sent: 0n,
      } }
      rows.set(key, made)
      return made
    }

    const opening = emptyIndex()
    for (const m of book.history) {
      if (BigInt(m.request.seen.value) < BigInt(from.value)) record(opening, m)
      else break
    }
    for (const lot of opening.lots.values()) {
      if (includes(lot)) row(lot.material).opening[bin[lot.asset.state]] += BigInt(lot.asset.quantity.value)
    }
    for (const lot of result.index.lots.values()) {
      if (includes(lot)) row(lot.material).closing[bin[lot.asset.state]] += BigInt(lot.asset.quantity.value)
    }

    for (const { request, legs } of book.history) {
      if (BigInt(request.seen.value) < BigInt(from.value) || !legs.length) continue
      const { kind } = request.action
      const net = new Map<Row, bigint>()
      function stock(lot: Lot | null, sign: bigint) {
        if (lot && includes(lot) && lot.asset.state === 'stock') {
          const key = row(lot.material)
          net.set(key, (net.get(key) ?? 0n) + sign * BigInt(lot.asset.quantity.value))
        }
      }
      for (const leg of legs) {
        stock(leg.before, -1n)
        stock(leg.after, 1n)
      }
      for (const [key, n] of net) {
        if (n < 0n) key.flows.stockOut -= n
        else if (kind === 'return' || kind === 'back') key.flows.returned += n
        else key.flows.stockIn += n
      }

      const src = legs[0].before
      const dest = legs[legs.length - 1].after
      const n = BigInt(request.quantity!.value)
      if (kind === 'receive' && dest && includes(dest)) row(dest.material).flows.created += n
      if (kind === 'consume' && src && includes(src)) row(src.material).flows.consumed += n
      if (kind === 'destroy' && src && includes(src)) row(src.material).flows.destroyed += n
      if (kind === 'finish' && src?.placement.kind === 'in-process' && includes(src)) {
        const { recipe } = src.placement
        conversions.push({ event: request.position.event, recipe })
        row(recipe.input.material).flows.consumed += BigInt(recipe.input.quantity.value)
        row(recipe.output.material).flows.created += BigInt(recipe.output.quantity.value)
      }
      if ((kind === 'pay' || kind === 'gift' || kind === 'arrive') && src && dest) {
        if (includes(src) && !includes(dest)) row(src.material).flows.sent += n
        if (!includes(src) && includes(dest)) row(dest.material).flows.received += n
      }
    }
    const balances: Balance[] = []
    for (const { material, opening: start, closing, flows: f } of rows.values()) {
      const stock = start.stock + f.stockIn + f.returned - f.stockOut
      const all = total(start) + f.created + f.received - f.sent - f.consumed - f.destroyed
      if (stock !== closing.stock || all !== total(closing)) {
        return { ok: false, code: 'imbalance', field: canonical(material),
          expected: { stock: String(stock), total: String(all) },
          actual: { stock: String(closing.stock), total: String(total(closing)) } }
      }
      const { unit } = material
      balances.push({ material, opening: measured(unit, start), closing: measured(unit, closing),
        flows: measured(unit, f) })
    }
    return { ok: true, rows: balances, conversions }
  } catch (error) {
    return { ok: false, code: 'invalid', field: explain(error) }
  }
}
