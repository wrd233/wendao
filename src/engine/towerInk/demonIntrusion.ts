import { heartDemonTierFor, type HeartDemonIntrusionKind } from '../../data/grandTowerContract'
import { seededRandom } from '../../utils/random'
import { boundedFor, clockwise, distance, offset, point, toward } from './geometry'
import { BATTLE_HZ } from './moves'
import type { ArenaEnemy, ArenaState } from './types'

const affixes = ['frenzy', 'ward', 'thorns', 'haste'] as const
export type DemonAffix = typeof affixes[number]
export interface DemonIntrusionSpec {
  readonly kind: HeartDemonIntrusionKind
  readonly seed: number
  readonly affix?: DemonAffix
}
export type IntrusionOutcome = 'goblin_slain' | 'general_slain' | 'avatar_slain' | 'pouch_slain' | 'escaped'

const names = { crimson_goblin: '猩红贪宝妖', corrupted_general: '劫化妖将', demon_avatar: '心魔化身', light_pouch: '轻袋妖' }
const randomAffix = (seed: number) => affixes[Math.floor(seededRandom(seed)() * affixes.length)]

// The owner rolls the event once. No RNG, reward grant or save access in a combat tick.
export function deployIntrusion(s: ArenaState) {
  const { demonIntrusion: event, heartDemonGauge, grandStage, eventSeed } = s.setup
  if (!grandStage && !event && heartDemonGauge === undefined) return
  const tier = heartDemonTierFor(heartDemonGauge ?? 0)
  s.demonTier = tier.id
  const seed = event?.seed ?? eventSeed ?? s.setup.floor
  s.demonAffix = tier.id === 'calamity' ? event?.affix ?? randomAffix(seed) : undefined
  for (const e of s.enemies) {
    e.hp = e.maxHp *= tier.enemyHpMult
    if (s.demonAffix) applyAffix(e, s.demonAffix)
    e.nextCast = e.spawnTick + Math.round((e.nextCast - e.spawnTick) / tier.enemySpeedMult)
    if (e.abilityCd) e.abilityCd = e.spawnTick + Math.round((e.abilityCd - e.spawnTick) / tier.enemySpeedMult)
  }
  const hp = s.setup.enemy.hp * tier.enemyHpMult
  function add(kind: HeartDemonIntrusionKind, treasure: boolean) {
    const avatar = kind === 'demon_avatar', general = kind === 'corrupted_general'
    const health = hp * (avatar ? .72 : general ? .48 : .14)
    const poise = avatar ? 14 : general ? 10 : 2
    const spawnTick = s.enemies[0].spawnTick
    const e: ArenaEnemy = {
      x: treasure ? 6 : -6, y: 4, id: s.enemies.length + 1, role: avatar ? '王' : general ? '挡' : '追',
      name: treasure ? '灵宝小妖' : names[kind], ...(treasure ? { treasure } : { intrusion: kind }),
      archetype: general ? 'shield_guard' : 'blink_assassin',
      ...(avatar ? { bossId: 'mirage_immortal' } : {}),
      radius: general ? .54 : avatar ? .48 : .29, visualScale: general ? 1.35 : avatar ? 1.55 : .95,
      hp: health, maxHp: health, poise, maxPoise: poise, spawnTick, openUntil: 0,
      markUntil: 0, venomUntil: 0, sequence: 0, nextCast: spawnTick + Math.round(96 / tier.enemySpeedMult),
    }
    if (general) e.wardHp = health * .5
    if (general || avatar) applyAffix(e, event?.affix ?? s.demonAffix ?? randomAffix(seed))
    s.enemies.push(e)
  }
  if (grandStage?.role === 'anomaly' && seededRandom((eventSeed ?? seed) ^ 0x513ab)() < .35) add('light_pouch', true)
  if (event) add(event.kind, false)
}

function applyAffix(e: ArenaEnemy, affix: DemonAffix) {
  e.affix = affix
  if (affix === 'ward') e.wardHp = (e.wardHp ?? 0) + e.maxHp * .2
}

export function stepIntruder(s: ArenaState, e: ArenaEnemy, speed: number) {
  const p = s.player
  if (e.treasure || e.intrusion === 'crimson_goblin' || e.intrusion === 'light_pouch') {
    const age = s.tick - e.spawnTick
    if (age >= 12 * BATTLE_HZ) {
      e.hp = 0
      e.escaped = true
      if (!e.treasure) s.intrusionOutcome = 'escaped'
      return
    }
    const angle = (s.setup.demonIntrusion?.seed ?? s.setup.floor) + age * .013 + (e.treasure ? Math.PI : 0)
    const target = { x: 11 * Math.cos(angle), y: 7 * Math.sin(angle) }
    const dir = distance(e, p) < 2 ? toward(p, e) : toward(e, target)
    Object.assign(e, boundedFor(s, offset(e, dir, .067 * speed)))
    e.facing = dir.x > 0 ? 1 : -1
    return
  }
  if (e.openUntil > s.tick) return
  const avatar = e.intrusion === 'demon_avatar'
  const dir = toward(e, p)
  const aim = distance(e, p) > 2.4 ? dir : clockwise(dir)
  e.facing = dir.x > 0 ? 1 : -1
  if (s.hazards.some(h => h.source === e.id)) return
  Object.assign(e, boundedFor(s, offset(e, aim, speed * (avatar ? .055 : .032))))
  if (s.tick < e.nextCast) return
  if (avatar) Object.assign(e, boundedFor(s, offset(p, p.facing, -2.3)))
  e.lastCastTick = s.tick
  e.nextCast = s.tick + Math.round((avatar ? 154 : 196) / speed)
  s.hazards.push({
    source: e.id, shape: avatar ? 'line' : 'cone', start: s.tick, end: s.tick + (avatar ? 58 : 78),
    from: point(e), to: offset(e, toward(e, p), avatar ? 8 : 4.5), white: true,
    radius: avatar ? .85 : 4.5, sequence: ++e.sequence, name: avatar ? '血煞剑影' : '劫煞重斩',
    damage: s.setup.enemy.attack * (avatar ? 1.3 : 1.1),
  })
}

export function resolveIntrusionKill(s: ArenaState, e: ArenaEnemy) {
  if (e.treasure) s.treasureSlain = true
  if (!e.intrusion || s.intrusionOutcome) return
  if (e.intrusion !== 'demon_avatar') {
    s.intrusionOutcome = e.intrusion === 'corrupted_general' ? 'general_slain' :
      e.intrusion === 'light_pouch' ? 'pouch_slain' : 'goblin_slain'
    return
  }
  s.intrusionOutcome = 'avatar_slain'
  s.demonBurstTick = s.tick
  // A purge is not a second round of kills (loot, exploding spiders, on-kill procs).
  for (const other of s.enemies) if (other.role !== '王') other.hp = 0
  const kings = new Set(s.enemies.filter(x => x.hp > 0).map(x => x.id))
  s.hazards = s.hazards.filter(h => kings.has(h.source))
  s.shots = s.shots.filter(h => kings.has(h.source))
  s.effects.push({ kind: '斩魔泄洪', from: point(e), to: point(s.player), radius: 36,
    start: s.tick, end: s.tick + 72, q: false, windup: false })
}
