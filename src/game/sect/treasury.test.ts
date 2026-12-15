import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, reconcile } from '../assets'
import { decodeWorld, encodeWorld } from '../contracts'
import {
  askGrant, beginFund, custodyExample, demoAccounts, grantExample, handItem, makeOrder, planGrant,
  returnItem, retireMember, treasuryView, type GrantPolicy,
} from './index'

describe('O3 三门风的真实公库', () => {
  it.each([
    ['council', false, 1000, 16], ['autonomy', false, 1000, 16], ['founder', true, 200, 3],
  ] as const)('真余一千请八百 · %s', (policy, approved, balance, places) => {
    const result = grantExample(policy)
    expect(result).toMatchObject({ approved, balance, places })
    expect(result.reason).toBeTruthy()
  })
  it('最高支用额按真余算；已锁与另许部分均不能被动用，床位再限人数', () => {
    const fund = beginFund('founder', { total: 1500, locked: 250, promised: 250, beds: 2 })
    expect(treasuryView(fund)).toMatchObject({ total: 1500, locked: 250, promised: 250, balance: 1000, places: 2 })
    expect(planGrant(fund, makeOrder(fund, 801)).approved).toBe(false)
    const paid = planGrant(fund, makeOrder(fund, 800))
    expect(paid.approved).toBe(true)
    expect(treasuryView(paid.next)).toMatchObject({ total: 700, locked: 250, balance: 200 })
    expect(planGrant(paid.next, makeOrder(paid.next, 1, 'op:拆单')).approved).toBe(false)
  })
  it('公议两成临界、真实多数、防重复票、保留整石不向下抹去', () => {
    const fund = beginFund('council')
    const half = { ...fund, yes: [fund.elders[0], fund.elders[1], fund.elders[1]] }
    expect(planGrant(half, makeOrder(half, 200)).approved).toBe(true)
    expect(planGrant(half, makeOrder(half, 201)).approved).toBe(false)
    expect(planGrant(fund, makeOrder(fund, 500)).approved).toBe(true)
    expect(planGrant(fund, makeOrder(fund, 501)).approved).toBe(false)
    const odd = beginFund('council', { total: 1001 })
    expect(planGrant(odd, makeOrder(odd, 501)).approved).toBe(false)
    const afterFirst = planGrant(fund, makeOrder(fund, 400)).next
    expect(planGrant(afterFirst, makeOrder(afterFirst, 101, 'op:再议')).approved).toBe(false)
  })
  it('自治各峰只动本份；身份本身不是授权', () => {
    const fund = beginFund('autonomy')
    expect(planGrant(fund, makeOrder(fund, 400)).approved).toBe(true)
    const small = beginFund('autonomy', { total: 300 })
    const last = planGrant(small, makeOrder(small, 300))
    expect(treasuryView(last.next).balance).toBe(0)
    expect(reconcile(last.next.book).ok).toBe(true)
    expect(planGrant(fund, makeOrder(fund, 401)).approved).toBe(false)
    expect(planGrant(fund, { ...makeOrder(fund), peak: '别峰' }).approved).toBe(false)
    const founder = beginFund('founder')
    expect(planGrant({ ...founder, delegated: false }, makeOrder(founder)).approved).toBe(false)
    for (const policy of ['council', 'autonomy', 'founder'] as GrantPolicy[]) {
      const f = beginFund(policy)
      const outsider = { ...makeOrder(f, 20), actor: demoAccounts.student }
      expect(planGrant(f, outsider).approved).toBe(false)
    }
  })
  it('每笔绑定 G04 付款、凭据与分批，盲改余额或者私库替代都过不了', () => {
    const fund = beginFund('founder')
    const before = JSON.stringify(fund)
    const order = makeOrder(fund)
    const payment = planGrant(fund, order)
    expect(payment.kind).toBe('accepted')
    const next = payment.next
    expect(JSON.stringify(fund)).toBe(before)
    expect(payment.proposal?.command.actor).toBe(order.actor)
    const book = { ...next.book, world: decodeWorld(encodeWorld(next.book.world)) }
    expect(auditHistory(book.world, book.history).ok).toBe(true)
    expect(reconcile(book).ok).toBe(true)
    const child = book.history.at(-1)!.legs[1].subject
    expect(inspect(book, child, order.recipient)).toMatchObject({ owner: true, free: { value: '800' } })
    expect(inspect(book, demoAccounts.purse, order.actor).dispose).toBe(false)
    expect(planGrant(next, order)).toMatchObject({ kind: 'replay', next })
    expect(planGrant(next, { ...order, amount: 100 }).kind).toBe('rejected')
    expect(planGrant(next, { ...order, operation: 'op:迟到', amount: 1 }).kind).toBe('rejected')
    expect(() => treasuryView({ ...next, owner: demoAccounts.founder })).toThrow()
    expect(() => treasuryView({ ...next, spent: 0 })).toThrow()
  })
  it('未获批、非法请求和无期限用项均不生成实物事实', () => {
    const f = beginFund('council')
    for (const patch of [{ amount: 0 }, { amount: 1.5 }, { amount: -1 }, { purpose: '' }, { until: 0 },
      { amount: Number.MAX_SAFE_INTEGER + 1 }, { recipient: f.owner }]) {
      expect(planGrant(f, { ...makeOrder(f, 40), ...patch })).toMatchObject({ kind: 'rejected', next: f })
    }
    expect(askGrant(f, makeOrder(f)).approved).toBe(false)
    expect(grantExample('council').reason).toContain('500')
  })
})

describe('O1/N2 职领、私借、赠物的权利不能互换', () => {
  const { founder, office, student, sword, seal } = demoAccounts
  const issue = { kind: 'loan' as const, actor: founder, item: sword, to: student, purpose: '试剑',
    until: 360000, operation: 'op:借剑' as const }
  it('借持可用不可转赠，只有实持人归还；赠后追索不得冒充归还', () => {
    const initial = custodyExample()
    const loan = handItem(initial, issue)
    expect(inspect(loan.book, sword, student)).toMatchObject({ holder: true, use: true, dispose: false })
    expect(() => handItem(loan, { ...issue, actor: student, to: founder, kind: 'gift', operation: 'op:转赠' })).toThrow()
    expect(() => returnItem(loan, sword, founder, 'op:强收')).toThrow()
    const back = returnItem(loan, sword, student, 'op:归还')
    const gift = handItem(back, { ...issue, kind: 'gift', operation: 'op:赠剑' })
    expect(inspect(gift.book, sword, student)).toMatchObject({ owner: true, dispose: true })
    expect(() => returnItem(gift, sword, student, 'op:伪归')).toThrow()
    expect(() => returnItem(gift, sword, founder, 'op:强收')).toThrow()
    const returned = handItem(gift, { ...issue, actor: student, to: founder, kind: 'gift', operation: 'op:自愿赠回' })
    expect(inspect(returned.book, sword, founder).owner).toBe(true)
    expect(reconcile(returned.book).ok).toBe(true)
  })
  it('职领需职与授权；交回不动私产。逐师不逐宗、不废独悟', () => {
    const initial = custodyExample()
    const request = { ...issue, item: seal, kind: 'office' as const, operation: 'op:职领' as const }
    expect(() => handItem(initial, { ...request, actor: student })).toThrow()
    expect(() => handItem(initial, { ...request, kind: 'gift' })).toThrow()
    const loan = handItem(initial, request)
    expect(inspect(loan.book, seal, office)).toMatchObject({ owner: true, holder: false })
    const expelled = retireMember(loan, 'expel-pupil')
    expect(expelled).toMatchObject({ member: true, apprentice: false, methods: initial.methods })
    expect(() => retireMember(expelled, 'leave-sect')).toThrow()
    const back = returnItem(expelled, seal, student, 'op:交印')
    const done = retireMember(back, 'leave-sect')
    expect(done).toMatchObject({ member: false, methods: initial.methods })
    expect(inspect(done.book, seal, office).holder).toBe(true)
    expect(inspect(done.book, sword, founder).owner).toBe(true)
    expect(() => handItem(done, request)).toThrow()
  })
  it('普通离宗或逐师不回收赠剑，未交接或未结允批则不得正常离宗', () => {
    const gift = handItem(custodyExample(), { ...issue, kind: 'gift' })
    for (const intent of ['leave-sect', 'expel-pupil'] as const) {
      const next = retireMember(gift, intent)
      expect(inspect(next.book, sword, student).owner).toBe(true)
      expect(next.methods).toEqual(gift.methods)
    }
    expect(() => retireMember({ ...gift, relief: false }, 'leave-sect')).toThrow()
    expect(() => retireMember({ ...gift, openPromises: 1 }, 'leave-sect')).toThrow()
  })
})
