import * as builtins from '../../data/natalCraft/builtinRules'
const { Math_ceil, Math_cos, Math_floor, Math_max, Math_min, Math_round, Math_sin, Number_isFinite, Number_isInteger } = builtins
import * as fields from '../../data/natalCraft/compactKeys'
const { K_carryCharge, K_carryMomentum, K_charge, K_charge12, K_creatures, K_effects, K_enemies, K_enemy, K_every, K_floor, K_fragmentCrit, K_length, K_maxHp, K_mechanisms, K_momentum, K_nextCast, K_openUntil, K_orbit, K_origin, K_player, K_poise, K_radius, K_reflux, K_shield, K_spawnTick, K_split, K_start, K_venom, K_venomUntil } = fields
import type { InkSetup } from '../towerFusion'
import { bounded, point } from './geometry'
import type { ArenaEnemy, ArenaState, InkFlow } from './types'

/** No game save fields: the procession only lives for this one battle. */
function wavesFor(floor: number) {
  if (floor <= 3) return 2
  return floor > 20 || (floor > 4 && floor % 5 === 4) ? 4 : 3
}

export function newFlow(setup: InkSetup): InkFlow {
  const m = setup[K_mechanisms]
  const modern = m !== undefined
  if (modern) {
    if (!m || ![m[K_split], m.storm, m[K_venom], m.bell, m[K_orbit], m[K_reflux]]
      [K_every](rank => rank === 0 || rank === 1 || rank === 2)) throw new RangeError('战印缺损')
    for (const value of [setup[K_carryMomentum], setup[K_carryCharge]]) {
      if (value !== undefined && (!Number_isFinite(value) || value < 0 || value > 100)) {
        throw new RangeError('前一阵的余势有误')
      }
    }
    if (setup[K_carryMomentum] !== undefined && !Number_isInteger(setup[K_carryMomentum])) throw new RangeError('剑势未聚成')
  }
  const opening = !modern || setup[K_floor] % 5 === 1 ? 0 : (setup[K_carryMomentum] ?? 0)
  return {
    [K_momentum]: opening, opening, streak: 0, bestStreak: 0, kills: 0, picked: 0,
    wave: 1, waves: modern && !setup[K_enemy].boss ? wavesFor(setup.floor) : 1, beads: [],
    lastKill: -1000, earned: 0, pickTone: 0,
    roots: [], bursts: [], clouds: [], echoAt: 0, splitAt: 0, stormAt: 0,
    contactMistAt: 0, triggerAt: 0, [K_fragmentCrit]: 0, burstAt: 0,
    bellAt: -1, bladeUntil: 0, bellPower: 1,
    [K_shield]: 0, shieldUntil: 0, leechAt: 0,
  }
}

const weighting = { 追: 4, 挡: 7, 射: 3, 王: 1 } as const
const reinforcement = ['追', '追', '射', '追', '挡', '追', '射', '追', '挡', '追'] as const
const fanAngles = [-.32, .32, 0, 0, .74, -.74]
const creature = { 追: 0, 挡: 1, 射: 2 } as const
const baseName = { 追: '疾影妖狼', 挡: '玄甲盾妖', 射: '朱焰妖师' } as const

/** From floor 21 the 812 atlas still decides the vanguard. Wings arrive in narrow files, then
 * converge from opposite banks. All bodies share ONE health pool in 1/10⁴ HP.
 * Schedule once per floor; there is no per-frame seeding or random respawn. */
export function deployTide(setup: InkSetup, line: ArenaEnemy[]) {
  if (!setup[K_mechanisms] || setup[K_enemy].boss) return line
  const place = (setup[K_floor] - 1) % 5
  const floor = setup.floor
  const waves = wavesFor(floor)
  const count = floor <= 4 ? 6 + 2 * place : floor <= 20 ? 14 + 2 * place : 24 + 4 * place
  const flank = floor % 2 ? -1 : 1
  // Keep the atlas vanguard for mature tides. Smaller squads enter as a fan.
  if (floor <= 20) line.length = 0
  const first = line.length
  for (const e of line) {
    e.spawnTick = 0
    e.wave = 1
    e.nextCast = 112 + 17 * e.id
    e.poise = e.maxPoise = e.role === '挡' ? 4 : 2
  }
  const groups = waves - Number(first > 0)
  const size = count - first
  for (let i = first; i < count; i++) {
    const group = Math_floor((i - first) * groups / size)
    const offset = i - first - Math_ceil(group * size / groups)
    const wave = first ? group : group - 1
    const role = first ? reinforcement[(offset + place + wave * 2) % reinforcement.length]
      : floor === 1 ? '追' : offset === 2 ? '挡' : floor >= 3 && offset === 3 ? '射' : '追'
    const lane = first && wave === 2 ? Math_floor(offset / 2) : offset
    let x: number, y: number
    if (first) {
      const side = wave === 2 ? (offset % 2 ? -flank : flank) : wave === 0 ? flank : -flank
      const depth = 5.15 + .54 * (lane % 3) + (role === '射' ? 1.1 : 0)
      const row = ((lane % 5) - 2) * .92 + (lane >= 5 ? .42 : 0)
      const angle = (place - 1.5) * .34 + wave * .5
      x = side * (depth * Math_cos(angle) - row * Math_sin(angle))
      y = side * (depth * Math_sin(angle) + row * Math_cos(angle))
    } else {
      const angle = (wave + 1) * 2.1 + fanAngles[offset]
      const range = (wave < 0 ? 2.2 : 4.1) + (role === '射' ? 2.2 : offset >= 2 ? 1.05 : 0)
      x = range * Math_cos(angle)
      y = range * Math_sin(angle)
    }
    const spawnTick = wave < 0 ? 0 : 74 + 86 * wave + (floor <= 4 ? 0 : 2 * offset)
    const poise = role === '挡' ? 4 : 2
    line.push({
      ...bounded({ x, y }), id: i + 1,
      role, name: setup[K_enemy][K_creatures]?.[creature[role]] ?? baseName[role],
      [K_spawnTick]: spawnTick, wave: wave + 2,
      [K_radius]: role === '挡' ? .33 : .26,
      hp: 0, [K_maxHp]: 0, [K_poise]: poise, maxPoise: poise,
      [K_openUntil]: 0, [K_venomUntil]: 0, markUntil: 0,
      [K_nextCast]: spawnTick + (role === '射' ? 118 : 155) + 11 * (lane % 4),
      sequence: 0,
    })
  }
  let mass = 0
  for (const e of line) mass += weighting[e.role]
  const quantum = Math_floor(setup[K_enemy].hp * 10000 / mass)
  let spent = 0
  for (let i = 1; i < line[K_length]; i++) {
    const amount = weighting[line[i].role] * quantum
    line[i].hp = line[i][K_maxHp] = amount / 10000
    spent += amount
  }
  line[0].hp = line[0][K_maxHp] = Math_round(setup[K_enemy].hp * 10000 - spent) / 10000
  // The integer remainder belongs to id 1. Cancel binary addition drift
  // on the last addend without changing a single 1/10000 HP unit.
  let prefix = 0
  for (let i = 0; i < count - 1; i++) prefix += line[i].hp
  line[count - 1].hp = line[count - 1].maxHp = setup.enemy.hp - prefix
  return line
}

// The next living body in the ordered roster is either active or the
// earliest reinforcement. If a build ate an entire wing in one gesture,
// pull in the remaining schedule as a unit. Never change a visible tell,
// never stack all future bodies on one tick, never mint another enemy.
export function waveCleared(s: ArenaState) {
  const front = s[K_enemies].find(e => e.hp > 0)
  if (!front) return true
  if (s.flow.waves === 1) return false
  const lead = s.setup.ecologyV2 ? 84 : 6
  const shift = front[K_spawnTick] - s.tick - lead
  if (shift > 0) {
    for (const e of s[K_enemies]) if (e[K_spawnTick] > s.tick) {
      e[K_spawnTick] -= shift
      e[K_nextCast] -= shift
      if (s.setup.ecologyV2 && e.abilityCd) e.abilityCd -= shift
    }
  }
  return false
}

const streakWindow = 204
/** Only the one transition from a living enemy to zero calls this. A bead is
 * an in-battle resource: neither this file nor the result ever pays currency. */
export function fallen(s: ArenaState, foe: ArenaEnemy, derived = false) {
  const f = s.flow
  if (f.waves === 1 && !s.setup.grandStage) return
  f.kills++
  f.streak = s.tick - f.lastKill <= streakWindow ? f.streak + 1 : 1
  f.lastKill = s.tick
  f.bestStreak = Math_max(f.bestStreak, f.streak)
  const gold = f.streak % 5 === 0
  const angle = foe.id * 2.39996322973
  const spread = .42 + .08 * (foe.id % 4)
  f.beads.push({
    ...point(foe), id: foe.id, derived, [K_origin]: point(foe), [K_start]: s.tick, end: s.tick + 39 + foe.id % 8,
    arcX: spread * Math_cos(angle), arcY: spread * Math_sin(angle), gold,
  })
}

/** A jade mote spirals out for ten ticks, then follows the moving palm. No
 * frame callbacks or object churn along the curve. Late motes settle at the
 * final blow, so victory is durable before the next painted frame. */
export function gather(s: ArenaState, sweep: boolean) {
  const f = s.flow, p = s[K_player], beads = f.beads
  if (s.tick - f.lastKill > streakWindow) f.streak = 0
  if (!beads[K_length]) return
  let keep = 0, gain = 0, gold = false
  const picked = f.picked
  for (const b of beads) {
    if (b.end <= s.tick || sweep) {
      f.picked++
      f.earned += b.gold ? 2 : 1
      // Classical four-tide encounters have no chain charge bonus or star
      // orbs. Concentrate their burst on the native gold bead. A derived
      // finisher never grants charge, even on the fifth kill.
      if (!b.derived) gain += b.gold ? (s.setup.grandStage || s.setup.ecologyV2 ? 3 : 4) : 1
      gold ||= b.gold
      continue
    }
    const age = s.tick - b[K_start]
    if (age <= 10) {
      const u = age * (20 - age) / 100
      b.x = b[K_origin].x + u * b.arcX
      b.y = b[K_origin].y + u * b.arcY
    } else {
      const u = (age - 10) / (b.end - b[K_start] - 10)
      const a = u * u * (3 - 2 * u), bow = 4.5 * u * (1 - u)
      b.x = (1 - a) * (b[K_origin].x + b.arcX) + a * p.x - bow * b.arcY
      b.y = (1 - a) * (b[K_origin].y + b.arcY) + a * p.y + bow * b.arcX
    }
    beads[keep++] = b
  }
  beads[K_length] = keep
  if (picked === f.picked) return
  p[K_charge12] = Math_min(1200, p[K_charge12] + gain * 12 * (1 + s.chainMomentum.chargeGainBonus))
  p[K_charge] = p[K_charge12] / 12
  // Four floors can fill the seal. Long strings reach the floor cap earlier.
  f[K_momentum] = Math_min(100, f.opening + Math_min(25, Math_floor(25 * f.earned / Math.max(1, s.enemies.length))))
  if (s.tick >= f.pickTone || sweep) {
    s[K_effects].push({ kind: '拾珠', from: point(p), to: point(p), [K_start]: s.tick, end: s.tick + 21,
      [K_radius]: gold ? .85 : .5, q: false })
    f.pickTone = s.tick + 6
  }
}
