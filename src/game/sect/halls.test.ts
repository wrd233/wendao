import { describe, expect, it } from 'vitest'
import {
  awardTeam, beginTeam, checkAssignments, cultivateBeds, departForGoods, finishTrip,
  hallExample, hourlyVeins, mineOrTrain, veinExample, veinLedger, type Shift,
} from './index'

const H = 3_600_000
const work: Shift = { from: 0, to: H, people: 1, authorized: true, station: true }

describe('O3 四堂工约与实路', () => {
  it('每十件三七分，未足一件保留份额；任意分段守恒', () => {
    for (let n = 0; n <= 70; n++) {
      const team = beginTeam('mine')
      const whole = awardTeam(team, n)
      expect(whole.privatePaid + whole.publicPaid).toBe(n)
      expect(whole.privatePaid * 10 + whole.tenths).toBe(n * 3)
      for (const cut of [0, 1, 3, 7, n].filter(i => i <= n)) {
        expect(awardTeam(awardTeam(team, cut), n - cut)).toEqual(whole)
      }
    }
    expect(hallExample()).toMatchObject({ mining: 6, beds: 2, training: 12, privatePaid: 3, publicPaid: 7 })
  })
  it('半时换岗不多领；根性与本职词条保留余数，库存不足不囤空工时', () => {
    const team = beginTeam('mine', { stock: 20 })
    const first = mineOrTrain(team, { ...work, to: H / 2 })
    expect(first.gross).toBe(3)
    expect(mineOrTrain(first, { ...work, from: H / 2 })).toEqual(mineOrTrain(team, work))
    expect(() => mineOrTrain(first, work)).toThrow()
    const named = { ...work, artisan: { root: 'metal' as const, trait: 'stone_whisperer', rank: 1 } }
    const a = mineOrTrain(team, { ...named, to: 123456 })
    const b = mineOrTrain(a, { ...named, from: 123456 })
    expect(b.gross).toBe(10)
    expect(b).toEqual(mineOrTrain(team, named))
    expect(mineOrTrain(beginTeam('mine', { stock: 1 }), work)).toMatchObject({ gross: 1, stock: 0, carry: '0' })
    expect(mineOrTrain(team, { ...work, authorized: false }).gross).toBe(0)
    expect(() => checkAssignments([
      { person: '甲', hall: 'mine', from: 0, to: 1800001 }, { person: '甲', hall: 'garden', from: 1800000, to: H },
    ])).toThrow()
  })
  it('战堂真场、36000 香火封顶，旧有超额不抹；药园看两畦，不越权压炉', () => {
    expect(mineOrTrain(beginTeam('guard', { faith: 35997 }), work)).toMatchObject({ gross: 3, faith: 36000 })
    expect(mineOrTrain(beginTeam('guard', { faith: 36012 }), work)).toMatchObject({ gross: 0, faith: 36012 })
    expect(mineOrTrain(beginTeam('guard'), { ...work, station: false }).gross).toBe(0)
    expect(cultivateBeds(work, 3, { trained: true, mind: 1, cost: 2 })).toMatchObject({ beds: 2, pressed: false, mind: 1 })
    expect(cultivateBeds(work, 3, { trained: true, mind: 2, cost: 2 })).toMatchObject({ pressed: true, mind: 0 })
  })
  it('探险须有实路，返山才交，不重发；指名全交另记', () => {
    const team = beginTeam('expedition', { allPublic: true })
    const trip = { id: '渡口归', from: 3, routeMs: 600000, cargo: 3, reachable: true, stock: 3 }
    expect(() => departForGoods(team, { ...trip, reachable: false })).toThrow()
    expect(() => departForGoods(team, { ...trip, cargo: 4 })).toThrow()
    const started = departForGoods(team, trip)
    expect(finishTrip(started, 600002).gross).toBe(0)
    const returned = finishTrip(started, 600003)
    expect(returned).toMatchObject({ gross: 3, privatePaid: 0, publicPaid: 3, tenths: 0 })
    expect(finishTrip(returned, 600003)).toBe(returned)
    expect(() => departForGoods(returned, trip)).toThrow()
  })
  it('十六脉独账，玉壶半时易主，各得10.8；断线停，重叠拒绝', () => {
    expect(hourlyVeins()).toHaveLength(16)
    expect(veinExample()).toMatchObject({ first: 10.8, second: 10.8 })
    const p = { id: 'jade_spring', controller: '甲', from: 0, to: H, intact: true }
    expect(veinLedger([{ ...p, intact: false }])).toEqual([])
    expect(() => veinLedger([p, { ...p, controller: '乙' }])).toThrow()
    expect(veinLedger([{ ...p, to: 1 }, { ...p, from: 1 }])).toEqual(veinLedger([p]))
    expect(veinLedger([{ ...p, id: 'broken_tide' }])[0].stonesMicro).toBe('220000000')
  })
})
