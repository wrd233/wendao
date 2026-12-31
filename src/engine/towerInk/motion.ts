import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_abs, Math_ceil, Math_floor, Math_max, Math_min, Math_round, Object_assign } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_attack, K_config, K_damage, K_dashUntil, K_destination, K_enemy, K_facing, K_filter, K_floor, K_guard, K_guardUntil, K_hazards, K_lastMove, K_length, K_manual, K_momentum, K_nextCast, K_nextDecision, K_openUntil, K_perfectSpent, K_player, K_poise, K_radius, K_ready, K_setup, K_shape, K_source, K_spawnTick, K_stars, K_start, K_tally, K_target, V_guard, V_manual } = fields
import {
  active, arenaHalfX, arenaHalfY, boundary, boundedFor, clamp, clockwise, delta, distance, EPS, inside, nearest, norm,
  offset, point, scale, still, touches, toward, unit,
} from './geometry'
import { cue, record } from './exchange'
import type { ArenaEnemy, ArenaHazard, ArenaInput, ArenaMode, ArenaState, Point } from './types'

// 3.6 steps/second at 120 Hz, expressed as the exact 3/100 ratio before conversion to binary.
const stride = (s: ArenaState) => .03 * (1 + (s[K_setup].wind ?? 0)) * (1 + s.flow[K_momentum] * .0008)
const preferences = { 御剑: 3, 斩岳: 1.8, 引雷: 4, 千蛊: 2.3, 周天: 2.5 }
const d = Math.SQRT1_2
const directions = [[0, 0], [0, -1], [d, -d], [1, 0], [d, d], [0, 1], [-d, d], [-1, 0], [-d, -d]]
  .map(([x, y]) => ({ x, y }))

function dash(s: ArenaState, direction: Point) {
  const p = s[K_player]
  const wide = !!(s[K_setup].wideArena && (s[K_setup].starSquad || s.mode === V_manual))
  if (wide) {
    if ((s.dashCharges ?? 0) <= 0 && s.tick < p[K_ready].dash) return
  } else if (s.tick < p[K_ready].dash) return
  const danger = s[K_hazards].find(h => touches(h, p))
  const fallback = danger?.[K_shape] === 'line'
    ? clockwise(toward(danger.from, danger.to)) : danger ? toward(danger.from, p) : p[K_facing]
  p.dashDir = unit(direction, fallback)
  s[K_tally].dashes++
  if (s[K_setup].gear?.redDash) s.redDash = true
  record(s, '闪', '踏影疾行')
  const extraDash = s[K_setup].starSquad?.loneStar.dashBonusTicks ?? 0
  p[K_dashUntil] = s.tick + (wide ? 28 : 17) + extraDash
  p[K_perfectSpent] = false
  if (wide) {
    s.dashCharges = Math_max(0, (s.dashCharges ?? 2) - 1)
    p[K_ready].dash = s.dashCharges > 0 ? s.tick + 24 : s.tick + Math_ceil(240 / (1 + s[K_setup][K_player].cdr))
  } else {
    p[K_ready].dash = s.tick + Math_ceil(288 * (s[K_setup].tech?.dashCdMult ?? 1)
      * (1 - (s[K_setup][K_stars]?.quickDash ?? 0)) / (1 + s[K_setup][K_player].cdr))
  }
  cue(s, '闪', p, boundedFor(s, offset(p, p.dashDir, wide ? 2.8 : 2.2)), .28, 48)
}

function guard(s: ArenaState) {
  const p = s[K_player]
  if (s.tick < p[K_ready][K_guard]) return
  p[K_guardUntil] = s.tick + 29
  p[K_ready][K_guard] = s.tick + Math_ceil(432 * (s[K_setup].tech?.parryCdMult ?? 1) / (1 + s[K_setup][K_player].cdr))
  s[K_tally].guards++
  record(s, '护弧', '候敌锋至')
  cue(s, '护弧', p, offset(p, p[K_facing], .75), .75, 29)
}

function control(s: ArenaState, mode: ArenaMode) {
  if (s.mode === mode) return
  s.mode = mode
  s[K_player][K_destination] = undefined
  s[K_player].move = point(still)
  s[K_nextDecision] = s.tick
}

export function intent(s: ArenaState, input: ArenaInput) {
  const p = s[K_player]
  switch (input.type) {
    case 'mode': control(s, input.mode); break
    case 'hold': s.hold = input.hold; break
    case 'aim': p.aim = boundedFor(s, input); s[K_tally][K_manual] = true; break
    case 'move':
      if (norm(input) > EPS) { control(s, V_manual); s[K_tally][K_manual] = true }
      if (s.mode === V_manual) {
        p[K_destination] = undefined
        p.move = norm(input) > 1 ? unit(input) : point(input)
        p[K_facing] = unit(p.move, p[K_facing])
      }
      break
    case 'point':
      control(s, V_manual)
      s[K_tally][K_manual] = true
      p[K_destination] = boundedFor(s, input)
      p.move = point(still)
      p[K_facing] = unit(delta(p, p[K_destination]), p[K_facing])
      break
    case 'dash':
      if (!s[K_setup].wideArena && s.tick < p[K_ready].dash) break
      if (s[K_setup].wideArena && (s.dashCharges ?? 0) <= 0 && s.tick < p[K_ready].dash) break
      s[K_tally][K_manual] = true
      control(s, V_manual)
      dash(s, p[K_destination] ? delta(p, p[K_destination]) : p.move)
      break
    case V_guard:
      if (s.tick >= p[K_ready][K_guard]) { control(s, V_manual); guard(s); s[K_tally][K_manual] = true }
      break
    // A single reserved skill may be released without dismissing the spirit.
    case 'q': case 'art': case 'starShift': case 'order': case 'switchForm': break
  }
}

/** G2. Information boundary: only active bodies and visible, already-locked threats. */
export function think(s: ArenaState) {
  if (s.mode !== 'auto' || s.tick < s[K_nextDecision]) return
  const p = s[K_player]
  const enemies = nearest(p, active(s))
  const pressured = !s.raid && s.setup.grandStage && (s.tally.enraged || enemies.length >= 9 || s.shots.length >= 6)
  const reaction = pressured ? 38 : 24
  s[K_nextDecision] = s.tick + reaction
  const target = s.raid?.pickup ?? s.raid?.priority ?? enemies.find(e => e.role === '王' && distance(p, e) <= 8) ?? enemies[0]
  const hazards = s[K_hazards][K_filter](h => !h.barrage && h.end >= s.tick && h.end - s.tick <= (pressured ? 32 : 54))
  const ideal = s.raid?.pickup ? 0 : s.raid?.priority ? 1.35 : preferences[s[K_config].form]
  if (s.raid) p.aim = s.raid.priority ? point(s.raid.priority) : undefined
  // A fixed-order minimum is the same as sorting nine choices, without
  // allocating and sorting a list for each extra dodge evaluation.
  function choose(length: number, duration: number, exit = false) {
    let best: { to: Point; v: Point; i: number; risk: number; difference: number } | undefined
    for (let i = Number(exit); i < directions[K_length]; i++) {
      const v = directions[i], to = offset(p, v, length)
      if (!inside(to, s.raid || s[K_setup].starSquad || s.setup.grandStage ? s : undefined)) continue
      let risk = 0
      for (const h of hazards) {
        const elapsed = h.end - s.tick
        const at = (dt: number) => offset(p, v, length * Math_min(1, dt / duration))
        if (touches(h, at(elapsed + 1), at(elapsed), p[K_radius])) risk += h[K_damage]
      }
      for (const orb of s.shots) {
        const at = { x: orb.x + orb.vx * duration, y: orb.y + orb.vy * duration }
        if (distance(at, to) < .58) risk += orb[K_damage]
      }
      const difference = target ? Math_abs(distance(to, target) - ideal) : 0
      if ((!exit || risk === 0) && (!best || risk < best.risk || risk === best.risk && difference < best.difference))
        best = { to, v, i, risk, difference }
    }
    return best
  }
  let best = choose(reaction * stride(s), reaction)!
  // A visible fan can be grazed instead of retreating into the next ring.
  if (s.raid?.starCore && s.tick >= p.ready.dash && !hazards.length &&
    s.shots.some(shot => distance(shot, p) < .85)) {
    dash(s, toward(p, s.raid.boss))
    return
  }
  const urgent = hazards.some(h => h.white && h.end - s.tick < 24 && touches(h, p))
  let action: 'wait' | 'step' | 'dash' | 'guard' = best.i ? 'step' : 'wait'
  if (urgent && s.tick >= p[K_ready][K_guard]) {
    guard(s)
    best = { ...best, to: point(p), i: 0 }
    action = V_guard
  } else if (best.risk > 0 && p[K_ready].dash <= s.tick && p[K_guardUntil] <= s.tick &&
    !hazards.some(h => h.white && p[K_ready][K_guard] <= h.end)) {
    const exit = choose(2.2, 17, true)
    if (exit) {
      dash(s, exit.v)
      best = exit
      action = 'dash'
    }
  }
  p[K_destination] = point(best.to)
  s.decisions.push({ tick: s.tick, candidates: 9, selected: best.i, [K_target]: point(best.to), risk: best.risk, action })
}

export function movePlayer(s: ArenaState) {
  const p = s[K_player]
  const pace = stride(s) * (s.mode === 'manual' ? 1 + s.chainMomentum.manualMoveBonus : 1)
  const before = point(p)
  let after: Point
  const enhancedDash = !!(s[K_setup].wideArena && (s[K_setup].starSquad || s.mode === V_manual))
  if (s.tick < p[K_dashUntil]) after = offset(p, p.dashDir, (enhancedDash ? 2.8 / 28 : 2.2 / 17))
  else if (p[K_destination]) {
    const length = distance(p, p[K_destination])
    after = offset(p, toward(p, p[K_destination]), Math_min(pace, length))
    if (length <= pace + EPS) p[K_destination] = undefined
  } else after = offset(p, p.move, pace)
  Object_assign(p, boundedFor(s, after))
  if (distance(p, before) > EPS) {
    p[K_lastMove] = s.tick
    p[K_facing] = toward(before, p)
  }
  return before
}

/** Pre-commit both the collision and the painted footprint. An enraged king adds a fan
 * and independent moving bolts; the old warning never silently follows a player. */
function telegraph(s: ArenaState, e: ArenaEnemy) {
  const lock = point(s[K_player])
  const dir = toward(e, lock)
  const sequence = ++e.sequence
  const furious = s[K_tally].enraged
  const speed = s[K_setup][K_enemy].speed
  const studied = e.role === '王' && s.mode === V_manual ? Math_round((s[K_setup].warning ?? 0) * 120) : 0
  const charge = Math_max(54, Math_round((furious ? 78 : 90) / speed)) + studied
  const base = {
    [K_source]: e.id, [K_start]: s.tick, end: s.tick + charge, sequence, from: point(e), to: lock,
    white: false, [K_damage]: s[K_setup][K_enemy][K_attack] * (s.flow.waves > 1 ? .15 : .23),
  }
  e[K_nextCast] = s.tick + Math_max(charge + 42, Math_round((furious ? 178 : 239) / speed))
  // Reuse the sealed origin, timing and damage; the extra white/barrage flags
  // are specific to that warning. Keep their insertion order for saved traces.
  const warn = (name: string, shape: ArenaHazard['shape'], radius: number, changes: Partial<ArenaHazard> = {}) =>
    s[K_hazards].push({ ...base, name, [K_shape]: shape, ...changes, [K_radius]: radius })
  switch (e.role) {
    case '王': {
      base[K_damage] = s[K_setup][K_enemy][K_attack] * (furious ? 1.18 : 1)
      const pattern = furious ? (sequence + s[K_floor].domain) % 4 : (sequence - 1) % 3
      if (pattern === 0) warn('破阵冲锋', 'line', .68, { white: true, from: boundary(e, scale(dir, -1), s), to: boundary(e, dir, s) })
      else if (pattern === 1) warn('截云扇斩', 'cone', 5.9, { to: offset(e, dir, 5.9) })
      else if (pattern === 2) warn('追魂落雷', 'circle', 1.8)
      else warn('环刃血潮', 'circle', 1.3, { barrage: true, to: point(e) })
      break
    }
    case '追': warn('妖狼扑咬', 'circle', 1.05); break
    case '挡': warn('盾冲', 'cone', 2.4, { to: offset(e, dir, 2.4) }); break
    case '射': warn('追魂矢', 'line', .32, { white: true, to: offset(e, dir, 8) }); break
  }
}

export function moveEnemies(s: ArenaState) {
  const live = s.flow.waves > 1 ? s.enemies : active(s)
  const speed = s[K_setup][K_enemy].speed
  const cap = s.setup.floor <= 3 ? 1 : s.setup.floor <= 15 ? 2 : 3
  let wolves = 0
  for (const e of live) {
    if (e.hp <= 0 || e.spawnTick > s.tick) continue
    const slot = e.role === '追' ? ++wolves : 0
    if (e.wave && e.wave > s.flow.wave) s.flow.wave = e.wave
    if (e[K_openUntil] && e[K_openUntil] <= s.tick) {
      e[K_poise] = e.maxPoise
      e[K_openUntil] = 0
    }
    if (s.tick < s.frozenUntil) { e[K_nextCast]++; continue }
    const timeSlow = ((s.starBuffs?.hongTimeUntil ?? 0) > s.tick || (s.starBuffs?.baiFrostUntil ?? 0) > s.tick || (e.slowUntil ?? 0) > s.tick) ? 0.25 : 1
    const effSpeed = speed * timeSlow
    const age = s.tick - e[K_spawnTick]
    if (age && e.role !== '王' && s.flow.waves > 1) {
      tideStep(s, e, live, age, effSpeed, slot)
    } else if (age && e.role !== '王') {
      const [range, gait] = { 追: [1, 2.4], 挡: [2, 1.2], 射: [4, 1.6] }[e.role]
      const stride = gait * effSpeed / 120
      const reverse = age >= 768 && (age - 768) % 720 < 120
      const walk = reverse ? (e.role === '射' ? stride : -stride) : clamp(distance(e, s[K_player]) - range, stride)
      const ray = toward(e, s[K_player])
      const next = boundedFor(s, offset(e, ray, walk))
      const overlaps = (a: Point) => live.some(other => other.id < e.id && distance(other, a) < e[K_radius] + other[K_radius] - EPS)
      if (overlaps(next) && (!overlaps(e) || age === 1)) {
        const side = boundedFor(s, offset(e, clockwise(scale(ray, -1)), .6))
        if (!overlaps(side)) Object_assign(e, side)
      } else Object_assign(e, next)
    } else if (e.role === '王' && !s[K_hazards][K_length] && s.tick >= e[K_openUntil] && distance(e, s[K_player]) > 6) {
      Object_assign(e, boundedFor(s, offset(e, toward(e, s[K_player]), effSpeed * .022)))
    }
    if (s.tick < e[K_nextCast] || (e.role !== '王' && e[K_openUntil] > s.tick)) continue
    // Make a white edge readable even with three squads on the paper.
    if (s.flow.waves > 1 && s[K_hazards][K_length] >= cap) {
      e[K_nextCast] = s.tick + 24 + (e.id % 6) * 4
      continue
    }
    if (s.flow.waves === 1 && e.role !== '王' && e.id === 1 + Math_floor(s.tick / 240) % 6) {
      Object_assign(e, boundedFor(s, offset(e, clockwise(toward(s[K_player], e)), .5)))
      e.markUntil = s.tick + 72
    }
    telegraph(s, e)
  }
}

// Front runners streak in; the sentry stands between them and the caster.
// Keep feet apart with a small tangential slide, never a .6-step teleport.
// Use scalars here: in a dense tide this path runs 36 × 120 times a second.
function tideStep(s: ArenaState, e: ArenaEnemy, live: ArenaEnemy[], age: number, speed: number, slot: number) {
  const { x, y, id, radius } = e
  const dx = s.player.x - x, dy = s.player.y - y
  const d = Math.sqrt(dx * dx + dy * dy) || 1
  const gait = e.role === '追' ? (age < 96 ? 5.6 : 3.9) : e.role === '挡' ? 2.75 : d < 4.3 ? 1.6 : 3.3
  const pace = gait * speed / 120
  const inner = slot > 0 && slot <= 2
  const reach = inner ? 1.2 : slot ? 2.55 : e.role === '挡' ? 2.35 : 4.3
  const drive = clamp(d - reach, pace) / d
  const orbit = slot > 2 ? (slot % 2 ? 1 : -1) * .28 * pace / d : 0
  let u = dx * drive - dy * orbit, v = dy * drive + dx * orbit
  for (let i = 0; i < live.length; i++) {
    const peer = live[i]
    if (peer.id === id || peer.hp <= 0 || peer.spawnTick > s.tick) continue
    const ax = x - peer.x, ay = y - peer.y
    const r = peer.role !== e.role ? radius + peer.radius + .27
      : e.role === '射' ? 1.65 : inner ? 1.3 : 1.1
    const span = ax * ax + ay * ay
    if (span >= r * r) continue
    // Resolve crowding along the tangent so neighbours spread into
    // distinct angles instead of pushing the back rank into the centre.
    const cross = dx * ay - dy * ax
    const sign = cross === 0 ? (id < peer.id ? -1 : 1) : Math.sign(cross)
    const pressure = peer.role === '挡' && e.role === '挡' ? .6 : .15
    const slide = sign * pressure * (r - Math.sqrt(span)) / d
    u -= dy * slide
    v += dx * slide
  }
  const k = Math.min(1, pace * 1.2 / (Math.sqrt(u * u + v * v) || 1))
  e.x = clamp(x + u * k, arenaHalfX(s))
  e.y = clamp(y + v * k, arenaHalfY(s))
}
