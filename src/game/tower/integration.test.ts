/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import csv from '../../../docs/specs/current-design/model/results/tower.csv?raw'
import encounters from '../../../docs/specs/current-design/model/results/encounters.csv?raw'
import { BATTLE_HZ, BATTLE_MOVES, estimateFloor, towerFloor, towerPrizes } from './index'

const input = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1, 51).map(row => row.split(','))

describe('G12 independent signed-boundary cross-check', () => {
  it('matches the signed pressure, health budget, region, boss and original gate flag on all 50 floors', () => {
    expect(input).toHaveLength(50)
    expect(input.map(([n]) => Number(n))).toEqual(Array.from({ length: 50 }, (_, i) => i + 1))
    for (const [n, zone, pressure, raw, hp, boss, modelGate] of input) {
      const row = towerFloor(Number(n))
      expect(
        [row.floor, row.region, row.pressure, row.rawPressure, row.hpPercent, row.enemy, row.modelGate],
        'floor ' + n,
      ).toEqual([+n, zone, +pressure, +raw, +hp, boss, modelGate === '1'])
      expect(row.roadSeconds).toBe(Number(n) % 5 === 0 ? 60 : 30)
      expect(row.gate).toBe(n === '5' || n === '50')
    }
    expect(() => towerFloor(0)).toThrow()
    expect(() => towerFloor(51)).toThrow()
  })

  it('reads the U2 formation, roles, enemy names, arrival cue and sample for each floor', () => {
    const rows = encounters.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1, 51)
    expect(rows).toHaveLength(50)
    for (const line of rows) {
      const [n, , , , , , , , formation, roles, enemies, tempo, phase, sample = ''] = line.split(',')
      const row = towerFloor(+n)
      expect([row.formation, row.roles, row.squad.join('、'), row.tempo, row.phase, row.sample], 'floor ' + n)
        .toEqual([formation, roles, enemies, tempo, phase, sample])
    }
  })

  it('keeps 1.15 as advice, not victory nor a grant of prize', () => {
    expect(estimateFloor(50, { attack: 900, body: 551 }).advice).toBe('尚无把握')
    expect(estimateFloor(50, { attack: 552, body: 900 }).advice).toBe('可试一战')
    expect(estimateFloor(50, { attack: 552, body: 552 })).toEqual({ ratio: 1.15, advice: '可试一战' })
    const prizes = Array.from({ length: 50 }, (_, i) => towerPrizes(i + 1)).flat()
    expect(new Set(prizes.map(x => x.id)).size).toBe(prizes.length)
    expect(towerPrizes(50)).toContainEqual(expect.objectContaining({ name: '寒髓', quantity: 3 }))
    expect(towerPrizes(5)).toContainEqual(expect.objectContaining({ name: '旧鳞', quantity: 1 }))
  })

  it('takes the final G1 move values, not the model’s older lightning/cut variants', () => {
    expect(BATTLE_HZ).toBe(120)
    expect(BATTLE_MOVES.御剑.甲.parts).toEqual([[3, '去', 120, 1], [9, '回', 80, 1]])
    expect(BATTLE_MOVES.御剑.乙.parts).toEqual([[3, '去', 70, .8], [16, '回', 130, 1.2]])
    expect(BATTLE_MOVES.斩岳.甲.parts).toEqual([[4, '扫', 70, 1.1], [12, '劈', 120, 1.7]])
    expect(BATTLE_MOVES.斩岳.乙.parts).toEqual([[15, '劈', 193, 3]])
    expect(BATTLE_MOVES.引雷.甲.parts).toEqual([[2, '霆', 130, 1.2], [7, '余', 73, .6]])
    expect(BATTLE_MOVES.引雷.乙.parts).toEqual([[6, '霆', 88, .7], [11, '余', 53, .4], [16, '余', 68, .5]])
    expect(BATTLE_MOVES.千蛊.甲.parts).toEqual([[2, '蛊', 36, .4], [7, '蛊', 36, .4], [12, '蛊', 36, .4], [17, '爆', 97, .5]])
    expect(BATTLE_MOVES.千蛊.乙.parts).toEqual([[4, '蛊', 52, .4], [10, '蛊', 52, .4], [16, '爆', 104, .8]])
    expect(BATTLE_MOVES.星轨.甲.parts).toEqual([[1, '环', 44, .4], [6, '环', 44, .4], [11, '环', 44, .4], [16, '束', 62, .7]])
    expect(BATTLE_MOVES.星轨.乙.parts).toEqual([[4, '环', 24, .2], [9, '环', 24, .2], [14, '环', 24, .2], [19, '束', 130, 1.1]])
  })
})
