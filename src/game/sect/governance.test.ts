import { describe, expect, it } from 'vitest'
import {
  beginLineage, canReturn, changeMaster, decade, lifecycleExample, transferSeal, type DecadeInputs,
} from './index'

const first: DecadeInputs = {
  year: 10, heir: false, land: false, provisions: false, teaching: false,
}
const support = { ...first, heir: true, land: true, teaching: true }
const returnCase = { founder: '沈砚', branch: '东峰', wants: true, alreadyLeads: null, publicSupport: ['王'],
  privateSupport: ['李', '陈'], sealHolder: '李', council: ['王', '李', '陈'] }

describe('O4 每十年凭实况结，不抹旧卷', () => {
  it('0–1 仅去无人维护支，2 持平，3–4 复一处，不能倒填或重复结算', () => {
    const s = beginLineage()
    const low = decade(s, first)
    expect(low.branches.filter(x => x.lost)).toHaveLength(1)
    expect(low.branches.find(x => x.cared)?.lost).toBe(false)
    const mid = decade(low, { ...first, year: 20, provisions: true, heir: true })
    expect(mid.branches).toEqual(low.branches)
    expect(decade(mid, { ...support, year: 30 }).branches).toEqual(s.branches)
    expect(() => decade(mid, { ...first, year: 20 })).toThrow()
    expect(() => decade(mid, { ...first, year: 40 })).toThrow()
  })
  it('放手后连续两期无承无地转余脉，未放手则待断；有承无地仍活', () => {
    const alone = beginLineage()
    const next = (released: boolean) => decade(decade({ ...alone, released }, first), { ...first, year: 20 })
    expect(next(true).status).toBe('remnant')
    const supplied = { ...first, provisions: true, teaching: true }
    expect(decade(decade(alone, supplied), { ...supplied, year: 20 }).status).toBe('pending')
    expect(next(false).status).toBe('pending')
    let afloat = { ...alone, released: true }
    for (let year = 10; year <= 100; year += 10) afloat = decade(afloat, { ...first, year, heir: true, teaching: true })
    expect(afloat.status).toBe('standing')
    expect(afloat.history).toHaveLength(10)
  })
  it('远古门三独立支系全失、无承且连续六期才成遗址', () => {
    let old = { ...beginLineage(), ancient: true, released: true }
    for (let year = 10; year <= 60; year += 10) old = decade(old, { ...first, year, lineagesLost: ['甲', '甲', '乙'] })
    expect(old.status).toBe('standing')
    for (let year = 70; year <= 120; year += 10) old = decade(old, { ...first, year, lineagesLost: ['甲', '乙', '丙'] })
    expect(old.status).toBe('ruins')
  })
  it('传位不是代掌；当地掌印或在任议事过半公开承认，且只实掌一处', () => {
    const old = beginLineage()
    const next = transferSeal(old, '沈砚', '李')
    expect(() => transferSeal(next, '沈砚', '王')).toThrow()
    expect(canReturn(next, returnCase)).toBe(false)
    expect(canReturn(next, { ...returnCase, publicSupport: ['王', '王', '外人'] })).toBe(false)
    expect(canReturn(next, { ...returnCase, publicSupport: ['王', '陈'] })).toBe(true)
    const authorized = { ...returnCase, publicSupport: ['李'] }
    expect(canReturn(next, authorized)).toBe(true)
    expect(canReturn(next, { ...authorized, alreadyLeads: '另一宗' })).toBe(false)
    expect(canReturn(next, { ...authorized, branch: '西峰' })).toBe(false)
    expect(canReturn(next, { ...authorized, wants: false })).toBe(false)
    expect(changeMaster(next, authorized).master).toBe('沈砚')
    expect(lifecycleExample()).toMatchObject({ privateReturn: false, publicReturn: true })
  })
})
