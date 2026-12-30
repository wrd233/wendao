import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import { hit, ignite } from './defenseDamage.ts'
import { attackStats, boss, copyPoint, flying, fx, linked, nearer, random, roadLength, seconds, setDistance, specFor, squared, towerRange } from './defenseField.ts'
import type { Defense, Enemy, Tower } from './defenseTypes.ts'

const alive = (e: Enemy) => e.hp > 0 && !e.hidden
function choose(g: Defense, tower: Tower, range: number, warp = false) {
  let best: Enemy | undefined
  let nearest = Infinity
  for (const e of g.enemies) {
    if (!alive(e) || !nearer(tower, e, range) || (tower.kind === 'cannon' && flying(e))) continue
    if (warp && (e.kind === 'armored_rhino' || e.warpLock || e.distance < 100)) continue
    // Compare *remaining road*, not a misleading percentage on unequal trails.
    let priority = roadLength(g.map.paths[e.path]) - e.distance
    if (warp && MONSTERS[e.kind].leak >= 3) priority -= 2500
    if (priority < nearest) { best = e; nearest = priority }
  }
  return best
}

function sword(g: Defense, tower: Tower, target: Enemy, damage: number, range: number) {
  const pierce = g.talents.sword >= 3 ? .3 : 0
  const slash = (e: Enemy) => {
    if (tower.branch === 0) {
      e.poison = seconds(3)
      e.slow = Math.max(e.slow, seconds(1.6))
    }
    const power = damage * (tower.branch === 1 && random(g) < .45 ? 2 : 1)
      * (g.talents.sword >= 4 && flying(e) ? 1.35 : 1) * (g.talents.sword >= 5 && e.hp < e.maxHp / 2 ? 1.25 : 1)
    fx(g, 'sword', tower, e, power)
    hit(g, e, power, false, pierce, tower)
  }
  slash(target)
  let extras = tower.branch === 0 ? 2 : 0
  if (linked(g, tower.pad, 'split') && random(g) < .25) extras++
  if (!extras) return
  for (const e of g.enemies) {
    if (e === target || !alive(e) || !nearer(tower, e, range)) continue
    slash(e)
    if (!--extras) break
  }
}

function cannon(g: Defense, tower: Tower, target: Enemy, damage: number) {
  const blaze = linked(g, tower.pad, 'blaze')
  const radius = 85 * (g.talents.cannon >= 1 ? 1.2 : 1) * (blaze ? 1.35 : 1) * (linked(g, tower.pad, 'overload') ? 1.2 : 1)
  const power = damage * (g.talents.cannon >= 2 ? 1.15 : 1)
  fx(g, 'cannon', tower, target, Math.round(power))
  for (const e of g.enemies) {
    if (e.hp <= 0 || flying(e) || !nearer(e, target, radius)) continue
    // Venom is consumed by ignition; overlapping blasts cannot count it twice.
    if (e.poison && blaze) { e.poison = 0; hit(g, e, power * .7, true) }
    hit(g, e, power, false, g.talents.cannon >= 5 ? .25 : 0)
    e.burn = seconds(1.5)
    g.stats.burns++
  }
  if (tower.branch === 1) ignite(g, target, radius, Math.round(power * .18))
  if (tower.branch !== 0) return
  const charged = [target]
  let last = target
  for (let jump = 0; jump < 4; jump++) {
    let next: Enemy | undefined
    let best = 170 ** 2
    for (const e of g.enemies) {
      if (!alive(e) || flying(e) || charged.includes(e)) continue
      const dist = squared(e, last)
      if (dist < best) { next = e; best = dist }
    }
    if (!next) break
    fx(g, 'chain', last, next, Math.round(power * .7))
    hit(g, next, power * .7, true)
    g.stats.chains++
    charged.push(next)
    last = next
  }
}

function rune(g: Defense, tower: Tower, e: Enemy, damage: number) {
  const power = damage * (g.talents.rune >= 2 ? 1.15 : 1)
  e.slow = Math.max(e.slow, seconds(1.45))
  if (tower.branch === 1) {
    e.exposed = seconds(4)
    if (random(g) < .32) {
      e.hex = seconds(1.5)
      e.hidden = 0
      g.stats.hexes++
      fx(g, 'hex', tower, e)
    }
  }
  fx(g, 'rune', tower, e, Math.round(power))
  if (linked(g, tower.pad, 'bind') && tower.shots % 4 === 0) e.root = seconds(1.2)
  hit(g, e, power, true, g.talents.rune >= 5 ? .2 : 0, tower)
}

function warp(g: Defense, t: Tower, e: Enemy, tide: boolean) {
  const old = copyPoint(e)
  setDistance(g.map, e, e.distance - (boss(e) ? 130 : 260))
  // A target may not be chain-locked by a row of teleporters.
  e.warpLock = seconds(boss(e) ? 12 : 8)
  e.blockedBy = null
  for (const a of g.allies) if (a.target === e.id) a.target = null
  t.skill = seconds(tide ? 5 : 7)
  g.stats.warps++
  fx(g, 'warp', old, e)
}

function arcs(g: Defense, tower: Tower) {
  tower.skill = seconds(6)
  const struck = new Set<Enemy>()
  for (const [a, b] of g.map.links) {
    if (tower.pad !== a && tower.pad !== b) continue
    const end = g.map.pads[tower.pad === a ? b : a]
    fx(g, 'chain', tower, end, 220)
    const dx = end.x - tower.x, dy = end.y - tower.y
    for (const e of g.enemies) {
      if (!alive(e) || struck.has(e)) continue
      const u = Math.min(1, Math.max(0, ((e.x - tower.x) * dx + (e.y - tower.y) * dy) / squared(end, tower)))
      if (!nearer(e, { x: tower.x + dx * u, y: tower.y + dy * u }, 35)) continue
      hit(g, e, 220, true)
      e.arcSlow = seconds(2)
      struck.add(e)
    }
  }
}

export function runTowers(g: Defense) {
  for (const t of g.towers) {
    if (t.sealed > 0) continue
    if (t.kind === 'camp') continue
    if (t.attack > 0) t.attack--
    if (t.skill > 0) t.skill--
    if (t.kind === 'array' && t.branch === 0 && !t.skill) arcs(g, t)
    if (!g.enemies.length) continue
    const ready = t.kind === 'rune' && t.branch === 0 && !t.skill
    if (t.attack && !ready) continue
    const range = towerRange(g, t)
    const tide = t.kind === 'rune' && linked(g, t.pad, 'tide')
    if (ready) {
      const target = choose(g, t, range, true)
      if (target) warp(g, t, target, tide)
    }
    if (t.attack) continue
    const target = choose(g, t, range)
    if (!target) continue
    const spec = specFor(t)
    const interval = t.kind === 'sword' && g.talents.sword >= 2 ? .85 : tide ? .78 : 1
    const faster = t.kind === 'array' ? g.talents.array >= 4 ? .8 : 1
      : t.kind !== 'sword' && g.talents[t.kind] >= 4 ? .85 : 1
    const overload = t.kind === 'cannon' && linked(g, t.pad, 'overload') ? .88 : 1
    const { damage, ticks } = attackStats(g, t, spec.damage, spec.interval * interval * faster * overload)
    t.attack = ticks
    t.shots++
    g.stats.shots++
    if (t.kind === 'sword') sword(g, t, target, damage, range)
    else if (t.kind === 'cannon') cannon(g, t, target, damage)
    else if (t.kind === 'rune') rune(g, t, target, damage)
    else {
      const radius = g.talents.array >= 5 ? 85 : 55
      fx(g, 'pulse', t, target, radius)
      for (const e of g.enemies) if (nearer(e, target, radius)) hit(g, e, damage * (g.talents.array >= 2 ? 1.25 : 1), true)
    }
  }
}
