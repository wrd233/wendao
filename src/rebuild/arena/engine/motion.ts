import { towerBearers } from '../../../game/content/atlas.ts'
import {
  active, boundary, bounded, clamp, clockwise, delta, distance, EPS, inside, nearest, norm,
  offset, point, scale, still, touches, toward, unit,
} from './geometry.ts'
import { cue } from './exchange.ts'
import type { ArenaEnemy, ArenaInput, ArenaMode, ArenaState, Point } from './types.ts'

// 3.6 steps/second at 120 Hz, expressed as the exact 3/100 ratio before conversion to binary.
const pace = 3 / 100
const preferences = { 御剑: 3, 斩岳: 1.8, 引雷: 4, 千蛊: 2.3, 周天: 2.5 }
const d = Math.SQRT1_2
const directions = [[0, 0], [0, -1], [d, -d], [1, 0], [d, d], [0, 1], [-d, d], [-1, 0], [-d, -d]]
  .map(([x, y]) => ({ x, y }))

function dash(s: ArenaState, direction: Point) {
  const p = s.player
  if (s.tick < p.ready.dash) return
  p.dashDir = unit(direction, p.facing)
  p.dashUntil = s.tick + 17
  p.perfectSpent = false
  p.ready.dash = s.tick + 288
  cue(s, '闪', p, bounded(offset(p, p.dashDir, 2.2)), .28, 17)
}

function guard(s: ArenaState) {
  const p = s.player
  if (s.tick < p.ready.guard) return
  p.guardUntil = s.tick + 29
  p.ready.guard = s.tick + 432
  cue(s, '护弧', p, offset(p, p.facing, .75), .75, 29)
}

function control(s: ArenaState, mode: ArenaMode) {
  if (s.mode === mode) return
  s.mode = mode
  s.player.destination = undefined
  s.player.move = point(still)
  s.nextDecision = s.tick
}

export function intent(s: ArenaState, input: ArenaInput) {
  const p = s.player
  switch (input.type) {
    case 'mode': control(s, input.mode); break
    case 'hold': s.hold = input.until; break
    case 'artMode': s.art = input.art; break
    case 'aim': p.aim = bounded(input); break
    case 'move':
      if (norm(input) > EPS) control(s, 'manual')
      if (s.mode === 'manual') {
        p.destination = undefined
        p.move = norm(input) > 1 ? unit(input) : point(input)
        p.facing = unit(p.move, p.facing)
      }
      break
    case 'point':
      control(s, 'manual')
      p.destination = bounded(input)
      p.move = point(still)
      p.facing = unit(delta(p, p.destination), p.facing)
      break
    case 'dash':
      control(s, 'manual')
      dash(s, p.destination ? delta(p, p.destination) : p.move)
      break
    case 'guard': control(s, 'manual'); guard(s); break
    case 'q':
    case 'art': control(s, 'manual'); break
  }
}

/** G2. Information boundary: only active bodies and visible, already-locked threats. */
export function think(s: ArenaState) {
  if (s.mode !== 'auto' || s.tick < s.nextDecision) return
  s.nextDecision = s.tick + 24
  const p = s.player
  const enemies = nearest(p, active(s))
  const target = enemies.find(e => e.role === '王' && distance(p, e) <= 8) ?? enemies[0]
  const hazards = s.hazards.filter(h => h.end >= s.tick && h.end - s.tick <= 54)
  const ideal = preferences[s.config.form]
  function choose(length: number, duration: number) {
    return directions.map((v, i) => {
      const to = offset(p, v, length)
      let risk = 0
      for (const h of hazards) {
        const elapsed = h.end - s.tick
        const a = offset(p, v, length * Math.min(1, elapsed / duration))
        const b = offset(p, v, length * Math.min(1, (elapsed + 1) / duration))
        if (touches(h, b, a, p.radius)) risk += h.damage
      }
      const difference = target ? Math.abs(distance(to, target) - ideal) : 0
      return { to, v, i, risk, difference }
    }).filter(c => inside(c.to)).sort((a, b) =>
      a.risk - b.risk || a.difference - b.difference || a.i - b.i)
  }
  let best = choose(.72, 24)[0]
  const urgent = hazards.some(h => h.white && h.end - s.tick < 24 && touches(h, p))
  let action: 'wait' | 'step' | 'dash' | 'guard' = best.i ? 'step' : 'wait'
  if (urgent && s.tick >= p.ready.guard) {
    guard(s)
    action = 'guard'
  } else if (best.risk > 0 && p.ready.dash <= s.tick && p.guardUntil <= s.tick &&
    !hazards.some(h => h.white && p.ready.guard <= h.end)) {
    const exit = choose(2.2, 17).find(c => c.i && c.risk === 0)
    if (exit) {
      dash(s, exit.v)
      best = exit
      action = 'dash'
    }
  }
  p.destination = point(best.to)
  s.decisions.push({ tick: s.tick, candidates: 9, selected: best.i, target: point(best.to), risk: best.risk, action })
}

export function movePlayer(s: ArenaState) {
  const p = s.player
  const before = point(p)
  let after: Point
  if (s.tick < p.dashUntil) after = offset(p, p.dashDir, 2.2 / 17)
  else if (p.destination) {
    const length = distance(p, p.destination)
    after = offset(p, toward(p, p.destination), Math.min(pace, length))
    if (length <= pace + EPS) p.destination = undefined
  } else after = offset(p, p.move, pace)
  Object.assign(p, bounded(after))
  if (distance(p, before) > EPS) {
    p.lastMove = s.tick
    p.facing = toward(before, p)
  }
  return before
}

/** U2: pre-commit the footprint and warning glyph together. The animation cannot steer this shot. */
function telegraph(s: ArenaState, e: ArenaEnemy, sequence: number) {
  const lock = point(s.player)
  const dir = toward(e, lock)
  const base = { source: e.id, start: s.tick, end: s.tick + 72, sequence,
    from: point(e), to: lock, white: false, damage: s.floor.pressure / 4 }
  switch (e.role) {
    case '王': {
      const odd = s.floor.domain % 2 === 1
      const changed = e.hp * 2 < e.maxHp
      const boss = { ...base, white: sequence % 3 === 1, damage: 1.5 * s.floor.pressure }
      if (odd !== changed) {
        s.hazards.push({ ...boss, shape: 'line', radius: .6,
          from: boundary(e, scale(dir, -1)), to: boundary(e, dir) })
      } else s.hazards.push({ ...boss, shape: 'circle', radius: 1.5 })
      break
    }
    case '追': s.hazards.push({ ...base, shape: 'circle', radius: 1 }); break
    case '挡': s.hazards.push({ ...base, shape: 'cone', radius: 2, to: offset(e, dir, 2) }); break
    case '射': s.hazards.push({ ...base, shape: 'line', radius: .3, to: offset(e, dir, 8) }); break
  }
}

export function moveEnemies(s: ArenaState) {
  const live = active(s)
  for (const e of live) {
    if (e.openUntil && e.openUntil <= s.tick) {
      e.poise = e.maxPoise
      e.openUntil = 0
    }
    const age = s.tick - e.spawnTick
    if (age && e.role !== '王') {
      const [range, speed] = { 追: [1, 2.4], 挡: [2, 1.2], 射: [4, 1.6] }[e.role]
      const stride = speed / 120
      const reverse = age >= 768 && (age - 768) % 720 < 120
      const walk = reverse ? (e.role === '射' ? stride : -stride) : clamp(distance(e, s.player) - range, stride)
      const ray = toward(e, s.player)
      const next = bounded(offset(e, ray, walk))
      // Later-born bodies give way clockwise at contact. Resolve once per approach, never push a body outside.
      const overlaps = (a: Point) => live.some(other => other.id < e.id && distance(other, a) < e.radius + other.radius - EPS)
      if (overlaps(next) && (!overlaps(e) || age === 1)) {
        const side = bounded(offset(e, clockwise(scale(ray, -1)), .6))
        if (!overlaps(side)) Object.assign(e, side)
      } else Object.assign(e, next)
    }
    if (age < 216 || (age - 216) % 240 !== 0) continue
    if (e.role !== '王' && towerBearers(s.config.floor, s.tick).includes(e.id)) {
      const step = clockwise(toward(s.player, e))
      Object.assign(e, bounded(offset(e, step, .5)))
      e.markUntil = s.tick + 72
    }
    telegraph(s, e, 1 + (age - 216) / 240)
  }
}
