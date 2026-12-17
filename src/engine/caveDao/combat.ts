import { WAVES } from '../../data/caveDao/catalog.ts'
import { touches } from './board.ts'
import { routePoint } from './route.ts'
import type { EffectKind, Enemy, FormationState, Piece } from './types.ts'

// Counter-based sampling: no mutable random stream shared by combat, offers or paint.
export function roll(seed: number, lane: number, index: number) {
  let x = (seed ^ Math.imul(lane + 1, 0x9e3779b9) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return (x ^ x >>> 16) >>> 0
}

export const BATTLE_TICKS = 300
export const DRILL_TICKS = 200
const isBoss = (e: Enemy) => e.kind === 'general' || e.kind === 'demon'
const has = (s: FormationState, key: string) => s.seals.includes(key)
const dist2 = (a: Enemy, b: Enemy) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

interface Volley {
  tower: Piece
  near: Piece[]
  lenses: Piece[]
  evolved: boolean
  power: number
  interval: number
  breakArmor: boolean
  focus: boolean
}
const volleys = new WeakMap<FormationState, Volley[]>()

function readyVolleys(s: FormationState) {
  const shots: Volley[] = []
  const focus = has(s, 'edgeBond') && s.pieces.filter(p => p.element === 'metal').length >= 3
  for (const p of s.pieces) {
    if (p.element === 'none') continue
    const near = s.pieces.filter(n => n !== p && touches(p, n, s.size))
    const hasNeighbor = (key: string) => near.some(n => n.key === key)
    const evolved = s.links.some(l => l.to === p.cell && (l.kind === 'grow' || l.kind === 'ring'))
    const clash = s.links.some(l => l.to === p.cell && l.kind === 'clash')
    const impact = (hasNeighbor('cedar') ? 1.22 : 1) * (p.element === 'metal' && hasNeighbor('forge') ? 1.36 : 1)
    // A merge must not halve the damage of two towers. The exposed cell
    // trades an adjacency for concentrated damage and a shorter wind-up.
    const power = Math.round(p.power * impact * [0, 1, 1.9, 3.6][p.star])
    const rhythm = (s.ring.includes(p.cell) ? .81 : 1) * (clash ? has(s, 'blend') ? .88 : 1.08 : 1)
      * (hasNeighbor('brook') ? .84 : 1) * (hasNeighbor('clay') ? .84 : 1)
    const interval = Math.max(5, Math.round(p.period * rhythm * (1 - .08 * (p.star - 1))))
    shots.push({ tower: p, near, lenses: near.filter(n => n.element === 'none'), evolved, power,
      interval, breakArmor: hasNeighbor('sun'), focus: focus && p.element === 'metal' })
  }
  volleys.set(s, shots)
  return shots
}

export function arm(s: FormationState) {
  for (const shot of readyVolleys(s)) {
    shot.tower.cooldown = roll(s.seed, 10 + s.wave, shot.tower.id) % Math.max(2, Math.floor(shot.interval * .65))
  }
  s.stats.peakChain = Math.max(s.stats.peakChain, s.links.filter(l => l.kind === 'ring' || l.kind === 'grow').length)
}

function place(e: Enemy) {
  const { x, y } = routePoint(e.gate, e.progress)
  e.x = x
  e.y = y
}

function spawn(s: FormationState, age: number) {
  const rule = WAVES[s.wave - 1]
  const count = s.drill ? 19 : rule.count
  const spacing = s.drill ? 149 : 228
  const burst = s.drill ? 4 : 3 + Math.floor((s.wave + 1) / 2)
  const groups = Math.ceil(count / burst)
  while (s.spawned < count) {
    const i = s.spawned
    const group = Math.floor(i / burst)
    const at = Math.floor(spacing * group / (groups - 1)) + i % burst * 2
    if (age < at) break
    const fate = roll(s.seed, 40 + s.wave, i)
    const bias = fate % 100
    const boss = !s.drill && i === Math.floor(count * .57) && rule.boss
    const kind = boss || (bias < rule.mix[0] ? 'wolf' : bias < rule.mix[1] ? 'stone' : 'shade')
    const gate = (group + Math.floor(i % burst / 2) + (s.seed & 3)) % 4
    const rate = kind === 'stone' ? 1.39 : kind === 'shade' ? .92 : 1
    const hp = boss ? rule.bossHp! : s.drill ? 24 : Math.round(rule.hp * rate * (.91 + (fate >>> 10) % 19 / 100))
    const speed = (1 + (fate >>> 20) % 11 / 100) / (boss ? 143 : kind === 'stone' ? 200 : kind === 'wolf' ? 121 : 138)
    const armor = boss ? 7 : kind === 'stone' ? 4 + s.wave : 0
    const strength = boss ? s.wave === 6 ? 66 : 36 : kind === 'stone' ? 8 : kind === 'shade' ? 6 : 5
    const enemy: Enemy = { id: ++s.serial, kind, gate, progress: 0, hp, maxHp: hp, speed, armor, strength,
      arrival: s.drill ? 10 : 19 + (fate >>> 8) % 9, slow: 0, poison: 0, stun: 0, burn: 0, x: 0, y: 0 }
    place(enemy)
    s.enemies.push(enemy)
    s.spawned++
  }
}

function mark(s: FormationState, kind: EffectKind, from: number, e: Enemy, to = -1) {
  // Bound transient visuals at the source. Major cues survive a particle burst.
  if (s.effects.length >= 112) {
    const i = s.effects.findIndex(f => f.kind !== 'beam' && f.kind !== 'implosion' && f.kind !== 'thunder')
    s.effects.splice(i < 0 ? 0 : i, 1)
  }
  s.effects.push({ id: ++s.serial, kind, from, to, tick: s.tick, gate: e.gate, progress: e.progress })
}

function wound(s: FormationState, enemy: Enemy, raw: number, bypass = false) {
  if (enemy.hp <= 0) return
  const haze = !bypass && enemy.kind === 'shade' && !enemy.slow && !enemy.poison && !enemy.burn && !enemy.stun
  const power = Math.max(1, Math.round(raw * (haze ? .62 : 1)) - (bypass ? 0 : enemy.armor))
  const dealt = Math.min(enemy.hp, power)
  enemy.hp -= dealt
  s.stats.damage += dealt
  if (!enemy.hp) {
    s.stats.kills++
    if (isBoss(enemy)) s.stats.bossKills++
    if (isBoss(enemy) || s.stats.kills % 4 === 0) {
      s.beads += isBoss(enemy) ? 3 : 1
      mark(s, 'bead', -1, enemy)
    }
  }
}

function breach(s: FormationState, e: Enemy) {
  s.stats.leaks++
  s.hp = Math.max(0, s.hp - e.strength + Number(has(s, 'bastion')))
  e.hp = 0
  mark(s, 'breach', -1, e)
}

function priority(s: FormationState, strongest: boolean, skip?: Enemy[], throughMist = false) {
  let best: Enemy | undefined
  let score = -1
  for (const e of s.enemies) {
    if (!e.hp || e.arrival && !throughMist || skip?.includes(e)) continue
    const value = strongest ? e.hp : e.progress + (isBoss(e) ? .28 : 0)
    if (value > score) {
      best = e
      score = value
    }
  }
  return best
}

function densest(s: FormationState) {
  let best: Enemy | undefined
  let score = -1
  for (const e of s.enemies) {
    if (!e.hp || e.arrival) continue
    let weight = e.progress
    for (const n of s.enemies) if (n.hp && !n.arrival && dist2(n, e) < .16) weight += 1
    if (weight > score) {
      best = e
      score = weight
    }
  }
  return best
}

/** Physical line through the target, not a synonym for a global hit.
 * The tower origin lies in the inner portion of the unit-space road. */
function pierced(s: FormationState, p: Piece, target: Enemy, width: number, hit: (n: Enemy) => void) {
  const x = ((p.cell % s.size + p.size / 2) / s.size - .5) * 1.15
  const y = ((Math.floor(p.cell / s.size) + p.size / 2) / s.size - .5) * 1.15
  const dx = target.x - x
  const dy = target.y - y
  const limit = (dx * dx + dy * dy) * width * width
  for (const e of s.enemies) {
    if (e.hp && ((e.x - x) * dy - (e.y - y) * dx) ** 2 <= limit) hit(e)
  }
}

function discharge(s: FormationState, lens: Piece) {
  const target = densest(s)
  if (!target) return
  lens.charge -= lens.capacity
  s.stats.beams++
  if (lens.role === 'core') s.stats.coreBeams++
  const implosion = lens.key === 'cauldron' || lens.key === 'taiji'
  mark(s, implosion ? 'implosion' : 'beam', lens.cell, target)
  const blast = (e: Enemy) => {
    if (implosion || lens.key === 'hall') e.stun = Math.max(e.stun, 11)
    if (lens.key === 'gallery') e.armor = 0
    wound(s, e, lens.power * lens.star, true)
  }
  if (implosion) {
    for (const e of s.enemies) if (e.hp && dist2(e, target) <= .55) blast(e)
  } else pierced(s, lens, target, .34, blast)
}

function volley(s: FormationState, shot: Volley) {
  const { tower: p, power, evolved, near, lenses, focus } = shot
  if (p.cooldown > 0 && --p.cooldown > 0) return
  const aim = priority(s, p.key === 'spire' || focus)
  if (!aim) return
  p.cooldown = shot.interval
  if (shot.breakArmor) aim.armor = Math.max(0, aim.armor - 1)
  const from = p.cell
  for (const lens of lenses) {
    mark(s, 'charge', from, aim, lens.cell)
    s.stats.charges++
    lens.charge = Math.min(lens.capacity, lens.charge + (has(s, 'prism') ? 2 : 1))
  }
  if (p.element === 'water' || p.element === 'wood') {
    const wood = p.element === 'wood'
    const binding = wood && (evolved || has(s, 'forest'))
    const extra = wood ? Number(p.key === 'ivy') + Number(has(s, 'root')) : Number(p.key === 'surge')
    const count = extra + (evolved ? wood ? 3 : 2 : binding ? 2 : 1)
    const hit: Enemy[] = []
    if (binding) s.stats.vines++
    if (evolved && !wood) {
      s.stats.tides++
      for (const n of near) n.cooldown = Math.max(0, n.cooldown - (has(s, 'flood') ? 5 : 2))
    }
    for (let i = 0; i < count; i++) {
      const e = i ? priority(s, false, hit) : aim
      if (!e) break
      hit.push(e)
      mark(s, binding ? 'vine' : !wood && evolved ? 'tide' : p.element, from, e)
      if (binding) {
        e.poison = Math.max(e.poison, p.key === 'thorns' ? 54 : 30)
        e.slow = Math.max(e.slow, 25)
      } else if (!wood) e.slow = Math.max(e.slow, (p.key === 'pond' ? 28 : 13) + (has(s, 'hail') ? 14 : 0))
      wound(s, e, power)
    }
  } else if (p.element === 'fire') {
    // The evolved fire seeks a rooted enemy, not just whichever one is
    // closest. A chain reaction consumes the primer unless an ember is kept.
    const target = evolved ? s.enemies.find(e => e.hp && !e.arrival && e.poison > 0) ?? aim : aim
    const chain = evolved && target.poison > 0
    const radius = (chain ? .59 : evolved ? .36 : .15) + (p.key === 'flag' ? .12 : 0) + (has(s, 'embers') ? .12 : 0)
    mark(s, evolved ? 'blaze' : 'fire', from, target)
    if (evolved) s.stats.blazes++
    if (chain) s.stats.detonations++
    for (const e of s.enemies) {
      if (!e.hp || dist2(e, target) > radius ** 2) continue
      if (evolved) e.burn = p.key === 'ash' ? 49 : 27
      if (chain) e.poison = has(s, 'spark') ? 14 : 0
      wound(s, e, power * (chain ? 1.55 : 1), chain)
    }
  } else if (p.element === 'earth') {
    const target = evolved ? densest(s)! : aim
    mark(s, evolved ? 'rift' : 'earth', from, target)
    if (evolved) s.stats.rifts++
    const victims = evolved ? s.enemies.filter(e => e.hp && dist2(e, target) < .24) : [target]
    const quarry = has(s, 'quarry')
    for (const e of victims) {
      if (evolved) {
        const weight = isBoss(e) ? .35 : 1
        e.stun = Math.max(e.stun, Math.round(((p.key === 'bell' ? 15 : 8) + (quarry ? 5 : 0)) * weight))
        e.progress = Math.max(0, e.progress - ((p.key === 'fault' ? .09 : .043) + (quarry ? .04 : 0)) * weight)
        place(e)
      }
      wound(s, e, power, p.key === 'fort')
    }
  } else if (p.element === 'metal') {
    mark(s, evolved ? 'pierce' : 'metal', from, aim)
    const rain = has(s, 'rain')
    const shotPower = (e: Enemy) => power * (isBoss(e) ? (p.key === 'spire' ? 2 : 1) * (rain ? 1.6 : 1) : 1)
    if (evolved) {
      s.stats.pierces++
      pierced(s, p, aim, (p.key === 'saber' ? .21 : .12) + (rain ? .1 : 0), e => {
        const shatter = e.armor > 0
        e.armor = 0
        wound(s, e, shotPower(e) * (shatter ? 2 : 1.25), true)
      })
    } else wound(s, aim, shotPower(aim))
  }
  for (const lens of lenses) if (lens.charge >= lens.capacity) discharge(s, lens)
}

export function fightTick(s: FormationState) {
  const age = (s.drill ? DRILL_TICKS : BATTLE_TICKS) - s.remaining
  spawn(s, age - 1)
  for (const e of s.enemies) {
    if (e.arrival) e.arrival--
    if (e.burn && age % 6 === 0) wound(s, e, has(s, 'embers') ? 7 : 4, true)
    if (e.poison && age % 6 === 0) wound(s, e, has(s, 'root') ? 6 : 3, true)
    if (!e.hp) continue
    if (e.stun) e.stun--
    else e.progress = Math.min(1, e.progress + e.speed * (e.slow ? .53 : 1))
    if (e.poison) e.poison--
    if (e.slow) e.slow--
    if (e.burn) e.burn--
    place(e)
    if (e.progress >= 1) breach(s, e)
  }
  if (s.ring.length && age % 70 === 0) {
    const e = priority(s, true, undefined, true)
    if (e) {
      s.stats.thunder++
      mark(s, 'thunder', -1, e)
      wound(s, e, e.hp, true)
      if (has(s, 'storm')) for (const n of s.enemies) if (n.hp && dist2(n, e) < .54) wound(s, n, 54, true)
    }
  }
  // A stored charge is not wasted when the last monster dies to the feeder.
  for (const p of s.pieces) if (p.capacity && p.charge >= p.capacity) discharge(s, p)
  const shots = volleys.get(s) ?? readyVolleys(s)
  if (age % 65 === 0) {
    const blades = shots.filter(shot => shot.tower.element === 'metal')
    const victim = priority(s, true)
    if (blades.length >= 3 && victim) {
      // A coordinated cross-cut is distinct from each tower's normal cadence.
      // More sword platforms widen the burst, but all blades share one target.
      s.stats.barrages++
      const force = blades.reduce((sum, blade) => {
        mark(s, 'pierce', blade.tower.cell, victim)
        return sum + blade.power
      }, 0)
      wound(s, victim, force * (isBoss(victim) ? 2.5 : 1.5), true)
    }
  }
  for (const shot of shots) volley(s, shot)
  if (!s.remaining) for (const e of s.enemies) if (e.hp) breach(s, e)
  s.enemies = s.enemies.filter(e => e.hp > 0)
}
