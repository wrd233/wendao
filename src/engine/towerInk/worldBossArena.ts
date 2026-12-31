import {
  WORLD_BOSS_MAP, WORLD_BOSS_RAID_DURATION_SEC, WORLD_BOSS_KILL_DURATION_SEC,
  WORLD_BOSS_MAX_BARS, WORLD_BOSS_BAR_MILESTONES,
  type WorldBossBattleOutcome, type WorldBossLiveHud, type WorldBossMechanicId,
} from '../../data/playerLoopContract'
import { seededRandom } from '../../utils/random'
import type { WorldBossSetup } from '../towerFusion'
import { createArena, queueInput, stepArena } from './index'
import { BATTLE_HZ as Hz } from './moves'
import { nextMove } from './forms'
import { boundedFor, distance, nearest, offset, point, toward } from './geometry'
import { cue, gainCharge, impact } from './exchange'
import type { ArenaState, ArenaInput, ArenaEnemy, Point } from './types'

export type { WorldBossSetup } from '../towerFusion'
type Kind = NonNullable<ArenaEnemy['raidKind']>
type Orb = Point & { id: number; until: number }
type Event = Point & { tick: number; kind: 'shatter' | 'break' | 'volley' | 'interrupt' | 'blast' | 'phase' | 'rain' | 'bell'; count: number }
const [shell, bones, fire, core] = ['horde_shield_shatter', 'bone_tide_snowball', 'fire_pillars_nirvana', 'bullet_star_core'] as const
const pairs = [[shell, bones], [fire, core], [shell, fire], [bones, core], [shell, core], [bones, fire]] as const
const names = { furnace: '冥炉妖', bone: '骨兵', gold: '金骨贪灵', spirit: '护柱火灵', pillar: '火羽献祭柱', calf: '星渊幼鲲' }
const circle = (a: number) => ({ x: Math.cos(a), y: Math.sin(a) })
const castTime = 9 * Hz

export interface RaidState {
  mechanics: readonly WorldBossMechanicId[]
  boss: ArenaEnemy
  limit: number
  random: () => number
  nextId: number
  barEnds: number[]
  barsBroken: number
  phase: 1 | 2 | 3
  shieldHp: number
  brokenUntil: number
  stunnedUntil: number
  exposedUntil: number
  castEnd: number
  pendingCasts: number
  frenzyStacks: number
  souls: number
  volleys: number
  interrupts: number
  counterUntil: number
  grazes: number
  hordeKills: number
  shieldBreaks: number
  pillarsBroken: number
  starCoreBlasts: number
  starCore?: Point & { charge: number }
  homingFlames: (Point & { id: number; span: number })[]
  soulOrbs: Orb[]
  rageOrbs: Orb[]
  events: Event[]
  barShatterEvents: Event[]
  priority?: ArenaEnemy
  pickup?: Point
  banner: string
  bannerUntil: number
  frequency: number
  range: number
  haste: number
  bellActive: boolean
  advanceEnemies: typeof advanceEnemies
  damageScale(e: ArenaEnemy, tick: number, trueDamage: boolean): number
}
export type WorldBossArena = ArenaState & { setup: WorldBossSetup; raid: RaidState }

function actor(id: number, raidKind: Kind, name: string, pos: Point, hp: number, tick: number): ArenaEnemy {
  const boss = raidKind === 'boss'
  const pillar = raidKind === 'pillar'
  const poise = boss ? 48 : pillar ? 8 : 1
  return { id, name, raidKind, ...point(pos), role: boss ? '王' : '追', radius: boss ? 1.1 : pillar ? .68 : .24,
    hp, maxHp: hp, poise, maxPoise: poise, openUntil: 0, spawnTick: tick, venomUntil: 0, markUntil: 0,
    nextCast: tick + (boss ? 180 : 100 + id % 90), sequence: 0 }
}

/** Supply the natural week number as seed to rotate all six chaos pairs. No wall clock in replay. */
export function createWorldBossArena(setup: WorldBossSetup, seed: number): WorldBossArena {
  const s = createArena(setup)
  const spec = WORLD_BOSS_MAP[setup.bossId]
  const daily = setup.mode === 'daily_raid'
  const mechanics: readonly WorldBossMechanicId[] = spec.mechanic === 'chaos_dual_rotation' ? pairs[(seed >>> 0) % pairs.length] : [spec.mechanic]
  const barEnds: number[] = []
  let hp = daily ? 0 : setup.trueKillHp
  if (daily) for (let i = 0; i < WORLD_BOSS_MAX_BARS; i++) {
    hp += setup.barBaseHp * 1.13 ** i
    barEnds.push(hp)
  }
  const boss = actor(1, 'boss', spec.name, { x: 2, y: 0 }, hp, 0)
  s.enemies = [boss]
  // A 75/120s battle outlasts a tower king. Staggered projectile volleys share
  // one threat budget, with shield recovery between major warnings.
  s.blueShield = s.blueShieldMax = Math.max(s.blueShieldMax ?? 0, s.player.maxHp * .35)
  const raid: RaidState = {
    mechanics, boss, barEnds, barsBroken: 0, phase: 1, nextId: 2, random: seededRandom(seed),
    limit: (daily ? WORLD_BOSS_RAID_DURATION_SEC : WORLD_BOSS_KILL_DURATION_SEC) * Hz,
    shieldHp: 0, brokenUntil: 0, stunnedUntil: 0, exposedUntil: 0, castEnd: 0, pendingCasts: 0,
    frenzyStacks: 0, souls: 0, volleys: 0, interrupts: 0, grazes: 0, counterUntil: 0,
    hordeKills: 0, shieldBreaks: 0, pillarsBroken: 0, starCoreBlasts: 0,
    starCore: mechanics.includes(core) ? { x: 0, y: 0, charge: 0 } : undefined,
    homingFlames: [], soulOrbs: [], rageOrbs: [], events: [], barShatterEvents: [],
    banner: spec.mechanicName, bannerUntil: 2 * Hz, frequency: s.config.frequency, haste: 1, range: 1,
    bellActive: false, advanceEnemies,
    damageScale(e, tick, trueDamage) {
      const frenzy = 1 + this.frenzyStacks * .04
      if (e !== boss || trueDamage) return frenzy
      // The counter reflects the pressure of the incoming strike. It shares a
      // vulnerability window with the core instead of multiplying both bonuses.
      // At twenty stacks frenzy is already +80%. A timed counter must still
      // beat it. Dual encounters keep a single (non-stacking) counter window.
      const counter = tick < this.counterUntil
        ? this.mechanics.length > 1 ? 1.08 : this.mechanics.includes(bones) ? .85 : .70
        : 0
      const opening = (tick < this.brokenUntil ? 1.8 : 0) + (tick < this.stunnedUntil ? 1.5 : 0)
      return (Math.max(frenzy, 1 + counter, tick < this.exposedUntil ? 1.45 : 1) + opening) *
        (this.shieldHp > 0 ? .25 : 1) * (this.castEnd ? .22 : 1)
    },
  }
  const arena = Object.assign(s, { setup, raid })
  schedule(arena)
  return arena
}

function announce(s: WorldBossArena, kind: Event['kind'], text: string, count = 1) {
  const r = s.raid
  r.banner = text
  r.bannerUntil = s.tick + 180
  const event = { ...point(r.boss), tick: s.tick, kind, count }
  r.events.push(event)
  if (kind === 'shatter') r.barShatterEvents.push(event)
}

function spawn(s: WorldBossArena, kind: Exclude<Kind, 'boss'>, count: number, center?: Point) {
  const r = s.raid
  const angle = r.random() * Math.PI * 2
  // Enemy strength is tied to the encounter, never to the challenger's current gear.
  const hp = s.setup.barBaseHp * (kind === 'pillar' ? .035 : kind === 'gold' ? .009 : .002)
  for (let i = 0; i < count && s.enemies.length < 64; i++) {
    const dir = circle(angle + i * 2 * Math.PI / count)
    const pos = center ? offset(center, dir, kind === 'pillar' ? 0 : 1.35)
      : { x: dir.x * 11, y: dir.y * 7.8 }
    s.enemies.push(actor(r.nextId++, kind, names[kind], boundedFor(s, pos), hp, s.tick))
  }
}

function nirvana(s: WorldBossArena) {
  const r = s.raid
  r.castEnd = s.tick + castTime
  r.banner = '焚天涅槃 · 摧毁三座献祭柱'
  r.bannerUntil = r.castEnd
  for (const pos of [{ x: -3, y: 0 }, { x: 3.4, y: 3.7 }, { x: 3.4, y: -3.7 }]) {
    spawn(s, 'pillar', 1, pos)
    spawn(s, 'spirit', 6, pos)
  }
}

function schedule(s: WorldBossArena) {
  const r = s.raid
  const t = s.tick
  if (r.mechanics.includes(shell) && t % (18 * Hz) === 0) {
    s.enemies = s.enemies.filter(e => e.raidKind !== 'furnace')
    r.shieldHp = 100
    spawn(s, 'furnace', 24 + Math.floor(r.random() * 9))
  }
  if (r.mechanics.includes(fire) && t && t % (22 * Hz) === 0) r.pendingCasts++
  if (r.pendingCasts && !r.castEnd && t >= r.stunnedUntil) {
    r.pendingCasts--
    nirvana(s)
  }
  // Reserve slots for the next scripted mechanic even if a player kites indefinitely.
  if (r.mechanics.includes(bones)) {
    if (t % (12 * Hz) === 0 && t) spawn(s, 'gold', 1)
    if (t % 90 === 0 && s.enemies.length < 25) spawn(s, 'bone', 9)
  }
  if (r.starCore && t % (5 * Hz) === 0 && s.enemies.length < 25) spawn(s, 'calf', 9)
}

function warn(s: ArenaState, e: ArenaEnemy, pos: Point, radius: number, name: string, delay: number) {
  const r = s.raid!
  s.hazards.push({ source: e.id, sequence: ++e.sequence, shape: 'circle', from: point(e), to: point(pos),
    start: s.tick, end: s.tick + delay, name, white: false, radius,
    damage: s.setup.enemy.attack * (e === r.boss ? .44 + .16 * (r.phase - 1) : .06) * (r.mechanics.length > 1 ? 1.45 : 1) })
}

function advanceEnemies(s: ArenaState) {
  const r = s.raid!
  const boss = r.boss
  const t = s.tick
  const stunned = t < Math.max(r.brokenUntil, r.stunnedUntil)
  const pressure = (1 + .2 * (r.phase - 1)) * (r.mechanics.length > 1 ? 1.25 : 1)
  if (!stunned && !r.castEnd && t >= boss.nextCast) {
    warn(s, boss, s.player, 1.55, '镇世重击', 80)
    boss.nextCast = t + Math.round(340 / pressure)
  }
  const interval = Math.round(132 / pressure)
  if (!stunned && r.starCore && t % interval === 0) {
    const fan = t % (2 * interval) === 0
    const yaw = Math.atan2(s.player.y - boss.y, s.player.x - boss.x)
    const n = fan ? 15 : 24
    for (let i = 0; i < n && s.shots.length < 96; i++) {
      const v = circle(yaw + (fan ? (i - 7) * .115 : 2 * Math.PI * i / n))
      s.shots.push({ ...point(boss), source: boss.id, until: t + 490, damage: s.setup.enemy.attack * .048 * pressure,
        vx: v.x * .044, vy: v.y * .044 })
    }
  }
  for (const e of s.enemies) {
    if (e.openUntil && t >= e.openUntil) { e.poise = e.maxPoise; e.openUntil = 0 }
    if (e === boss || e.raidKind === 'pillar' || !e.hp || t < s.frozenUntil) continue
    const gold = e.raidKind === 'gold'
    const dir = toward(e, s.player)
    const pace = (gold ? -.041 : .034) * ((e.slowUntil ?? 0) > t ? .25 : 1)
    const span = distance(e, s.player)
    const step = gold ? pace : Math.max(-pace, Math.min(pace, span - (.72 + (e.id % 5) * .22)))
    const drift = (e.id % 2 ? 1 : -1) * (gold ? .022 : .006)
    Object.assign(e, boundedFor(s, { x: e.x + dir.x * step - dir.y * drift, y: e.y + dir.y * step + dir.x * drift }))
    if (!gold && span < 1.8 && t >= e.nextCast && s.hazards.length < 5) {
      warn(s, e, s.player, .85, e.name, 50)
      e.nextCast = t + 210
    }
  }
}

function handleKills(s: WorldBossArena) {
  const r = s.raid
  for (const e of s.enemies) {
    if (e.hp || e === r.boss) continue
    if (e.raidKind === 'pillar') {
      r.pillarsBroken++
      for (let i = 0; i < 6; i++) r.rageOrbs.push({ ...offset(e, circle(i * Math.PI / 3), .8), id: r.nextId++, until: s.tick + 960 })
      continue
    }
    r.hordeKills++
    if (e.raidKind === 'furnace') r.homingFlames.push({ ...point(e), id: e.id, span: distance(e, r.boss) })
    if (e.raidKind === 'calf' && r.starCore) r.starCore.charge += 5
    if (e.raidKind === 'gold' || (e.raidKind === 'bone' && r.random() < .32))
      r.soulOrbs.push({ ...point(e), id: r.nextId++, until: s.tick + 960 })
  }
  s.enemies = s.enemies.filter(e => e === r.boss || (e.hp && s.tick - e.spawnTick < (e.raidKind === 'gold' ? 9 : 17) * Hz))
  if (r.mechanics.includes(bones))
    r.frenzyStacks = Math.min(20, Math.floor(r.hordeKills * (s.setup.artifacts?.bell ?? 1) / 10))
  if (!r.castEnd) return
  if (!s.enemies.some(e => e.raidKind === 'pillar')) {
    r.castEnd = 0
    r.stunnedUntil = s.tick + 7 * Hz
    r.interrupts++
    announce(s, 'interrupt', '涅槃中断 · 朱雀坠地')
  } else if (s.tick >= r.castEnd) {
    r.castEnd = 0
    s.enemies = s.enemies.filter(e => e.raidKind !== 'pillar')
    r.boss.wardHp = s.setup.barBaseHp * .6
    for (let i = 0; i < 16; i++) warn(s, r.boss, { x: i % 4 * 8 - 12, y: Math.floor(i / 4) * 5 - 7.5 }, 3.2, '焚天火雨', 104)
    warn(s, r.boss, s.player, 2, '焚天火雨', 92)
    announce(s, 'rain', '涅槃成功 · 焚天火雨')
  }
}

function resolveMechanics(s: WorldBossArena) {
  const r = s.raid
  const b = r.boss
  r.homingFlames = r.homingFlames.filter(f => {
    if (distance(f, b) > .18) {
      Object.assign(f, offset(f, toward(f, b), .18))
      return true
    }
    if (r.shieldHp > 0) {
      r.shieldHp = Math.max(0, r.shieldHp - 4.5 * (s.setup.artifacts?.bell ?? 1))
      if (!r.shieldHp) {
        r.shieldBreaks++
        r.brokenUntil = s.tick + 8 * Hz
        announce(s, 'break', '冥壳炸碎 · 伤害 ×2.8')
      }
    }
    return false
  })
  function magnet(orbs: Orb[], rage: boolean) {
    return orbs.filter(o => {
      if (o.until <= s.tick) return false
      const d = distance(o, s.player)
      if (d > .18) {
        if (d <= (rage ? 5 : 3.6)) Object.assign(o, offset(o, toward(o, s.player), .18))
        return true
      }
      if (rage) {
        gainCharge(s, 100)
        for (const g of s.guardians ?? []) if (g.alive) g.energy = 100
      } else if (++r.souls === 5) {
        r.souls = 0
        r.volleys++
        cue(s, '万魂穿心', s.player, b, 1, 46)
        impact(s, b, '万魂穿心', 435, 2, { derived: true })
        announce(s, 'volley', '万魂穿心 · 齐射')
      }
      return false
    })
  }
  r.soulOrbs = magnet(r.soulOrbs, false)
  r.rageOrbs = magnet(r.rageOrbs, true)
  if (r.starCore && r.starCore.charge >= 100) {
    const n = s.shots.length
    s.shots.length = 0
    r.starCore.charge = 0
    r.starCoreBlasts++
    r.exposedUntil = s.tick + 5 * Hz
    cue(s, '星核反噬', r.starCore, b, 5, 72)
    impact(s, b, '星核反噬', 230 + n * 10, 0, { derived: true, trueDamage: true })
    announce(s, 'blast', '星核反噬 · 破防', n)
  }
}

function updateTempo(s: WorldBossArena) {
  const r = s.raid
  if (!r.bellActive && s.setup.artifacts?.bellFinale && r.limit - s.tick <= 15 * Hz) {
    r.bellActive = true
    announce(s, 'bell', '洪钟镇界 · 全队必暴')
  }
  r.range = 1 + .03 * r.frenzyStacks
  const haste = (1 + .025 * r.frenzyStacks) * (r.bellActive ? 1.45 : 1)
  if (r.haste === haste) return
  r.haste = haste
  // Preserve the fractional progress of this beat when attack speed changes.
  const due = nextMove(s).at
  const previous = s.config.frequency
  s.config.frequency = Math.round(r.frequency * haste)
  const left = Math.max(1, Math.round((due - s.tick) * previous / s.config.frequency))
  s.beatOrigin = (s.beatOrigin ?? 0) + s.tick + left - nextMove(s).at
  if (s.windup) s.windup.at = s.tick + left
}

function progress(s: WorldBossArena) {
  const r = s.raid
  const b = r.boss
  const damage = b.maxHp - b.hp
  while (r.barsBroken < r.barEnds.length && damage >= r.barEnds[r.barsBroken]) {
    const n = ++r.barsBroken
    const milestone = WORLD_BOSS_BAR_MILESTONES.some(k => k === n)
    announce(s, 'shatter', `第 ${n} 管碎裂${milestone ? ' · 宝箱升阶' : ''}`, n)
    cue(s, '碎管灵珠雨', b, b, 9, 65)
  }
  if (s.setup.mode === 'true_kill') {
    while (r.phase < 3 && b.hp <= b.maxHp * (r.phase === 1 ? .65 : .30)) {
      r.phase = r.phase === 1 ? 2 : 3
      s.tally.enraged = true
      b.nextCast = s.tick + 1
      if (r.mechanics.includes(fire)) r.pendingCasts++
      announce(s, 'phase', `真身狂暴 · 第 ${r.phase} 阶段`, r.phase)
    }
  }
  if (s.player.hp <= 0) s.status = 'lose'
  else if (!b.hp) s.status = 'win'
  else if (s.tick >= r.limit) s.status = s.setup.mode === 'daily_raid' ? 'win' : 'timeout'
}

export function stepWorldBossArena(s: WorldBossArena, input?: ArenaInput | readonly ArenaInput[]) {
  if (s.status !== 'running') return s
  const r = s.raid
  if (input) for (const command of Array.isArray(input) ? input : [input]) {
    queueInput(s, command)
    if (command.type !== 'mode') s.tally.manual = true
  }
  if (s.tick) schedule(s)
  updateTempo(s)
  if (s.tick % 12 === 0 || !r.priority?.hp) {
    const targets = nearest(s.player, s.enemies.filter(e => e !== r.boss && e.raidKind !== 'gold'))
    r.priority = targets.find(e => e.raidKind === 'pillar') ?? targets[0]
    r.pickup = [...r.rageOrbs, ...r.soulOrbs].find(o => distance(s.player, o) > 3.6 && distance(o, r.boss) <= 8)
  }
  stepArena(s)
  // The shared close-range sweep is positional. Staying at maximum sword range
  // leaves the pillars untouched. It never awards damage or kills for a missed hit.
  if (s.tick % 48 === 0 && s.player.hp > 0) {
    const radius = 2.65 * r.range
    cue(s, '荡妖', s.player, s.player, radius, 30)
    for (const e of s.enemies) if (e !== r.boss && distance(e, s.player) <= radius + e.radius)
      impact(s, e, '荡妖', e.raidKind === 'pillar' ? 110 : 58, .6, { derived: true })
  }
  handleKills(s)
  resolveMechanics(s)
  progress(s)
  return s
}

export function readWorldBossLiveHud(s: WorldBossArena): WorldBossLiveHud {
  const r = s.raid
  const { boss: b, barsBroken } = r
  const totalDamage = b.maxHp - b.hp
  const prev = r.barEnds[barsBroken - 1] ?? 0
  const end = r.barEnds[barsBroken] ?? b.maxHp
  const shieldRatio = Math.max(r.shieldHp / 100, (b.wardHp ?? 0) / (s.setup.barBaseHp * .6))
  return {
    bossId: s.setup.bossId, mode: s.setup.mode, mechanic: WORLD_BOSS_MAP[s.setup.bossId].mechanic,
    timeRemainingSec: (r.limit - s.tick) / Hz, timeLimitSec: r.limit / Hz,
    barsBroken, maxBars: WORLD_BOSS_MAX_BARS, totalDamage, bossHpRatio: b.hp / b.maxHp,
    currentBarRatio: end === prev ? 0 : (end - totalDamage) / (end - prev), phase: r.phase,
    shieldActive: shieldRatio > 0, shieldRatio, vulnerableSec: Math.max(0, r.brokenUntil - s.tick,
      r.stunnedUntil - s.tick, r.exposedUntil - s.tick) / Hz,
    frenzyStacks: r.frenzyStacks, frenzyMax: 20, pillarsAlive: s.enemies.filter(e => e.raidKind === 'pillar').length,
    nirvanaCastRatio: r.castEnd ? 1 - (r.castEnd - s.tick) / castTime : 0,
    starCoreRatio: (r.starCore?.charge ?? 0) / 100, hordeKills: r.hordeKills,
    bannerText: r.bannerUntil > s.tick ? r.banner : null,
  }
}

/** Canvas positions are in 1680×1050 pixels. Inputs stay in towerInk world units. */
const pixels = (v: Point) => ({ x: 840 + 50 * v.x, y: 525 + 50 * v.y })
export const worldBossPoint = (x: number, y: number): Point => ({ x: (x - 840) / 50, y: (y - 525) / 50 })

function renderShape(s: WorldBossArena) {
  const r = s.raid
  const hud = readWorldBossLiveHud(s)
  const unit = (e: ArenaEnemy) => ({ ...pixels(e), id: String(e.id), kind: e.raidKind, name: e.name,
    radius: e.radius * 50, hpRatio: e.hp / e.maxHp, alive: e.hp > 0, flashUntil: e.flashUntil })
  function pulse(kind: Event['kind']) {
    for (let i = r.events.length - 1; i >= 0; i--) {
      const event = r.events[i]
      const age = s.tick - event.tick
      if (age >= 72) break
      if (event.kind === kind) return 1 - age / 72
    }
    return 0
  }
  const boss = { ...unit(r.boss), id: hud.bossId, shieldRatio: hud.shieldRatio, phase: r.phase,
    shieldActive: hud.shieldActive, vulnerableSec: hud.vulnerableSec, nirvanaCastRatio: hud.nirvanaCastRatio,
    enraged: r.phase > 1, hitFlash: Math.max(0, ((r.boss.flashUntil ?? 0) - s.tick) / 8) }
  const curseFlames = r.homingFlames.map(f => ({ ...pixels(f), id: String(f.id), targetX: boss.x, targetY: boss.y,
    progress: 1 - Math.min(1, distance(f, r.boss) / (f.span || 1)) }))
  const soulOrbs = r.soulOrbs.map(o => ({ ...pixels(o), id: String(o.id), kind: 'soul_fire' as const, magnetized: distance(o, s.player) <= 3.6 }))
  const rageOrbs = r.rageOrbs.map(o => ({ ...pixels(o), id: String(o.id), kind: 'fury_orb' as const, magnetized: distance(o, s.player) <= 5 }))
  const orbs = [...soulOrbs, ...rageOrbs, ...s.flow.beads.map(o => ({
    ...pixels(o), id: 'bead-' + o.id, kind: 'spirit_drop' as const, magnetized: true,
  }))]
  // Fragments have no reward authority. Expand the newest burst analytically, even
  // if a single hit crossed multiple bars between animation frames.
  const burst = pulse('shatter')
  if (burst) for (let i = 0; i < 24; i++) {
    const pos = offset(r.boss, circle(i * Math.PI / 12), (1 - burst) * (6 + i % 4))
    orbs.push({ ...pixels(pos), id: 'burst-' + i, kind: 'spirit_drop', magnetized: false })
  }
  const shots = s.shots.map(o => ({ ...pixels(o), vx: o.vx * 50, vy: o.vy * 50, radius: 7.5 }))
  const dangerZones = s.hazards.map(h => ({ ...pixels(h.to), radius: h.radius * 50,
    progress: (s.tick - h.start) / (h.end - h.start), name: h.name }))
  const event = (e: Event) => ({ ...e, ...pixels(e) })
  return {
    tick: s.tick, hud, mechanics: [...r.mechanics], worldWidth: 1680, worldHeight: 1050, nowSec: s.tick / Hz,
    mode: hud.mode, mechanic: hud.mechanic, boss, status: s.status,
    player: { ...pixels(s.player), radius: s.player.radius * 50, hp: s.player.hp, maxHp: s.player.maxHp,
      charge: s.player.charge, shield: s.player.shield, frenzyStacks: r.frenzyStacks, frenzyMax: 20,
      ready: { ...s.player.ready }, dashCharges: s.dashCharges, counterUntil: r.counterUntil },
    blueShield: s.blueShield, blueShieldMax: s.blueShieldMax,
    guardians: (s.guardians ?? []).map(({ history, facing, ...g }) => ({ ...g, ...pixels(g), facing: point(facing) })),
    obstacles: s.obstacles?.map(o => ({ ...o, ...pixels(o), radius: o.radius * 50 })),
    zones: s.zones?.map(o => ({ ...o, ...pixels(o), radius: o.radius * 50 })),
    pickups: s.pickups?.map(o => ({ ...o, ...pixels(o) })),
    mobs: s.enemies.filter(e => e !== r.boss && e.raidKind !== 'pillar').map(unit),
    pillars: s.enemies.filter(e => e.raidKind === 'pillar').map(unit),
    homingFlames: curseFlames, curseFlames, soulOrbs, rageOrbs, orbs,
    starCore: r.starCore && { ...pixels(r.starCore), radius: 55, chargeRatio: hud.starCoreRatio, blastingSec: pulse('blast') },
    shots, enemyBullets: shots, dangerZones,
    effects: s.effects.map(f => ({ ...f, from: pixels(f.from), to: pixels(f.to), radius: f.radius * 50 })),
    barShatterEvents: r.barShatterEvents.map(event), events: r.events.map(event),
    guardianBanners: s.guardianBanners?.map(b => ({ ...b })),
    tethers: s.tethers?.map(t => ({ color: t.color, from: pixels({ x: t.fromX, y: t.fromY }), to: pixels({ x: t.toX, y: t.toY }) })),
    pulses: { barBreak: burst, shieldShatter: pulse('break'), starBlast: pulse('blast'),
      trueKill: Number(hud.mode === 'true_kill' && s.status === 'win'), calloutText: hud.bannerText },
  }
}

type Immutable<T> = { readonly [K in keyof T]: Immutable<T[K]> }
export type WorldBossRenderSnapshot = Immutable<ReturnType<typeof renderShape>>
export function readWorldBossRenderSnapshot(s: WorldBossArena): WorldBossRenderSnapshot {
  return renderShape(s)
}

export function finalizeWorldBossOutcome(s: WorldBossArena): WorldBossBattleOutcome {
  if (s.status === 'running') throw new Error('讨伐尚未结束')
  const { barsBroken, totalDamage, hordeKills, bossId, mode } = readWorldBossLiveHud(s)
  const { shieldBreaks, pillarsBroken, starCoreBlasts } = s.raid
  return { bossId, mode, victory: s.status === 'win', barsBroken, totalDamage, hordeKills,
    shieldBreaks, pillarsBroken, starCoreBlasts, durationSec: s.tick / Hz, usedManual: s.tally.manual }
}
