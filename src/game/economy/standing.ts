import { quoteSale, type Book, type Need, type SaleScope } from '../assets'
import { pieces, type Millis, type Pieces } from '../contracts'
import { checkedMillis } from '../time'
import { identity, whole } from './units'

export type SaleRule = { mode: '不卖' | '只卖余' } | { mode: '定量'; limit: Pieces; sold?: Pieces }
export type StandingSale = {
  category: SaleRule
  override?: SaleRule
  now: Millis
  fullHours: number
  hours?: number
  starts: readonly (Need & { at: Millis })[]
}

// C2: pass the actual start identities into G04 so a reserved or already
// invested first furnace is never protected twice. The window is [now, end).
export function standingSale(book: Book, scope: SaleScope, plan: StandingSale) {
  if (scope.material.unit !== 'piece') throw Error('whole pieces only')
  const full = whole(plan.fullHours)
  const hours = whole(plan.hours ?? Math.min(12, full))
  if (hours > full) throw RangeError('window exceeds full-rate hours')
  const start = checkedMillis(plan.now)
  const end = start + BigInt(hours) * 3600000n
  const window = plan.starts.filter(s => {
    const at = checkedMillis(s.at)
    return start <= at && at < end
  })
  const quote = quoteSale(book, scope, window)
  const rule = plan.override ?? plan.category
  let quantity = BigInt(quote.sellable.value)
  if (rule.mode === '不卖') quantity = 0n
  if (rule.mode === '定量') {
    const sold = rule.sold ?? pieces(0n)
    if (rule.limit.unit !== 'piece' || sold.unit !== 'piece') throw Error('whole pieces only')
    const cap = BigInt(pieces(rule.limit.value).value) - BigInt(pieces(sold.value).value)
    if (quantity > cap) quantity = cap > 0n ? cap : 0n
  }
  return { ...quote, hours, sellable: pieces(quantity) }
}

type PurchaseLine = { good: string; quantity: number; price: number; maxPrice: number; maxQuantity: number }
export type Budget = {
  cash: number
  locked?: number
  cashFloor?: number
  income: number | null  // guaranteed proceeds; null is not a forecast
  purchases: number
  lines?: readonly PurchaseLine[]
  wages?: number
  commission?: number
  freight?: number
  fuel?: number
  allowedLoss?: number
}

// New proceeds cannot finance another order in this same scheduling turn.
export function assessOrder(b: Budget) {
  let limitExceeded = false
  if (b.lines) {
    let total = 0
    const byGood = new Map<string, number>()
    for (const line of b.lines) {
      const good = identity(line.good)
      total = whole(total + whole(line.quantity) * whole(line.price))
      byGood.set(good, whole((byGood.get(good) ?? 0) + line.quantity))
    }
    for (const line of b.lines) {
      if (line.price > whole(line.maxPrice) || byGood.get(line.good)! > whole(line.maxQuantity)) limitExceeded = true
    }
    if (total !== b.purchases) throw RangeError('purchase total mismatch')
  }
  const costs = whole(whole(b.purchases) + whole(b.wages ?? 0) + whole(b.commission ?? 0)
    + whole(b.freight ?? 0) + whole(b.fuel ?? 0))
  const available = Math.max(0, whole(b.cash) - whole(b.locked ?? 0) - whole(b.cashFloor ?? 0))
  const net = b.income === null ? null : whole(b.income) - costs
  const allowance = whole(b.allowedLoss ?? 0)
  const reason = limitExceeded ? '超出采购授权' : costs > available ? '余额底线'
    : net === null && b.allowedLoss === undefined ? '收入未定'
      : (net ?? -costs) < -allowance ? '预亏保护' : null
  return { costs, available, net, reason, allowNew: reason === null, keepPromises: true, keepOwnFurnace: true }
}
