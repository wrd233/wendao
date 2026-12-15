import { describe, expect, it } from 'vitest'
import { micros, ms, pieces, sequence, type Remainder, type Stage } from '../contracts'
import {
  accumulate, advance, begin, nextSecond, quietWorld, resume, trial, untilWhole,
  type Domain, type Scheduled,
} from './index'

const hour = 3_600_000n
const reload = <T>(value: T): T => JSON.parse(JSON.stringify(value))
const empty: Remainder = { unit: 'piece', numerator: '0', denominator: '300000' }

function step(name: string, when: bigint, stage: Stage, order = 0n): Scheduled {
  return { event: `event:${name}`, at: ms(when), stage, sequence: sequence(order), action: name }
}

function start(...events: Scheduled[]) {
  const { anchor, command } = trial()
  return begin({ anchor, command, events, state: { elapsed: ms(0n) } })
}

const probe: Domain<ReturnType<typeof start>['state']> = {
  elapse({ state, through }, to) {
    return { state: { elapsed: ms(BigInt(state.elapsed.value) + BigInt(to.value) - BigInt(through.value)) } }
  },
  react({ state }, event) {
    return { state, detail: {
      kind: event.stage === 6 ? 'checkpoint' : 'control', subject: 'batch:试验',
      where: '合成', condition: '到期', effect: event.action, cost: '无', knownBy: [],
    } }
  },
}

function ready(events: Scheduled[], to: bigint, domain = probe) {
  const result = advance(start(...events), ms(to), domain)
  if (result.kind !== 'ready') throw Error('expected a ready draft')
  return result
}

describe('被动事件去重', () => {
  const load: Scheduled = { ...step('读', 10n, 3), participation: { kind: 'passive', reason: 'load' } }
  const duplicate = 'duplicate event: event:读'

  it.each(['整段', '切段', '序列化恢复'])('%s：后续交付不能再使用已经消费的加载号', path => {
    const domain: typeof probe = {
      ...probe,
      boundary: ({ through }) => BigInt(through.value) < 20n ? step('读', 20n, 1) : null,
    }
    const input = start(load)
    if (path === '整段') {
      expect(() => advance(input, ms(20n), domain)).toThrow(duplicate)
    } else if (path === '切段') {
      const first = advance(input, ms(10n), domain)
      if (first.kind !== 'ready') throw Error('expected a ready draft')
      expect(() => advance(first.draft, ms(20n), domain)).toThrow(duplicate)
    } else {
      const first = advance(input, ms(20n), domain, 1)
      if (first.kind !== 'paused') throw Error('expected pause after load')
      expect(() => resume(reload(first.checkpoint), domain)).toThrow(duplicate)
    }
  })

  it('刷新后补排的本人令和动态续排也不能复用加载号', () => {
    const { draft, proposal } = ready([load], 10n)
    expect(proposal).toBeNull()
    expect(draft.cursor).toEqual(draft.anchor.cursor)
    const active: Scheduled = { ...step('读', 20n, 3), participation: { kind: 'active', reason: 'inspect' } }
    const saved = reload(draft)
    expect(() => advance({ ...saved, pending: [active] }, ms(20n), probe)).toThrow(duplicate)
    const following: typeof probe = {
      ...probe,
      react(...args) {
        const result = probe.react(...args)
        return args[1].action === '指令' ? { ...result, schedule: [step('读', 20n, 5)] } : result
      },
    }
    const command = step('指令', 20n, 3)
    expect(() => advance({ ...saved, pending: [command] }, ms(20n), following)).toThrow(duplicate)
    // A passive reservation is not a business fact and cannot supply a cause.
    const invalid = { ...command, cause: load.event }
    expect(() => advance({ ...saved, pending: [invalid] }, ms(20n), probe)).toThrow('unknown prior cause')
  })

  it('只保留已出队的被动号；旧快照可继续，静默重建须随领域数据保留去重表', () => {
    const next = { ...load, event: 'event:再读', at: ms(20n) } as const
    const { passiveEventIds, ...legacy } = start(next, load)
    expect(passiveEventIds).toEqual([])
    const first = advance(legacy, ms(10n), probe)
    if (first.kind !== 'ready') throw Error('expected a ready draft')
    const saved = reload(first.draft)
    expect(saved.passiveEventIds).toEqual([load.event])
    expect(saved.pending).toEqual([next])
    const hostIds = [...(saved.passiveEventIds ?? [])]
    const restored = begin({
      anchor: quietWorld(saved), command: saved.command, attention: saved.attention,
      state: saved.state, events: saved.pending, passiveEventIds: hostIds,
    })
    hostIds.length = 0
    const result = advance(restored, ms(20n), probe)
    expect(result).toEqual({ ...ready([load, next], 20n), jumps: 1 })
    expect(result).toMatchObject({ draft: { passiveEventIds: [load.event, next.event] }, proposal: null })
    expect(saved.passiveEventIds).toEqual([load.event])
  })

  it('拒绝损坏的去重表及其与既有业务事实的冲突', () => {
    const saved = ready([step('读', 10n, 1)], 10n).draft
    expect(() => advance({ ...saved, passiveEventIds: [load.event] }, ms(20n), probe)).toThrow(duplicate)
    expect(() => advance({ ...start(), passiveEventIds: [load.event, load.event] }, ms(20n), probe))
      .toThrow(duplicate)
    expect(() => advance({ ...start(), passiveEventIds: ['event:'] }, ms(20n), probe)).toThrow('invalid event ID')
    // @ts-expect-error a corrupt JSON checkpoint must not be treated as an empty history
    expect(() => advance({ ...start(), passiveEventIds: null }, ms(20n), probe)).toThrow('invalid passive event IDs')
  })
})

describe('临界点与阶段', () => {
  it('乱序排入 0–6、序号 9、10 及超安全整数，严格按 G02 位置执行', () => {
    const events = [
      step('大', 10n, 3, 9_007_199_254_740_993n), step('十', 10n, 3, 10n),
      step('小', 10n, 3, 9_007_199_254_740_992n), step('九', 10n, 3, 9n),
      step('存', 10n, 6), step('新', 10n, 5), step('到', 10n, 1),
      step('线', 10n, 0), step('升', 10n, 4), step('界', 10n, 2),
    ]
    const a = ready(events, 10n)
    expect(a.draft.facts.map(f => f.action)).toEqual(['线', '到', '界', '九', '十', '小', '大', '升', '新', '存'])
    expect(ready([...events].reverse(), 10n)).toEqual(a)
    expect(a.jumps).toBe(1)
  })

  it('拒绝重号、撞位、已结时刻、倒退目标、无效预算及伪造的主动参与', () => {
    const due = step('到', 10n, 1)
    expect(() => start(due, step('到', 11n, 2))).toThrow('duplicate event')
    expect(() => start(due, step('另', 10n, 1))).toThrow('conflicting position')
    expect(() => start(step('旧', 0n, 1))).toThrow('already settled endpoint')
    expect(() => start({ ...due, participation: { kind: 'active', reason: 'inspect' } })).toThrow('stage 3')
    expect(() => advance(ready([], 11n).draft, ms(10n), probe)).toThrow('cannot reverse time')
    expect(() => advance(start(), ms(10n), probe, 0)).toThrow('positive jump budget')
    // @ts-expect-error 件数不能代替目标毫秒
    expect(() => advance(start(), pieces(10n), probe)).toThrow('expected Millis')
  })

  it('同刻自动结果只在下一全局整数秒唤醒，切段、刷新和恢复都不提前', () => {
    const sell = step('售', 300_750n, 5)
    const market: typeof probe = {
      ...probe,
      react(view, event, trigger) {
        return {
          ...probe.react(view, event, trigger),
          schedule: event.action === '售' ? [step('购', 300_751n, 5)] : [],
        }
      },
    }
    expect(nextSecond(ms(300_000n))).toEqual(ms(301_000n))
    const early = ready([sell], 300_999n, market)
    expect(early.draft.facts.map(f => f.action)).toEqual(['售'])
    expect(early.next).toEqual(ms(301_000n))
    const woke = advance(reload(early.draft), ms(301_000n), market)
    const direct = ready([sell], 301_000n, market)
    expect(woke).toEqual({ ...direct, jumps: 1 })
    expect(direct.draft.facts[1]).toMatchObject({ at: ms(301_000n), action: '购', cause: sell.event })
  })

  it('阶段 5 引起的跨阶段再调度继承秒线，重载不绕过；独立到货不连坐', () => {
    const events = [step('托卖', 1_500n, 5), step('另有到货', 1_501n, 1)]
    const market: typeof probe = {
      ...probe,
      react(view, event, trigger) {
        const result = probe.react(view, event, trigger)
        switch (event.action) {
          case '托卖': return { ...result, schedule: [step('更新预算', 1_501n, 2)] }
          case '更新预算': return { ...result, schedule: [step('再采购', 1_501n, 5)] }
          case '另有到货': return { ...result, schedule: [step('按原约开工', 1_501n, 5, 1n)] }
          default: return result
        }
      },
    }
    const before = ready(events, 1_999n, market)
    expect(before.draft.facts.map(f => f.action)).toEqual(['托卖', '另有到货', '更新预算', '按原约开工'])
    expect(before.next).toEqual(ms(2_000n))
    const direct = ready(events, 2_000n, market)
    expect(direct.draft.facts.at(-1)).toMatchObject({ action: '再采购', at: ms(2_000n), cause: 'event:更新预算' })
    const first = advance(start(...events), ms(2_000n), market, 1)
    if (first.kind !== 'paused') throw Error('expected pause after sale')
    const second = resume(reload(first.checkpoint), market, 1)
    if (second.kind !== 'paused') throw Error('expected pause after budget update')
    expect(second.next).toEqual(ms(2_000n))
    expect(resume(reload(second.checkpoint), market)).toEqual({ ...direct, jumps: 1 })
  })

  it('初排或读回的显式因果也不得越过秒线', () => {
    const sale = step('新售', 1_500n, 5)
    const early = { ...step('偷跑', 1_501n, 5), cause: sale.event }
    expect(() => ready([sale, early], 2_000n)).toThrow('premature preplanned automatic dispatch')
    const saved = reload(ready([sale], 1_500n).draft)
    expect(() => advance({ ...saved, pending: [early] }, ms(2_000n), probe)).toThrow('premature preplanned')
    expect(advance({ ...saved, pending: [{ ...early, at: ms(2_000n) }] }, ms(2_000n), probe).kind).toBe('ready')
  })

  it('拒绝同阶段零耗自递归、回写过去、预测原地不走和动态碰撞', () => {
    const due = step('到', 10n, 1)
    function cascade(item: Scheduled) {
      return () => ready([due], 20n, {
        ...probe, react: (...args) => ({ ...probe.react(...args), schedule: [item] }),
      })
    }
    expect(cascade(step('再', 10n, 1, 1n))).toThrow('zero-time cycle')
    expect(cascade(step('前', 9n, 2))).toThrow('backdated follow-up')
    expect(cascade(step('到', 11n, 2))).toThrow('duplicate event')
    expect(cascade({ ...step('假', 12n, 3), participation: { kind: 'active', reason: 'accepted' } }))
      .toThrow('cannot synthesize participation')
    expect(() => ready([], 20n, { ...probe, boundary: () => step('停', 0n, 1) })).toThrow('invalid domain boundary')
    expect(() => ready([due], 20n, { ...probe, boundary: () => step('撞', 10n, 1) })).toThrow('conflicting position')
  })

  it('更早耗尽先截段，再按新条件推进，而不是把旧速率套到整个离开', () => {
    const consuming: typeof probe = {
      ...probe,
      boundary: ({ through }) => BigInt(through.value) < 17n ? step('耗尽', 17n, 1) : null,
      elapse(view, to, rate) {
        return BigInt(view.through.value) < 17n ? probe.elapse!(view, to, rate) : { state: view.state }
      },
    }
    const result = ready([step('到期', 50n, 1)], 100n, consuming)
    expect(result.draft.state.elapsed).toEqual(ms(17n))
    expect(result.draft.facts.map(f => f.action)).toEqual(['耗尽', '到期'])
    expect(result.draft.through).toEqual(ms(100n))
    expect(result.jumps).toBe(3)
  })

  it('预排参与与升境只影响下一段；被动加载不产生事实，原约照常兑现', () => {
    const cap: Scheduled = { ...step('升', 30n * hour, 4), participation: { kind: 'cap', cap: { realm: '筑基' } } }
    const load: Scheduled = { ...step('读', 31n * hour, 3), participation: { kind: 'passive', reason: 'load' } }
    const ask: Scheduled = { ...step('查', 38n * hour, 3), participation: { kind: 'active', reason: 'progress' } }
    const delivery = step('已约交付', 39n * hour, 1)
    const a = ready([cap, load, ask, delivery], 40n * hour)
    expect(a.draft).toEqual({ ...ready([cap, ask, delivery], 40n * hour).draft, passiveEventIds: [load.event] })
    expect(a.draft.attention).toMatchObject({ effective: ms(36n * hour), lastActive: ms(38n * hour) })
    expect(a.draft.state.elapsed).toEqual(ms(40n * hour))
    expect(a.draft.facts.map(f => f.action)).toEqual(['升', '查', '已约交付'])
  })

  it('稀疏超长离开：三个工时边界、两次原约、末点共六跳，分块恢复相同', () => {
    const end = 10n ** 18n
    const input = start(step('旧约', 25n * hour, 1), step('静养期交割', end - 1n, 1))
    const full = advance(input, ms(end), probe)
    if (full.kind !== 'ready') throw Error('sparse input should fit')
    expect(full.jumps).toBe(6)
    expect(full.next).toBeNull()
    expect(full.draft.state.elapsed).toEqual(ms(end))
    expect(full.draft.attention.effective).toEqual(ms(72n * hour))
    expect(full.draft.attention.overtime).toHaveLength(3)
    expect(full.draft.cursor.completed?.at).toEqual(ms(end - 1n))
    let chunk = advance(input, ms(end), probe, 2)
    let jumps = chunk.jumps, pauses = 0
    while (chunk.kind === 'paused') {
      expect(chunk).not.toHaveProperty('proposal')
      chunk = resume(reload(chunk.checkpoint), probe, 2)
      jumps += chunk.jumps
      pauses++
    }
    expect([pauses, jumps]).toEqual([2, 6])
    expect(chunk).toEqual({ ...full, jumps: 2 })
  })
})

describe('有理数与批量推进', () => {
  it('每 300 秒一件，三段 100 秒整；故意清掉第一段余量就会少一件', () => {
    const third = (r: Remainder) => accumulate(r, ms(100_000n), pieces(1n), ms(300_000n))
    const first = third(empty)
    expect(first.remainder.numerator).toBe('100000')
    const second = third(reload(first.remainder))
    expect(second.remainder.numerator).toBe('200000')
    expect(third(second.remainder)).toEqual({ whole: pieces(1n), remainder: empty })
    expect(third(third(empty).remainder).whole).toEqual(pieces(0n))
  })

  it('单位、分母和临界上取整：半速、静养、超安全整数微量一次跳完', () => {
    const r = { unit: 'micro', numerator: '1', denominator: '3' } as const
    expect(untilWhole(r, micros(1n), ms(10n), 2)).toEqual(ms(14n))
    expect(untilWhole(r, micros(1n), ms(10n), 0)).toBeNull()
    expect(accumulate(r, ms(13n), micros(1n), ms(10n), 2).whole).toEqual(micros(0n))
    expect(accumulate(r, ms(14n), micros(1n), ms(10n), 2).whole).toEqual(micros(1n))
    expect(accumulate(r, ms(10n ** 25n), micros(4n), ms(10n), 1).whole).toEqual(micros(10n ** 24n))
    expect(accumulate(r, ms(10n ** 25n), micros(1n), ms(10n), 0)).toEqual({ whole: micros(0n), remainder: r })
    expect(() => accumulate(r, ms(1n), pieces(1n), ms(10n))).toThrow('unit mismatch')
    expect(() => untilWhole(r, micros(1n), ms(0n))).toThrow('invalid period')
    expect(() => untilWhole({ ...r, denominator: '0' }, micros(1n), ms(1n))).toThrow('invalid period')
  })
})
