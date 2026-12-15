import { describe, expect, it } from 'vitest'
import { decodeWorld, draw, encodeWorld, ms, pieces, readProposal, sequence, type EventId } from '../contracts'
import { accrue, advance, begin, field, quietWorld, resume, trial, type Domain } from './index'
import { milestones, normalFacts, samples } from './expected'

type Trial = ReturnType<typeof trial>
const reload = <T>(value: T): T => JSON.parse(JSON.stringify(value))

function run(input: Trial, to = 600_000n, domain = field) {
  const result = advance(input, ms(to), domain)
  if (result.kind !== 'ready') throw Error('short trial unexpectedly paused')
  return result
}

describe.each(['整段', '预算暂停后 JSON 恢复', '切段后 JSON 继续'])('试验田被动号：%s', path => {
  function harvest(event: EventId) {
    const at = ms(5_000n), target = ms(150_000n)
    const input: Trial = { ...trial(), pending: [{
      event, at, stage: 3, sequence: sequence(0n), action: '加载',
      participation: { kind: 'passive', reason: 'load' },
    }] }
    if (path === '整段') return advance(input, target, field, 100)
    if (path === '预算暂停后 JSON 恢复') {
      const first = advance(input, target, field, 1)
      if (first.kind !== 'paused') throw Error('expected pause after passive load')
      expect(first.checkpoint.draft.through).toEqual(at)
      return resume(reload(first.checkpoint), field, 1)
    }
    const first = advance(input, at, field, 100)
    if (first.kind !== 'ready') throw Error('expected a settled slice')
    expect(first.proposal).toBeNull()
    return advance(reload(first.draft), target, field, 100)
  }

  it('5 秒加载占用 event:收草1，150 秒收草必须拒绝重号', () => {
    expect(() => harvest('event:收草1')).toThrow(/^duplicate event: event:收草1$/)
  })

  it('event:旁观 不入事实、不抽样、不重置参与，150 秒只收一株', () => {
    const result = harvest('event:旁观')
    if (result.kind !== 'ready') throw Error('expected the first harvest')
    const { state, facts, cursor, attention } = result.draft
    expect(state).toMatchObject({ harvested: pieces(1n), herbs: pieces(1n) })
    expect(facts).toHaveLength(1)
    expect(facts[0]).toMatchObject({ event: 'event:收草1', at: ms(150_000n), stage: 1 })
    expect(cursor.random).toEqual(trial().cursor.random)
    expect(attention.lastActive).toEqual(ms(0n))
  })
})

describe('C1 专用田：同一段，只有一种结果', () => {
  it('五个临界点逐次恢复，交付能追到同刻核炉，原约到时才出丹', () => {
    let draft = trial()
    for (const [t, ...expected] of milestones) {
      const result = run(reload(draft), BigInt(t))
      draft = result.draft
      const { herbs, pills, inProcess, due } = draft.state
      expect([herbs.value, pills.value, inProcess.value, due?.value ?? null, result.next?.value]).toEqual(expected)
    }
    expect(draft.facts.map(f => [f.at.value, f.stage, f.effect, f.cause])).toEqual(normalFacts)
    expect(draft.cursor.random.streams[0].triggered).toEqual(draw(0n))
    expect(draft).toEqual(run(trial()).draft)
  })

  it('仅有 10 石、每炉耗 10：不能占用第二炉材料', () => {
    const { state, facts } = run(trial({ stones: pieces(10n), fee: pieces(10n) })).draft
    expect(state).toMatchObject({
      stones: pieces(0n), herbs: pieces(2n), pills: pieces(1n), inProcess: pieces(0n), due: null, blocked: '缺石',
    })
    expect(facts.filter(f => f.effect === '开炉')).toHaveLength(1)
    expect(facts.at(-1)).toMatchObject({ stage: 5, condition: '缺石', effect: '本次未开炉' })
  })

  it('600 秒本人令在第 5 阶段前；600001 毫秒才撤不追讨已开二炉', () => {
    const onTime = run(trial({ cancelAt: ms(600_000n) })).draft
    expect(onTime.facts.slice(-3).map(f => [f.stage, f.effect])).toEqual([
      [1, '收一株'], [3, '只撤未开批'], [5, '本次未开炉'],
    ])
    expect(onTime.state).toMatchObject({ herbs: pieces(2n), pills: pieces(1n), due: null, blocked: '已撤令' })
    const seen = run(trial({ cancelAt: ms(600_001n) })).draft
    const late = run(reload(seen), 600_001n).draft
    expect(late.state).toMatchObject({
      enabled: false, herbs: pieces(0n), pills: pieces(1n), inProcess: pieces(2n), due: ms(850_000n),
    })
    expect(late.facts.slice(-2).map(f => [f.at.value, f.stage])).toEqual([['600000', 5], ['600001', 3]])
    expect(run(late, 850_000n).draft.state.pills).toEqual(pieces(2n))
  })

  it('旧炉按开工原约结清，P 后新炉降速，7P 后静养不添产也不吞在制', () => {
    const p = 24n * 3_600_000n
    function shifted(from: bigint) {
      const { anchor, command, state, attention } = trial()
      return begin({
        anchor, state, attention: accrue(attention, ms(0n), ms(from)),
        command: { ...command, input: { ...command.input, at: ms(from) } },
      })
    }
    const before = run(shifted(p - 301_000n), p).draft
    expect(before.state.due).toEqual(ms(p + 249_000n))
    const after = run(reload(before), p + 598_000n).draft
    expect(after.state).toMatchObject({ pills: pieces(1n), due: ms(p + 1_098_000n) })
    const rest = 7n * p
    const pending = run(shifted(rest - 1_201_000n), rest).draft
    expect(pending.state.due).toEqual(ms(rest + 999_000n))
    const finished = run(reload(pending), rest + 100_000_000n)
    expect(finished.draft.state).toMatchObject({ harvested: pieces(2n), pills: pieces(1n), due: null })
    expect(finished.next).toBeNull()
  })

  it('300 秒接缝与一秒空段：不多交货、不重抽，已结时点与末事件各自保存', () => {
    const saved = run(trial({ sample: true }), 300_000n).draft
    expect(run(reload(saved), 300_000n)).toMatchObject({ draft: saved, jumps: 0 })
    const later = run(reload(saved), 301_000n).draft
    expect(later).toMatchObject({ through: ms(301_000n), facts: saved.facts, state: saved.state })
    expect(later.cursor.completed).toEqual(saved.cursor.completed)
    expect(later.cursor.random).toEqual(saved.cursor.random)
    expect(later.cursor.carries[0].remainder.numerator).toBe('1000')
  })

  it.each([
    { label: '1 秒', sizes: [1_000n] },
    { label: '100 毫秒', sizes: [100n] },
    { label: '非整秒混合', sizes: [17n, 4_339n, 91_000n, 503n, 1n] },
  ])('$label 对整段：事实、余量、随机、下一事件及全部领域状态一致', ({ sizes }) => {
    const original = trial({ sample: true })
    const expected = run(original)
    let draft = original, count = 0, at = 0n
    while (at < 600_000n) {
      at += sizes[count++ % sizes.length]
      draft = run(draft, at < 600_000n ? at : 600_000n).draft
    }
    expect(draft).toEqual(expected.draft)
    expect(draft.state.samples).toEqual(samples)
    expect(draft.cursor.random.streams[0].triggered).toEqual(draw(4n))
    expect(original).toEqual(trial({ sample: true }))
  })

  it('新加且实际触发另一路，不改变原流的值或位置', () => {
    const { anchor, command, state } = trial({ sample: true })
    const { random } = anchor.cursor
    const extra = { lineage: 'batch:试验田', purpose: '天气', triggered: draw(0n) } as const
    const input = begin({
      command, state, anchor: { ...anchor, cursor: {
        ...anchor.cursor, random: { ...random, streams: [extra, ...random.streams] },
      } },
    })
    const other: Domain<typeof state> = {
      ...field,
      react(view, event, trigger) {
        trigger(extra.lineage, extra.purpose)
        return field.react(view, event, trigger)
      },
    }
    const result = run(input, 600_000n, other).draft
    expect(result.cursor.random.streams.map(s => s.triggered.value)).toEqual(['7', '4'])
    expect(result.state.samples).toEqual(samples)
    expect(run(trial({ sample: true, seed: '18' })).draft.state.samples).not.toEqual(samples)
    expect(() => run(trial(), 600_000n, other)).toThrow('undeclared random stream')
  })

  it('暂停只给恢复点，不产生回执；同一恢复点读两次不会追加第二轮事实', () => {
    const input = trial({ sample: true })
    const paused = advance(input, ms(600_000n), field, 2)
    if (paused.kind !== 'paused') throw Error('expected pause')
    expect(paused).not.toHaveProperty('proposal')
    expect(paused.checkpoint.draft.cursor.completed).toMatchObject({ at: ms(300_000n), stage: 5 })
    expect(paused.checkpoint.draft.pending[0].at).toEqual(ms(550_000n))
    const a = resume(reload(paused.checkpoint), field)
    expect(resume(reload(paused.checkpoint), field)).toEqual(a)
    if (a.kind !== 'ready') throw Error('expected completion')
    expect(a.draft).toEqual(run(input).draft)
    expect(a.draft.anchor.receipts).toEqual([])
    expect(readProposal(reload(a.proposal))).toEqual(a.proposal)
    expect(a.proposal?.kind).toBe('proposal')
    expect(() => quietWorld(a.draft)).toThrow('require G05')
  })

  it('完整静默结果以 G02 世界往返，非零进度与独立领域快照均能接续', () => {
    const result = run(trial(), 100_000n)
    expect(result.proposal).toBeNull()
    const world = quietWorld(result.draft)
    expect(world.cursor.carries[0].remainder).toEqual({ unit: 'piece', numerator: '100000', denominator: '150000' })
    const restored = decodeWorld(encodeWorld(world))
    expect(restored).toEqual(world)
    const { command, attention, pending, state } = result.draft
    const resumed = begin({ anchor: restored, ...reload({ command, attention, events: pending, state }) })
    const { draft, proposal } = run(resumed)
    const direct = run(trial())
    expect(proposal).toEqual(direct.proposal)
    expect(draft).toEqual({ ...direct.draft, anchor: restored })
  })

  it('故意删余量、重塞末点或伪改完成位置，均在继续演算前命中', () => {
    const draft = run(trial(), 300_000n).draft
    const cursor = draft.cursor
    expect(() => run({ ...draft, cursor: { ...cursor, carries: [] } })).toThrow('missing or retyped carry: batch:试验田')
    const last = draft.facts.at(-1)
    if (!last) throw Error('expected endpoint')
    const again = { ...last, cause: undefined }
    expect(() => run({ ...draft, pending: [again] })).toThrow('duplicate event: event:核炉2')
    expect(() => run({ ...draft, pending: [{ ...again, event: 'event:另名' }] })).toThrow('already settled endpoint')
    expect(() => run({ ...draft, cursor: { ...cursor, completed: null } })).toThrow('wrong completed position')
    expect(run(draft).draft).toEqual(run(trial()).draft)
  })
})
