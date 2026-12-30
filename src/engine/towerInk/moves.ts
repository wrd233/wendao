import { Object_freeze } from '../../data/natalCraft/builtinRules';
// G1. A beat is 12 world ticks. Store the moves, not a replay of their outcomes.
export const BATTLE_HZ = 120
export const BATTLE_FORMS = Object_freeze(['御剑', '斩岳', '引雷', '千蛊', '星轨'] as const)
export const BATTLE_STYLES = Object_freeze(['甲', '乙'] as const)
export type BattleForm = typeof BATTLE_FORMS[number]
export type BattleStyle = typeof BATTLE_STYLES[number]
export type BattlePart = '去' | '回' | '扫' | '劈' | '霆' | '余' | '蛊' | '爆' | '环' | '束'
export type BattleMove = readonly [beat: number, kind: BattlePart, percent: number, poise: number]
const move = (name: string, ...parts: BattleMove[]) =>
  Object_freeze({ name, parts: Object_freeze(parts.map(part => Object_freeze(part))) })
export const BATTLE_MOVES = {
  御剑: {
    甲: move('照水', [3, '去', 120, 1], [9, '回', 80, 1]),
    乙: move('迟归', [3, '去', 70, .8], [16, '回', 130, 1.2]),
  },
  斩岳: {
    甲: move('分潮', [4, '扫', 70, 1.1], [12, '劈', 120, 1.7]),
    乙: move('听山', [15, '劈', 193, 3]),
  },
  引雷: {
    甲: move('响雷', [2, '霆', 130, 1.2], [7, '余', 73, .6]),
    乙: move('留云', [6, '霆', 88, .7], [11, '余', 53, .4], [16, '余', 68, .5]),
  },
  千蛊: {
    甲: move('行雾', [2, '蛊', 36, .4], [7, '蛊', 36, .4], [12, '蛊', 36, .4], [17, '爆', 97, .5]),
    乙: move('抱丹', [4, '蛊', 52, .4], [10, '蛊', 52, .4], [16, '爆', 104, .8]),
  },
  星轨: {
    甲: move('绕身', [1, '环', 44, .4], [6, '环', 44, .4], [11, '环', 44, .4], [16, '束', 62, .7]),
    乙: move('合曜', [4, '环', 24, .2], [9, '环', 24, .2], [14, '环', 24, .2], [19, '束', 130, 1.1]),
  },
} as const
for (const form of BATTLE_FORMS) Object_freeze(BATTLE_MOVES[form])
Object_freeze(BATTLE_MOVES)
