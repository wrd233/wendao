import { describe, expect, it } from 'vitest'
import { WORLD_BOSS_SPECS, type WorldBossBattleMode, type WorldBossId } from '../../data/playerLoopContract'
import { createInitialState } from '../saveEngine'
import { createStarGuardiansState, grantGuardianCopy } from '../starGuardians/engine'
import { makeWorldBossSetup } from '../towerFusion'
import { impact } from './exchange'
import { inside, point } from './geometry'
import {
  createWorldBossArena, finalizeWorldBossOutcome, readWorldBossLiveHud, readWorldBossRenderSnapshot,
  stepWorldBossArena, worldBossPoint, type WorldBossArena,
} from './worldBossArena'

function battle(id: WorldBossId, mode: WorldBossBattleMode = 'daily_raid', bell = 0, seed = 7) {
  const s = createInitialState(7)
  s.realmIndex = 4
  if (bell) s.reincarnationArtifacts = { owned: { world_bell: bell }, pendingChoices: [] }
  const setup = makeWorldBossSetup(s, id, mode)
  // A long-lived reference target and shields let every encounter run to its last tick.
  setup.player.hp = 1e6
  setup.player.attack = 100
  setup.enemy.attack = 1
  setup.barBaseHp = 3000
  setup.trueKillHp = 1e7
  return createWorldBossArena(setup, seed)
}

function until(a: WorldBossArena, tick: number) {
  while (a.tick < tick && a.status === 'running') stepWorldBossArena(a)
}

describe.each(['daily_raid', 'true_kill'] as const)('120 Hz · %s', mode => {
  it.each(WORLD_BOSS_SPECS)('$name 全程生命、坐标与同屏上限', b => {
    const a = battle(b.id, mode)
    const duration = mode === 'daily_raid' ? 75 : 120
    let enemies = 0, shots = 0
    for (let i = 0; i < duration * 120; i++) {
      stepWorldBossArena(a)
      enemies = Math.max(enemies, a.enemies.length)
      shots = Math.max(shots, a.shots.length)
      if (!inside(a.player, a) || !Number.isFinite(a.player.hp) ||
          a.enemies.some(e => !inside(e, a) || !Number.isFinite(e.hp) || e.hp < 0 || e.hp > e.maxHp) ||
          a.shots.some(v => !inside(v, a) || !Number.isFinite(v.damage)) ||
          a.raid.homingFlames.some(v => !inside(v, a)) || a.raid.soulOrbs.some(v => !inside(v, a)) ||
          a.raid.rageOrbs.some(v => !inside(v, a))) throw Error('越界 tick=' + a.tick)
      if (i % 120 === 0) {
        const hud = readWorldBossLiveHud(a)
        for (const n of [hud.currentBarRatio, hud.bossHpRatio, hud.shieldRatio, hud.nirvanaCastRatio, hud.starCoreRatio]) {
          expect(n >= 0 && n <= 1).toBe(true)
        }
      }
    }
    expect(enemies).toBeGreaterThan(1)
    expect(enemies).toBeLessThanOrEqual(64)
    expect(shots).toBeLessThanOrEqual(96)
    expect(a.tick).toBe(duration * 120)
    expect(a.log.every(h => Number.isFinite(h.actual))).toBe(true)
    expect(readWorldBossLiveHud(a).timeRemainingSec).toBe(0)
    const result = finalizeWorldBossOutcome(a)
    expect(result.totalDamage).toBeGreaterThan(0)
    expect(result.victory).toBe(mode === 'daily_raid')
    expect(result.durationSec).toBe(duration)
    stepWorldBossArena(a, { type: 'dash' })
    expect(finalizeWorldBossOutcome(a)).toEqual(result)
  })
})

describe('镇世战场', () => {
  it('一击贯穿多管、碎管事件与提前凯旋，禁止未终局结算', () => {
    const a = battle('red_furnace_lord')
    expect(() => finalizeWorldBossOutcome(a)).toThrow()
    expect(a.raid.barEnds[2]).toBeCloseTo(3000 * (1 + 1.13 + 1.13 ** 2))
    impact(a, a.raid.boss, '剑雨', 100, 0, { absolute: 7000, trueDamage: true })
    stepWorldBossArena(a)
    expect(readWorldBossLiveHud(a).barsBroken).toBe(2)
    const snap = readWorldBossRenderSnapshot(a)
    expect(snap.barShatterEvents.map(e => e.count)).toEqual([1, 2])
    expect(snap.orbs.length).toBeGreaterThanOrEqual(24)
    impact(a, a.raid.boss, '剑雨', 100, 0, { absolute: 1e9, trueDamage: true })
    stepWorldBossArena(a)
    expect(snap.barShatterEvents).toHaveLength(2)
    expect(a.raid.barShatterEvents).toHaveLength(30)
    expect(finalizeWorldBossOutcome(a)).toMatchObject({ victory: true, barsBroken: 30, totalDamage: a.raid.boss.maxHp })
    expect(readWorldBossLiveHud(a).currentBarRatio).toBe(0)
  })

  it('真身 65% / 30% 跃迁，斩杀与阵亡分别结算', () => {
    const a = battle('vermilion_phoenix', 'true_kill')
    const b = a.raid.boss
    for (const [ratio, phase] of [[.66, 1], [.65, 2], [.31, 2], [.30, 3]]) {
      b.hp = b.maxHp * ratio
      stepWorldBossArena(a)
      expect(a.raid.phase).toBe(phase)
    }
    expect(readWorldBossLiveHud(a).pillarsAlive).toBe(3)
    expect(a.raid.events.filter(e => e.kind === 'phase')).toHaveLength(2)
    impact(a, b, '斩', 100, 0, { absolute: b.hp, trueDamage: true })
    stepWorldBossArena(a)
    expect(finalizeWorldBossOutcome(a).victory).toBe(true)
    const loss = battle('abyss_kun', 'true_kill')
    loss.player.hp = loss.blueShield = loss.player.shield = 0
    stepWorldBossArena(loss)
    expect(finalizeWorldBossOutcome(loss).victory).toBe(false)
  })

  it.each([0, 1])('煞火要飞到才削盾，洪钟 %i 星', bell => {
    const a = battle('red_furnace_lord', 'daily_raid', bell)
    const r = a.raid
    expect(a.enemies.length - 1).toBeGreaterThanOrEqual(24)
    expect(a.enemies.length - 1).toBeLessThanOrEqual(32)
    const hit = () => impact(a, r.boss, '试剑', 100, 0, { derived: true, absolute: 100 })!.actual
    expect(hit()).toBe(25)
    // Isolate one flight from the opening weapon splash.
    for (const e of a.enemies.slice(2)) e.hp = e.maxHp = 1e5
    const add = a.enemies[1]
    Object.assign(add, { x: 4, y: 0 })
    impact(a, add, '斩', 100)
    stepWorldBossArena(a)
    expect(r.homingFlames).toHaveLength(1)
    expect(r.shieldHp).toBe(100)
    until(a, 16)
    expect(r.shieldHp).toBe(100 - (bell ? 9 : 4.5))
    for (const e of a.enemies.slice(1)) e.hp = e.maxHp = 6
    until(a, 6 * 120)
    expect(r.shieldBreaks).toBe(1)
    expect(r.brokenUntil - r.events.find(e => e.kind === 'break')!.tick).toBe(960)
    expect(hit()).toBe(280)
    until(a, 18 * 120 + 1)
    expect(r.shieldHp).toBe(100)
  })

  it('骨兵击杀、魂火齐射和叠层上限', () => {
    const a = battle('nether_bone_emperor', 'daily_raid', 1)
    for (const e of a.enemies.slice(1, 6)) impact(a, e, '割草', 100)
    stepWorldBossArena(a)
    expect(a.raid.frenzyStacks).toBe(1)
    until(a, 12 * 120 + 1)
    expect(a.enemies.some(e => e.raidKind === 'gold')).toBe(true)
    until(a, 40 * 120)
    expect(a.raid.frenzyStacks).toBe(20)
    expect(a.raid.haste).toBe(1.5)
    expect(a.raid.range).toBe(1.6)
    expect(a.raid.volleys).toBeGreaterThan(0)
    expect(a.log.some(h => h.kind === '万魂穿心' && h.actual > 0)).toBe(true)
  })

  it('拆柱出六珠，三柱全破中断，放任读条则回盾落火雨', () => {
    for (const stop of [true, false]) {
      const a = battle('vermilion_phoenix')
      stepWorldBossArena(a, { type: 'point', x: -13, y: 8 })
      until(a, 22 * 120 + 1)
      const pillars = a.enemies.filter(e => e.raidKind === 'pillar')
      expect(pillars).toHaveLength(3)
      if (stop) {
        for (const e of pillars) impact(a, e, '拆柱', 500)
        stepWorldBossArena(a)
        expect(a.raid.rageOrbs).toHaveLength(18)
        expect(a.raid.stunnedUntil - a.tick).toBe(840)
        expect(a.raid.castEnd).toBe(0)
      } else {
        until(a, 31 * 120)
        expect(readWorldBossLiveHud(a).shieldActive).toBe(true)
        expect(a.hazards.filter(h => h.name === '焚天火雨').length).toBeGreaterThan(10)
      }
    }
  })

  it('擦弹充 14，幼鲲充 5，满能反吐清屏，真伤忽略护甲', () => {
    const a = battle('abyss_kun')
    const r = a.raid
    a.shots.push({ ...point(a.player), vx: .1, vy: 0, source: 1, until: 900, damage: 1 })
    stepWorldBossArena(a, { type: 'dash' })
    expect(r.starCore!.charge).toBe(14)
    impact(a, a.enemies[1], '清', 100)
    stepWorldBossArena(a)
    expect(r.starCore!.charge).toBe(19)
    r.starCore!.charge = 99
    a.shots.push({ x: 0, y: 3, vx: 0, vy: 0, source: 1, until: 900, damage: 1 })
    impact(a, a.enemies[1], '清', 100)
    a.setup.enemy.defense = 1
    stepWorldBossArena(a)
    expect(a.shots).toHaveLength(0)
    expect(r.starCore!.charge).toBe(0)
    expect(r.exposedUntil - a.tick).toBe(600)
    expect(a.log.at(-1)!.kind).toBe('星核反噬')
    expect(a.log.at(-1)!.actual).toBeCloseTo(a.config.attack * 2.4, 4)
  })

  it.each(['long_gong', 'qihai_laozu'] as const)('%s 实体拦截与战场坐标投影', id => {
    const s = createInitialState(1)
    s.realmIndex = 5
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), id).sg
    s.starGuardians.activeSquad = [id]
    s.daoMastery = { exp: {}, naturalTier: { gear_soul: 3 } }
    const setup = makeWorldBossSetup(s, 'abyss_kun', 'daily_raid')
    const a = createWorldBossArena(setup, 3)
    expect(a.daoState?.dao).toBe('gear_soul')
    const g = a.guardians![0]
    a.shots.push({ ...point(g), source: 1, until: 1000, vx: .02, vy: 0, damage: 10 })
    const snap = readWorldBossRenderSnapshot(a)
    expect(worldBossPoint(snap.boss.x, snap.boss.y)).toEqual(point(a.raid.boss))
    stepWorldBossArena(a, [{ type: 'move', x: 0, y: 1 }, { type: 'q' }])
    expect(g.blockedShots).toBe(1)
    expect(a.raid.starCore!.charge).toBe(3)
    expect(a.mode).toBe('manual')
    expect(a.tally.q).toBe(1)
    expect(a.player.y).toBeGreaterThan(0)
    expect(snap.player.y).toBe(525)
    expect(snap.enemyBullets).toHaveLength(1)
    stepWorldBossArena(a, { type: 'mode', mode: 'auto' })
    expect(a.mode).toBe('auto')
  })

  it('中途切换兵形重新起拍，换回御剑之后仍能出招', () => {
    const a = battle('nether_bone_emperor')
    until(a, 1200)
    for (const form of ['斩岳', '御剑']) {
      stepWorldBossArena(a, { type: 'switchForm' })
      expect(a.config.form).toBe(form)
      until(a, a.tick + 600)
      expect(a.nextPart).toBeGreaterThan(0)
    }
  })

  it('混沌六种双相不重复，同种子同输入可复演', () => {
    const setup = battle('chaos_sovereign').setup
    const rotations = Array.from({ length: 6 }, (_, n) => createWorldBossArena(setup, n).raid.mechanics)
    expect(new Set(rotations.map(pair => pair.join())).size).toBe(6)
    expect(rotations.every(pair => new Set(pair).size === 2)).toBe(true)
    const frames = [1, 2].map(() => {
      const a = createWorldBossArena(setup, 0)
      until(a, 2500)
      return readWorldBossRenderSnapshot(a)
    })
    expect(frames[0]).toEqual(frames[1])
  })
})
