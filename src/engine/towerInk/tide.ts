import type { InkSetup } from '../towerFusion'
import { bounded, point } from './geometry'
import type { ArenaEnemy, ArenaState, InkFlow } from './types'

/** No game save fields: the procession only lives for this one battle. */
export function newFlow(setup: InkSetup): InkFlow {
  const m = setup.mechanisms
  const modern = m !== undefined
  if (modern) {
    if (!m || ![m.split, m.storm, m.venom, m.bell, m.orbit, m.reflux]
      .every(rank => rank === 0 || rank === 1 || rank === 2)) throw new RangeError('战印缺损')
    for (const value of [setup.carryMomentum, setup.carryCharge]) {
      if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 100)) {
        throw new RangeError('前一阵的余势有误')
      }
    }
    if (setup.carryMomentum !== undefined && !Number.isInteger(setup.carryMomentum)) throw new RangeError('剑势未聚成')
  }
  const opening = !modern || setup.floor % 5 === 1 ? 0 : (setup.carryMomentum ?? 0)
  return {
    momentum: opening, opening, streak: 0, bestStreak: 0, kills: 0, picked: 0,
    wave: 1, waves: modern && !setup.enemy.boss ? 4 : 1, beads: [],
    lastKill: -1000, earned: 0, pickTone: 0,
    roots: [], bursts: [], clouds: [], echoAt: 0, splitAt: 0, stormAt: 0,
    contactMistAt: 0, triggerAt: 0, fragmentCrit: 0, burstAt: 0,
    bellAt: -1, bladeUntil: 0, bellPower: 1,
    shield: 0, shieldUntil: 0, leechAt: 0,
  }
}

const weighting = { 追: 4, 挡: 7, 射: 3, 王: 1 } as const
const reinforcement = ['追', '追', '射', '追', '挡', '追', '射', '追', '挡', '追'] as const
const creature = { 追: 0, 挡: 1, 射: 2 } as const
const baseName = { 追: '疾影妖狼', 挡: '玄甲盾妖', 射: '朱焰妖师' } as const

/** The 812 atlas still decides the vanguard. Wings arrive in narrow files, then
 * converge from opposite banks. All bodies share ONE health pool in 1/10⁴ HP.
 * Schedule once per floor; there is no per-frame seeding or random respawn. */
export function deployTide(setup: InkSetup, line: ArenaEnemy[]) {
  if (!setup.mechanisms || setup.enemy.boss) return line
  const place = (setup.floor - 1) % 5
  const count = 24 + 4 * place
  const flank = setup.floor % 2 ? -1 : 1
  for (const e of line) {
    e.spawnTick = 0
    e.wave = 1
    e.nextCast = 112 + 17 * e.id
    e.poise = e.maxPoise = e.role === '挡' ? 4 : 2
  }
  let mass = 0
  for (const e of line) mass += weighting[e.role]
  for (let i = 6; i < count; i++) {
    const index = i - 6
    const wave = Math.floor(index * 3 / (count - 6))
    const offset = index - Math.ceil(wave * (count - 6) / 3)
    const role = reinforcement[(offset + place + wave * 2) % reinforcement.length]
    const side = wave === 2 ? (offset % 2 ? -flank : flank) : wave === 0 ? flank : -flank
    const lane = wave === 2 ? Math.floor(offset / 2) : offset
    const depth = 5.15 + .54 * (lane % 3) + (role === '射' ? 1.1 : 0)
    const row = ((lane % 5) - 2) * .92 + (lane >= 5 ? .42 : 0)
    const angle = (place - 1.5) * .34 + wave * .5
    const x = depth * Math.cos(angle) - row * Math.sin(angle)
    const y = depth * Math.sin(angle) + row * Math.cos(angle)
    const spawnTick = 74 + 86 * wave + 5 * offset
    const poise = role === '挡' ? 4 : 2
    line.push({
      ...bounded({ x: x * side, y: y * side }), id: i + 1,
      role, name: setup.enemy.creatures?.[creature[role]] ?? baseName[role],
      spawnTick, wave: wave + 2,
      radius: role === '挡' ? .33 : .26,
      hp: 0, maxHp: 0, poise, maxPoise: poise,
      openUntil: 0, venomUntil: 0, markUntil: 0,
      nextCast: spawnTick + (role === '射' ? 118 : 155) + 11 * (lane % 4),
      sequence: 0,
    })
    mass += weighting[role]
  }
  const quantum = Math.floor(setup.enemy.hp * 10000 / mass)
  let spent = 0
  for (let i = 1; i < line.length; i++) {
    const amount = weighting[line[i].role] * quantum
    line[i].hp = line[i].maxHp = amount / 10000
    spent += amount
  }
  line[0].hp = line[0].maxHp = Math.round(setup.enemy.hp * 10000 - spent) / 10000
  return line
}

// The next living body in the ordered roster is either active or the
// earliest reinforcement. If a build ate an entire wing in one gesture,
// pull in the remaining schedule as a unit. Never change a visible tell,
// never stack all future bodies on one tick, never mint another enemy.
export function waveCleared(s: ArenaState) {
  const front = s.enemies.find(e => e.hp > 0)
  if (!front) return true
  if (s.flow.waves === 1) return false
  const shift = front.spawnTick - s.tick - 12
  if (shift > 0) {
    for (const e of s.enemies) if (e.spawnTick > s.tick) {
      e.spawnTick -= shift
      e.nextCast -= shift
    }
  }
  return false
}

const streakWindow = 204
/** Only the one transition from a living enemy to zero calls this. A bead is
 * an in-battle resource: neither this file nor the result ever pays currency. */
export function fallen(s: ArenaState, foe: ArenaEnemy) {
  const f = s.flow
  if (f.waves === 1) return
  f.kills++
  f.streak = s.tick - f.lastKill <= streakWindow ? f.streak + 1 : 1
  f.lastKill = s.tick
  f.bestStreak = Math.max(f.bestStreak, f.streak)
  const gold = f.streak % 5 === 0
  const angle = foe.id * 2.39996322973
  const spread = .42 + .08 * (foe.id % 4)
  f.beads.push({
    ...point(foe), id: foe.id, origin: point(foe), start: s.tick, end: s.tick + 39 + foe.id % 8,
    arcX: spread * Math.cos(angle), arcY: spread * Math.sin(angle), gold,
  })
}

/** A jade mote spirals out for ten ticks, then follows the moving palm. No
 * frame callbacks or object churn along the curve. Late motes settle at the
 * final blow, so victory is durable before the next painted frame. */
export function gather(s: ArenaState, sweep: boolean) {
  const f = s.flow, p = s.player, beads = f.beads
  if (s.tick - f.lastKill > streakWindow) f.streak = 0
  if (!beads.length) return
  let keep = 0, gain = 0, gold = false
  for (const b of beads) {
    if (b.end <= s.tick || sweep) {
      f.picked++
      f.earned += b.gold ? 2 : 1
      gain += b.gold ? 3 : 1
      gold ||= b.gold
      continue
    }
    const age = s.tick - b.start
    if (age <= 10) {
      const u = age * (20 - age) / 100
      b.x = b.origin.x + u * b.arcX
      b.y = b.origin.y + u * b.arcY
    } else {
      const u = (age - 10) / (b.end - b.start - 10)
      const a = u * u * (3 - 2 * u), bow = 4.5 * u * (1 - u)
      b.x = (1 - a) * (b.origin.x + b.arcX) + a * p.x - bow * b.arcY
      b.y = (1 - a) * (b.origin.y + b.arcY) + a * p.y + bow * b.arcX
    }
    beads[keep++] = b
  }
  beads.length = keep
  if (!gain) return
  p.charge12 = Math.min(1200, p.charge12 + gain * 12)
  p.charge = p.charge12 / 12
  // Four floors can fill the seal. Long strings reach the floor cap earlier.
  f.momentum = Math.min(100, f.opening + Math.min(25, Math.floor(25 * f.earned / s.enemies.length)))
  if (s.tick >= f.pickTone || sweep) {
    s.effects.push({ kind: '拾珠', from: point(p), to: point(p), start: s.tick, end: s.tick + 21,
      radius: gold ? .85 : .5, q: false })
    f.pickTone = s.tick + 6
  }
}
