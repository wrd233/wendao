import { describe, expect, it } from 'vitest'
import { grandDomShape, grandStageHpBudget, grandStageThreatMult, grandStageTimeLimitSec, toGrandStageRef } from '../data/grandTowerContract'
import { MERIDIAN_NODES } from '../data/meridians'
import { battleCritical } from './battleMedicine'
import { combatDomain, domainBudget, grandEnemy } from './domainBudget'
import { effectiveRelics } from './gearSetEngine'
import { computeDerivedStats } from './modifierEngine'
import { originalMaturity, weaponDamageRatio, wornOriginals23 } from './natalCraft/growth/battle'
import { enhanceMultiplierFor } from './natalCraft/growth/training'
import { readLifetime } from './natalCraft/lifetime/core'
import { createInitialState } from './saveEngine'
import { makeHordeSetup, makeInkSetup, type InkSetup } from './towerFusion'
import { advanceChainStage, createArena, runInkDuel, stepArena } from './towerInk'
import { towerTrainingState } from './towerInk/attunement'
import { impact } from './towerInk/exchange'
import { ecologyDamageMultiplier } from './towerInk/ecology'

const weapon = 'relic_wooden_sword'
const plan = { form: 'sword', stance: 'A', auto: true, ecology: true } as const
function equipped(realmIndex = 10, enhance = 20) {
  const s = createInitialState(10001)
  s.grandTowerScale = 600
  s.realmIndex = realmIndex
  s.equippedBySlot = { weapon, armor: null, artifact: null, ornament: null, natal: null }
  s.starterReplicaIds = []
  s.equippedRelics = [weapon]
  s.ownedRelics = [weapon]
  s.unlockedMeridians = MERIDIAN_NODES.map(n => n.id)
  s.meridianFlowFocus = 'sword'
  s.equippedTechniques = ['tech_qingyun_sword']
  s.unlockedTechniques = [...s.equippedTechniques]
  delete s.relicLifetime
  const bag = s.relicLifetime = readLifetime(s)
  const main = bag.items.find(o => o.id === bag.slots.weapon)!
  main.enhance = enhance
  return { s, bag, main }
}

describe('同域旁路预算', () => {
  it('所有域段、零投入、半饱和与极限攻击和生存', () => {
    for (let d = 1; d <= 13; d++) {
      const L = d <= 3 ? 2.5 : d < 8 ? 4.5 : 5.8
      const S = d === 1 ? 1 : d <= 3 ? 1.12 : 1.6
      const K = d <= 3 ? .85 : 2.6
      expect(domainBudget(d, 0, 0, 0)).toMatchObject({ spread: 1, survival: 1 })
      const half = domainBudget(d, 3, K, 1.5)
      expect(half.spread).toBeCloseTo((S + L) / 2)
      expect(half.survival).toBeCloseTo((1 + Math.sqrt(L)) / 2)
      const stress = domainBudget(d, 100, 1e12, 1e12)
      expect(stress.spread).toBeLessThanOrEqual(L)
      expect(stress.survival).toBeLessThanOrEqual(Math.sqrt(L))
    }
  })
  it('同物双原件按座位互换，借星只进主位，外借原件不生效', () => {
    const { s, bag, main } = equipped(10, 5)
    s.daoTiers.gear_soul = 4
    s.awakenedSingularities = ['gear_soul']
    const twin = { ...main, id: 'r101', enhance: 20, stars: 2 }
    const donor = { ...main, id: 'r102', enhance: 100, stars: 5 }
    bag.items.push(twin, donor)
    bag.slots.natal = twin.id
    s.equippedBySlot.natal = weapon
    s.equippedRelics.push(weapon)
    expect(effectiveRelics(s)).toEqual([weapon])
    expect(wornOriginals23(s)).toHaveLength(2)
    const m = originalMaturity(s)
    expect(m.edge).toBeCloseTo(1 + .32 * (enhanceMultiplierFor(20) - 1))
    expect(m.starLayer).toBeCloseTo(1 + .12 * .35)
    expect(weaponDamageRatio(s, twin.id, 21)).toBeCloseTo(
      1 + .32 * (enhanceMultiplierFor(21) - enhanceMultiplierFor(20)) / (1 + m.edge), 8)
    const trained = towerTrainingState(s)
    expect(originalMaturity(trained).starLayer).toBeCloseTo(3.55 * (1 + .12 * .35))
    expect(main.stars).toBe(1)
    expect(trained.relicLifetime).toBe(bag)
    expect(originalMaturity(trained).opening).toBe(m.opening)
    donor.holder = 'sect:1'
    expect(originalMaturity(towerTrainingState(s))).toEqual(m)
    bag.slots.weapon = twin.id
    bag.slots.natal = main.id
    expect(originalMaturity(s).starLayer).toBeCloseTo(1.35)
    expect(originalMaturity(s).edge).toBeCloseTo(enhanceMultiplierFor(20) - 1 + .32)
    bag.slots.natal = twin.id
    expect(wornOriginals23(s)).toEqual([twin])
  })
  it('丹药与星宿共用一个暴击结算点，成色仅软增灵气和 X', () => {
    expect(battleCritical(1.1, 3, 4, .25)).toEqual({ crit: .95, critDamage: 3.2, expected: 1 + .95 * 2.2 })
    const { s } = equipped()
    const stats = computeDerivedStats(s)
    const setup = makeInkSetup(s, plan, 600, stats)
    for (const g of [.12, .25]) {
      const changed = { ...s, demonTribulationBonus: g }
      const derived = computeDerivedStats(changed)
      expect(derived.qiPerSec / stats.qiPerSec).toBeCloseTo(1 + .25 * g / (g + .25))
      for (const key of ['swordDamage','herbGrowthSpeed','caveQiPerSec','furnaceSpeed'] as const)
        expect(derived[key]).toBe(stats[key])
      const next = makeInkSetup(changed, plan, 600, derived)
      expect(next.budget!.X - setup.budget!.X).toBeCloseTo(g)
      expect(next.player.attack / setup.player.attack).toBeCloseTo(next.budget!.B / setup.budget!.B)
    }
    const maxed = makeHordeSetup(s, plan, 600, { ...stats, critChance: 2, critMultiplier: 11.424 })
    expect(maxed.player).toMatchObject({ crit: .95, critDamage: 3.2 })
    expect(maxed.budget?.crit).toBeCloseTo(3.09)
  })
  it('迁移保底只补已证域的战斗槽，追平后退出，不写入原件或库存', () => {
    const { s, main } = equipped(5, 1)
    s.bestTowerWave = 300
    s.legacyMigrationFloorCap = 250
    const raw = JSON.stringify(s)
    const credit = makeHordeSetup(s, plan, 301).budget!.baseDps
    expect(JSON.stringify(s)).toBe(raw)
    expect(credit).toBeGreaterThan(makeHordeSetup({ ...s, legacyMigrationFloorCap: 0 }, plan, 301).budget!.baseDps)
    main.enhance = 100
    main.stars = 5
    delete s.legacyMigrationFloorCap
    expect(makeHordeSetup(s, plan, 301).budget!.baseDps).toBe(credit)
    main.enhance = 108
    expect(makeHordeSetup({ ...s, legacyMigrationFloorCap: 250 }, plan, 301).budget!.baseDps).toBe(
      makeHordeSetup(s, plan, 301).budget!.baseDps)
  })
  it('地脉不重复投影，三槽加算，副印不能侵占主印', () => {
    const { s } = equipped()
    const old = computeDerivedStats(s)
    s.leylineLevel = s.starDustLevel = s.swordVaultLevel = 80
    const stats = computeDerivedStats(s)
    const layers = stats.growthLayers
    expect(layers.sinkMight).toBeCloseTo(layers.leylineMight + layers.vaultMight + layers.starDustMight - 2)
    expect(stats.caveProjection).toBe(old.caveProjection)
    s.daoTiers = { gear_soul: 7, cave_world: 7 }
    s.awakenedSingularities = ['gear_soul','cave_world']
    s.activeSingularities = ['gear_soul']
    const first = makeHordeSetup(s, plan, 600).budget!
    s.activeSingularities.push('cave_world')
    const second = makeHordeSetup(s, plan, 600).budget!
    expect(second.P).toBe(first.P)
    expect(second.X).toBeGreaterThan(first.X)
    expect(combatDomain({ ...s, realmIndex: 4, domainSegment: 1 })).toBe(5)
    expect(combatDomain({ ...s, realmIndex: 5, domainSegment: 1 })).toBe(7)
  })
  it('已破且已通的旧王独享威压，乱入、派生、首通与本域无外溢', () => {
    const { s } = equipped(2)
    expect(makeInkSetup(s, plan, 50).oldBossAwe).toBe(false)
    s.bestTowerWave = 100
    expect(makeInkSetup(s, plan, 100).oldBossAwe).toBe(false)
    expect(makeInkSetup(s, plan, 45).oldBossAwe).toBe(false)
    const setup = makeHordeSetup(s, plan, 50)
    expect(setup.oldBossAwe).toBe(true)
    const hit = (oldBossAwe: boolean, index: number) => {
      const a = createArena({ ...setup, oldBossAwe, demonIntrusion: { kind: 'demon_avatar', seed: 1, affix: 'haste' } })
      return impact(a, a.enemies[index], '劈', 10)!.actual
    }
    expect(hit(true, 0) / hit(false, 0)).toBeCloseTo(2.6)
    expect(hit(true, 1)).toBe(hit(false, 1))
    const result = runInkDuel(setup)
    console.info('旧王', result.ticks / 120, result.reason)
    expect(result.won).toBe(true)
    expect(result.ticks / 120).toBeGreaterThanOrEqual(2.9)
    expect(result.ticks / 120).toBeLessThanOrEqual(4.3)
  })
})

function battlefield(floor: number): InkSetup {
  const grandStage = toGrandStageRef(floor)
  return { ...plan, floor, grandStage, enemy: grandEnemy(grandStage), fingerprint: 'eco',
    player: { hp: 1e7, attack: .01, defense: 0, crit: 0, critDamage: 1, speed: 1, dodge: 0,
      lifesteal: 0, shield: 0, regen: 0, cdr: 0 },
    pills: [], sect: 0, momentum: 0, revive: 0, focus: false, ultimate: 1 }
}

describe('微观关谱', () => {
  it('600 关守恒、单波、五关换型，十二王与三道硬墙', () => {
    const kings = new Set()
    for (let floor = 1; floor <= 600; floor++) {
      const setup = battlefield(floor)
      const ref = setup.grandStage!
      const a = createArena(setup)
      const row = a.enemies.filter(e => !e.treasure)
      expect(a.flow.waves).toBe(1)
      expect(new Set(row.map(e => e.archetype)).size).toBe(1)
      expect(row.reduce((n, e) => n + e.hp, 0) / setup.enemy.hp).toBeCloseTo(1, 10)
      const entry = grandEnemy(toGrandStageRef(floor - ref.slot + 1))
      const shape = setup.enemy.hp / entry.hp * 7 / grandStageHpBudget(ref.slot)
      if (ref.domain <= 5 || ref.slot <= 35) expect(shape).toBeCloseTo(grandDomShape(ref.slot))
      else {
        const prev = grandEnemy(toGrandStageRef(floor - 1))
        expect(shape).toBeGreaterThan(prev.hp / entry.hp * 7 / grandStageHpBudget(ref.slot - 1))
        expect(shape).toBeLessThan(grandDomShape(ref.slot))
        if (ref.slot === 50) expect(shape / (prev.hp / entry.hp * 7 / 12)).toBeCloseTo(
          grandDomShape(50) / grandDomShape(49), 10)
      }
      if (ref.role === 'blitz') expect(row.length).toBeGreaterThanOrEqual(10)
      if (ref.role === 'elite') expect(row.length).toBeLessThanOrEqual(2)
      if (ref.isMiniBoss) {
        expect(row).toHaveLength(1)
        expect(setup.enemy.attack / battlefield(floor - ref.slot + 5).enemy.attack).toBeCloseTo(grandStageThreatMult(ref.slot) / 1.12)
      }
      if (ref.isHardWall) {
        expect(row[0].poise).toBeGreaterThan(20)
        expect(ecologyDamageMultiplier(a, row[0])).toBeLessThan(1)
        row[0].poise = 0
        expect(ecologyDamageMultiplier(a, row[0])).toBe(1)
      }
      if (ref.isDomainBoss) {
        kings.add(row[0].bossId)
        expect(setup.enemy.attack / entry.attack).toBeCloseTo(1.45)
        impact(a, row[0], '劈', 100, 1, { absolute: row[0].hp * .6, settled: true })
        expect(a.tally.enraged).toBe(true)
      }
    }
    expect(kings.size).toBe(12)
    expect(Number.isFinite(battlefield(1000000).enemy.hp)).toBe(true)
  })
  it('变数关灵宝妖约 35%，按种子稳定，非变数关不刷', () => {
    const setup = battlefield(4)
    const count = (floor: number) => Array.from({length: 1000}, (_, i) => createArena({
      ...setup, floor, grandStage: toGrandStageRef(floor), eventSeed: Math.imul(i, 0x6d2b79f5),
    }).enemies.some(e => e.treasure)).filter(Boolean).length
    expect(count(4)).toBeGreaterThan(330)
    expect(count(4)).toBeLessThan(370)
    expect(count(3)).toBe(0)
  })
  it.each([1,5,15,50])('关位 %i 到冻结时限才超时', slot => {
    const a = createArena(battlefield(slot))
    const limit = grandStageTimeLimitSec(slot) * 120
    stepArena(a, limit - 1)
    expect(a.status).toBe('running')
    stepArena(a)
    expect(a.status).toBe('timeout')
  })
  it('无小游戏的主线连闯，关间时间单调', () => {
    const { s } = equipped(1, 0)
    const a = createArena(makeHordeSetup(s, plan, 1))
    for (let floor = 1; floor <= 15; floor++) {
      const before = a.tick
      if (floor > 1) advanceChainStage(a, makeHordeSetup(s, plan, floor))
      stepArena(a, 7300)
      console.info('连闯', floor, (a.tick - a.stageStartTick) / 120, a.player.hp, a.status)
      expect(a.tick).toBeGreaterThan(before)
      if (floor < 15) expect(a.status).toBe('win')
      else {
        const rematch = runInkDuel(makeHordeSetup({ ...s, minorSubStage: 1 }, plan, 15))
        console.info('域墙中期', rematch.reason, rematch.ticks / 120)
        expect(a.status).toBe('lose')
        expect(rematch.won).toBe(true)
      }
    }
  })
})
