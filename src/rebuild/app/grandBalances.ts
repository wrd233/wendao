import type { Book } from '../../game/assets'
import type { BatchId, OperationId } from '../../game/contracts'
import { ensure } from '../storage'
import { ActivityBook, count, lots } from './activitiesBook'
import type { Grand } from './grand'

// R10's continuing title is not a particular mortal body. G11/G15 transfer
// bodily possessions on rebirth/ascension, not the same soul's credits.
export const soul = 'person:历世本卷'
export const register = '历世账'
const currencies = ['道果', '仙源'] as const

export function checkCredits(book: Book, fruit: number, source: number) {
  ensure(count(book, soul, '道果', register) === fruit && count(book, soul, '仙源', register) === source,
    '道果或仙源未与历世物账对齐')
}

// The corresponding G11/G15 calculation remains authoritative. Only mirror
// its incremental change against the existing real title, never issue a
// fresh balance at a plane/life transition. Both writes publish or neither.
export function postCredits(before: Grand, after: Grand, operation: OperationId): Grand {
  const { personal: p } = after
  const { self } = p
  const deltas = [self.fruit - before.personal.self.fruit, p.source - before.personal.source]
  const ledger = new ActivityBook(self.growth)
  checkCredits(ledger.book, before.personal.self.fruit, before.personal.source)
  currencies.forEach((name, index) => {
    let delta = deltas[index]
    ensure(Number.isSafeInteger(delta), '历世账只计整数')
    if (delta > 0) {
      ledger.receive(soul, 'batch:历世-' + name + '-' + ledger.book.world.version.value as BatchId,
        register, { name, nature: '历世', unit: 'piece' }, delta, '本卷实得' + name + ' · ' + operation)
    } else if (delta < 0) {
      for (const lot of lots(ledger.book, soul, name, register)) {
        const n = Math.min(lot.free, -delta)
        ledger.move(soul, lot.id, n, { kind: 'consume', demand: operation + ':' + lot.id }, '已核销' + name)
        delta += n
        if (!delta) break
      }
      ensure(!delta, '历世账不足')
    }
  })
  const { book } = ledger
  checkCredits(book, self.fruit, p.source)
  if (book === self.growth.book) return after
  return { ...after, personal: { ...p, self: { ...self, growth: { ...self.growth, book } } } }
}
