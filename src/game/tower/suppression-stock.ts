import { auditHistory, type Book, type Lot } from '../assets'
import { available, rightsOf, type Subject } from '../contracts'
import { receiveLot, TREASURE_OWNER } from '../treasures'
import { towerPrizes, type TowerPrize } from './floor'

const prizeNature = '塔内首破'
export const routeNature = '镇妖产路'

// Only feed new prize records emitted by the trusted frontier transition.
// Never accept a page-supplied material, identity or quantity as a grant.
export function depositPrizes(initial: Book, prizes: readonly TowerPrize[]): Book {
  let book = initial
  for (const prize of prizes) {
    const canonical = towerPrizes(prize.floor).find(p => p.id === prize.id)
    if (!canonical || canonical.name !== prize.name || canonical.quantity !== prize.quantity) {
      throw new Error('首破凭证与本层奖组不符')
    }
    const id: Subject = `batch:${canonical.id}`
    // A fully spent, destroyed or gifted prize still consumed its claim.
    const older = book.history.find(m => m.request.subject === id && m.request.action.kind === 'receive')
    if (older) {
      const { action, quantity } = older.request
      if (action.kind !== 'receive' || action.material.name !== canonical.name ||
        action.material.nature !== prizeNature || quantity?.value !== String(canonical.quantity)) {
        throw new Error('首破凭证被另一笔物证占用')
      }
      continue
    }
    book = receiveLot(book, id, canonical.name, prizeNature, canonical.quantity, '行囊',
      `第${canonical.floor}层 · 首破 · ${canonical.id}`)
  }
  return book
}

type Counts = Record<string, number>

// One G04 audit for the whole projection. Use the structured post-leg
// material and today's rights, not receipt text or historical grant totals.
export function inspectStock(book: Book): { prizes: Counts; routes: Counts; shore: Counts } {
  const check = auditHistory(book.world, book.history)
  if (!check.ok) throw new Error(`物账不符：${check.field}`)
  const lots = new Map<Subject, Lot>()
  for (const { legs } of book.history) {
    for (const leg of legs) {
      if (leg.after) lots.set(leg.subject, leg.after)
      else lots.delete(leg.subject)
    }
  }
  const prizes: Counts = {}, routes: Counts = {}, shore: Counts = {}
  for (const { asset, material } of lots.values()) {
    const target = material.nature === prizeNature ? prizes : material.nature === routeNature ? routes :
      material.nature === '浅岸独采' ? shore : null
    if (!target || asset.state !== 'stock' || asset.title.kind !== 'sole' || material.unit !== 'piece') continue
    const rights = rightsOf([asset], asset.subject, TREASURE_OWNER)
    if (!rights.owner || !rights.holder || !rights.use) continue
    const quantity = Number(available(asset).value) + (target[material.name] ?? 0)
    if (!Number.isSafeInteger(quantity)) throw new RangeError('塔内可用量超出原型计量范围')
    target[material.name] = quantity
  }
  return { prizes, routes, shore }
}
