import { describe, expect, it } from 'vitest'
import { auditHistory, rebuild } from '../assets'
import { decodeWorld, encodeWorld, readCommand, readWorld, sameWorld, type OperationId } from '../contracts'
import { beginGift, commandForGift, describeGift, planGift, qing, shen, source, sword, type Intent, type Ledger } from './index'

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
    expect(state.book.world.assets).toHaveLength(1)
    expect(state.book.world.assets[0]).toMatchObject({
      subject: sword, origin: 'event:g08:issue', quantity: { unit: 'piece', value: '1' },
    })
    expect(history.knowledge).toMatchObject([{ event: 'event:g08:register', kind: 'knowledge' }])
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
    expect(next.book.history).toEqual(current.book.history)
    expect(next.book.world.assets).toEqual(current.book.world.assets)
    expect(next.book.world.receipts.at(-1)?.result).toMatchObject({
      facts: [{ kind: 'control', cause: 'event:g08:issue', subject: sword }], changes: [],
    })
    expect(auditHistory(next.book.world, next.book.history)).toEqual({ ok: true, subjects: 1 })
    expect(describeGift(next)).toMatchObject({ owner: shen, holder: shen, stones: 75 })
  })

  it('G02 可读的篡改仍被 G04 定位至最后转移和冲突字段', () => {
    const gift = act(seed(), 'gift', 'op:give')
    const forged = readWorld({
      ...gift.book.world, assets: gift.book.world.assets.map(a => ({ ...a, title: { kind: 'sole', owner: shen } })),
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
