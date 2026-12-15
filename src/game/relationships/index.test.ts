import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, provenance, rebuild, reconcile } from '../assets'
import { decodeWorld, encodeWorld, readCommand, readWorld, sameWorld, type OperationId } from '../contracts'
import {
  beginGift, commandForGift, deposit, describeGift, grant, house, planGift, purse,
  qing, shen, source, sword, swordRights, type Intent, type Ledger,
} from './index'

function act(ledger: Ledger, intent: Intent, operation: OperationId) {
  const plan = planGift(ledger, commandForGift(ledger, intent, operation))
  expect(plan?.proposal.result.status).toBe('accepted')
  return plan!.next
}
const seed = () => beginGift('world:g08-test')

describe('G08 · 有名、有主、只有一柄', () => {
  it('图录只记形制，领器簿才给出实物，空鞘不占另一个编号', () => {
    const state = seed()
    const { history, self, friend } = describeGift(state)
    expect(state.book.world.assets.map(a => a.subject)).toEqual([sword, purse])
    expect(state.book.world.assets.filter(a => a.subject.startsWith('item:'))).toHaveLength(1)
    expect(state.book.world.assets[0]).toMatchObject({
      subject: sword, origin: 'event:g08:issue', quantity: { unit: 'piece', value: '1' },
    })
    expect(history.knowledge).toMatchObject([
      { event: 'event:g08:register', kind: 'knowledge', subject: sword },
      { event: 'event:g08:fifth', kind: 'knowledge', subject: sword, where: '锁妖塔·五层' },
    ])
    expect(history.knowledge[1].condition).toContain('回锋被盾挡住')
    expect(state.book.world.receipts[2].result.changes).toEqual([])
    expect(history.chain).toHaveLength(1)
    expect(history.chain[0].movement.verdict.source?.id).toBe(source)
    expect(history.chain[0].fact.event).not.toBe(history.knowledge[0].event)
    expect(self).toMatchObject({ known: true, owner: true, holder: true, use: true, dispose: true })
    expect(friend).toMatchObject({ owner: false, holder: false, use: false, dispose: false })
  })

  it('借持不赠，未经归还不能携走，亦不能冒充旧主强收', () => {
    const loan = act(seed(), 'loan', 'op:lend')
    const info = describeGift(loan)
    expect(info).toMatchObject({ owner: shen, holder: qing, borrowed: true, canChoose: false, canReturn: true })
    expect(info.friend).toMatchObject({ owner: false, use: true, dispose: false })
    expect(swordRights(loan, qing)).toEqual({ equip: true, refine: false, transfer: false })
    expect(swordRights(loan, shen)).toEqual({ equip: false, refine: false, transfer: false })
    expect(info.self).toMatchObject({ owner: true, holder: false, use: false })
    for (const action of ['gift', 'carry', 'reclaim', 'loan'] as const) {
      expect(planGift(loan, commandForGift(loan, action, 'op:attempt'))).toBeNull()
    }
    expect(planGift(loan, commandForGift(loan, 'gift', 'op:bad-loan', qing))).toBeNull()
    expect(planGift(loan, commandForGift(loan, 'return', 'op:bad-return', shen))).toBeNull()
    expect(describeGift(loan)).toEqual(info)
  })

  it('归还后再赠：原物链连续，旧主知晓却无权再动，G02 往返后从 G04 原始证据重建相同物权', () => {
    const loan = act(seed(), 'loan', 'op:lend')
    const back = act(loan, 'return', 'op:back')
    expect(describeGift(back)).toMatchObject({ holder: shen, owner: shen, canChoose: true })
    expect(swordRights(back, shen)).toEqual({ equip: true, refine: true, transfer: true })
    const gift = act(back, 'gift', 'op:give')
    const info = describeGift(gift)
    expect(info).toMatchObject({
      holder: qing, owner: qing, stones: 375, canChoose: false, canReturn: false,
      self: { known: true, owner: false, holder: false, use: false, dispose: false },
      friend: { owner: true, holder: true, use: true, dispose: true },
    })
    const chain = info.history.chain.map(step => step.fact)
    expect(chain.map(fact => fact.action)).toEqual(['receive', 'loan', 'return', 'gift'])
    expect(chain.map(fact => fact.cause)).toEqual([null, 'event:g08:issue', 'event:g08:lend', 'event:g08:back'])
    const world = decodeWorld(encodeWorld(gift.book.world))
    const rebuilt = rebuild(world, gift.book.history)
    expect(rebuilt.ok && sameWorld(world, rebuilt.world)).toBe(true)
    for (const intent of ['gift', 'carry', 'return', 'reclaim'] as const) {
      expect(planGift(gift, commandForGift(gift, intent, 'op:too-late'))).toBeNull()
    }
  })

  it('携剑只加有据可查的决定，不造第二柄，不伪造物权变更', () => {
    const current = seed()
    const next = act(current, 'carry', 'op:keep')
    const movements = (l: Ledger) => l.book.history.filter(m => m.request.subject === sword)
    expect(movements(next)).toEqual(movements(current))
    expect(next.book.world.assets[0]).toEqual(current.book.world.assets[0])
    const signed = planGift(current, commandForGift(current, 'carry', 'op:keep'))!.proposal
    expect(signed.result.facts[0]).toMatchObject({ kind: 'control', cause: 'event:g08:issue', subject: sword })
    expect(signed.result.changes.filter(c => c.subject === sword)).toEqual([])
    expect(auditHistory(next.book.world, next.book.history)).toEqual({ ok: true, subjects: 3 })
    expect(swordRights(next, shen)).toEqual({ equip: true, refine: false, transfer: false })
    expect(describeGift(next)).toMatchObject({ owner: shen, holder: shen, stones: 75 })
  })

  it('G02 可读的篡改仍被 G04 定位至最后转移和冲突字段', () => {
    const gift = act(seed(), 'gift', 'op:give')
    const forged = readWorld({
      ...gift.book.world, assets: gift.book.world.assets.map(a => a.subject !== sword ? a : ({ ...a, title: { kind: 'sole', owner: shen } })),
    })
    expect(auditHistory(forged, gift.book.history)).toMatchObject({
      ok: false, code: 'conflict', field: 'title.owner', subject: sword, lastTransfer: 'event:g08:give',
    })
  })

  it('身份、对象、命令条款不能靠改写文本替换', () => {
    const state = seed()
    const command = commandForGift(state, 'gift', 'op:forged')
    for (const patch of [
      { actor: qing }, { input: { ...command.input, subject: 'item:空鞘' } },
      { input: { ...command.input, action: '伪造转移' } },
    ]) expect(planGift(state, readCommand({ ...command, ...patch }))).toBeNull()
  })
})

describe('G08 · 当面交割与因果镜都是实物，不是文案', () => {
  it('今生当面赠剑独立于入镜，原主的转赠、装备、炼魄、强收全失效', () => {
    const before = seed()
    const given = act(before, 'give', 'op:now')
    expect(describeGift(given)).toMatchObject({
      givenNow: true, owner: qing, holder: qing, stones: 900, settlement: null, canChoose: false,
      abilities: { equip: false, refine: false, transfer: false },
    })
    expect(swordRights(given, qing)).toEqual({ equip: true, refine: true, transfer: true })
    expect(given.book.world.assets[1]).toEqual(before.book.world.assets[1])
    const last = provenance(given.book, sword).chain.at(-1)!
    expect(last.fact).toMatchObject({ actor: shen, source: 'op:now', event: 'event:g08:now', at: { value: '5000' } })
    expect(last.leg.before?.asset.title).toEqual({ kind: 'sole', owner: shen })
    expect(last.leg.after?.asset.title).toEqual({ kind: 'sole', owner: qing })
    for (const intent of ['give', 'gift', 'equip', 'refine', 'reclaim', 'carry'] as const) {
      expect(planGift(given, commandForGift(given, intent, 'op:again', shen))).toBeNull()
    }
  })

  it.each([['gift', 300, 600, 375], ['carry', 0, 900, 75]] as const)(
    '%s 私财与初资逐批有来处，携入与留世合一，世界仅多法定初资', (choice, carried, retained, total) => {
      const initial = seed()
      const { book, settlement } = act(initial, choice, 'op:sign')
      expect(settlement).toMatchObject({ limit: 533, carried, medicineHouse: retained, allowance: 75, stones: total })
      const money = (value: number) => ({ unit: 'micro', value: String(value * 1_000_000) })
      const privateLot = inspect(initial.book, purse, shen)
      expect(privateLot).toMatchObject({ owner: true, free: money(900) })
      const houseId = choice === 'gift' ? deposit : purse
      const houseLot = inspect(book, houseId, house)
      expect(houseLot).toMatchObject({ owner: true, holder: true, free: money(retained), lot: { root: purse } })
      expect(provenance(book, houseId).chain[0].fact.event).toBe('event:g08:purse')
      expect(inspect(book, grant, shen)).toMatchObject({ owner: true, free: money(75) })
      expect(provenance(book, grant).chain[0].movement.verdict.source?.id).toContain('第二世初资')
      expect(inspect(book, purse, shen).owner).toBe(choice === 'gift')
      expect(inspect(book, deposit, house).exists).toBe(choice === 'gift')
      const moneyRow = (owner?: typeof shen | typeof house) => {
        const balance = reconcile(book, owner ? { kind: 'sole', owner } : 'world', initial.book.world.version)
        expect(balance.ok).toBe(true)
        return balance.ok && balance.rows.find(r => r.material.name === '灵石')
      }
      expect(moneyRow()).toMatchObject({
        opening: { stock: money(900) }, closing: { stock: money(975) },
        flows: { created: money(75), received: money(0), sent: money(0), consumed: money(0), destroyed: money(0) },
      })
      expect(moneyRow(shen)).toMatchObject({ closing: { stock: money(total) }, flows: { sent: money(retained) } })
      expect(moneyRow(house)).toMatchObject({ closing: { stock: money(retained) }, flows: { received: money(retained) } })
      const decoded = decodeWorld(encodeWorld(book.world))
      const rebuilt = rebuild(decoded, book.history)
      expect(rebuilt.ok && sameWorld(decoded, rebuilt.world)).toBe(true)
    })

  it('换掉药庐的去向、假造第二份私财或第二把剑，均无法过 G04 复核', () => {
    const { book } = act(seed(), 'gift', 'op:give')
    const altered = readWorld({ ...book.world, assets: book.world.assets.map(a => a.subject === deposit
      ? { ...a, title: { kind: 'sole', owner: qing } } : a) })
    expect(auditHistory(altered, book.history)).toMatchObject({
      ok: false, field: 'title.owner', subject: deposit, lastTransfer: 'event:g08-money:2:give',
    })
    for (const asset of book.world.assets.filter(a => a.subject === purse || a.subject === sword)) {
      expect(() => readWorld({ ...book.world, assets: [...book.world.assets, asset] })).toThrow()
    }
  })
})
