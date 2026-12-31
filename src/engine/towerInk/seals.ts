import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_abs, Math_min, Math_sqrt } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_actual, K_attack, K_config, K_damage, K_dashUntil, K_derived, K_enemies, K_fragmentCrit, K_includes, K_length, K_mechanisms, K_mireUntil, K_moments, K_momentum, K_orbit, K_origin, K_player, K_poisonBurst, K_radius, K_setup, K_spawnTick, K_split, K_start, K_target, K_venom, V_poison, V_sword, V_thunder } = fields
import { cue, impact, sealStrike, echoStrike } from './exchange'
import { inRange, point } from './geometry'
import type { ArenaEnemy, ArenaHit, ArenaState, Point } from './types'

type Ranks = NonNullable<ArenaState['setup']['mechanisms']>

const inactive = (s: ArenaState, e: ArenaEnemy) => !e.hp || e[K_spawnTick] > s.tick

/** Select the next live contact without sorting or building a new crowd each
 * link. Roster order is id order; equal distances always go to the first. */
function closest(s: ArenaState, from: Point, radius: number, skip?: readonly ArenaEnemy[]) {
  let best: ArenaEnemy | undefined
  let least = radius * radius
  for (const e of s[K_enemies]) {
    if (inactive(s, e) || skip?.[K_includes](e)) continue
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
  s.flow.clouds.push({ kind: '毒雾', from: point(center), to: point(center), [K_radius]: radius,
    [K_start]: s.tick, end: s.tick + 150, q: false })
}

function stain(s: ArenaState, origin: Point, rank: number, depth: number) {
  const radius = rank === 2 ? 3.1 : 2.42
  cue(s, '毒爆', origin, origin, radius, 42)
  let contacts = 0
  for (const e of s[K_enemies]) {
    if (inactive(s, e) || !inRange(origin, e, radius)) continue
    e[K_mireUntil] = s.tick + 144
    impact(s, e, '毒爆', (rank === 2 ? 51 : 40) * (.87 ** depth), .12, {[K_derived]: true, infectionDepth: depth + 1})
    if (++contacts >= 5) break
  }
  if (contacts) {
    s[K_poisonBurst] = true
    s[K_moments].add(V_poison)
  }
}

function fumes(s: ArenaState, m: Ranks) {
  const f = s.flow
  let keep = 0
  for (const area of f.clouds) {
    if (s.tick >= area.end) continue
    f.clouds[keep++] = area
    if ((s.tick - area[K_start]) % 30 !== 0) continue
    for (const e of s[K_enemies]) {
      if (inactive(s, e) || !inRange(area.to, e, area[K_radius])) continue
      e[K_mireUntil] = s.tick + 144
      sealStrike(s, e, '毒雾', 15 + 5 * m[K_venom], .05)
      s[K_moments].add(V_poison)
    }
  }
  f.clouds[K_length] = keep
  // A body can enter this queue only once. Stagger clusters of two so the
  // next generation is a readable travelling detonation, not a recursive call.
  if (f.bursts[K_length] && s.tick >= f.burstAt) {
    const take = Math_min(2, f.bursts[K_length])
    for (let i = 0; i < take; i++) {
      const { [K_origin]: origin, depth } = f.bursts[i]
      stain(s, origin, m[K_venom], depth)
    }
    f.bursts.splice(0, take)
    f.burstAt = s.tick + 8
  }
}

/** A relay may only travel to a different body. A lone king grounds a
 * single bolt. A live infected host conducts one early detonation. */
function lightning(s: ArenaState, origin: ArenaEnemy, m: Ranks, sprung: boolean) {
  const route: ArenaEnemy[] = []
  let last: Point = sprung ? origin : s[K_player]
  let next = origin.hp && !sprung ? origin : closest(s, origin, 4.75, [origin])
  if (!next && origin.hp) { next = origin; last = s[K_player] }
  let power = sprung ? 26 : 35
  while (next && route[K_length] < m.storm + 2) {
    const host = next
    route.push(host)
    cue(s, '链雷', last, host, .32, 38)
    const primed = (host[K_mireUntil] ?? 0) > s.tick
    sealStrike(s, host, '链雷', power, .16)
    s[K_moments].add(V_thunder)
    if (primed && m[K_venom] && host.hp && s.tick >= s.flow.triggerAt) {
      stain(s, host, m[K_venom], 0)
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
  const count = m[K_split] + 1
  let relay: ArenaEnemy | undefined
  for (let i = 0; i < count; i++) {
    const e = closest(s, first, 6, visited) ?? (first.hp ? first : undefined)
    if (!e) break
    visited.push(e)
    const dir = (i % 2 ? 1 : -1) * (.35 + .24 * i)
    const at = { x: origin.x + .28 * dir, y: origin.y + dir }
    s.flow[K_fragmentCrit] += s[K_setup][K_player].crit
    const accrued = s.flow[K_fragmentCrit] >= 1
    if (accrued) s.flow[K_fragmentCrit]--
    const bright = accrued || (critical && !i)
    cue(s, '分剑', at, e, .34, 40)
    impact(s, e, '分剑', e === first ? 16 : 40, .15, {[K_derived]: true, shardCritical: bright})
    if (bright && !relay) relay = e
    s[K_moments].add(V_sword)
  }
  if (relay && m.storm) lightning(s, relay, m, true)
  if (critical) {
    const shadow = first.hp ? first : closest(s, first, 6)
    if (shadow) {
      cue(s, '虚空剑', { x: shadow.x + .6, y: shadow.y - 1.42 }, shadow, .4, 48)
      sealStrike(s, shadow, '虚空剑', 45, .4)
      s[K_moments].add(V_sword)
    }
  }
}

function constellation(s: ArenaState, m: Ranks) {
  const p = s[K_player]
  if (s.tick % 42 === 17) {
    let cuts = 0
    for (const e of s[K_enemies]) {
      if (inactive(s, e)) continue
      const dx = e.x - p.x, dy = e.y - p.y
      const d = Math_sqrt(dx * dx + dy * dy)
      if (Math_min(Math_abs(d - 1.55), Math_abs(d - 2.65)) > e[K_radius] + .38) continue
      cue(s, '星环', p, e, .4, 25)
      sealStrike(s, e, '星环', 18, .12)
      s[K_moments].add('star')
      if (++cuts >= 3) break
    }
  }
  if (s.tick < 74 || (s.tick - 74) % (m[K_orbit] === 2 ? 139 : 192)) return
  const lead = closest(s, p, 9)
  if (!lead) return
  const center = point(lead)
  cue(s, '星阵', { x: center.x, y: center.y - 2.4 }, center, 1.75, 61)
  s[K_moments].add('star')
  let n = 0
  for (const e of s[K_enemies]) {
    if (inactive(s, e) || !inRange(center, e, 1.75)) continue
    sealStrike(s, e, '星阵', 62, .48)
    if (++n >= m[K_orbit] + 2) break
  }
  if (m[K_split]) fan(s, lead, m, false, center)
}

function parry(s: ArenaState, m: Ranks, attacker: ArenaEnemy) {
  const p = s[K_player]
  const radius = 2.65 + .7 * m.bell
  for (const e of s[K_enemies]) {
    if (inactive(s, e) || !inRange(p, e, radius)) continue
    sealStrike(s, e, '金钟', 48 * s.flow.bellPower, .35)
  }
  if (m[K_venom] && (attacker[K_mireUntil] ?? 0) > s.tick) stain(s, attacker, m[K_venom], 0)
}

function react(s: ArenaState, hit: ArenaHit, m: Ranks) {
  const foe = s[K_enemies][hit[K_target] - 1] ?? s[K_enemies].find(e => e.id === hit[K_target])
  if (!foe) return
  const f = s.flow, p = s[K_player]
  if (m.bell && hit.kind === '化解') parry(s, m, foe)
  if (m.bell && s.tick > f.bellAt && s.tick < f.bladeUntil) {
    f.bladeUntil = 0
    cue(s, '巨刃', p, foe, 2.25, 54)
    for (const e of s[K_enemies]) {
      if (inactive(s, e) || !inRange(foe, e, 2.25)) continue
      sealStrike(s, e, '巨刃', 122, m.bell === 2 ? 5.5 : 3.2)
    }
  }
  if (m[K_venom] && s.tick >= f.contactMistAt) {
    cloud(s, foe, m[K_venom])
    f.contactMistAt = s.tick + 126
  }
  if (m[K_split] && s.tick >= f.splitAt) {
    fan(s, foe, m, !!hit.critical, p)
    f.splitAt = s.tick + 48
  }
  if (m.storm && s.tick >= f.stormAt) {
    lightning(s, foe, m, false)
    f.stormAt = s.tick + 54
  }
  // Carry a little real overkill into the crowd, never into the king. The
  // sweep is bounded; it cannot recursively start a second wave of sweeps.
  if (f.waves > 1 && !foe.hp && f.streak >= 2 && hit[K_damage] > hit[K_actual] && s.tick >= f.echoAt) {
    f.echoAt = s.tick + 20
    const taken: ArenaEnemy[] = []
    const cap = f[K_momentum] >= 40 ? 4 : 3
    let spill = Math_min(s[K_config][K_attack] * 1.4, hit[K_damage] - hit[K_actual])
    while (spill > .0001 && taken[K_length] < cap) {
      const next = closest(s, foe, 3.15, taken)
      if (!next) break
      taken.push(next)
      cue(s, '余势', foe, next, .33, 28)
      const hit = echoStrike(s, next, '余势', spill, true)
      spill -= hit?.[K_actual] ?? spill
    }
  }
}

export function stepSeals(s: ArenaState, previous: Point, afterCounter = false) {
  const m = s[K_setup][K_mechanisms]
  if (!m) return
  const f = s.flow
  if (!afterCounter && m[K_venom] && s[K_player][K_dashUntil] === s.tick + 17) cloud(s, previous, m[K_venom])
  for (const hit of f.roots) react(s, hit, m)
  f.roots[K_length] = 0
  if (afterCounter) return
  if (m[K_orbit]) constellation(s, m)
  if (m[K_venom]) fumes(s, m)
}
