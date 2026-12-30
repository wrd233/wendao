import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import type { Defense, Enemy, MonsterKind, Point, Wave } from './defenseTypes.ts'
import { copyPoint, fx, random, roadLength, seconds, setDistance, TICKS } from './defenseField.ts'

/** In endless mode repeat the selected region in cycles. Composition stays bounded;
 * invaders harden and the quiet windows shorten at each turn of the tide. */
export const battleWaves = (g: Defense) => (g.options.mode === 'normal' ? g.map : g.map[g.options.mode]).waves
export function forecast(g: Defense): Wave | undefined {
  const waves = battleWaves(g)
  return waves[g.endless ? g.wave % waves.length : g.wave]
}

export function spawn(g: Defense, kind: MonsterKind, path: number, parent?: Enemy) {
  const cycle = g.endless ? Math.floor((g.wave - 1) / battleWaves(g).length) : 0
  const strength = (g.options.mode === 'heroic' ? 1.15 : 1) + Math.min(100, cycle * .48 + cycle * cycle * .15)
  // Late waves meet an established defence. Avoid inflating the teaching
  // map or compounding chapter scaling on top of the endless curve.
  const growth = g.endless ? 1 : 1 + (g.stage - 1) * .03 * (g.options.mode === 'iron' ? .7 : Math.min(1, g.wave / 6))
  const hp = Math.round(MONSTERS[kind].hp * (.94 + .12 * random(g)) * strength * growth)
  const enemy: Enemy = {
    ...copyPoint(g.map.paths[path][0]), id: ++g.serial, wave: parent?.wave ?? g.wave,
    hp, maxHp: hp, kind, path, distance: 0, progress: 0, slow: 0, poison: 0, burn: 0, hex: 0,
    exposed: 0, blockedBy: null, attack: 0, skill: seconds(kind === 'lord' ? 3 : 4),
    warpLock: 0, hidden: kind === 'thief' ? seconds(2) : 0, minion: !!parent,
    shield: kind === 'bulwark' ? 160 : 0, root: 0, stun: 0, arcSlow: 0, haste: 0, banner: false,
    dug: false, stolen: 0, phase: 0, mirror: 0, jumped: false,
  }
  if (parent) {
    setDistance(g.map, enemy, parent.path === path ? parent.distance - 30 : parent.progress * roadLength(g.map.paths[path]))
    fx(g, 'summon', parent, enemy)
    g.stats.summons++
  }
  g.enemies.push(enemy)
  return enemy
}

function arrive(g: Defense) {
  while (g.arrivals.length && g.arrivals[g.arrivals.length - 1].at <= g.tick) {
    const next = g.arrivals.pop()!
    spawn(g, next.kind, next.path)
  }
  g.early = !g.arrivals.length && !!forecast(g) && g.nextWave > 0
  g.bounty = g.early ? 8 + Math.min(42, Math.ceil(g.nextWave * 1.6 / TICKS)) : 0
}

export function callWave(g: Defense) {
  const wave = forecast(g)
  if (!wave) return
  g.wave++
  const cycle = Math.floor((g.wave - 1) / battleWaves(g).length)
  g.nextWave = forecast(g) ? seconds(Math.max(12, wave.gap - 2 * cycle)) : 0
  for (const group of wave.groups) {
    for (let i = 0; i < group.count; i++) {
      const at = g.tick + seconds((group.delay ?? 0) + group.interval * i)
      g.arrivals.push({ at, path: group.path, kind: group.kind })
      // A dense or an endless wave may run late. Never overlap unspawned tickets.
      if (g.nextWave > 0) g.nextWave = Math.max(g.nextWave, at - g.tick + seconds(2))
    }
  }
  g.arrivals.sort((a, b) => b.at - a.at)
  const flag = g.map.paths[wave.groups[0].path][0]
  fx(g, 'wave', flag, flag, g.wave)
  arrive(g)
}

export function advanceWave(g: Defense) {
  if (g.lesson && !g.wave) return
  if (g.nextWave > 0 && --g.nextWave === 0) callWave(g)
  else arrive(g)
}

export function checkGate(g: Defense) {
  let cleared = g.wave - Number(g.arrivals.length > 0)
  let write = 0
  for (const enemy of g.enemies) {
    if (enemy.hp <= 0) continue
    if (enemy.progress >= 1) {
      g.hearts = Math.max(0, g.hearts - MONSTERS[enemy.kind].leak)
      g.stats.leaks++
      fx(g, 'leak', enemy, enemy, MONSTERS[enemy.kind].leak)
    } else {
      g.enemies[write++] = enemy
      cleared = Math.min(cleared, enemy.wave - 1)
    }
  }
  g.enemies.length = write
  // A defeat cannot turn the final, fatal leak into a record for a cleared wave.
  if (!g.hearts) g.status = 'lost'
  else {
    g.cleared = cleared
    if (!g.endless && g.cleared === battleWaves(g).length) {
      g.status = 'won'
      g.stars = g.options.mode !== 'normal' ? 0 : g.hearts >= 18 ? 3 : g.hearts >= 10 ? 2 : 1
    }
  }
}

/** Isolated drill: one lane, one wolf, real movement, contact and reinforcement.
 * No command in a campaign can spawn a monster or position it like this. */
export function triggerLessonWolf(g: Defense): Point {
  if (!g.lesson || g.wave !== 0 || g.status !== 'playing') throw new Error('仅能在演练中唤狼')
  g.wave = 1
  const path = g.map.paths[0]
  const distance = roadLength(path) - 155
  const wolf = spawn(g, 'wolf', 0)
  setDistance(g.map, wolf, distance)
  const aim = copyPoint(wolf)
  setDistance(g.map, wolf, distance - 3.15 * MONSTERS.wolf.speed)
  g.nextWave = seconds(22)
  arrive(g)
  return aim
}
