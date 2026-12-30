import { Math_floor, Object_keys } from '../../data/natalCraft/builtinRules';
import { K_creatures, K_enemy, K_filter, K_floor, K_formation, K_includes, K_length, K_maxHp, K_nextCast, K_openUntil, K_poise, K_radius, K_slice, K_spawnTick, K_venomUntil } from '../../data/natalCraft/compactKeys';
import type { InkSetup } from '../towerFusion'
import { bounded } from './geometry'
import { placementSeed } from './seed'
import type { ArenaEnemy } from './types'

// G18 的 812 阵图只负责位置、职责与入场时序。全队总血量、妖王名号和强度均取自本世塔层。
const points = {
  溪径: [[1, 0], [2, .2], [3, .1], [4, -.1], [5, .1], [6, 0]],
  堆叠: [[1.3, 1.4], [.9, 1], [1.2, 2], [2, 2.3], [2.4, .4], [2.8, .8]],
  合围: [[2.4, 0], [1.2, 2.1], [-1.2, 2.1], [-2.4, 0], [-1.2, -2.1], [1.2, -2.1]],
  浮桥: [[2.5, .2], [4, 1.5], [4, 3], [5, 3.3], [6, 3], [7, 1.6]],
  林隙: [[1, 0], [1, .4], [-1, 0], [-2, -.5], [0, 2.2], [0, 2.9]],
  四散: [[2.6, 0], [-1, -2], [0, 3], [-5, 2], [0, -6], [6.5, 0]],
} as const

type Shape = keyof typeof points
type Pattern = Readonly<{ formation: Shape; roles: string; arrival: '同至' | '后至' | '分流' }>
const candidates: Pattern[] = []
for (const formation of Object_keys(points) as Shape[]) {
  for (const roles of ['追挡射', '追追挡', '追射射', '挡挡射', '追挡挡']) {
    for (const arrival of ['同至', '后至', '分流'] as const) {
      candidates.push({ [K_formation]: formation, roles, arrival })
    }
  }
}

function opening(formation: Shape, roles: string, arrival: Pattern['arrival']): Pattern {
  const entry = candidates.find(c => c[K_formation] === formation && c.roles === roles && c.arrival === arrival)
  if (!entry) throw new Error('首四层编排不在六阵中')
  return entry
}

function placements() {
  const placed = [
    opening('溪径', '追挡射', '同至'), opening('合围', '追追挡', '同至'),
    opening('浮桥', '追射射', '后至'), opening('林隙', '挡挡射', '分流'),
  ]
  return (floor: number): Pattern => {
    const index = floor - 1 - Math_floor(floor / 5)
    // Advance only to the requested group. Never reset history on crossing a
    // domain: the previous 36 *groups* (not floors) are excluded globally.
    while (placed[K_length] <= index) {
      const layer = placed[K_length] + 1 + Math_floor(placed[K_length] / 4)
      const recent = placed[K_slice](-36)
      const last = recent[recent[K_length] - 1]
      const pool = candidates[K_filter](c => c[K_formation] !== last[K_formation] &&
        (c.roles !== last.roles || c.arrival !== last.arrival) && !recent[K_includes](c))
      const at = Number(placementSeed(layer) % BigInt(pool[K_length]))
      placed.push(pool[at])
    }
    return placed[index]
  }
}


const patternFor = placements()
export function muster(setup: InkSetup): ArenaEnemy[] {
  const { [K_floor]: floor, [K_enemy]: enemy } = setup
  // Above the atlas the first edition ascension road continues, cycling the final region.
  const arrangement = floor > 1000 ? 851 + (floor - 1001) % 150 : floor
  const assignment = enemy.boss ? undefined : patternFor(arrangement)
  const line = assignment ? points[assignment[K_formation]] : [[3, 0]]
  const poise = !enemy.boss ? 7 : floor === 5 ? 9 : floor % 50 === 0 ? 20 : 13
  const share = Math_floor(enemy.hp * 10000 / line[K_length]) / 10000
  return line.map(([x, y], i) => {
    const role = assignment ? assignment.roles[i % 3] as '追' | '挡' | '射' : '王'
    const name = role === '王' ? enemy.name : enemy[K_creatures]?.[role === '追' ? 0 : role === '挡' ? 1 : 2] ??
      { 追: '疾影妖狼', 挡: '玄甲盾妖', 射: '朱焰妖师' }[role]
    const split = i >= 3 && assignment?.arrival === '分流'
    const spawnTick = split ? 96 : i >= 3 && assignment?.arrival === '后至' ? 192 : 0
    const hp = i === 0 ? enemy.hp - share * (line[K_length] - 1) : share
    return {
      ...bounded({ x: split ? -x : x, y }), id: i + 1, role, name, [K_spawnTick]: spawnTick,
      [K_radius]: role === '王' ? .58 : .3, hp, [K_maxHp]: hp, [K_poise]: poise, maxPoise: poise,
      [K_openUntil]: 0, [K_venomUntil]: 0, markUntil: 0, [K_nextCast]: spawnTick + (enemy.boss ? 216 : 138 + 23 * i), sequence: 0,
    }
  })
}
