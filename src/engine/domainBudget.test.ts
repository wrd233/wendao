import { describe, expect, it } from 'vitest'
import { domainBudgetFor, grandDomShape, grandStageHpBudget, grandStageThreatMult, grandStageTimeLimitSec, toGrandStageRef } from '../data/grandTowerContract'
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
import { gainCharge, impact } from './towerInk/exchange'
import { stepGuardiansAndField } from './towerInk/guardians'
import { ecologyDamageMultiplier, stepEcologyEnemies } from './towerInk/ecology'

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
  it('中段战斗预算只影响首墙至第二头目，首域与后段完整保留', () => {
    for (const slot of [15, 20, 25]) {
      const full = slot === 15 ? 22 : 18
      expect(grandStageHpBudget(slot, 1)).toBe(full)
      expect(grandStageHpBudget(slot, 2)).toBeCloseTo((slot === 15 ? .56 : .65) * full)
      const rows = Array.from({ length: 11 }, (_, i) => grandStageHpBudget(slot, i + 2))
      expect(rows).toEqual([...rows].sort((a, b) => a - b))
      expect(rows.slice(-3)).toEqual([full, full, full])
    }
    for (const slot of [5, 10, 14, 16, 24, 26, 30, 45, 50])
      expect(grandStageHpBudget(slot, 2)).toBe(grandStageHpBudget(slot))
  })
  it('所有域段、零投入、半饱和与极限攻击和生存', () => {
    for (let d = 1; d <= 13; d++) {
      const { maxSpreadL: L } = domainBudgetFor(d)
      expect(domainBudget(d, [])).toMatchObject({ spread: 1, survival: 1 })
      const half = domainBudget(d, [
        { eventID: 'primary', axis: 'p', value: .3 },
        { eventID: 'main', axis: 'w', value: .8 },
        { eventID: 'world', axis: 'world', value: 2.6 },
        { eventID: 'body', axis: 'e', value: 1.5 },
      ])
      expect(half.spread).toBeCloseTo((1 + L ** .88) / 2, 12)
      expect(half.survival).toBeCloseTo((1 + Math.sqrt(L)) / 2, 12)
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
  it('丹药与星宿共用一个暴击结算点，成色仅软增灵气和 U', () => {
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
      expect(next.budget!.U - setup.budget!.U).toBeCloseTo(g)
      expect(next.player.attack / setup.player.attack).toBeCloseTo(next.budget!.spread / setup.budget!.spread)
    }
    const maxed = makeHordeSetup(s, plan, 600, { ...stats, critChance: 2, critMultiplier: 11.424 })
    expect(maxed.player).toMatchObject({ crit: .95, critDamage: 3.2 })
    expect(maxed.budget?.crit).toBeCloseTo(3.09)
  })
  it('新前沿与旧王严格分离，不能用当世进度解封未有峰值的关', () => {
    const { s } = equipped(5, 100)
    s.reincarnationArtifacts = { owned: { ten_thousand_swords_box: 5 }, pendingChoices: [] }
    s.bestTowerWave = 250
    s.towerPeakWave = 199
    const fresh = makeHordeSetup(s, plan, 200)
    expect(fresh.oldBossAwe).toBe(false)
    expect(fresh.artifacts?.old).toBe(false)
    expect(fresh.budget!.targetDps).toBe(fresh.budget!.baseDps * fresh.budget!.spread)
    const old = makeHordeSetup({ ...s, towerPeakWave: 200 }, plan, 200)
    expect(old.oldBossAwe).toBe(true)
    expect(old.budget!.targetDps).toBeGreaterThan(fresh.budget!.targetDps)
    expect(makeHordeSetup(s, plan, 200)).toEqual(fresh)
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
    expect(second.p).toBe(first.p)
    expect(second.U).toBeGreaterThan(first.U)
    expect(combatDomain({ ...s, realmIndex: 4, domainSegment: 1 })).toBe(5)
    expect(combatDomain({ ...s, realmIndex: 5, domainSegment: 1 })).toBe(7)
  })
  it('已破且已通的旧王独享威压，乱入、派生、首通与本域无外溢', () => {
    const { s } = equipped(2)
    expect(makeInkSetup(s, plan, 50).oldBossAwe).toBe(false)
    s.bestTowerWave = s.towerPeakWave = 100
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
  it('600 关守恒、多波、五关换型，十二王与三道硬墙', () => {
    const kings = new Set()
    for (let floor = 1; floor <= 600; floor++) {
      const setup = battlefield(floor)
      const ref = setup.grandStage!
      const a = createArena(setup)
      const row = a.enemies.filter(e => !e.treasure)
      expect(new Set(row.map(e => e.wave)).size).toBe(a.flow.waves)
      expect(new Set(row.map(e => e.spawnTick)).size).toBe(a.flow.waves)
      expect(row.reduce((n, e) => n + e.hp, 0)).toBe(setup.enemy.hp)
      if (!setup.enemy.boss) {
        expect(new Set(row.map(e => e.archetype)).size).toBeGreaterThan(1)
        expect(a.flow.waves).toBeGreaterThanOrEqual(2)
        expect(a.flow.waves).toBeLessThanOrEqual(3)
        if (ref.domain === 1) {
          expect(row.some(e => e.archetype === 'archer_spirit') && floor < 6).toBe(false)
          expect(row.some(e => e.archetype === 'bomber_spider') && floor < 12).toBe(false)
          expect(row.some(e => ['shaman_lantern','blink_assassin'].includes(e.archetype!)) && floor < 22).toBe(false)
        }
      }
      const entry = grandEnemy(toGrandStageRef(floor - ref.slot + 1))
      const shape = setup.enemy.hp / entry.hp * 7 / grandStageHpBudget(ref.slot, ref.domain)
      if (ref.domain <= 5 || ref.slot <= 35) expect(shape).toBeCloseTo(grandDomShape(ref.slot))
      else {
        const prev = grandEnemy(toGrandStageRef(floor - 1))
        expect(shape).toBeGreaterThan(prev.hp / entry.hp * 7 / grandStageHpBudget(ref.slot - 1))
        expect(shape).toBeLessThan(grandDomShape(ref.slot))
        if (ref.slot === 50) expect(shape / (prev.hp / entry.hp * 7 / 12)).toBeCloseTo(
          grandDomShape(50) / grandDomShape(49), 10)
      }
      if (ref.role === 'blitz') expect(row.length >= 24 && row.length <= 36).toBe(true)
      if (ref.role === 'formation') {
        expect(row.length >= 12 && row.length <= 16).toBe(true)
        expect(a.flow.waves).toBe(2)
        for (const wave of [1, 2]) expect(row.some(e => e.wave === wave && e.archetype === 'shield_guard')).toBe(true)
      }
      if (ref.role === 'anomaly') expect(row.length >= 14 && row.length <= 22).toBe(true)
      if (ref.role === 'elite') {
        const elite = row.filter(e => e.name.startsWith('精英·')).length
        expect([1,2]).toContain(elite)
        expect(row.length - elite >= 10 && row.length - elite <= 14).toBe(true)
      }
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
  describe('无小游戏的主线连闯，关间时间单调', () => {
    // One uninterrupted encounter. Lazy prefixes keep any filtered stage independently reproducible.
    const { s } = equipped(1, 0)
    let arena: ReturnType<typeof createArena> | undefined
    const stages: { before: number, tick: number, status: string }[] = []
    it.each(Array.from({ length: 15 }, (_, i) => i + 1))('关位 %i', floor => {
      while (stages.length < floor) {
        const setup = makeHordeSetup(s, plan, stages.length + 1)
        const before: number = arena?.tick ?? 0
        if (arena) advanceChainStage(arena, setup)
        else arena = createArena(setup)
        stepArena(arena, 7300)
        stages.push({ before, tick: arena.tick, status: arena.status })
      }
      const result = stages[floor - 1]
      expect(result.tick).toBeGreaterThan(result.before)
      expect(result.status).toBe('win')
      if (floor === 15) {
        // With derived kills no longer feeding rage, this full-meridian chain
        // survives the wall. Keep a real under-trained loss and the mid-stage win.
        const early = runInkDuel(makeHordeSetup({ ...s, unlockedMeridians: ['dantian'] }, plan, floor))
        expect(early.reason).toBe('slain')
        const rematch = runInkDuel(makeHordeSetup({ ...s, minorSubStage: 1 }, plan, floor))
        expect(rematch.won).toBe(true)
        expect(rematch.ticks).toBeLessThan(result.tick - result.before)
      }
    })
  })
})

describe('首域战场行为', () => {
  it('扇区与变数按种子复现，弩、蛛、巫祝和刺客分段加入', () => {
    const deploy = (stage: number, eventSeed = 1) => createArena({ ...battlefield(stage), eventSeed })
    const positions = (seed: number) => deploy(6, seed).enemies.map(e => [e.x, e.y, e.spawnTick])
    expect(positions(1)).toEqual(positions(1))
    expect(positions(1)).not.toEqual(positions(2))
    const types = (stage: number) => deploy(stage).enemies.map(e => e.archetype)
    expect(types(6)).toContain('archer_spirit')
    expect(types(12)).toContain('bomber_spider')
    expect(types(22)).toEqual(expect.arrayContaining(['blink_assassin', 'shaman_lantern']))
    expect(types(24)).toContain('brood_mother')
    expect(deploy(24, 2).enemies.filter(e => e.archetype === 'bomber_spider').length).toBeGreaterThan(4)
    expect(deploy(24, 3).enemies.filter(e => e.archetype === 'blink_assassin').length).toBeGreaterThan(4)
  })

  it('狼锁向蓄势、直扑后收招，弩妖与巫祝主动后撤', () => {
    const a = createArena(battlefield(22))
    a.obstacles = []
    const wolf = a.enemies[0]
    a.enemies = [wolf]
    Object.assign(wolf, { x: 4, y: 0, archetype: 'wolf_stalker', abilityCd: 0 })
    stepEcologyEnemies(a)
    expect(wolf.chargeUntil).toBe(68)
    a.player.y = 2
    for (a.tick = 1; a.tick < 36; a.tick++) stepEcologyEnemies(a)
    expect(wolf.x).toBe(4)
    for (; a.tick <= 68; a.tick++) stepEcologyEnemies(a)
    expect(wolf.x).toBeCloseTo(-.32)
    expect(wolf.y).toBe(0)
    expect(wolf.stunUntil).toBe(118)
    for (const archetype of ['archer_spirit', 'shaman_lantern'] as const) {
      Object.assign(wolf, { x: 1, y: 2, archetype, stunUntil: 0 })
      stepEcologyEnemies(a)
      expect(wolf.x).toBeGreaterThan(1)
      expect(Math.hypot(wolf.x - 1, wolf.y - 2)).toBeLessThan(.03)
    }
  })

  it('爆蛛有 108 帧预警，抢杀可引爆同伴并保护主角', () => {
    for (const kill of [true, false]) {
      const a = createArena(battlefield(16))
      const [first, second] = a.enemies.filter(e => e.archetype === 'bomber_spider')
      a.enemies = [first, second]
      Object.assign(first, { x: 1, y: 0, abilityCd: 0 })
      Object.assign(second, { x: 2, y: 0, spawnTick: 0 })
      const shield = a.blueShield!
      stepEcologyEnemies(a)
      expect(first.fuseUntil).toBe(108)
      if (kill) impact(a, first, '斩', 0, 0, { absolute: first.hp * 2 })
      else {
        a.tick = 108
        stepEcologyEnemies(a)
      }
      expect([first.hp, second.hp]).toEqual([0, 0])
      expect(a.blueShield === shield).toBe(kill)
    }
  })

  it('重刃击退与硬直强于飞剑，蓝盾脱战 5.5 秒才回', () => {
    const push = (form: 'sword' | 'blade') => {
      const a = createArena({ ...battlefield(1), form })
      const e = a.enemies[0]
      Object.assign(e, { x: 2, y: 0 })
      impact(a, e, '斩', 0, 0, { absolute: 1 })
      expect(e.kx).toBeGreaterThan(0)
      expect(a.blueShield).toBe(a.player.maxHp * .1)
      a.blueShield = a.lastDamageTick = 0
      a.tick = 659
      stepGuardiansAndField(a)
      expect(a.blueShield).toBe(0)
      a.tick++
      stepGuardiansAndField(a)
      expect(a.blueShield).toBeGreaterThan(0)
      return { shift: e.x - 2, stop: e.stunUntil! }
    }
    const heavy = push('blade'), light = push('sword')
    expect(heavy.shift).toBeGreaterThan(light.shift)
    expect(heavy.stop).toBeGreaterThan(light.stop)
  })

  it.each([5,10,20,25,35,40])('头目 %i 周期吐毒并轮换两招', floor => {
    const a = createArena(battlefield(floor))
    const boss = a.enemies[0]
    a.tick = 240
    stepEcologyEnemies(a)
    expect(a.shots).toHaveLength(3)
    a.tick = boss.nextCast
    stepEcologyEnemies(a)
    expect(new Set(a.hazards.map(h => h.name)).size).toBe(2)
    a.tick = boss.abilityCd!
    stepEcologyEnemies(a)
    expect(a.shots).toHaveLength(6)
  })

  it.each([15,30,45])('重甲 %i 破定后重铸反扑，撞柱再晕', floor => {
    const a = createArena(battlefield(floor))
    const boss = a.enemies[0]
    impact(a, boss, '斩', 0, 100, { absolute: 1 })
    expect(boss.poise).toBe(0)
    a.tick = boss.openUntil
    stepEcologyEnemies(a)
    expect(boss.poise).toBe(boss.maxPoise)
    expect(boss.chargeUntil).toBeGreaterThan(a.tick)
    Object.assign(a.obstacles![0], { x: boss.x - 1, y: boss.y })
    a.tick++
    stepEcologyEnemies(a)
    expect(boss.stunUntil).toBeGreaterThan(a.tick)
    expect(ecologyDamageMultiplier(a, boss)).toBeGreaterThan(1)
  })

  it('十二域王半血召卫，清卫反噬、回怒、破甲，下一周期重召', () => {
    for (let floor = 50; floor <= 600; floor += 50) {
      const a = createArena(battlefield(floor))
      const boss = a.enemies[0]
      impact(a, boss, '斩', 0, 0, { absolute: boss.hp * .6, settled: true })
      stepEcologyEnemies(a)
      const guards = a.enemies.filter(e => e.summoned)
      expect([4, 5, 6]).toContain(guards.length)
      const armor = ecologyDamageMultiplier(a, boss)
      expect(armor).toBeLessThan(1)
      a.tick = 24
      for (const e of guards) {
        gainCharge(a, -100)
        const hp = boss.hp
        impact(a, e, '斩', 0, 0, { absolute: e.hp * 2 })
        expect(boss.hp).toBeLessThan(hp)
        expect(a.player.charge).toBeGreaterThanOrEqual(9)
      }
      a.tick++
      expect(ecologyDamageMultiplier(a, boss)).toBeGreaterThan(armor)
      a.tick = 960
      stepEcologyEnemies(a)
      expect(a.enemies.filter(e => e.summoned && e.hp > 0).length).toBeGreaterThanOrEqual(4)
    }
  })
})
