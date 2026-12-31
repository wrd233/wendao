import { describe, expect, it } from 'vitest'
import { CURIO_RESERVATIONS, ODDITY_SLOT_INDEX } from '../../data/bazaar'
import { buyBazaarSlot, makeBazaarSlot } from '../bazaarEngine'
import { FRAGMENT_RELIC, FRAGMENTS_PER_RELIC } from '../../data/clones'
import {
  MAX_APERTURE_COUNT, MAX_GUARDIAN_RANK, MAX_NATAL_GU_LEVEL, SHARD_EXCHANGE_COST, STAR_GUARDIANS,
} from '../../data/starGuardians'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { createStarGuardiansState, exchangeGuardianWithShards, grantGuardianCopy } from '../starGuardians/engine'
import { buyWorldBossShopItemPatch, WORLD_BOSS_SHOP_ITEMS } from '../worldBossMetaEngine'
import { forgeFragmentRelic } from '../cloneEngine'
import { settleSideIncome, sideStoneCap } from '../offlineEngine'
import { advanceSect } from '../sectEngine'
import { useWorldStore } from '../../store/worldStore'
import { realmForState } from '../../data/realms'
import type { GameState } from '../../types/game'

const now = 1790200000000
const base = (): GameState => ({ ...createGrandInitialState(now), realmIndex: 9, bestTowerWave: 450, towerPeakWave: 450 })
const reload = (s: GameState) => parseSave(serializeSave(s, now), now)!

describe('只在有实际产出时扣款', () => {
  it('兑换精确余额、差一、满阶与十五人全满', () => {
    const s = base()
    const id = 'xing_su'
    let sg = createStarGuardiansState()
    sg.materials.starShards = SHARD_EXCHANGE_COST.venerable - 1
    expect(exchangeGuardianWithShards({ ...s, starGuardians: sg }, id)).toBeNull()
    sg.materials.starShards++
    expect(exchangeGuardianWithShards({ ...s, starGuardians: sg }, id)?.nextState.starGuardians?.materials.starShards).toBe(0)
    for (const { id } of STAR_GUARDIANS) {
      sg = grantGuardianCopy(sg, id).sg
      Object.assign(sg.owned[id]!, { rank: MAX_GUARDIAN_RANK, natalGuLevel: MAX_NATAL_GU_LEVEL, apertureCount: MAX_APERTURE_COUNT })
    }
    expect(Object.keys(sg.owned)).toHaveLength(15)
    const full = { ...s, starGuardians: sg }
    const before = structuredClone(full)
    expect(exchangeGuardianWithShards(full, id)).toBeNull()
    for (const item of ['gu_essence', 'aperture_mat']) {
      const { cost } = WORLD_BOSS_SHOP_ITEMS.find(i => i.id === item)!
      const worldBoss = { crystals: cost, tickets: 0, lastTicketAt: now, lifeRebirthSeals: 0, records: {} }
      expect(buyWorldBossShopItemPatch({ ...full, worldBoss }, item)).toBeNull()
      expect(buyWorldBossShopItemPatch({ ...s, worldBoss: { ...worldBoss, crystals: cost - 1 } }, item)).toBeNull()
      expect(buyWorldBossShopItemPatch({ ...s, worldBoss }, item)?.worldBoss?.crystals).toBe(0)
    }
    expect(full).toEqual(before)
  })
  it('线索奇珍按半价核账，留货期间已从别处获得则拒买且保留线索', () => {
    const s = base()
    const slot = makeBazaarSlot(CURIO_RESERVATIONS.find(item => item.targetId === 'merchant_weights')!)
    s.unlockedSystems = ['market']
    s.bazaar.oddity = { slot, expiresAt: now + 1000, clueSource: 'combat' }
    s.daoClues = [{ dao: 'market_tycoon', source: 'combat', verified: true }]
    s.spiritStones = Math.ceil(slot.price / 2)
    expect(buyBazaarSlot({ ...s, spiritStones: s.spiritStones - 1 }, ODDITY_SLOT_INDEX, now)).toBeNull()
    const paid = buyBazaarSlot(s, ODDITY_SLOT_INDEX, now)!
    expect(paid.spiritStones).toBe(0)
    expect(paid.ownedCurios).toContain('merchant_weights')
    expect(paid.daoClues?.[0].purchased).toBe(true)
    s.ownedCurios = ['merchant_weights']
    const before = structuredClone(s)
    expect(buyBazaarSlot(s, ODDITY_SLOT_INDEX, now)).toBeNull()
    expect(s).toEqual(before)
  })
  it('巡天道印只合成一次，有足够碎片也不可重扣', () => {
    const s = base()
    s.clones.fragments = FRAGMENTS_PER_RELIC - 1
    expect(forgeFragmentRelic(s)).toBeNull()
    s.clones.fragments++
    const patch = forgeFragmentRelic(s)!
    expect(patch.clones.fragments).toBe(0)
    expect(patch.ownedRelics).toContain(FRAGMENT_RELIC)
    expect(forgeFragmentRelic({ ...s, ...patch, clones: s.clones })).toBeNull()
    expect(s.clones.fragments).toBe(FRAGMENTS_PER_RELIC)
  })
  it('等量不同首领按 ID 核销，迟到的低水位不能再兑现', () => {
    const old = useWorldStore.getState()
    const read = useWorldStore.getState
    try {
      useWorldStore.setState({ ...base(), saveStatus: 'ready' })
      const boss = (id: number) => read().syncCaveDaoProgress({
        stars: 0, chaptersCleared: 0, heroicClears: 0, ironClears: 0, bestEndlessWave: 0, bossesCleared: 1, bossIds: [id],
      })
      const wins = (totalWins: number) => read().syncMarketDaoProgress({
        totalWins, maxStakeCleared: 0, deckStamps: 0, uniqueDecksCleared: 0, challengesCleared: 0, bestEndlessAnte: 0,
      })
      boss(2)
      boss(1)
      wins(2)
      const before = reload(read())
      useWorldStore.setState(before)
      boss(2)
      wins(1)
      wins(2)
      expect(read().daoEvidence.caveTdPaidBosses).toEqual([2, 1])
      expect(read().daoEvidence.marketPokerPaidWins).toBe(2)
      expect(read().daoMastery).toEqual(before.daoMastery)
    } finally { useWorldStore.setState(old) }
  })
  it('无收益淬体不触发 Store 练习', () => {
    const old = useWorldStore.getState()
    try {
      const s = base()
      useWorldStore.setState({ ...s, qi: realmForState(s).qiCap + 1 })
      const before = useWorldStore.getState()
      expect(before.temperBody(1)).toBe(false)
      expect(useWorldStore.getState()).toBe(before)
    } finally { useWorldStore.setState(old) }
  })
})

describe('同一封顶与跨岗余量', () => {
  it.each([0.6, 1.7])('封顶倍数 %s，分身、宗门、溢出与零头分别对账', factor => {
    const s = base()
    const rate = sideStoneCap(s) * factor
    const pay = (state: GameState, t: number) => settleSideIncome(state, t, rate*t, rate*t/3, rate*t*2/3)
    const whole = pay(s, 300)
    let live = s, clone = 0, sect = 0, books = 0
    for (let i = 0; i < 3000; i++) {
      const r = pay(live, 0.1)
      live = { ...live, ...r.progress }
      if (i === 230) live = reload(live)
      clone += r.cloneStones
      sect += r.sectStones
      books += r.memoirs
    }
    expect([clone, sect, books]).toEqual([whole.cloneStones, whole.sectStones, whole.memoirs])
    for (const [key, value] of Object.entries(whole.progress)) expect(live[key as keyof GameState]).toBeCloseTo(value, 6)
  })
  it('外门换岗不把旧药田余量改价或兑成别的草', () => {
    const s = base()
    s.sect.name = '回春门'
    s.sect.disciples = [{ id: 1, name: '一', root: 'wood', trait: 'plant_tender', rank: 1, job: 'garden', tier: 'outer', progressSec: 0 }]
    const a = reload({ ...s, ...advanceSect(s, 23).nextState })
    const carry = a.sect.outerCarry!.crimson_ginseng
    expect(carry).toBeGreaterThan(0)
    a.sect.disciples[0].job = 'expedition'
    expect(advanceSect(a, 300).nextState.sect!.outerCarry!.crimson_ginseng).toBe(carry)
  })
})
