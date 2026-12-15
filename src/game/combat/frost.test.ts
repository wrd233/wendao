/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import eventCsv from '../../../docs/specs/current-design/model/results/frost-events.csv?raw'
import stressCsv from '../../../docs/specs/current-design/model/results/frost-stress.csv?raw'
import { FROST_HZ, FrostBattle, frostPhase, frostSignal, simulateFrost } from './index'
import type { FrostOptions, FrostReport } from './index'

// Test-only, read-only oracles. No data from these rows supplies moves, ticks or damage.
const scenarios: Record<string, FrostOptions> = {
  原局: {}, 单改迟归: { style: '迟归' },
  只留一招: { holdBeat: 34 }, 护持: { wardPercent: 27 },
  失时: { holdBeat: 33 }, 早消散: { wardPercent: 3 },
  真修为: { attack: 850, body: 850 }, 重访: { attack: 22500, body: 22500 },
}
const [header, ...records] = eventCsv.trim().split(/\r?\n/)
const rows = records.map(line => line.split(','))

describe('玄冰寒潭 · 对照独立逐击记录', () => {
  it('不遗漏、合并或重排样本', () => {
    expect(header).toBe('案,秒,动,所遇,量,王余,身余,护余,削定,空门至')
    expect(rows).toHaveLength(149)
    expect(Object.keys(scenarios).flatMap(name => rows.filter(x => x[0] === name))).toEqual(rows)
  })

  for (const [name, options] of Object.entries(scenarios)) {
    it(name + ' · 十列逐行相等，逐击与逐刻等于快进', () => {
      const reference = rows.filter(x => x[0] === name)
      const report = simulateFrost(options)
      expect(report.events).toHaveLength(reference.length)
      const replay = new FrostBattle(options)
      for (const [i, event] of report.events.entries()) {
        const [id, t, m, c, amount, foe, self, ward, poise, weak] = reference[i]
        expect(reference[i]).toHaveLength(10)
        expect([name, event], name + ' 第 ' + (i + 1) + ' 行').toEqual([id, {
          tick: Math.round(+t * 120), seconds: +t, move: m, contact: c, amount: +amount,
          foeHp: +foe, selfHp: +self, ward: +ward, poise: +poise, weakUntil: weak ? +weak : null,
        }])
        expect(replay.stepHit().events).toEqual(report.events.slice(0, i + 1))
      }
      const realtime = new FrostBattle(options)
      let frame = realtime.view()
      while (frame.outcome === '进行中' && frame.tick <= 14400) frame = realtime.advanceTicks()
      expect(frame).toEqual(report)
      expect(replay.view()).toEqual(report)
      expect(replay.finish()).toEqual(report)
      expect(replay.stepHit()).toEqual(report)
      expect(report.rewards).toEqual([])
    })
  }

  it('同敌、同身，只改剑式；七回五冰变为六回四隙', () => {
    const first = simulateFrost()
    const late = simulateFrost({ style: '迟归' })
    expect({ ...first.options, style: '迟归' }).toEqual(late.options)
    expect(first).toMatchObject({ outcome: '败', seconds: 14.4, foeHp: 163.2, selfHp: 0 })
    expect(first.events).toHaveLength(24)
    const returns = (r: FrostReport) => r.events.filter(x => x.move === '回')
    expect(returns(first).map(x => x.contact).join('')).toBe('冰冰常冰冰常冰')
    expect(returns(late).map(x => x.contact).join('')).toBe('露露常露露常')
    expect(late).toMatchObject({ outcome: '胜', seconds: 11.6, foeHp: 0, selfHp: 1200 })
    expect(late.events).toHaveLength(18)
    expect(late.events[1]).toMatchObject({ seconds: 1.6, move: '回', contact: '露', amount: 823.68 })
  })
})

describe('120 Hz 判定边界', () => {
  it('合甲与内裂各提前 72 刻示意，前兆不是提前结算', () => {
    for (const start of [72, 312, 792, 1032]) {
      expect([-72, -1, 0, 23, 24, 95, 96, 155, 156].map(dt => frostSignal(start + dt))).toEqual(
        ['冰纹将合', '冰纹将合', '玄冰合甲', '玄冰合甲', '冰心渐裂', '冰心渐裂', '冰散露白', '冰散露白', '常势'],
      )
    }
  })

  it('半开区间精确到刻，跨轮重来', () => {
    expect(FROST_HZ).toBe(120)
    for (const start of [72, 312, 792, 1032]) {
      expect([-1, 0, 95, 96, 155, 156].map(dt => frostPhase(start + dt))).toEqual(
        ['常', '冰', '冰', '露', '露', '常'],
      )
    }
    const b = new FrostBattle()
    expect(b.advanceTicks(35)).toMatchObject({ tick: 35, events: [] })
    expect(b.advanceTicks().events[0].tick).toBe(36)
  })

  it('同刻先回再神；停在同刻中间不会提前扣空、复充或重击', () => {
    const b = new FrostBattle()
    const first = b.stepHit(5)
    expect(first).toMatchObject({ tick: 348, energy: 100, foeHp: 5239.68 })
    expect(first.events.at(-1)?.move).toBe('回')
    expect(b.stepHit(0)).toEqual(first)
    expect(b.advanceTicks(0)).toEqual(first)
    const second = b.stepHit()
    expect(second).toMatchObject({ tick: 348, energy: 0, foeHp: 4951.68 })
    expect(second.events.at(-1)?.move).toBe('神')
    expect(first.events).toHaveLength(5)
    expect(second).toEqual(new FrostBattle().advanceTicks(348))
    expect(Object.isFrozen(first.events) && Object.isFrozen(first.events[0])).toBe(true)
    expect(b.advanceTicks().energy).toBe(1 / 12)
    expect(b.finish()).toEqual(simulateFrost())
  })

  it('王归零后不补同刻来势，非致命时仍有后段', () => {
    // 速度 96 令第三段在 2.4 s 判定。4030×(1.2 + 0.8×0.24) 未击杀，下一段击杀。
    const result = simulateFrost({ attack: 4030, speed: 96 })
    expect(result.events.map(e => e.move)).toEqual(['去', '回', '去'])
    expect(result).toMatchObject({ seconds: 2.4, outcome: '胜', selfHp: 4800 })
    const live = new FrostBattle({ speed: 96 }).advanceTicks(288)
    expect(live.events.slice(-2).map(e => e.move)).toEqual(['去', '来'])
    expect(live.selfHp).toBe(4080)
  })

  it('实算非样本攻击，蓄满不得偷跑，留一拍改变神通所遇', () => {
    const altered = simulateFrost({ attack: 493, body: 501, style: '迟归', holdBeat: 20 })
    expect(altered.events[1].amount).toBe(845.988)
    expect(altered.events.find(x => x.move === '神')?.seconds).toBe(2.9)
    const fire = (holdBeat: number) => simulateFrost({ holdBeat }).events.find(x => x.move === '神')
    expect(fire(33)).toMatchObject({ seconds: 3.3, contact: '冰', amount: 288 })
    expect(fire(34)).toMatchObject({ seconds: 3.4, contact: '露', amount: 1584 })
  })

  it('破定从下一击生效，空门期不再削定，期满立即恢复', () => {
    const events = simulateFrost({ attack: 100, body: 3000 }).events
    expect(events.find(x => x.seconds === 14.9)).toMatchObject({ amount: 19.2, poise: 0, weakUntil: 17.9 })
    expect(events.find(x => x.seconds === 16.3)).toMatchObject({ amount: 150, poise: 0, weakUntil: 17.9 })
    expect(events.find(x => x.seconds === 16.4)).toMatchObject({ amount: 540 })
    expect(events.find(x => x.seconds === 18.3)).toMatchObject({ amount: 120, poise: 1, weakUntil: null })
  })

  it('120 秒僵持可原状续战一次，不能补点、领赏或无限续战', () => {
    const b = new FrostBattle({ attack: 1, body: 100000 })
    expect(() => b.continueBattle()).toThrow()
    const pause = b.finish()
    expect(pause).toMatchObject({ tick: 14400, outcome: '僵持', canContinue: true, rewards: [] })
    expect(b.continueBattle()).toEqual({ ...pause, outcome: '进行中', canContinue: false })
    const end = b.finish()
    expect(end).toMatchObject({ tick: 28800, outcome: '僵持', canContinue: false, rewards: [] })
    expect(end.events.slice(0, pause.events.length)).toEqual(pause.events)
    expect(end.selfHp).toBeLessThan(pause.selfHp)
    expect(() => b.continueBattle()).toThrow()
  })

  it('拒绝无效变体及非法步数，拒绝时游标未推进', () => {
    for (const options of [{ speed: 0 }, { attack: Infinity }, { body: 2 ** 53 }, { holdBeat: -1 },
      { wardPercent: 61 }, { style: '错招' as const }]) {
      expect(() => simulateFrost(options as FrostOptions)).toThrow(RangeError)
    }
    const battle = new FrostBattle()
    expect(() => battle.stepHit(0.5)).toThrow(RangeError)
    expect(() => battle.advanceTicks(-1)).toThrow(RangeError)
    expect(battle.view()).toEqual(new FrostBattle().view())
  })
})

it('独立 126 组敏感性样本：冰透、兵速、敌血、所受、首招', () => {
  const dimensions = {
    冰透: 'icePercent', 兵速: 'speed', 敌血: 'foeHpPercent', 所受: 'incomingPercent', 首招: 'holdBeat',
  } as const
  const styles: Record<string, FrostOptions> = {
    原: {}, 迟: { style: '迟归' }, 留: { holdBeat: 34 }, 护: { wardPercent: 27 },
  }
  const samples = stressCsv.trim().split(/\r?\n/).slice(1)
  expect(samples).toHaveLength(126)
  for (const line of samples) {
    const [axis, value, name, , , , , , , , , result, t, selfHp, foeHp, , returns, ice, open, cast, broken] = line.split(',')
    const key = dimensions[axis as keyof typeof dimensions]
    expect(key && styles[name]).toBeDefined()
    const run = simulateFrost({ ...styles[name], [key]: +value })
    const sword = run.events.filter(e => e.move === '回')
    expect([
      run.outcome, run.seconds, run.selfHp, run.foeHp, sword.length, sword.filter(e => e.contact === '冰').length,
      sword.filter(e => e.contact === '露').length, run.events.filter(e => e.move === '神').length,
      new Set(run.events.map(e => e.weakUntil).filter(x => x !== null)).size,
    ], [axis, value, name].join('/')).toEqual([result, +t, +selfHp, +foeHp, +returns, +ice, +open, +cast, +broken])
  }
})

describe('同一战种的输入与冻结断点', () => {
  it('同一构筑逐拍、混合步进、停在同刻两击之间再续、快进均逐字节一致', () => {
    for (const opts of Object.values(scenarios)) {
      const input = { ...opts, seed: '100000000000000000001' }
      const fast = simulateFrost(input)
      const bytes = JSON.stringify(fast)
      expect(fast.options.seed).toBe(input.seed)
      const beat = new FrostBattle(input)
      while (beat.view().outcome === '进行中') beat.advanceTicks(FROST_HZ / 10)
      expect(JSON.stringify(beat.view())).toBe(bytes)
      const mixed = new FrostBattle(input)
      mixed.advanceTicks(7)
      const frozen = mixed.stepHit(5)
      expect(mixed.advanceTicks(0)).toEqual(frozen)
      expect(mixed.stepHit(0)).toEqual(frozen)
      mixed.advanceTicks(11)
      mixed.stepHit()
      expect(JSON.stringify(mixed.finish())).toBe(bytes)
      // This encounter uses no rolls: a different seed changes identity, not damage.
      expect(simulateFrost({ ...opts, seed: '2' }).events).toEqual(fast.events)
    }
    for (const seed of ['1.5', '-5', '', '01', ' 1']) {
      expect(() => simulateFrost({ seed })).toThrow('seed')
    }
  })

  it('照水只留一招：3.3 秒与 3.4 秒由同一前缀分歧，足以逆转胜负', () => {
    const early = simulateFrost({ holdBeat: 33 })
    const waited = simulateFrost({ holdBeat: 34 })
    expect({ ...early.options, holdBeat: 34 }).toEqual(waited.options)
    expect(early.events.slice(0, 5)).toEqual(waited.events.slice(0, 5))
    expect(early.events[5]).toMatchObject({ tick: 396, move: '神', contact: '冰', amount: 288 })
    expect(waited.events[5]).toMatchObject({ tick: 408, move: '神', contact: '露', amount: 1584 })
    expect(early).toMatchObject({ outcome: '败', tick: 1728, selfHp: 0, foeHp: 163.2 })
    expect(waited).toMatchObject({ outcome: '胜', tick: 1476, selfHp: 1200, foeHp: 0 })
  })
})
