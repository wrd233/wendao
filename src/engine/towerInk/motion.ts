import {
  active, boundary, bounded, clamp, clockwise, delta, distance, EPS, inside, nearest, norm,
  offset, point, scale, still, touches, toward, unit,
} from './geometry'
import { cue, record } from './exchange'
import type { ArenaEnemy, ArenaInput, ArenaMode, ArenaState, Point } from './types'

// 3.6 steps/second at 120 Hz, expressed as the exact 3/100 ratio before conversion to binary.
const stride = (s: ArenaState) => .03 * (1 + (s.setup.wind ?? 0)) * (1 + s.flow.momentum * .0008)
const preferences = { 御剑: 3, 斩岳: 1.8, 引雷: 4, 千蛊: 2.3, 周天: 2.5 }
const d = Math.SQRT1_2
const directions = [[0, 0], [0, -1], [d, -d], [1, 0], [d, d], [0, 1], [-d, d], [-1, 0], [-d, -d]]
  .map(([x, y]) => ({ x, y }))

function dash(s: ArenaState, direction: Point) {
  const p = s.player
  if (s.tick < p.ready.dash) return
  const danger = s.hazards.find(h => touches(h, p))
  const fallback = danger?.shape === 'line'
    ? clockwise(toward(danger.from, danger.to)) : danger ? toward(danger.from, p) : p.facing
  p.dashDir = unit(direction, fallback)
  s.tally.dashes++
  if (s.setup.gear?.redDash) s.redDash = true
  record(s, '闪', '踏影疾行')
  p.dashUntil = s.tick + 17
  p.perfectSpent = false
  p.ready.dash = s.tick + Math.ceil(288 * (s.setup.tech?.dashCdMult ?? 1)
    * (1 - (s.setup.stars?.quickDash ?? 0)) / (1 + s.setup.player.cdr))
  cue(s, '闪', p, bounded(offset(p, p.dashDir, 2.2)), .28, 48)
}

function guard(s: ArenaState) {
  const p = s.player
  if (s.tick < p.ready.guard) return
  p.guardUntil = s.tick + 29
  p.ready.guard = s.tick + Math.ceil(432 * (s.setup.tech?.parryCdMult ?? 1) / (1 + s.setup.player.cdr))
  s.tally.guards++
  record(s, '护弧', '候敌锋至')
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
    case 'hold': s.hold = input.hold; break
    case 'aim': p.aim = bounded(input); s.tally.manual = true; break
    case 'move':
      if (norm(input) > EPS) { control(s, 'manual'); s.tally.manual = true }
      if (s.mode === 'manual') {
        p.destination = undefined
        p.move = norm(input) > 1 ? unit(input) : point(input)
        p.facing = unit(p.move, p.facing)
      }
      break
    case 'point':
      control(s, 'manual')
      s.tally.manual = true
      p.destination = bounded(input)
      p.move = point(still)
      p.facing = unit(delta(p, p.destination), p.facing)
      break
    case 'dash':
      if (s.tick < p.ready.dash) break
      s.tally.manual = true
      control(s, 'manual')
      dash(s, p.destination ? delta(p, p.destination) : p.move)
      break
    case 'guard':
      if (s.tick >= p.ready.guard) { control(s, 'manual'); guard(s); s.tally.manual = true }
      break
    // A single reserved skill may be released without dismissing the spirit.
    case 'q': case 'art': break
  }
}

/** G2. Information boundary: only active bodies and visible, already-locked threats. */
export function think(s: ArenaState) {
  if (s.mode !== 'auto' || s.tick < s.nextDecision) return
  s.nextDecision = s.tick + 24
  const p = s.player
  const enemies = nearest(p, active(s))
  const target = enemies.find(e => e.role === '王' && distance(p, e) <= 8) ?? enemies[0]
  const hazards = s.hazards.filter(h => !h.barrage && h.end >= s.tick && h.end - s.tick <= 54)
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
      for (const orb of s.shots) {
        const at = { x: orb.x + orb.vx * duration, y: orb.y + orb.vy * duration }
        if (distance(at, to) < .58) risk += orb.damage
      }
      const difference = target ? Math.abs(distance(to, target) - ideal) : 0
      return { to, v, i, risk, difference }
    }).filter(c => inside(c.to)).sort((a, b) =>
      a.risk - b.risk || a.difference - b.difference || a.i - b.i)
  }
  let best = choose(24 * stride(s), 24)[0]
  const urgent = hazards.some(h => h.white && h.end - s.tick < 24 && touches(h, p))
  let action: 'wait' | 'step' | 'dash' | 'guard' = best.i ? 'step' : 'wait'
  if (urgent && s.tick >= p.ready.guard) {
    guard(s)
    best = { ...best, to: point(p), i: 0 }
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
  const pace = stride(s)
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

/** Pre-commit both the collision and the painted footprint. An enraged king adds a fan
 * and independent moving bolts; the old warning never silently follows a player. */
function telegraph(s: ArenaState, e: ArenaEnemy) {
  const lock = point(s.player)
  const dir = toward(e, lock)
  const sequence = ++e.sequence
  const furious = s.tally.enraged
  const speed = s.setup.enemy.speed
  const studied = e.role === '王' && s.mode === 'manual' ? Math.round((s.setup.warning ?? 0) * 120) : 0
  const charge = Math.max(54, Math.round((furious ? 78 : 90) / speed)) + studied
  const base = {
    source: e.id, start: s.tick, end: s.tick + charge, sequence, from: point(e), to: lock,
    white: false, damage: s.setup.enemy.attack * (s.flow.waves > 1 ? .15 : .23),
  }
  e.nextCast = s.tick + Math.max(charge + 42, Math.round((furious ? 178 : 239) / speed))
  switch (e.role) {
    case '王': {
      const attack = { ...base, damage: s.setup.enemy.attack * (furious ? 1.18 : 1) }
      // The first warning teaches the white edge. Furious enemies interleave clearable
      // volleys with close and distant attacks; moving alone is never mandatory.
      const pattern = furious ? (sequence + s.floor.domain) % 4 : (sequence - 1) % 3
      if (pattern === 0) {
        s.hazards.push({ ...attack, name: '破阵冲锋', white: true, shape: 'line', radius: .68,
          from: boundary(e, scale(dir, -1)), to: boundary(e, dir) })
      } else if (pattern === 1) {
        s.hazards.push({ ...attack, name: '截云扇斩', shape: 'cone', radius: 5.9, to: offset(e, dir, 5.9) })
      } else if (pattern === 2) {
        s.hazards.push({ ...attack, name: '追魂落雷', shape: 'circle', radius: 1.8 })
      } else {
        s.hazards.push({ ...attack, name: '环刃血潮', shape: 'circle', barrage: true, to: point(e), radius: 1.3 })
      }
      break
    }
    case '追': s.hazards.push({ ...base, name: '妖狼扑咬', shape: 'circle', radius: 1.05 }); break
    case '挡': s.hazards.push({ ...base, name: '盾冲', shape: 'cone', radius: 2.4, to: offset(e, dir, 2.4) }); break
    case '射': s.hazards.push({ ...base, name: '追魂矢', white: true, shape: 'line', radius: .32, to: offset(e, dir, 8) }); break
  }
}

export function moveEnemies(s: ArenaState) {
  const live = active(s)
  const speed = s.setup.enemy.speed
  for (const e of live) {
    if (e.wave && e.wave > s.flow.wave) s.flow.wave = e.wave
    if (e.openUntil && e.openUntil <= s.tick) {
      e.poise = e.maxPoise
      e.openUntil = 0
    }
    if (s.tick < s.frozenUntil) { e.nextCast++; continue }
    const age = s.tick - e.spawnTick
    if (age && e.role !== '王' && s.flow.waves > 1) {
      tideStep(s, e, live, age, speed)
    } else if (age && e.role !== '王') {
      const [range, gait] = { 追: [1, 2.4], 挡: [2, 1.2], 射: [4, 1.6] }[e.role]
      const stride = gait * speed / 120
      const reverse = age >= 768 && (age - 768) % 720 < 120
      const walk = reverse ? (e.role === '射' ? stride : -stride) : clamp(distance(e, s.player) - range, stride)
      const ray = toward(e, s.player)
      const next = bounded(offset(e, ray, walk))
      const overlaps = (a: Point) => live.some(other => other.id < e.id && distance(other, a) < e.radius + other.radius - EPS)
      if (overlaps(next) && (!overlaps(e) || age === 1)) {
        const side = bounded(offset(e, clockwise(scale(ray, -1)), .6))
        if (!overlaps(side)) Object.assign(e, side)
      } else Object.assign(e, next)
    } else if (e.role === '王' && !s.hazards.length && s.tick >= e.openUntil && distance(e, s.player) > 6) {
      Object.assign(e, bounded(offset(e, toward(e, s.player), speed * .022)))
    }
    if (s.tick < e.nextCast || (e.role !== '王' && e.openUntil > s.tick)) continue
    // Make a white edge readable even with three squads on the paper.
    if (s.flow.waves > 1 && s.hazards.length >= 4) {
      e.nextCast = s.tick + 24 + (e.id % 6) * 3
      continue
    }
    if (e.role !== '王' && e.id === 1 + Math.floor(s.tick / 240) % 6) {
      Object.assign(e, bounded(offset(e, clockwise(toward(s.player, e)), .5)))
      e.markUntil = s.tick + 72
    }
    telegraph(s, e)
  }
}

// Front runners streak in; the sentry stands between them and the caster.
// Keep feet apart with a small tangential slide, never a .6-step teleport.
// Use scalars here: in a dense tide this path runs 36 × 120 times a second.
function tideStep(s: ArenaState, e: ArenaEnemy, live: ArenaEnemy[], age: number, speed: number) {
  const { x, y } = e
  const dx = s.player.x - x, dy = s.player.y - y
  const d = Math.sqrt(dx * dx + dy * dy) || 1
  const gait = e.role === '追' ? (age < 96 ? 5.6 : 3.9) : e.role === '挡' ? 2.75 : 3.3
  const pace = gait * speed / 120
  const reach = e.role === '追' ? .9 + .08 * (e.id % 5) : e.role === '挡' ? 1.87 : 3.05
  const drive = clamp(d - reach, pace) / d
  let u = dx * drive, v = dy * drive
  for (const peer of live) {
    if (peer.id === e.id) continue
    const ax = x - peer.x, ay = y - peer.y
    const r = e.radius + peer.radius + .23
    const span = ax * ax + ay * ay
    if (span >= r * r) continue
    const n = Math.sqrt(span) || .0001
    const pressure = .065 * (r - n) / n
    u += ax * pressure
    v += ay * pressure
    if (peer.id < e.id) {
      const turn = (e.id % 2 ? 1 : -1) * .36 * pace / d
      u -= dy * turn
      v += dx * turn
    }
  }
  const k = Math.min(1, pace * 1.2 / (Math.sqrt(u * u + v * v) || 1))
  e.x = clamp(x + u * k, 9.15)
  e.y = clamp(y + v * k, 5.2)
}
