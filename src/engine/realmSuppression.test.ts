import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GRAND_DOMAIN_ENEMY_REALMS, MAJOR_REALM_TIER_BY_INDEX } from '../data/fiveDomainsContract'
import { MERIDIAN_NODES } from '../data/meridians'
import { evaluateRealmSuppression as pressure, getEnemyRealmForStage } from './realmSuppression'
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine'
import { useWorldStore } from '../store/worldStore'
import { evaluateDisclosureNode } from './disclosureEngine'
import { applyGrowth } from './natalCraft/growth'
import { getEffectiveCapsWithDao } from './realmCapEngine'
import { makeHordeSetup, makeWorldBossSetup } from './towerFusion'
import { advanceChainStage, createArena, inkResult, stepArena } from './towerInk'
import { grandTowerWorldLimit, settleGrandTowerClearPatch } from './towerAutoEngine'
import { impact, takeHit } from './towerInk/exchange'
import { readLifetime, projectLifetime } from './natalCraft/lifetime/core'
import { createStarGuardiansState, grantGuardianCopy } from './starGuardians/engine'

const qi = { grandTowerScale: 600, realmIndex: 1 } as const

describe('五域道压', () => {
  it('全十二域边界与无尽深渊', () => {
    for (let i = 1; i <= 600; i++) expect(getEnemyRealmForStage(i)).toEqual(GRAND_DOMAIN_ENEMY_REALMS[Math.floor((i - 1) / 50)])
    expect(getEnemyRealmForStage(601)).toEqual({ domain: 13, enemyRealmIndex: 11, enemyMajorTier: 8, enemyRealmLabel: '真仙境' })
    expect(getEnemyRealmForStage(851)).toMatchObject({ domain: 18, enemyMajorTier: 8 })
    MAJOR_REALM_TIER_BY_INDEX.forEach((tier, realmIndex) => {
      expect(pressure({ ...qi, realmIndex }, 601)).toMatchObject({ playerMajorTier: tier, majorGap: 8 - tier })
    })
  })
  it('同境不分初圆，越一境、两境与返场威压严格分档', () => {
    expect(pressure({ ...qi, realmIndex: 2 }, 110)).toMatchObject({ majorGap: 0, kind: 'even', damageDealtMult: 1,
      damageTakenMult: 1, badgeText: '同境争锋', enemyRealmLabel: '筑基圆满', tone: 'neutral' })
    expect(pressure(qi, 65)).toMatchObject({ majorGap: 1, kind: 'cross_one', damageDealtMult: .74,
      damageTakenMult: 1.18, badgeText: '越境道压 · 输出 -26%', tone: 'amber' })
    expect(pressure(qi, 165)).toMatchObject({ majorGap: 2, kind: 'cross_two_plus', damageDealtMult: .36,
      damageTakenMult: 1.85, tone: 'crimson' })
    expect(pressure(qi, 601).kind).toBe('cross_two_plus')
    expect(pressure({ ...qi, realmIndex: 4 }, 51)).toMatchObject({ majorGap: -1, kind: 'dominance', damageDealtMult: 1.15,
      damageTakenMult: .88, badgeText: '境界威压 · 输出 +15%', tone: 'jade' })
  })
  it('五星长生录仅减半负面差额', () => {
    const s = createGrandInitialState(1)
    s.reincarnationArtifacts = { owned: { eternal_chronicle: 4 }, pendingChoices: [] }
    expect(pressure(s, 65).damageDealtMult).toBe(.74)
    s.reincarnationArtifacts.owned.eternal_chronicle = 5
    expect(pressure(s, 65).damageDealtMult).toBeCloseTo(.87)
    expect(pressure(s, 65).damageTakenMult).toBeCloseTo(1.09)
    expect(pressure(s, 165).damageDealtMult).toBeCloseTo(.68)
    expect(pressure(s, 165).damageTakenMult).toBeCloseTo(1.425)
    expect(pressure(s, 165).detailText).toContain('长生录')
    expect(pressure({ ...s, realmIndex: 5 }, 1).damageDealtMult).toBe(1.15)
  })
  it('V22 非大塔模式无道压，世界 BOSS 不带塔内结算上下文', () => {
    const s = parseSave(serializeSave(createInitialState(1), 1), 1)!
    expect(s.schemaVersion).toBe(22)
    expect(pressure(s, 100)).toMatchObject({ kind: 'even', damageDealtMult: 1, damageTakenMult: 1 })
    expect(makeHordeSetup(s, s.towerInk, 100).barrier).toBeUndefined()
    expect(makeWorldBossSetup(s, 'red_furnace_lord', 'daily_raid').barrier).toBeUndefined()
  })
  it('一次结算，承伤先入盾，已结算追击免二次折损', () => {
    const s = createGrandInitialState(1)
    const setup = makeHordeSetup(s, s.towerInk, 65)
    const a = createArena({ ...setup, player: { ...setup.player, dodge: 0, defense: 0 } })
    const e = a.enemies[0]
    expect(impact(a, e, '真伤', 100, 0, { trueDamage: true, absolute: 100 })!.actual).toBe(74)
    expect(impact(a, e, '追击', 100, 0, { settled: true, derived: true, absolute: 37 })!.actual).toBe(37)
    expect(impact(a, e, '独立', 100, 0, { settled: true, independent: true, absolute: 100 })!.actual).toBe(74)
    a.blueShield = 20
    a.player.shield = 30
    const before = a.player.hp
    takeHit(a, e, '试招', 100)
    expect(a.blueShield).toBe(0)
    expect(a.player.shield).toBe(0)
    expect(before - a.player.hp).toBeCloseTo(68, 3)
  })
  it('炼气初期和上界仍有硬门槛，不能跨过未打的关位领取奖励', () => {
    const s = { ...createGrandInitialState(1), bestTowerWave: 50, towerPeakWave: 50 }
    expect(grandTowerWorldLimit(s)).toBe(50)
    expect(settleGrandTowerClearPatch(s, { stage: 51 })).toBeNull()
    expect(settleGrandTowerClearPatch({ ...s, realmIndex: 1 }, { stage: 52 })).toBeNull()
    expect(grandTowerWorldLimit({ ...s, realmIndex: 1, bestTowerWave: 600 })).toBe(600)
    expect(grandTowerWorldLimit({ ...s, realmIndex: 11, ascensionCount: 1, bestTowerWave: 600 })).toBe(650)
  })
  it('筑基圆满逐关结算至 4-30，关位只放开对应星级和护道席', () => {
    const s = { ...createGrandInitialState(1), realmIndex: 3, bestTowerWave: 150, towerPeakWave: 150 }
    for (let stage = 151; stage <= 180; stage++) {
      expect(grandTowerWorldLimit(s)).toBe(stage)
      Object.assign(s, settleGrandTowerClearPatch(s, { stage }))
      expect(s.bestTowerWave).toBe(stage)
      expect(getEffectiveCapsWithDao(s)).toMatchObject({
        weaponStarCap: stage < 165 ? 3 : 4, guardianSlots: stage < 180 ? 2 : 3,
      })
    }
  })
  describe('炼气圆满一星高配连战 2-1 至 2-15，逐关胜利入账后破限', { concurrent: false }, () => {
    const s = createGrandInitialState(1)
    s.realmIndex = 1
    s.unlockedTalents = ['body_root', 'body_recover', 'sword_many', 'spirit_strike']
    s.spiritStones = 1_000_000
    s.relicEssence = 500
    s.realmSubStage = 2
    s.minorSubStage = 3
    s.bestTowerWave = s.towerPeakWave = s.heartDemonFrontier = 50
    s.unlockedMeridians = MERIDIAN_NODES.map(n => n.id)
    s.meridianFlowFocus = 'sword'
    s.daoTiers = { gear_soul: 2, talent_sovereign: 2 }
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'bo_qing').sg
    s.starGuardians.activeSquad = ['bo_qing']
    s.ownedRelics = ['relic_cloud_sword', 'relic_qingming_case']
    s.equippedRelics = [...s.ownedRelics]
    s.equippedBySlot = { weapon: s.ownedRelics[0], armor: null, artifact: s.ownedRelics[1], ornament: null, natal: null }
    const bag = readLifetime(s)
    bag.items.find(item => item.id === bag.slots.weapon)!.enhance = 30
    Object.assign(s, projectLifetime(s, bag))
    const plan = { form: 'gu', stance: 'A', auto: true, ecology: true } as const
    const get = useWorldStore.getState
    let previous: ReturnType<typeof get>
    let arena: ReturnType<typeof createArena>
    beforeAll(() => {
      previous = get()
      useWorldStore.setState({ ...s, saveStatus: 'ready', saveEpoch: previous.saveEpoch + 1 })
      const start = get().beginGrandChain(plan, 51)!
      arena = createArena(start.setup)
    })
    // Reuse the real 120 Hz chain. An isolated test replays its prerequisites.
    it.each(Array.from({ length: 15 }, (_, i) => 51 + i))('连战至 %i', target => {
      for (let stage = get().bestTowerWave + 1; stage <= target; stage++) {
        expect(grandTowerWorldLimit(get())).toBe(stage)
        expect(getEffectiveCapsWithDao(get()).weaponStarCap).toBe(1)
        expect(evaluateDisclosureNode(get(), 'gear_forge_star').unlocked).toBe(false)
        const result = inkResult(stepArena(arena, 7300))
        expect(result.suppression).toMatchObject({ kind: 'cross_one', stage, damageDealtMult: .74, damageTakenMult: 1.18 })
        expect(result.won, stage + ' ' + result.reason).toBe(true)
        // 每四关用正式静心动作控制劫煞，不替换下一战的敌人、伤害或时限。
        if (stage % 4 === 0) expect(get().calmHeartDemon()).toBe(true)
        const receipt = get().commitGrandChainStage(stage, result.won, {
          plan, manual: false, treasureSlain: result.treasureSlain,
          intrusionKilled: !!result.intrusionOutcome && result.intrusionOutcome !== 'escaped',
        })!
        expect(receipt.newlyCleared).toBe(true)
        expect(get().bestTowerWave).toBe(stage)
        if (stage < 65) advanceChainStage(arena, receipt.nextSetup!)
      }
      expect(get().bestTowerWave).toBe(target)
      if (target !== 65) return
      get().finishGrandChain('voluntary')
      expect(get().realmIndex).toBe(1)
      expect(evaluateDisclosureNode(get(), 'gear_forge_star').reason).toBe('stage')
      expect(getEffectiveCapsWithDao(get()).weaponStarCap).toBe(2)
      const star = applyGrowth(get(), { kind: 'star', objectId: bag.slots.weapon! })
      if (!star.ok) throw Error(star.reason)
      const saved = parseSave(serializeSave({ ...get(), ...star.patch }))!
      expect(readLifetime(saved).items.find(o => o.id === bag.slots.weapon)?.stars).toBe(2)
    })
    afterAll(() => {
      get().finishGrandChain('voluntary')
      const reset = Object.fromEntries(Object.keys(get()).filter(key => !(key in previous)).map(key => [key, undefined]))
      useWorldStore.setState({ ...reset, ...previous })
    })
  })
})
