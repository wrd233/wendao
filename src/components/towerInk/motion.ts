import type { ArenaHit, ArenaState, Point } from '../../engine/towerInk'
import type { View } from './view'

/** Damage is immediate. Only the pale edge of the old health bar waits.
 * The same curve is sampled for the HUD and the seals above the enemies.
 * Do not restart the delay on regeneration, or a small heal pins it forever. */
export class HealthWake {
  now = 1
  trail = 1
  private from = 1
  private hit = -100

  follow(tick: number, fraction: number) {
    const value = Math.min(1, Math.max(0, fraction))
    if (value < this.now) {
      this.from = this.trail
      this.hit = tick
    }
    const left = Math.max(0, Math.min(1, (this.hit + 46 - tick) / 32))
    this.now = value
    this.trail = value + Math.max(0, this.from - value) * left * left
  }
}

// Hold five *drawing* ticks (41⅔ ms), then recover the time over 15 ticks.
// Never stop the simulation, move a warning or postpone a key press.
export function brushTime(time: number, accent: number) {
  const age = time - accent
  return age < 0 || age > 20 ? time : time - Math.min(age, (20 - age) / 3)
}

export function emphatic(hit: ArenaHit) {
  return hit.broken || hit.critical || hit.kind === '化解' || hit.kind === '极闪' ||
    hit.kind === '劈' || hit.kind === '收山' || hit.kind === '爆' || hit.kind === '神'
}

const limited = (n: number, cap: number) => Math.max(-cap, Math.min(cap, n))
const facing = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const drag = 1 - Math.exp(-19 / 120)

export type Pose = { dx: number; dy: number; lean: number; turn: number; lift: number; flash: boolean }

/** A sketch describes the moving ink *above* the feet. Collision seals always
 * stay on the current tick. Coordinates are kept in world space across resizes. */
class Sketch {
  visible = true
  readonly hp = new HealthWake()
  private x: number
  private y: number
  private stepX = 0
  private stepY = 0
  private vx = 0
  private vy = 0
  private angle: number
  private hit = -100
  private hitX = 0
  private hitY = 0
  private kick = 0
  private heldAt = -100
  private pinX = 0
  private pinY = 0

  constructor(at: Point, aim: number) {
    this.x = at.x
    this.y = at.y
    this.angle = aim
  }

  track(p: Point, aim: number) {
    this.stepX = p.x - this.x
    this.stepY = p.y - this.y
    this.x = p.x
    this.y = p.y
    this.vx += (limited(this.stepX, .1) - this.vx) * drag
    this.vy += (limited(this.stepY, .1) - this.vy) * drag
    this.angle += facing(this.angle, aim) * drag
  }

  strike(hit: ArenaHit, attacker: Point, accent: boolean) {
    const dx = this.x - attacker.x, dy = this.y - attacker.y
    const length = Math.hypot(dx, dy) || 1
    this.hitX = dx / length
    this.hitY = dy / length
    this.hit = hit.tick
    this.kick = accent ? 6 : 3.4
    if (accent) {
      this.heldAt = hit.tick
      this.pinX = this.x
      this.pinY = this.y
    }
  }

  sample(view: View, alpha: number, time: number, id: number, target?: Pose): Pose {
    const key = brushTime(time, this.heldAt)
    const age = Math.max(0, key - this.hit)
    const strength = age >= 21 ? 0 : this.kick * Math.cos(age * .28) * (1 - age / 21) ** 2
    const pin = Math.min(1, Math.max(0, 1 - (key - this.heldAt) / 9))
    // Even a large formation sidestep or knockback cannot pull a figure away
    // from its ring. Only interpolate between the previous and current moments.
    const x = limited((this.pinX - this.x) * pin + this.stepX * (alpha - 1) * (1 - pin), .13)
    const y = limited((this.pinY - this.y) * pin + this.stepY * (alpha - 1) * (1 - pin), .13)
    const u = x * 40 + this.hitX * strength
    const v = y * 40 + this.hitY * strength
    const run = Math.min(1, Math.hypot(this.vx, this.vy) * 32)
    const axis = view.portrait ? this.vy : this.vx
    const turn = this.angle - (view.portrait ? Math.PI / 2 : 0)
    const sway = Math.sin(key * .039 + id * 1.7)
    const pose = target ?? { dx: 0, dy: 0, lean: 0, lift: 0, turn: 0, flash: false }
    pose.dx = view.portrait ? v : u
    pose.dy = view.portrait ? 0 - u : v
    pose.lean = limited(axis * 4.3, .21) + sway * .015
    pose.lift = sway * 1.2 - run * (1.4 + 1.35 * Math.sin(key * .19 + id))
    pose.turn = Math.cos(turn)
    pose.flash = age < 7
    return pose
  }
}

export type Echo = Point & { tick: number; angle: number }

type Glint = Point & { dx: number; dy: number; birth: number }

export class InkMotion {
  // Bounded by the number of real drops. Positions follow logic, not the
  // paint rate: a portrait rotation never invents a sideways trail.
  private readonly pearls: Glint[] = []
  readonly actors: Sketch[]
  readonly crowd = new HealthWake()
  readonly echoes: Echo[] = []
  private accent = -100
  private seen = 0
  private kills = 0
  private shakeAt = -100
  private shakeAmp = 0
  private shakeAngle = 0
  private flashAt = -100
  private flashTone: 'gold' | 'jade' | 'crimson' = 'gold'

  constructor(s: ArenaState) {
    const p = s.player
    this.actors = [new Sketch(p, Math.atan2(p.facing.y, p.facing.x))]
    for (const e of s.enemies) {
      this.actors[e.id] = new Sketch(e, Math.atan2(p.y - e.y, p.x - e.x))
      this.actors[e.id].visible = !!e.hp && e.spawnTick <= s.tick
    }
  }

  /** Observe each completed step, even on 30 Hz screens. Retain two positions,
   * at most five dash impressions and one impact per actor. No battle writes. */
  observe(s: ArenaState) {
    const { tick, player: p } = s
    const player = this.actors[0]
    player.track(p, Math.atan2(p.facing.y, p.facing.x))
    player.hp.follow(tick, p.hp / p.maxHp)
    let total = 0
    for (const e of s.enemies) {
      const foe = this.actors[e.id] ??= new Sketch(e, Math.atan2(p.y - e.y, p.x - e.x))
      total += e.hp
      foe.visible = !!e.hp && e.spawnTick <= tick
      if (!foe.visible) continue
      foe.track(e, Math.atan2(p.y - e.y, p.x - e.x))
      foe.hp.follow(tick, e.hp / e.maxHp)
    }
    for (const b of s.flow.beads) {
      const last = this.pearls[b.id] ??= { x: b.x, y: b.y, dx: 0, dy: 0, birth: b.start }
      last.dx = b.start === last.birth ? b.x - last.x : 0
      last.dy = b.start === last.birth ? b.y - last.y : 0
      last.birth = b.start
      last.x = b.x
      last.y = b.y
    }
    this.crowd.follow(tick, total / s.setup.enemy.hp)
    while (this.seen < s.log.length) {
      const hit = s.log[this.seen++]
      if (!hit.actual) continue
      const heavy = !!emphatic(hit)
      const source = hit.source ? s.enemies.find(e => e.id === hit.source) ?? p : p
      this.actors[hit.target]?.strike(hit, source, heavy)
      if (heavy) this.accent = tick
      if (hit.broken || hit.kind === '神') {
        this.shakeAt = tick
        this.shakeAmp = 4.6
        this.shakeAngle = ((tick * 1.9 + hit.target) % 6.283)
        this.flashAt = tick
        this.flashTone = hit.kind === '神' ? 'gold' : 'jade'
      } else if (hit.critical && hit.target !== 0 && tick - this.shakeAt > 6) {
        this.shakeAt = tick
        this.shakeAmp = 2.3
        this.shakeAngle = ((tick * 2.3 + hit.target) % 6.283)
      }
    }
    if (s.flow.kills > this.kills) {
      this.kills = s.flow.kills
      if (s.setup.enemy.boss && s.status === 'win') {
        this.shakeAt = tick
        this.shakeAmp = 6.2
        this.shakeAngle = 0.78
        this.flashAt = tick
        this.flashTone = 'crimson'
      }
    }
    while (this.echoes.length && tick - this.echoes[0].tick >= 27) this.echoes.shift()
    if (tick < p.dashUntil && (p.dashUntil - tick - 1) % 4 === 0) {
      if (this.echoes.length === 5) this.echoes.shift()
      this.echoes.push({ x: p.x, y: p.y, tick, angle: Math.atan2(p.dashDir.y, p.dashDir.x) })
    }
  }

  frame(view: View, tick: number, alpha: number, quiet: boolean, buffer?: Pose[]) {
    const time = Math.max(0, tick - 1 + alpha)
    // The live painter lends a per-canvas pose buffer. Snapshot readers
    // still receive independent values; dead or waiting actors cost no trig.
    const actors = quiet ? [] : buffer ?? []
    if (!quiet) for (let i = 0; i < this.actors.length; i++) {
      const actor = this.actors[i]
      if (actor?.visible) actors[i] = actor.sample(view, alpha, time, i, actors[i])
    }
    const shakeAge = Math.max(0, time - this.shakeAt)
    const shakeWave = quiet || shakeAge >= 14 ? 0
      : this.shakeAmp * (1 - shakeAge / 14) ** 2 * Math.cos(shakeAge * 1.35)
    const flashAge = Math.max(0, time - this.flashAt)
    const flashAlpha = quiet || flashAge >= 16 ? 0 : .22 * (1 - flashAge / 16) ** 2
    return {
      time: quiet ? tick : brushTime(time, this.accent),
      actors,
      pearls: quiet ? [] : this.pearls,
      echoes: quiet ? [] : this.echoes,
      health: this.actors,
      shakeX: shakeWave * Math.cos(this.shakeAngle),
      shakeY: shakeWave * Math.sin(this.shakeAngle),
      flashAlpha,
      flashTone: this.flashTone,
    }
  }
}

export type InkFrame = ReturnType<InkMotion['frame']>
