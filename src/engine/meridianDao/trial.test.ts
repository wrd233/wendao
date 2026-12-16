import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/meridianDao/trials'
import { FORCE, LATE_FORCE, STRATEGIES } from './strategies'
import { sweepTrial } from './sweep'
import {
  advanceTrial, createTrial, flowTrial, readTurn, replayTrial, trialProgress, TRIALS, GATES, VERBS,
  type TrialId, type TrialMove,
} from './trial'

const quiet: TrialMove = { gate: 'mind', verb: 'rest' }
const idle: TrialMove = { gate: 'main', verb: 'rest' }

function play(id: TrialId, count: number) {
  const state = replayTrial(id, STRATEGIES[id].slice(0, count))
  if (!state) throw new Error('行气谱不可复走：' + id + '，第' + count + '步')
  return state
}

describe('六试 · 每一息由真实气路和当时余量推进', () => {
  const finish = [
    [1, 'guard', 6, 0], [2, 'cycle', 6, 0], [3, 'guard', 4, 0],
    [4, 'teach', 10, 6], [5, 'heal', 10, 3], [6, 'thunder', 3, 1],
  ] as const
  it.each(finish)('第 %i 试：逐息断页复走，与一气呵成相同', (id, route, mind, body) => {
    const trial = TRIALS[id - 1]
    expect(SCENES[id].turns).toHaveLength(trial.days)
    let s = createTrial(id)
    for (const move of STRATEGIES[id]) {
      const before = structuredClone(s)
      const forecast = advanceTrial(s, move)
      expect(s).toEqual(before)
      const recorded = JSON.parse(JSON.stringify([...s.history, move]))
      expect(replayTrial(id, recorded)).toEqual(forecast)
      expect([s.last, trialProgress(s), readTurn(s).text, readTurn(s).hint].join()).not.toMatch(/[a-z]/i)
      s = advanceTrial(s, move)
    }
    expect(s).toMatchObject({ status: 'won', mind, body, proof: { id, days: trial.days, route, rerouteDay: 1 } })
    expect(advanceTrial(s, quiet)).toBe(s)
    expect(replayTrial(id, [...s.history, quiet])).toBeNull()
  })

  it('气止于断端；预览不会改写下一次走向，也不持有玩家传入的动作', () => {
    const s = createTrial(3)
    const forecast = flowTrial(s, idle)
    expect(forecast).toMatchObject({ path: ['source', 'main'], blocked: 'main', amount: 0 })
    readTurn(s).blocked.length = 0
    forecast.path.push('mind')
    expect(flowTrial(s, idle).path).toEqual(['source', 'main'])
    const move = { ...quiet }
    const moved = advanceTrial(s, move)
    move.gate = 'main'
    expect(moved.history).toEqual([quiet])
    expect(s.history).toEqual([])
  })

  it('寒潭三股可保一身两识；原样带回洞府，只到一股，冲关后才复明', () => {
    const cold = flowTrial(createTrial(1), quiet)
    const warm = flowTrial(createTrial(2), quiet)
    expect(cold).toMatchObject({ inhale: 3, spent: 3, mindSupply: 2 })
    expect(warm).toMatchObject({ inhale: 3, spent: 2, mindSupply: 1 })
    expect(replayTrial(2, [quiet, quiet])).toMatchObject({ status: 'lost', proof: null, opening: 0 })
    expect(play(2, 2).opening).toBe(3)
    expect(flowTrial(play(2, 2), quiet).mindSupply).toBe(2)
  })

  it('舍枝要真绕开伤处，不能把伤口当作气路', () => {
    const press = play(1, 1)
    expect(readTurn(press).wound).toBe('left')
    const wrong: TrialMove = { gate: 'mind', verb: 'seal' }
    expect(flowTrial(press, wrong)).toMatchObject({ blocked: 'left', sealed: false })
    expect(advanceTrial(press, wrong).status).toBe('lost')
    expect(flowTrial(press, STRATEGIES[1][1])).toMatchObject({ bodySupply: 4, sealed: true })
  })

  it('旧衣只放先前所存；第七日气血可寂，守神与救援分记', () => {
    const seven = Array.from({ length: 7 }, (_, i) => play(3, i + 1))
    expect(seven.map(s => s.warmth)).toEqual([1, 1, 2, 2, 1, 0, 0])
    expect(seven.map(s => s.mind)).toEqual([9, 10, 10, 6, 7, 8, 4])
    expect(seven[5]).toMatchObject({ proof: null, body: 0, status: 'playing' })
    expect(seven[6].proof?.note).toContain('清醒七日，第八日同门来迎')
    expect(seven[6].proof?.note).not.toContain('失败')
    const late = [idle, ...STRATEGIES[3].slice(1, 5), { gate: 'mind', verb: 'borrow' }, quiet]
    expect(replayTrial(3, late)?.proof).toMatchObject({ rerouteDay: 2, route: 'guard' })
  })

  it('三日燃血自出；晚两日可借寒养识，以三分血补两股气', () => {
    expect(replayTrial(3, FORCE)).toMatchObject({
      body: 0, opening: 6, mind: 2, proof: { days: 3, route: 'force' },
    })
    const fifth = replayTrial(3, LATE_FORCE.slice(0, 4))!
    expect(fifth).toMatchObject({ day: 5, opening: 3, body: 3, mind: 6 })
    expect(flowTrial(fifth, LATE_FORCE[4])).toMatchObject({ strain: 3, blood: 2, amount: 3 })
    expect(replayTrial(3, LATE_FORCE)?.proof).toMatchObject({ days: 5, route: 'force' })
    expect(replayTrial(3, LATE_FORCE)?.proof?.note).not.toMatch(/来迎|七日/)
    expect(replayTrial(3, [...FORCE, quiet])).toBeNull()
    expect(flowTrial(play(3, 6), FORCE[0])).toMatchObject({ strain: 0, blood: 0, blocked: 'main' })
  })

  it('只改首息，已用掉的温痕不复生；末日心神耗尽，不得补记守神', () => {
    const spent = [FORCE[0], ...STRATEGIES[3].slice(1)]
    expect(replayTrial(3, spent)).toMatchObject({ day: 7, status: 'lost', mind: 0, opening: 3, proof: null })
  })

  it('渡徒真分六股中的三股，抵去一股；若不撤手，虽醒不证自持', () => {
    const give = STRATEGIES[4][0]
    expect(flowTrial(createTrial(4), give)).toMatchObject({
      inhale: 6, spent: 6, amount: 3, studentSupply: 2, mindSupply: 2,
    })
    expect(flowTrial(createTrial(4), { ...give, verb: 'rest' })).toMatchObject({ studentSupply: 1, mindSupply: 0 })
    const ready = play(4, 3)
    expect(ready).toMatchObject({ taught: 2, independent: 0 })
    expect(advanceTrial(ready, give)).toMatchObject({ status: 'lost', proof: null, independent: 0 })
    expect(flowTrial(ready, quiet).studentSupply).toBe(0)
    expect(play(4, 4).independent).toBe(1)
    expect(play(4, 5)).toMatchObject({ independent: 2, pupil: 5 })
  })

  it('春接暗河，夏借暖泉；人去后先存一股，再续两枝', () => {
    expect(play(5, 2)).toMatchObject({ river: true, spring: true })
    expect(play(5, 4)).toMatchObject({ damage: 2, healed: 0, poolStore: 1 })
    expect(play(5, 5)).toMatchObject({ damage: 1, healed: 1, poolStore: 0 })
    expect(play(5, 6)).toMatchObject({ damage: 0, healed: 2, poolStore: 0 })
    expect(replayTrial(5, [STRATEGIES[5][0], quiet])).toMatchObject({ spring: false, status: 'lost' })
    // 远游途中改行常法，不会给已经离开的寒潭另添一股。
    expect(replayTrial(5, [...STRATEGIES[5].slice(0, 3), idle, idle, idle])).toMatchObject({ healed: 2, status: 'won' })
  })

  it('雷来时硬捱尚醒却无亲证；既已接续两处，最后也要形神分行', () => {
    const impact = play(6, 2)
    expect(advanceTrial(impact, quiet)).toMatchObject({ status: 'lost', mind: 7, rebuilt: 0, proof: null })
    expect(readTurn(impact).blocked).toEqual(['main'])
    expect(readTurn(play(6, 4)).blocked).toEqual(['lung'])
    const end = play(6, 5)
    expect(end.rebuilt).toBe(2)
    expect(advanceTrial(end, idle)).toMatchObject({ status: 'lost', mind: 2, proof: null })
    expect(advanceTrial(end, quiet).proof?.route).toBe('thunder')
  })

  it('伴生记录只收已知动作，拒绝越幕渡徒、稀疏序列、夹带结局与终局后续写', () => {
    for (const history of [null, 'rest', {}, Array(2), [null], [{ gate: 'left', verb: 'rest' }],
      [{ ...quiet, proof: true }], [{ gate: 'student', verb: 'seal' }], [{ ...quiet, verb: 'leave' }],
      [idle, idle, quiet], [Object.create(quiet)]]) {
      expect(replayTrial(1, history)).toBeNull()
    }
    expect(replayTrial(1, [idle, idle])).toMatchObject({ status: 'lost', proof: null })
  })
})

describe('逐层穷举，不把固定谱例当成整座试炼', () => {
  it.each(TRIALS)('$title：固定任一闸后即使换遍四法也不能通关', ({ id, days }) => {
    const keys = GATES.length - Number(id !== 4)
    const report = sweepTrial(id)
    expect(report.staticPaths).toEqual(keys * VERBS.length ** days)
    expect(report.staticWins).toBe(0)
    expect(report.paddedInputs).toBe((keys * VERBS.length) ** days)
    expect(report.completed).toEqual([
      { 'guard:4': 22 }, { 'cycle:4': 16 }, { 'force:3': 1, 'force:5': 1, 'guard:7': 3885 },
      { 'teach:5': 8244 }, { 'heal:6': 52032 }, { 'thunder:6': 7 },
    ][id - 1])
  })
})
