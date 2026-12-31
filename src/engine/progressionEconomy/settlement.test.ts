import { describe, it, expect } from 'vitest'
import { createGrandInitialState, serializeSave, parseSave } from '../saveEngine'
import { advanceDaoDay } from '../daoMasteryEngine'
import { advanceSect } from '../sectEngine'
import { REALMS, realmForState } from '../../data/realms'
import { advanceIdleProduction, calculateOfflineProgress } from '../offlineEngine'
import { temperBody } from '../progressionEngine'
import { withHandProof, authorize } from './authorizationFixture'
import { creditAlchemyResult } from '../alchemyEngine'
import { useWorldStore } from '../../store/worldStore'
import { blank, identity } from '../marketDao/archive'
import { buildMarketDaoSyncPayload, emptyConquests } from '../marketDao/worldBridge'
import { buildCaveDaoSyncPayload } from '../caveDao/worldBridge'
import { firstMap } from '../caveDao/campaignRecord'
import { REINCARNATION_GATE_SPECS } from '../../data/playerLoopContract'
import type { GameState } from '../../types/game'
const NOW = 1790200000000
const fresh = () => createGrandInitialState(NOW)
const reload = (s: GameState) => parseSave(serializeSave(s, NOW), NOW)!
const sect = (): GameState => {
  const s = fresh()
  return {
    ...s,
    realmIndex: 6,
    bestTowerWave: 300,
    towerPeakWave: 300,
    sect: {
      ...s.sect,
      name: '回春门',
      serial: 3,
      disciples: (['garden', 'expedition', 'mine'] as const).map((job, i) => ({
        id: i + 1,
        name: '弟子' + i,
        root: 'wood',
        trait: 'plant_tender',
        rank: 1,
        job,
        progressSec: 0,
        tier: 'outer',
      })),
    },
  }
}
describe('实际到账与重新进入', () => {
  it.each([300, 28800])('外门按堂跨帧、重载与整段产出一致，时长 %i 秒', (total) => {
    const s = sect()
    const offline = advanceSect(s, total).report
    const dt = total === 300 ? 0.1 : 23
    let live = s,
      stones = 0
    for (let i = 0; i < Math.ceil(total / dt); i++) {
      const r = advanceSect(live, Math.min(dt, total - i * dt))
      live = { ...live, ...r.nextState }
      stones += r.report.stones
      if (i === 23) live = reload(live)
    }
    expect(offline.herbs.crimson_ginseng).toBeGreaterThan(0)
    for (const id of ['crimson_ginseng', 'scorpion_grass'])
      expect(live.herbs[id] ?? 0).toBe((s.herbs[id] ?? 0) + (offline.herbs[id] ?? 0))
    expect(stones).toBeCloseTo(offline.stones, 6)
  })
  it('青瓶实物、出关清单和在线炉次相符，废丹不升级', () => {
    const initial: GameState = {
      ...fresh(),
      realmIndex: 4,
      bestTowerWave: 200,
      towerPeakWave: 200,
      unlockedSystems: [...REALMS[4].unlocksSystems],
      herbs: { green_spirit_grass: 2 },
      reincarnationArtifacts: { owned: { heaven_palm_bottle: 5 }, pendingChoices: [] },
    }
    const s = authorize(withHandProof(initial), {kind:'warm',batches:1,reserve:0,offline:true})
    const manual = creditAlchemyResult(s, { pillId: 'qi_gathering_pill', count: 1 })
    expect(manual.pills.qi_gathering_pill_fine).toBe(2)
    expect(creditAlchemyResult(s, { pillId: 'waste_pill', count: 1 }).pills.waste_pill).toBe(1)
    const off = calculateOfflineProgress(s, 120, () => 0.99, true)
    expect(off.nextState.pills).toEqual(manual.pills)
    expect(off.summary.pillsCrafted).toEqual({ qi_gathering_pill_fine: 2 })
    const live = { ...s, ...advanceIdleProduction(s, 120, true) }
    expect(live.pills).toEqual(manual.pills)
    expect(live.alchemyBrewCount).toBe(s.alchemyBrewCount + 1)
  })
  it('手动淬体无产出不扣气也不触发练习', () => {
    const s = { ...fresh(), realmIndex: 4 }
    const cap = realmForState(s).qiCap
    for (const delta of [0, Number.EPSILON * cap, 1, 39, 40, 79])
      expect(temperBody({ ...s, qi: cap + delta }, 1)).toBeNull()
    expect(temperBody({ ...s, qi: cap + 80 }, 1)?.bodyTemperExp).toBe(s.bodyTemperExp + 1)
  })
  it('独立商册、守阵战绩在实际轮回读档后不能再领首奖或练习，新增战绩仍给付', () => {
    const before = useWorldStore.getState()
    const {
      requiredRealmIndex: realmIndex,
      requiredTowerStage: wave,
      requiredWorldBossId: id,
      requiredRebirthSeals: lifeRebirthSeals,
    } = REINCARNATION_GATE_SPECS[0]
    const s: GameState = {
      ...fresh(),
      realmIndex,
      bestTowerWave: wave,
      towerPeakWave: wave,
      unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
      worldBoss: {
        tickets: 1,
        lastTicketAt: NOW,
        crystals: 0,
        lifeRebirthSeals,
        records: {
          [id]: {
            lifeSlain: true,
            everSlain: true,
            totalRaids: 1,
            bestBarsBroken: 3,
            claimedBarMilestones: [1, 3],
          },
        },
      },
    }
    const page = blank(identity(s, null))
    page.conquests = { ...emptyConquests(), wins: 1, stamps: [0] }
    const map = firstMap()
    map.stars.fill(3, 0, 5)
    map.bossKills[0] = true
    const read = useWorldStore.getState
    const sync = () => {
      read().syncMarketDaoProgress(buildMarketDaoSyncPayload(page))
      read().syncCaveDaoProgress(buildCaveDaoSyncPayload(map))
    }
    const inventory = () => [
      read().spiritStones,
      read().relicEssence,
      read().ownedCurios,
      read().daoMastery?.exp,
    ]
    try {
      const granted = authorize(withHandProof({...s,herbs:{green_spirit_grass:10}}),
        {kind:'warm',batches:2,reserve:0,offline:true})
      useWorldStore.setState({ ...granted, saveStatus:'ready',
        invitations:{high:wave,activeMs:900000,wallMs:NOW,
          shown:[{id:'core_tower_cultivation',activeMs:0,wallMs:NOW-900000,skipped:true}]} })
      sync()
      expect(read().relicEssence - s.relicEssence).toBe(75)
      const first = inventory()
      sync()
      expect(inventory()).toEqual(first)
      expect(read().performReincarnation()).toBe(true)
      const after = reload(read())
      expect(after.reincarnationCount).toBe(1)
      expect(after.invitations?.shown[0]).toMatchObject({id:'core_tower_cultivation',skipped:true})
      expect(after.invitations?.activeMs).toBe(900000)
      expect(after.alchemy.gentleProof).toContain('qi_gathering_pill')
      expect(after.alchemy.order).toBeUndefined()
      expect(after.delegationReceipt).toBeUndefined()
      useWorldStore.setState({ ...after, realmIndex, unlockedSystems: s.unlockedSystems })
      const carried = inventory()
      sync()
      expect(inventory()).toEqual(carried)
      page.conquests.wins++
      page.conquests.stamps.push(1)
      sync()
      expect(read().relicEssence - after.relicEssence).toBe(60)
      expect(read().daoMastery?.study?.demand.market_tycoon).toBe(840)
      expect(read().daoMastery?.exp.market_tycoon).toBe(308)
      useWorldStore.setState(advanceDaoDay(read(), 86400))
      expect(read().daoMastery?.exp.market_tycoon).toBe(840)
    } finally {
      useWorldStore.setState({...before, invitations:before.invitations, delegationReceipt:before.delegationReceipt})
    }
  })
})
