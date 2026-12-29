import { describe, expect, it } from 'vitest'
import { REINCARNATION_ARTIFACTS } from '../../data/playerLoopContract'
import { createInitialState } from '../saveEngine'
import { computeDerivedStats } from '../modifierEngine'
import { createStarGuardiansState, grantGuardianCopy } from '../starGuardians/engine'
import { makeHordeSetup, makeWorldBossSetup } from '../towerFusion'
import { createArena, stepArena } from './index'
import { artifactCombatModifiers, planOldDomainSpeedSkip, stepArtifactCombat } from './artifactCombat'
import { advanceChainStage, cashOutChainPatch, planChainAdvance, rollChainEncounter, settleChainClearPatch } from './chainPush'
import { createWorldBossArena, stepWorldBossArena } from './worldBossArena'
import { impact } from './exchange'

function owned(stars = 1) {
  const s = createInitialState(1)
  s.grandTowerScale = 600
  s.towerPeakWave = 200
  s.daoTiers = {}
  s.reincarnationArtifacts = { owned: Object.fromEntries(REINCARNATION_ARTIFACTS.map(a => [a.id, stars])), pendingChoices: [] }
  return s
}

describe('太古神器 · 规则与实战', () => {
  it('缺省、阶位取高、三档收藏、镇世碑按尊计一次，属性面板也生效', () => {
    const s = owned()
    delete s.reincarnationArtifacts
    const before = computeDerivedStats(s)
    expect(artifactCombatModifiers(s)).toMatchObject({ count: 0, team: 1, oldDamage: 1, guardian: 1, swordRadius: 0 })
    for (const n of [3, 6, 9]) {
      s.reincarnationArtifacts = { pendingChoices: [], owned: Object.fromEntries(REINCARNATION_ARTIFACTS.slice(0, n).map(a => [a.id, 1])) }
      expect(artifactCombatModifiers(s).bond).toBeCloseTo(1 + n / 3 * .06)
    }
    s.daoTiers = { gear_soul: 4 }
    s.realmIndex = 8
    s.daoMastery = { naturalTier: { gear_soul: 3, meridian_innate: 7, alchemy_sage: 7 },
      exp: { gear_soul: 1600, meridian_innate: 90000, alchemy_sage: 90000 } }
    expect(artifactCombatModifiers({ ...s, realmIndex: 1 }).stele).toBeCloseTo(1 + 8 * .03)
    s.worldBoss = { lastTicketAt: 1, tickets: 0, crystals: 0, lifeRebirthSeals: 0, records: {
      abyss_kun: { everSlain: true, lifeSlain: false, bestBarsBroken: 30, totalRaids: 30, claimedBarMilestones: [] },
    } }
    const m = artifactCombatModifiers(s, { stage: 20 })
    expect(m).toMatchObject({ chronicle: 1.96, aura: 1.02, guardian: 1.35, oldDamage: 2.5, swordRadius: 140, practice: 2.2 })
    expect(m.stele).toBeCloseTo(1 + 18 * .03)
    const after = computeDerivedStats(s)
    expect(after.swordDamage).toBeGreaterThan(before.swordDamage * 2)
    expect(after.playerHealthMultiplier).toBeGreaterThan(before.playerHealthMultiplier)
    expect(after.playerDamageReduction).toBeGreaterThan(before.playerDamageReduction)
    expect(after.spiritMax).toBeGreaterThan(before.spiritMax)
    const setup = makeHordeSetup(s, s.towerInk, 201)
    expect(setup.daoAttach?.tier).toBe(7)
    expect(setup.artifacts?.oldDamage).toBe(1)
    expect(setup.player.shield).toBeGreaterThan(0)
  })
  it.each([1, 2, 3, 4, 5])('剑匣 %i 星按契约放大全队，跨入新关或世界战撤销旧域增伤', stars => {
    const s = owned(stars)
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'wu_yong').sg
    s.starGuardians.activeSquad = ['wu_yong']
    s.realmIndex = 4
    const boosted = makeHordeSetup(s, s.towerInk, 200)
    expect(makeHordeSetup(s, s.towerInk, 201).artifacts?.oldDamage).toBe(1)
    expect(makeWorldBossSetup(s, 'red_furnace_lord', 'true_kill').artifacts?.oldDamage).toBe(1)
    s.reincarnationArtifacts!.owned = { ten_thousand_swords_box: stars }
    const box = makeHordeSetup(s, s.towerInk, 200)
    delete s.reincarnationArtifacts
    const base = makeHordeSetup(s, s.towerInk, 200)
    const factor = [2.5, 2.85, 3.2, 3.6, 4][stars - 1]
    expect(boosted.artifacts?.oldDamage).toBe(factor)
    expect(box.player.attack / base.player.attack).toBeCloseTo(factor)
    expect(box.starSquad!.members[0].attack / base.starSquad!.members[0].attack).toBeCloseTo(factor)
  })
  it('剑域不越界处决首领，累计 12 斩才有穿甲剑雨', () => {
    const s = owned(5)
    const a = createArena(makeHordeSetup(s, s.towerInk, 50))
    expect(a.setup.artifacts).toMatchObject({ swordRadius: 280, oldDamage: 4 })
    const b = a.enemies[0]
    a.setup.enemy.defense = 1
    a.tick = 1
    const adds = Array.from({ length: 12 }, (_, i) => ({ ...b, role: '追' as const, id: i + 2, x: 0, y: 0 }))
    a.enemies.push(...adds)
    stepArtifactCombat(a)
    expect(adds.every(e => !e.hp)).toBe(true)
    expect(a.log.filter(h => h.kind === '太古剑雨')).toHaveLength(1)
    expect(a.log.at(-1)!.actual).toBeGreaterThan(0)
    expect(a.swordKills).toBe(0)
    expect(b.hp).toBeLessThan(b.maxHp)
  })
  it('轮回镜按实战时长连跳，不能越过镇域王或未首通关', () => {
    const s = owned()
    expect(planOldDomainSpeedSkip(s, 43, 2)).toEqual({ nextStage: 49, skippedStages: [44, 45, 46, 47, 48] })
    expect(planOldDomainSpeedSkip(s, 47, 2).skippedStages).toEqual([48, 49])
    expect(planOldDomainSpeedSkip(s, 49, 0).nextStage).toBe(50)
    expect(planOldDomainSpeedSkip(s, 50, 4).skippedStages).toEqual([])
    s.reincarnationArtifacts!.owned.spring_autumn_mirror = 5
    expect(planOldDomainSpeedSkip(s, 50, 1).skippedStages).toHaveLength(10)
    s.towerPeakWave = 53
    expect(planOldDomainSpeedSkip(s, 50, 1).skippedStages).toEqual([51, 52, 53])
    expect(planOldDomainSpeedSkip(s, 53, 1).skippedStages).toEqual([])
    const a = createArena(makeHordeSetup(s, s.towerInk, 1))
    expect(() => planChainAdvance(a, s)).toThrow()
    stepArena(a, 360)
    const plan = planChainAdvance(a, s)
    expect(plan.nextStage).toBe(12)
    expect(() => advanceChainStage(a, makeHordeSetup(s, s.towerInk, 13), { state: s })).toThrow()
    advanceChainStage(a, makeHordeSetup(s, s.towerInk, 12), { state: s })
    expect(a.chainTransition?.skippedStages).toEqual(plan.skippedStages)
    expect(a.chainRun?.lastCleared).toBe(11)
  })
  it('星印满怒与洪钟末段作用于真实护道人和主角，不污染复用的封箱', () => {
    const s = owned(5)
    s.realmIndex = 4
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'wu_yong').sg
    s.starGuardians.activeSquad = ['wu_yong']
    const setup = makeWorldBossSetup(s, 'red_furnace_lord', 'daily_raid')
    expect(setup.artifacts?.bell).toBe(3.2)
    const a = createWorldBossArena(setup, 1)
    expect(a.guardians![0].energy).toBe(100)
    stepWorldBossArena(a)
    expect(a.guardians![0].energy).toBeLessThan(100)
    const before = a.config.frequency
    a.tick = 60 * 120
    stepWorldBossArena(a)
    expect(a.config.frequency).toBe(Math.round(before * 1.45))
    expect(impact(a, a.raid.boss, '洪钟', 100, 0, { derived: true })?.critical).toBe(true)
    expect(setup.player.crit).toBeLessThan(1)
    expect(createWorldBossArena(setup, 1).raid.bellActive).toBe(false)
  })
  it('血葫芦只增合格前沿，锁种重入与失败折损仍过原账本', () => {
    const s = owned(5)
    s.bestTowerWave = 200
    s.heartDemonGauge = 30
    const plain = { ...s, reincarnationArtifacts: undefined }
    let n = 0, base = 0
    for (let seed = 0; seed < 1000; seed++) {
      const event = rollChainEncounter(s, 201, 1, seed)
      if (event.intrusion) n++
      if (rollChainEncounter(plain, 201, 1, seed).intrusion) base++
      expect(rollChainEncounter({ ...s, ...event.patch }, 201, 1, seed + 1).seed).toBe(event.seed)
    }
    expect(n / base).toBeGreaterThan(1.8)
    expect(n / base).toBeLessThan(2.2)
    expect(rollChainEncounter(s, 200, 1, 7).intrusion).toBeNull()
    const event = rollChainEncounter(s, 201, 1, 10)
    const patch = settleChainClearPatch({ ...s, ...event.patch }, { stage: 201, intrusionKilled: false })
    const stones = patch.heartDemonPool!.unlockedStones
    expect(stones).toBeCloseTo(event.rate * 2.8)
    const loss = cashOutChainPatch({ ...s, ...patch }, 'defeat')
    expect(loss.spiritStones).toBe(s.spiritStones + Math.floor(stones * .85))
    s.worldBoss = { tickets: 0, crystals: 1, records: {}, lastTicketAt: 0, lifeRebirthSeals: 0 }
    s.heartDemonGauge = 100
    const locked = { ...s, ...rollChainEncounter(s, 201, 1, 2).patch }
    const clear = settleChainClearPatch(locked, { stage: 201, intrusionKilled: true })
    expect(clear.worldBoss?.crystals).toBe(2)
    expect(clear.heartDemonPool!.rollingCashMinUsed).toBeCloseTo(4.4)
    expect(clear.idleChestBank?.sealedUnits[0].crit).toBe('box')
    expect(settleChainClearPatch({ ...locked, ...clear }, { stage: 201 }).worldBoss).toBeUndefined()
  })
})
