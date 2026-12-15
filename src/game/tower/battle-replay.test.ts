/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import crowds from '../../../docs/specs/current-design/model/results/crowd.csv?raw'
import guards from '../../../docs/specs/current-design/model/results/guards.csv?raw'
import frost from '../../../docs/specs/current-design/model/results/frost.csv?raw'
import frostEvents from '../../../docs/specs/current-design/model/results/frost-events.csv?raw'
import {
  BATTLE_FORMS, BATTLE_MOVES, BATTLE_STYLES, CROWDS, SIX_TRIALS, TowerBattle,
  crowdBattle, floorBattle, simulateBattle, trialBattle,
  towerFloor, type BattleEvent, type BattleOptions,
} from './index'

const rows = (csv: string) => csv.trim().split(/\r?\n/).slice(1).map(row => row.split(','))
function checkCursors(input: BattleOptions) {
  const expected = simulateBattle(input)
  const hits = new TowerBattle(input)
  const ticks = new TowerBattle(input)
  const log: BattleEvent[] = []
  for (let e = hits.next(); e; e = hits.next()) log.push(e)
  for (let n = 0; n < expected.tick; n += 37) ticks.step(37)
  expect(JSON.stringify(log)).toBe(JSON.stringify(expected.events))
  expect(JSON.stringify(hits.report())).toBe(JSON.stringify(expected))
  expect(JSON.stringify(ticks.report())).toBe(JSON.stringify(expected))
  expect(hits.next()).toBeUndefined()
  expect(hits.step()).toEqual([])
  expect(JSON.stringify(hits.run())).toBe(JSON.stringify(expected))
}

describe('G12 · 三把尺同账：定点、实战和跨帧重放', () => {
  it('against G09: reproduces every field in all 149 rows without reading a report in production', () => {
    const golden = rows(frostEvents)
    expect(golden).toHaveLength(149)
    let count = 0
    for (const [name, , , style, fire, shield, a, b] of rows(frost)) {
      const scene = trialBattle('冰窗王', '御剑', style === '迟归' ? '乙' : '甲')
      const build = { ...scene.build, attack: +a, body: +b, magicPower: +a, shield: +shield, magicAtTick: Math.round(+fire * 120) }
      const result = simulateBattle({ ...scene, build })
      const expected = golden.filter(row => row[0] === name).map(([, t, k, p, v, e, h, s, d, w]) =>
        [+t, k, p, +v, +e, +h, +s, +d, +w])
      expect(result.events.map(e => [e.seconds, e.kind, e.phase, e.amount, e.enemyHp,
        e.hp, e.shield, e.poise, e.weakUntil / 120]), name).toEqual(expected)
      count += result.events.length
    }
    expect(count).toBe(149)
  })

  it('compares all 180 v2 stationary crowd arrangements, including misses and first-cycle deaths', () => {
    const expected = rows(crowds).filter(row => row[4] === '2')
    expect(expected).toHaveLength(180)
    for (const shape of CROWDS) for (const form of BATTLE_FORMS) for (const style of BATTLE_STYLES)
      for (const hp of [100, 140, 180]) {
        const name = BATTLE_MOVES[form][style].name
        const row = expected.find(r => r[0] === shape && +r[1] === hp && r[2] === form && r[3] === name)
        if (!row) throw new Error('缺固定六阵预期')
        const r = simulateBattle(crowdBattle(shape, form, style, hp))
        expect([r.earlyKills, r.firstKill, r.seconds, r.misses, r.remaining], row.join('/')).toEqual(row.slice(5).map(Number))
      }
  })

  it('checks every through-50 king / stance pair at the reference model’s central contact point', () => {
    const expected = rows(guards).filter(row => +row[0] <= 50)
    expect(expected).toHaveLength(30)
    for (const n of [20, 35, 50]) for (const form of BATTLE_FORMS) for (const style of BATTLE_STYLES) {
      const row = expected.find(r => +r[0] === n && r[1] === form && r[2] === BATTLE_MOVES[form][style].name)
      if (!row) throw new Error('缺域王预期')
      const floor = towerFloor(n)
      const input = floorBattle({ form, style, attack: floor.pressure, body: floor.pressure, guardPosition: true }, floor)
      const r = simulateBattle({ ...input, enemies: input.enemies.map(e => ({ ...e, x: 2.5 })) })
      expect([r.won, r.seconds, r.hp, r.enemyHp], row.slice(0, 3).join('/')).toEqual([row[8] === '胜', +row[9], +row[10], +row[11]])
    }
  })

  for (const form of BATTLE_FORMS) {
    it(form + ' · 甲乙六桩，逐击、任意分段与整局字节全同', () => {
      for (const style of BATTLE_STYLES) for (const trial of SIX_TRIALS) checkCursors(trialBattle(trial, form, style))
    })
    it(form + ' · 多敌、后至、战技、暴击和药效使用同一时间尺', () => {
      const build = { form, style: '乙', attack: 350, body: 400, q: true, crit: 27, seed: 812,
        pills: [{ name: '天元', u: 1 }, { name: '震岳', u: 1 }] } as const
      checkCursors(floorBattle(build, towerFloor(48)))
    })
  }
})
