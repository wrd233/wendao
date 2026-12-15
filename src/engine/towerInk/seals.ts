import { cue, strike } from './exchange'
import { inRange, point } from './geometry'
import type { ArenaEnemy, ArenaHit, ArenaState, Point } from './types'

type Ranks = NonNullable<ArenaState['setup']['mechanisms']>

/** Select the next live contact without sorting or building a new crowd each
 * link. Roster order is id order; equal distances always go to the first. */
function closest(s: ArenaState, from: Point, radius: number, skip?: readonly ArenaEnemy[]) {
  let best: ArenaEnemy | undefined
  let least = radius * radius
  for (const e of s.enemies) {
    if (!e.hp || e.spawnTick > s.tick || skip?.includes(e)) continue
    const x = from.x - e.x, y = from.y - e.y
    const dist = x * x + y * y
    if (dist < least) { least = dist; best = e }
  }
  return best
}

function cloud(s: ArenaState, center: Point, rank: number) {
  const radius = rank === 2 ? 2.18 : 1.78
  cue(s, '毒雾', center, center, radius, 150)
  // A collision volume is geometry, not the canvas's discretionary draw list.
  s.flow.clouds.push({ kind: '毒雾', from: point(center), to: point(center), radius,
    start: s.tick, end: s.tick + 150, q: false })
}

function stain(s: ArenaState, origin: Point, rank: number, depth: number) {
  const radius = rank === 2 ? 3.1 : 2.42
  cue(s, '毒爆', origin, origin, radius, 42)
  let contacts = 0
  for (const e of s.enemies) {
    if (!e.hp || e.spawnTick > s.tick || !inRange(origin, e, radius)) continue
    e.mireUntil = s.tick + 144
    strike(s, e, { kind: '毒爆', percent: (rank === 2 ? 51 : 40) * (.87 ** depth),
      poise: .12, derived: true, infectionDepth: depth + 1 })
    if (++contacts >= 5) break
  }
  if (contacts) {
    s.poisonBurst = true
    s.moments.add('poison')
  }
}

function fumes(s: ArenaState, m: Ranks) {
  const f = s.flow
  let keep = 0
  for (const area of f.clouds) {
    if (s.tick >= area.end) continue
    f.clouds[keep++] = area
    if ((s.tick - area.start) % 30 !== 0) continue
    for (const e of s.enemies) {
      if (!e.hp || e.spawnTick > s.tick || !inRange(area.to, e, area.radius)) continue
      e.mireUntil = s.tick + 144
      strike(s, e, { kind: '毒雾', percent: 15 + 5 * m.venom, poise: .05, derived: true })
      s.moments.add('poison')
    }
  }
  f.clouds.length = keep
  // A body can enter this queue only once. Stagger clusters of two so the
  // next generation is a readable travelling detonation, not a recursive call.
  if (f.bursts.length && s.tick >= f.burstAt) {
    const take = Math.min(2, f.bursts.length)
    for (let i = 0; i < take; i++) {
      const { origin, depth } = f.bursts[i]
      stain(s, origin, m.venom, depth)
    }
    f.bursts.splice(0, take)
    f.burstAt = s.tick + 8
  }
}

/** A relay may only travel to a different body. A lone king grounds a
 * single bolt. A live infected host conducts one early detonation. */
function lightning(s: ArenaState, origin: ArenaEnemy, m: Ranks, sprung: boolean) {
  const route: ArenaEnemy[] = []
  let last: Point = sprung ? origin : s.player
  let next = origin.hp && !sprung ? origin : closest(s, origin, 4.75, [origin])
  if (!next && origin.hp) { next = origin; last = s.player }
  let power = sprung ? 26 : 35
  while (next && route.length < m.storm + 2) {
    const host = next
    route.push(host)
    cue(s, '链雷', last, host, .32, 38)
    const primed = (host.mireUntil ?? 0) > s.tick
    strike(s, host, { kind: '链雷', percent: power, poise: .16, derived: true })
    s.moments.add('thunder')
    if (primed && m.venom && host.hp && s.tick >= s.flow.triggerAt) {
      stain(s, host, m.venom, 0)
      s.flow.triggerAt = s.tick + 72
    }
    power *= .85
    last = host
    next = closest(s, host, 4.75, route)
  }
}

/** No secondary hit goes back to the primary listeners. There are just two
 * deliberate bridges: formation → blades, and the first critical blade → arc.
 * Two proc lanes are independent of normal crit/dodge and bloodline clocks. */
function fan(s: ArenaState, first: ArenaEnemy, m: Ranks, critical: boolean, origin: Point) {
  const visited: ArenaEnemy[] = [first]
  const count = m.split + 1
  let relay: ArenaEnemy | undefined
  for (let i = 0; i < count; i++) {
    const e = closest(s, first, 6, visited) ?? (first.hp ? first : undefined)
    if (!e) break
    visited.push(e)
    const dir = (i % 2 ? 1 : -1) * (.35 + .24 * i)
    const at = { x: origin.x + .28 * dir, y: origin.y + dir }
    s.flow.fragmentCrit += s.setup.player.crit
    const accrued = s.flow.fragmentCrit >= 1
    if (accrued) s.flow.fragmentCrit--
    const bright = accrued || (critical && !i)
    cue(s, '分剑', at, e, .34, 40)
    strike(s, e, { kind: '分剑', percent: e === first ? 16 : 40, poise: .15, derived: true, shardCritical: bright })
    if (bright && !relay) relay = e
    s.moments.add('sword')
  }
  if (relay && m.storm) lightning(s, relay, m, true)
  if (critical) {
    const shadow = first.hp ? first : closest(s, first, 6)
    if (shadow) {
      cue(s, '虚空剑', { x: shadow.x + .6, y: shadow.y - 1.42 }, shadow, .4, 48)
      strike(s, shadow, { kind: '虚空剑', percent: 45, poise: .4, derived: true })
      s.moments.add('sword')
    }
  }
}

function constellation(s: ArenaState, m: Ranks) {
  const p = s.player
  if (s.tick % 42 === 17) {
    let cuts = 0
    for (const e of s.enemies) {
      if (!e.hp || e.spawnTick > s.tick) continue
      const dx = e.x - p.x, dy = e.y - p.y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (Math.min(Math.abs(d - 1.55), Math.abs(d - 2.65)) > e.radius + .38) continue
      cue(s, '星环', p, e, .4, 25)
      strike(s, e, { kind: '星环', percent: 18, poise: .12, derived: true })
      s.moments.add('star')
      if (++cuts >= 3) break
    }
  }
  if (s.tick < 74 || (s.tick - 74) % (m.orbit === 2 ? 139 : 192)) return
  const lead = closest(s, p, 9)
  if (!lead) return
  const center = point(lead)
  cue(s, '星阵', { x: center.x, y: center.y - 2.4 }, center, 1.75, 61)
  s.moments.add('star')
  let n = 0
  for (const e of s.enemies) {
    if (!e.hp || e.spawnTick > s.tick || !inRange(center, e, 1.75)) continue
    strike(s, e, { kind: '星阵', percent: 62, poise: .48, derived: true })
    if (++n >= m.orbit + 2) break
  }
  if (m.split) fan(s, lead, m, false, center)
}

function parry(s: ArenaState, m: Ranks, attacker: ArenaEnemy) {
  const p = s.player
  const radius = 2.65 + .7 * m.bell
  for (const e of s.enemies) {
    if (!e.hp || e.spawnTick > s.tick || !inRange(p, e, radius)) continue
    strike(s, e, { kind: '金钟', percent: 48 * s.flow.bellPower, poise: .35, derived: true })
  }
  if (m.venom && (attacker.mireUntil ?? 0) > s.tick) stain(s, attacker, m.venom, 0)
}

function react(s: ArenaState, hit: ArenaHit, m: Ranks) {
  const foe = s.enemies[hit.target - 1]
  const f = s.flow, p = s.player
  if (m.bell && hit.kind === '化解') parry(s, m, foe)
  if (m.bell && s.tick > f.bellAt && s.tick < f.bladeUntil) {
    f.bladeUntil = 0
    cue(s, '巨刃', p, foe, 2.25, 54)
    for (const e of s.enemies) {
      if (!e.hp || e.spawnTick > s.tick || !inRange(foe, e, 2.25)) continue
      strike(s, e, { kind: '巨刃', percent: 122, poise: m.bell === 2 ? 5.5 : 3.2, derived: true })
    }
  }
  if (m.venom && s.tick >= f.contactMistAt) {
    cloud(s, foe, m.venom)
    f.contactMistAt = s.tick + 126
  }
  if (m.split && s.tick >= f.splitAt) {
    fan(s, foe, m, !!hit.critical, p)
    f.splitAt = s.tick + 48
  }
  if (m.storm && s.tick >= f.stormAt) {
    lightning(s, foe, m, false)
    f.stormAt = s.tick + 54
  }
  // Carry a little real overkill into the crowd, never into the king. The
  // sweep is bounded; it cannot recursively start a second wave of sweeps.
  if (f.waves > 1 && !foe.hp && f.streak >= 2 && hit.damage > hit.actual && s.tick >= f.echoAt) {
    f.echoAt = s.tick + 20
    const taken: ArenaEnemy[] = []
    const cap = f.momentum >= 40 ? 4 : 3
    let spill = Math.min(s.config.attack * 1.4, hit.damage - hit.actual)
    while (spill > .0001 && taken.length < cap) {
      const next = closest(s, foe, 3.15, taken)
      if (!next) break
      taken.push(next)
      cue(s, '余势', foe, next, .33, 28)
      const hit = strike(s, next, { kind: '余势', absolute: spill, percent: 100,
        settled: true, poise: 0, derived: true })
      spill -= hit?.actual ?? spill
    }
  }
}

export function stepSeals(s: ArenaState, previous: Point, afterCounter = false) {
  const m = s.setup.mechanisms
  if (!m) return
  const f = s.flow
  if (!afterCounter && m.venom && s.player.dashUntil === s.tick + 17) cloud(s, previous, m.venom)
  for (const hit of f.roots) react(s, hit, m)
  f.roots.length = 0
  if (afterCounter) return
  if (m.orbit) constellation(s, m)
  if (m.venom) fumes(s, m)
}
