import { describe, expect, it } from 'vitest'
import { ms, pieces } from '../contracts'
import {
  accrue, applyParticipation, calendarAt, capLimit, initialAttention, initialClock, nextThreshold,
  sampleClock, validateAttention, workRate, type Attention, type Participation,
} from './index'

const h = (hours: number, extra = 0n) => ms(BigInt(hours) * 3_600_000n + extra)
const until = (s: Attention, hours: number, extra = 0n) => accrue(s, s.settledAt, h(hours, extra))
const record = (s: Attention, entry: Participation) => applyParticipation(s, s.settledAt, entry)
const reload = <T>(v: T): T => JSON.parse(JSON.stringify(v))

describe('墙钟、单调经过与天地', () => {
  it('回拨后单调钟继续走，重载追平至已结线也不重算', () => {
    const start = initialClock(ms(1_000n))
    const saved = sampleClock(start, ms(1_200n))
    const back = sampleClock(reload(saved), ms(750n))
    expect(back).toEqual({
      wallHighWater: ms(1_200n), elapsed: ms(200n), recoveryAt: ms(1_200n),
      wallDeficit: ms(450n), notice: 'verify-wall-behind',
    })
    const live = sampleClock(back, ms(800n), ms(50n))
    expect(live).toMatchObject({ wallHighWater: ms(1_200n), elapsed: ms(250n), recoveryAt: ms(1_250n) })
    const high = sampleClock(reload(live), ms(1_200n))
    expect(high).toMatchObject({ elapsed: ms(250n), wallDeficit: ms(50n) })
    const caught = sampleClock(high, ms(1_250n))
    expect(caught).toMatchObject({ elapsed: ms(250n), wallDeficit: ms(0n), notice: null })
    expect(sampleClock(reload(caught), ms(1_250n))).toEqual(caught)
    expect(sampleClock(caught, ms(1_300n)).elapsed).toEqual(ms(300n))
  })

  it('进程内向前跳钟只提示核时，零增量与未传增量有别', () => {
    const large = 9_007_199_254_740_993n
    const jump = sampleClock(initialClock(ms(100n)), ms(large), ms(0n))
    expect(jump).toMatchObject({ elapsed: ms(0n), notice: 'verify-wall-ahead' })
    const live = sampleClock(jump, ms(large + 200n), ms(7n))
    expect(live).toMatchObject({ elapsed: ms(7n), recoveryAt: ms(large + 200n) })
    expect(sampleClock(reload(live), ms(large + 201n)).elapsed).toEqual(ms(8n))
    expect(() => sampleClock({ ...live, recoveryAt: ms(0n) }, ms(1n))).toThrow()
    // @ts-expect-error 实物件数不能当现实经过
    expect(() => calendarAt(pieces(1n))).toThrow()
  })

  it('景和元年起算：120 秒一日、1 小时一月、三月一季、24 小时两年', () => {
    expect(calendarAt(ms(119_999n))).toEqual({
      era: '景和', year: '1', month: '1', day: '1', season: '春', withinDay: ms(119_999n),
    })
    expect(calendarAt(ms(120_000n))).toMatchObject({ day: '2', withinDay: ms(0n) })
    expect(calendarAt(h(1))).toMatchObject({ year: '1', month: '2', day: '1' })
    expect([0, 3, 6, 9].map(n => calendarAt(h(n)).season)).toEqual(['春', '夏', '秋', '冬'])
    expect(calendarAt(h(24, -1n))).toMatchObject({ year: '2', month: '12', day: '30' })
    expect(calendarAt(h(24))).toMatchObject({ year: '3', month: '1', day: '1' })
    expect(calendarAt(ms(43_200_000n * 10n ** 20n + 1n))).toMatchObject({
      year: '100000000000000000001', withinDay: ms(1n),
    })
  })
})

describe('满效、渐收、静养', () => {
  it('各境界和已得扩时按当前权益完整计算，旧合法上限只取高', () => {
    const realms = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '上界'] as const
    expect(realms.map(realm => capLimit({ realm }))).toEqual(
      [24, 36, 48, 72, 96, 120, 144, 168, 168].map(n => h(n)),
    )
    const cap = { realm: '炼气', naSuiLevels: '2', traveler: true, stele: true, wheel: true } as const
    expect(capLimit({ realm: '炼气', traveler: true })).toEqual(h(30))
    expect(capLimit({ realm: '炼气', stele: true })).toEqual(h(26))
    expect(capLimit({ realm: '炼气', wheel: true })).toEqual(h(36))
    expect(capLimit({ ...cap, legacy: h(51) })).toEqual(h(52))
    expect(capLimit({ ...cap, legacy: h(52, 1n) })).toEqual(h(52, 1n))
    expect(() => capLimit({ ...cap, naSuiLevels: '02' })).toThrow()
  })

  it('炼气的 P、3P、7P 左闭右开，静养只停个人新增工时', () => {
    const s = initialAttention()
    const times = [h(24, -1n), h(24), h(72), h(168)]
    expect(times.map(t => workRate(s, t))).toEqual([4, 2, 1, 0])
    expect(times.map(t => nextThreshold(s, t))).toEqual([h(24), h(72), h(168), null])
    const week = until(s, 168)
    expect(week.effective).toEqual(h(72))
    const end = ms(10n ** 30n)
    const rest = accrue(week, week.settledAt, end)
    expect(rest).toMatchObject({ settledAt: end, effective: h(72) })
    expect(rest.overtime.map(span => [span.from, span.to, span.rate])).toEqual([
      [h(24), h(72), 2], [h(72), h(168), 1], [h(168), end, 0],
    ])
    validateAttention(reload(rest))
  })

  it('72 小时只加载得 48 小时，其余被动切换也不重置', () => {
    let loaded = initialAttention(), passive = initialAttention()
    const reasons = ['load', 'reconnect', 'foreground', 'switch', 'save', 'summary'] as const
    for (const [i, reason] of reasons.entries()) {
      loaded = record(reload(until(loaded, 12 * (i + 1))), { kind: 'passive', reason: 'load' })
      passive = record(until(passive, 12 * (i + 1)), { kind: 'passive', reason })
    }
    expect(loaded).toEqual(until(initialAttention(), 72))
    expect(passive).toEqual(loaded)
    expect(loaded.effective).toEqual(h(48))
  })

  it('实际看进展、查实物或已接受的安排从此刻重新计时，不补前段', () => {
    let s = initialAttention()
    for (const [i, reason] of (['progress', 'inspect', 'accepted'] as const).entries()) {
      s = record(until(s, 24 * (i + 1)), { kind: 'active', reason })
      expect(s.lastActive).toEqual(h(24 * (i + 1)))
    }
    expect(s.effective).toEqual(h(72))
    const late = record(until(initialAttention(), 180), { kind: 'active', reason: 'progress' })
    expect(late.effective).toEqual(h(72))
    expect(until(late, 181).effective).toEqual(h(73))
    expect(() => record(late, { kind: 'active', reason: 'load' } as unknown as Participation)).toThrow()
  })

  it('熟路升境只伸长原窗口，卸去岁轮只影响此后', () => {
    const old = until(initialAttention(), 30)
    const up = record(old, { kind: 'cap', cap: { realm: '筑基' } })
    expect(up).toMatchObject({ effective: h(27), lastActive: h(0) })
    expect(() => workRate(up, h(25))).toThrow()
    expect(nextThreshold(up, h(30))).toEqual(h(36))
    expect(until(up, 38).effective).toEqual(h(34))
    const wheel = record(initialAttention(), { kind: 'cap', cap: { realm: '炼气', wheel: true } })
    const off = record(until(wheel, 30), { kind: 'cap', cap: { realm: '炼气' } })
    expect(until(off, 32).effective).toEqual(h(31))
  })

  it('1ms 切片不丢 1/2 和 1/4ms，重载不拆段', () => {
    const half = until(initialAttention(), 24, 1n)
    expect(half).toMatchObject({ effective: h(24), quarterRemainder: '2' })
    const visit = record(reload(half), { kind: 'active', reason: 'progress' })
    const joined = until(visit, 48, 2n)
    expect(joined).toMatchObject({ effective: h(48, 1n), quarterRemainder: '0' })
    validateAttention(joined)
    const quarter = until(reload(half), 72, 1n)
    expect(quarter).toMatchObject({ effective: h(48), quarterRemainder: '1' })
    const done = until(reload(quarter), 72, 4n)
    expect(done).toEqual(until(initialAttention(), 72, 4n))
    expect(done).toMatchObject({ effective: h(48, 1n), quarterRemainder: '0' })
    validateAttention(done)
  })

  it('三小时超时跨回访与升境再接一小时，分存来源不发实物', () => {
    const first = until(initialAttention(), 27)
    const visit = record(reload(first), { kind: 'active', reason: 'inspect' })
    const second = until(record(visit, { kind: 'cap', cap: { realm: '筑基' } }), 64)
    expect(first.overtimeRemainder).toEqual(h(3))
    expect(second.overtime).toEqual([
      { from: h(24), to: h(27), lastActive: h(0), cap: { realm: '炼气' }, rate: 2, carryIn: h(0) },
      { from: h(63), to: h(64), lastActive: h(27), cap: { realm: '筑基' }, rate: 2, carryIn: h(3) },
    ])
    expect(second.overtimeRemainder).toEqual(h(0))
    validateAttention(reload(second))
  })

  it('拒绝倒退、重叠、越过结算游标的操作与损坏的恢复值', () => {
    const s = until(initialAttention(), 25, 1n)
    expect(() => until(s, 24)).toThrow()
    expect(() => accrue(s, h(0), h(25))).toThrow()
    expect(() => applyParticipation(s, h(26), { kind: 'active', reason: 'accepted' })).toThrow()
    for (const delta of [
      { limit: h(25) }, { quarterRemainder: '4' }, { quarterRemainder: '0' }, { overtimeRemainder: h(1) },
      { overtime: [] }, { overtime: [{ ...s.overtime[0], carryIn: h(2) }] },
    ]) expect(() => validateAttention({ ...s, ...delta })).toThrow()
    validateAttention(s)
  })
})
