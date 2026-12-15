import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import { ms } from '../../game/contracts'
import { growthView } from '../../game/cultivation'
import { cancelMigration, previewMigration } from '../../game/migration'
import { benchmarkRoad, confirmRebirth, previewRebirth } from '../../game/rebirth'
import { validateAttention } from '../../game/time'
import { actActivities } from './activities'
import { advanceGrand, attendGrand, createClock, nextBoundary, participate, settleClock } from './clock'
import { actField, asEveningField, fieldView } from './clockField'
import type { Grand } from './grand'
import { initialGrand, inspectGrand } from './grandCore'
import { confirmed, legacySample, migrationTime } from './grandMigration'
import { actPersonal } from './personal'
import { actVoyage } from './voyage'

const h = 3_600_000
const origin = 1_797_000_000_000
function reload<T>(value: T): T {
  const detached = structuredClone(value)
  // These clock projections must also remain JSON round-trip compatible.
  const wire = new TextEncoder().encode(JSON.stringify(detached))
  const recovered: T = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(wire))
  expect(recovered).toEqual(detached)
  return recovered
}
const initial = (mode: 'fresh' | 'lujin' = 'lujin') => inspectGrand(initialGrand(mode, origin))!
const wait = (g: Grand, ms: number) => advanceGrand(g, g.wall, ms)
const seed = (g = initial()) => attendGrand(actField(g, { kind: 'field', mode: 'plant' }, 'op:种'))
const water = (g: Grand, mode: 'warm' | 'stone') =>
  attendGrand(actActivities(g, { kind: 'activities', action: 'water:' + mode }, `op:分水-${mode}`))
const check = (g: Grand) => {
  const book = g.personal.self.growth.book
  expect(auditHistory(book.world, book.history).ok).toBe(true)
  expect(reconcile(book).ok).toBe(true)
  validateAttention(g.clock.attention)
}

describe('G17 · 真实墙钟与受控推进共用 G03', () => {
  it('回拨不倒退，追平不重结，受控时长不预支真实墙钟', () => {
    const a = settleClock(createClock(origin), origin + 10_000, 8 * h)
    expect(a.toMs).toBe(8 * h + 10_000)
    const back = settleClock(reload(a.clock), origin)
    expect(back.elapsedMs).toBe(0)
    expect(back.summary).toContain('回拨')
    const caught = settleClock(back.clock, origin + 10_000)
    expect(caught).toMatchObject({ elapsedMs: 0, clock: { wall: { notice: null } } })
    expect(settleClock(caught.clock, origin + 10_009).elapsedMs).toBe(9)
    expect(() => settleClock(a.clock, -1)).toThrow()
    expect(() => settleClock(a.clock, origin, 1.5)).toThrow()
    expect(() => settleClock({ ...a.clock, controlledMs: 1 }, origin)).toThrow('时点')
    expect(() => settleClock(a.clock, origin, Number.MAX_SAFE_INTEGER)).toThrow('安全整数')
  })

  it('刷新、调测不续满效，实际参与只影响此后；恢复保留四分之一毫秒', () => {
    const first = settleClock(createClock(origin), origin, 24 * h + 1)
    expect(first.clock.attention.quarterRemainder).toBe('2')
    const later = settleClock(reload(first.clock), origin + 48 * h - 1)
    expect(later.clock.attention.effective).toEqual(ms(BigInt(48 * h)))
    const fresh = participate(later.clock, { realm: '炼气' }, true)
    expect(settleClock(fresh, origin + 48 * h - 1, h).effectiveMs).toBe(h)
    const week = settleClock(reload(later.clock), origin + 48 * h - 1, 96 * h)
    expect(week.clock.attention.effective).toEqual(ms(BigInt(72 * h)))
    expect(settleClock(week.clock, origin + 300 * h).effectiveMs).toBe(0)
    validateAttention(week.clock.attention)
  })

  it('不以晋阶重新起算 P，扩时与过往折减均保留', () => {
    const old = settleClock(createClock(origin), origin, 30 * h).clock
    const promoted = participate(old, { realm: '筑基' }, false)
    const after = settleClock(promoted, origin, 12 * h)
    expect(after.clock.attention.lastActive).toEqual(ms(0n))
    expect(after.effectiveMs).toBe(9 * h)
    expect(after.clock.attention.effective).toEqual(ms(BigInt(36 * h)))
  })

  it('整段与逐段熟路过境都只按到达后的 P 计时，不重给首窗', () => {
    const g = initial()
    const old = g.personal.self
    const turn = previewRebirth(old, { startEarly: true })
    const self = confirmRebirth(old, turn)
    const game = attendGrand({ ...g, personal: { ...g.personal, self: {
      ...self, growth: { ...self.growth, outlet: '淬体' },
    } } })
    const full = wait(game, 80 * h)
    const crossing = benchmarkRoad(5, 1).steps.find(step => step.to.r === 2)!.elapsedMs
    const parts = wait(reload(wait(game, crossing)), 80 * h - crossing)
    expect(full.personal.self.road?.status).toBe('recovered')
    expect(full.clock.attention).toEqual(parts.clock.attention)
    expect(full.clock.attention.effective).toEqual(ms(BigInt(76 * h)))
    expect(full.clock.attention.lastActive).toEqual(ms(0n))
    expect(full.personal.self.growth.qi).toBe(parts.personal.self.growth.qi)
    expect(full.personal.self.growth.attention.effective).toEqual(parts.personal.self.growth.attention.effective)
  })

  it('多年无参与也不越过本人关、开新田或自行兵解', () => {
    const g = initial('fresh')
    expect(() => seed(g)).toThrow('筑基')
    const away = advanceGrand(g, origin + 365 * 24 * h)
    expect(away.personal.self).toMatchObject({ life: 1, growth: { r: 1, opened: [] } })
    expect(away.personal.trial).toBeNull()
    expect(away.clock.attention.effective.value).toBe(String(72 * h))
    expect(away.field).toEqual(g.field)
    check(away)
  })

  it('挂起不替人落雷；暂停前已投的炉按约完成，田继续收草但不开新批', async () => {
    const preview = await previewMigration(legacySample('summit'), migrationTime)
    try {
      let g = seed(inspectGrand(initialGrand('legacy', origin, confirmed(preview)))!)
      g = wait(g, nextBoundary(g))
      for (let i = 0; !g.field.pending && i < 3; i++) g = wait(g, nextBoundary(g))
      expect(g.field.pending).not.toBeNull()
      for (const action of ['合证', '引劫', '挂起']) {
        g = attendGrand(actPersonal(g, '天门:' + action, `op:九霄-${action}`))
      }
      const last = g.personal
      const resumed = advanceGrand(reload(g), origin + 600_000)
      expect(resumed.personal.trial).toEqual(last.trial)
      expect(resumed.personal.self.growth.mind).toBe(last.self.growth.mind)
      expect(resumed.personal.epoch).toBe(last.epoch)
      expect(resumed.field.completed).toBe(g.field.completed + 1)
      expect(resumed.field.harvested).toBeGreaterThan(g.field.harvested)
      expect(resumed.field.pending).toBeNull()
      expect(fieldView(resumed).nextMs).toBeGreaterThan(1000)
      check(resumed)
    } finally { cancelMigration(preview) }
  })
})

describe('G17 · G07 真方、G13 水路、G04 入账', () => {
  it('离线、调测、切段恢复同账，400/490/580/980 秒无越界重发', () => {
    const start = seed()
    expect(asEveningField(start).targets).toEqual({ next: ms(200000n), firstPill: ms(580000n) })
    const at400 = wait(start, 400_000)
    expect(fieldView(at400)).toMatchObject({ herbs: 0, inProcess: 2, pills: 0, remainingMs: 180_000 })
    const at490 = advanceGrand(reload(at400), origin + 90_000)
    expect(fieldView(at490).remainingMs).toBe(90_000)
    const at580 = wait(reload(at490), 90_000)
    expect(fieldView(at580)).toMatchObject({ herbs: 0, inProcess: 0, pills: 1 })
    const again = advanceGrand(at580, origin + 90_000)
    expect(again.personal.self.growth.book).toEqual(at580.personal.self.growth.book)
    const split = wait(again, 400_000)
    const full = advanceGrand(start, origin + 980_000)
    const controlled = wait(start, 980_000)
    expect(full.personal).toEqual(controlled.personal)
    expect(full.field).toEqual(controlled.field)
    for (const g of [split, full, controlled]) {
      expect(fieldView(g)).toMatchObject({ pills: 2, herbs: 0, inProcess: 0 })
      expect(g.field.carry).toEqual(full.field.carry)
      check(g)
    }
  })

  it('按期前交付后撤令，已开工则保留原料；恢复续炉只取合法余草', () => {
    const g = seed()
    const stopped = advanceGrand(g, origin, 400_000, 'stop')
    expect(fieldView(stopped)).toMatchObject({ herbs: 2, automatic: false, inProcess: 0 })
    const renewed = advanceGrand(stopped, origin, 1, 'resume')
    expect(fieldView(renewed)).toMatchObject({ remainingMs: 180_000, inProcess: 2 })
    const earlier = wait(g, 400_000)
    const late = actField(earlier, { kind: 'field', mode: 'stop' }, 'op:后撤')
    expect(fieldView(late)).toMatchObject({ herbs: 0, automatic: false, inProcess: 2 })
    expect(fieldView(wait(late, 400_000))).toMatchObject({ pills: 1, herbs: 2, inProcess: 0 })
    const now = actField(stopped, { kind: 'field', mode: 'resume' }, 'op:另签')
    expect(fieldView(wait(now, 999)).inProcess).toBe(0)
    expect(fieldView(wait(now, 1000)).inProcess).toBe(2)
  })

  it('温炉 520 秒、凝石 580 秒互斥，水路改变不重定已开炉的到期承诺', () => {
    const start = seed()
    const warm = water(start, 'warm')
    expect(fieldView(warm).firstPillMs).toBe(520_000)
    expect(fieldView(wait(warm, 519_999)).remainingMs).toBe(1)
    expect(fieldView(wait(warm, 520_000)).pills).toBe(1)
    const original = water(wait(start, 400_000), 'warm')
    expect(fieldView(wait(original, 120_000)).remainingMs).toBe(60_000)
    const stones = water(start, 'stone')
    const elapsed = wait(stones, h)
    expect(growthView(elapsed.personal.self.growth).stoneCount).toBe(12)
    expect(growthView(wait(warm, h).personal.self.growth).stoneCount).toBe(0)
    check(elapsed)
  })

  it('调测临界点不越过手炼与凝石交付，归来据实报数', () => {
    const waiting = advanceGrand(seed(), origin, 400_000, 'stop')
    const cooking = attendGrand(actActivities(waiting, { kind: 'activities', action: 'brew:武:80' }, 'op:手炉'))
    expect(nextBoundary(cooking)).toBe(144_000)
    const delivered = wait(cooking, nextBoundary(cooking))
    expect(delivered.summary).toContain('入库聚气丹 1 枚')
    expect(fieldView(delivered).pills).toBe(1)
    const rocks = water(initial(), 'stone')
    expect(nextBoundary(rocks)).toBe(300_000)
    expect(growthView(wait(rocks, nextBoundary(rocks)).personal.self.growth).stoneCount).toBe(1)
    check(delivered)
  })

  it('P 末点新炉按半效开工，次日主动撤令也不偷改这炉的承诺', () => {
    const start = seed()
    const half = wait(start, 72 * h)
    expect(fieldView(half)).toMatchObject({ pills: 647, herbs: 0, remainingMs: 360_000 })
    const signed = attendGrand(actField(half, { kind: 'field', mode: 'stop' }, 'op:撤续约'))
    const last = wait(signed, 359_999)
    expect(fieldView(last)).toMatchObject({ pills: 647, herbs: 1, remainingMs: 1 })
    const done = wait(reload(last), 1)
    expect(fieldView(done)).toMatchObject({ pills: 648, inProcess: 0 })
    check(done)
  })

  it('一次跨年归山，私人工时止于 7P，离线行程按天地钟抵达', () => {
    const departed = actVoyage(seed(), { kind: 'voyage', to: '芦津' }, 'op:过江')
    const away = advanceGrand(departed, origin + 365 * 24 * h)
    const atRest = wait(departed, 7 * 72 * h + 720_000)
    expect(away.summary).toContain('已至芦津')
    expect(away.voyage.body).toMatchObject({ at: '芦津', nowMs: 365 * 24 * h })
    expect(away.field.completed).toBe(atRest.field.completed)
    expect(away.field.harvested).toBe(3 * 72 * 18)
    expect(fieldView(away)).toMatchObject({ herbs: 2, inProcess: 0, nextMs: null })
    expect(away.personal.self.life).toBe(1)
    expect(away.personal.self.growth.book.history.length - departed.personal.self.growth.book.history.length).toBeLessThan(12)
    check(away)
  })
})
