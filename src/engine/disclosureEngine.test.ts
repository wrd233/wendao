import { describe, expect, it } from 'vitest'
import { DISCLOSURE_REGISTRY, FIVE_DOMAIN_TABS, MOUNTAIN_BUILDINGS, type GearSubTabId } from '../data/fiveDomainsContract'
import { REALMS } from '../data/realms'
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine'
import { migrateSaveToGrandTower600 } from './grandMigration'
import { createStarGuardiansState, grantGuardianCopy } from './starGuardians/engine'
import { equipmentDisclosure } from './equipmentDisclosure'
import { gearReforgeUnlocked } from './progressionUnlocks'
import {
  evaluateAllDisclosures as all, evaluateDisclosureNode as node, evaluateDomainTabs as tabs,
  evaluateMountainBuildings as buildings, isGearSubTabUnlocked as tab, readNextDisclosureMilestones as next,
} from './disclosureEngine'

function at(bestTowerWave = 0, realmIndex = 0) {
  return { ...createGrandInitialState(1), realmIndex, bestTowerWave, unlockedSystems: [...REALMS[realmIndex].unlocksSystems] }
}

describe('五域方案 B', () => {
  it('开局两域，1-10 三域，筑基五域，雾锁占位和真正入场分离', () => {
    const visible = (wave: number, realm = 0) => tabs(at(wave, realm)).filter(t => t.visible).map(t => t.spec.id)
    expect(visible(0)).toEqual(['tower', 'cultivation'])
    expect(visible(9)).toEqual(visible(0))
    expect(visible(10)).toEqual(['tower', 'cultivation', 'armory'])
    expect(visible(0, 1)).toEqual(visible(10))
    expect(visible(50, 2)).toEqual(FIVE_DOMAIN_TABS.map(t => t.id))
    expect(visible(0, 2)).toHaveLength(5)
    expect(tabs(at(50, 1))[1]).toMatchObject({ visible: true, unlocked: false, lockedHint: expect.stringContaining('2-10') })
    expect(tabs(at(60, 1))[1]).toMatchObject({ unlocked: true, lockedHint: null })
    expect(tabs(at(0, 2)).every(t => t.unlocked)).toBe(true)
    expect(tabs(at()).filter(t => t.unlocked)).toHaveLength(2)
  })
  it('旧 REALMS 前缀随破境写入，元婴实际只新增分身一个 L1', () => {
    for (const stage of [0, 150, 200, 250]) {
      const before = all(at(stage, 4))
      const after = all(at(stage, 5))
      expect(Object.values(after).filter(n => n.spec.tier === 'L1' && n.unlocked && !before[n.spec.id].unlocked)
        .map(n => n.spec.id)).toEqual(['nascent_clones'])
    }
    expect(node(at(10), 'star_call_altar').reason).toBe('stage')
    expect(node(at(164, 5), 'school_sects').unlocked).toBe(false)
    expect(node(at(165), 'school_sects').reason).toBe('stage')
    expect(node(at(264, 5), 'star_constellation_deep').unlocked).toBe(false)
    expect(node(at(265), 'star_constellation_deep').reason).toBe('stage')
  })
  it('筑基初期三态雾锁、十座建筑及唯一高亮', () => {
    const s = at(50, 2)
    const snapshot = buildings(s)
    expect(snapshot.map(b => b.spec)).toEqual(MOUNTAIN_BUILDINGS)
    expect(snapshot).toHaveLength(10)
    const status = all(s)
    for (const b of snapshot) expect(b.disclosure).toEqual(status[b.spec.disclosureId])
    expect(status.cave_formation.state).toBe('unlocked')
    expect(status.alchemy_furnace).toMatchObject({ state: 'teaser', progressHint: '需突破至金丹大道' })
    expect(status.market_bazaar.state).toBe('teaser')
    expect(status.concord_laws.state).toBe('shrouded')
    expect(status.mahayana_ascension.state).toBe('shrouded')
    expect(snapshot.filter(b => b.highlight).map(b => b.spec.id)).toEqual(['cave'])
    s.sceneIntrosSeen.push('cave')
    expect(buildings(s).find(b => b.highlight)?.spec.id).toBe('forge_terrace')
    expect(buildings(at()).every(b => !b.highlight)).toBe(true)
  })
  it('全表逐项检查四种解锁条件、预告边界与纯读', () => {
    const fresh = at()
    const before = structuredClone(fresh)
    expect(Object.keys(all(fresh))).toHaveLength(DISCLOSURE_REGISTRY.length)
    tabs(fresh)
    buildings(fresh)
    next(fresh)
    expect(fresh).toEqual(before)
    for (const spec of DISCLOSURE_REGISTRY) {
      const r = spec.unlockRealmIndex
      const w = spec.unlockStage
      for (const wave of new Set([0, Math.max(0, w - 1), w, spec.teaserStage])) {
        for (const realm of new Set([0, Math.max(0, r - 1), r, spec.teaserRealmIndex])) {
          const s = at(wave, realm)
          const result = node(s, spec.id)
          const open = spec.unlockKind === 'stage' ? wave >= w : spec.unlockKind === 'realm' ? realm >= r :
            spec.unlockKind === 'stage_or_realm' ? wave >= w || realm >= r :
              wave >= w && realm >= r && !['rebirth_gate_first', 'sect_vein_rts'].includes(spec.id)
          const teaser = wave >= spec.teaserStage || realm >= spec.teaserRealmIndex
          expect(result.state, [spec.id, wave, realm].join('/')).toBe(open ? 'unlocked' : teaser ? 'teaser' : 'shrouded')
          expect(result.unlocked).toBe(open)
          expect(result.progressHint.length).toBeGreaterThan(0)
        }
      }
    }
  })
  it('前方三站仅取未开 L1，同关按契约顺序，关位显示为域内编号', () => {
    expect(next(at(4)).map(n => n.spec.id)).toEqual(['gear_enhance_main', 'star_call_altar', 'gear_form_compare'])
    expect(next(at(4))[0].progressHint).toContain('还差 6 关（当前 1-4 / 需 1-10）')
    expect(next(at(59, 2), 1)[0].progressHint).toBe('还差 6 关（当前 2-9 / 需 2-15）')
    expect(next(at(65, 2)).map(n => n.spec.unlockStage)).toEqual([100, 100, 100])
    expect(next(at(), -1)).toEqual([])
    expect(next({ ...at(601, 11), ascensionCount: 1 })).toEqual([])
  })
  it('轮回四印必须本世斩杀，化神夺脉需立宗，大乘飞升需 12-50', () => {
    const s = at(200, 4)
    const record = { bestBarsBroken: 30, everSlain: true, lifeSlain: false, claimedBarMilestones: [], totalRaids: 1 }
    s.worldBoss = { tickets: 0, crystals: 0, lastTicketAt: 0, lifeRebirthSeals: 1, records: { red_furnace_lord: record } }
    expect(node(s, 'rebirth_gate_first').progressHint).toMatch(/本世需斩杀.*还差 2 枚轮回信物/)
    s.worldBoss.lifeRebirthSeals = 3
    expect(node(s, 'rebirth_gate_first').unlocked).toBe(false)
    record.lifeSlain = true
    expect(node(s, 'rebirth_gate_first').reason).toBe('both')
    expect(node({ ...s, bestTowerWave: 199 }, 'rebirth_gate_first').unlocked).toBe(false)
    expect(node({ ...s, realmIndex: 3 }, 'rebirth_gate_first').unlocked).toBe(false)
    const sect = at(380, 6)
    expect(node(sect, 'sect_vein_rts').progressHint).toContain('开宗立派')
    sect.sect.name = '听松宗'
    expect(node(sect, 'sect_vein_rts').reason).toBe('both')
    expect(node(at(599, 10), 'mahayana_ascension').unlocked).toBe(false)
    expect(node(at(600, 10), 'mahayana_ascension').reason).toBe('both')
  })
  it('五页签与装备入口一致，洗练先开，引雷仍需化神和 8-15', () => {
    const order: GearSubTabId[] = ['enhance', 'form', 'forge', 'inscribe', 'annals']
    for (const [wave, count] of [[0, 0], [10, 1], [15, 2], [64, 2], [65, 3], [165, 4], [215, 5]]) {
      const s = at(wave)
      expect(order.filter(id => tab(s, id))).toEqual(order.slice(0, count))
      expect(equipmentDisclosure(s)).toMatchObject({ showForgeHall: tab(s, 'forge'), showInscribeHall: tab(s, 'inscribe'),
        showAnnalsHall: tab(s, 'annals'), showSwordDeckInGates: wave >= 60 })
      expect(gearReforgeUnlocked(s, 'relic_wooden_sword')).toBe(wave >= 165)
    }
    const stock = { ...at(115, 3), reforgeStones: 2 }
    expect(equipmentDisclosure(stock).showInscribeHall).toBe(false)
    expect(gearReforgeUnlocked(stock, 'relic_wooden_sword')).toBe(false)
    expect(node(at(364, 6), 'gear_thunder_inscribe').unlocked).toBe(false)
    expect(node(at(365, 5), 'gear_thunder_inscribe').unlocked).toBe(false)
    const s = at(365, 6)
    expect(node(s, 'gear_thunder_inscribe').reason).toBe('both')
    for (const b of buildings(s)) if (b.spec.targetGearTab)
      expect(b.disclosure.unlocked).toBe(tab(s, b.spec.targetGearTab))
  })
  it('V21 老档、迁移、跨世和独立系统实绩保留，空模板不透支权限', () => {
    const old = createInitialState(1)
    old.unlockedSystems.push('cave', 'market', 'school', 'forge', 'annals')
    const restored = parseSave(serializeSave(old, 1), 1)!
    for (const s of [restored, migrateSaveToGrandTower600(restored)]) {
      for (const id of ['cave_formation', 'market_bazaar', 'school_sects', 'gear_forge_star', 'gear_annals_bond'] as const)
        expect(node(s, id)).toMatchObject({ reason: 'legacy', state: 'unlocked' })
      expect(tabs(s).every(t => t.unlocked)).toBe(true)
    }
    const s = at()
    s.towerAuto.currentWave = 8
    s.daoEvidence.caveTdStars = 3
    s.greaterMeridianRoute = 'sword'
    s.swordBreakerStance = true
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'bo_qing').sg
    s.starGuardians.owned.bo_qing!.natalGuLevel = 1
    for (const id of ['tower_auto_push', 'cave_td_and_wonders', 'meridian_regular_and_advisor',
      'sword_counter_and_mastery', 'combat_counter_spell_and_gu'] as const)
      expect(node(s, id)).toMatchObject({ reason: 'legacy', unlocked: true })
    s.alchemyBrewCount = 1
    s.clones.trips = 1
    s.learnedLaws.push('life_guard')
    expect(node(s, 'alchemy_furnace').reason).toBe('legacy')
    expect(node(s, 'nascent_clones').reason).toBe('legacy')
    expect(node(s, 'concord_laws').reason).toBe('legacy')
    expect(node(s, 'sect_founding').unlocked).toBe(false)
    expect(tabs({ ...at(), reincarnationCount: 1 }).every(t => t.unlocked)).toBe(true)
    expect(node({ ...at(), reincarnationCount: 1 }, 'rebirth_gate_first').reason).toBe('legacy')
    expect(node({ ...at(), ascensionCount: 1 }, 'abyss_endless').reason).toBe('legacy')
    expect(equipmentDisclosure({ ...old, realmIndex: 4 })).toMatchObject({ showForgeHall: true, showInscribeHall: true, showAnnalsHall: true })
  })
})

describe('13g2 破墙前的准备窗口', () => {
  it('各节点按真实关位开放，心魔、首兵和护道席破限不借预告', () => {
    const rows = [
      ['gear_form_compare', 13], ['coffer_jade', 28], ['gear_form_tier2', 63],
      ['coffer_golden', 78], ['meridian_regular_and_advisor', 78],
      ['market_black_and_target', 113], ['cave_td_and_wonders', 128],
      ['coffer_creation', 163], ['gear_form_tier3', 228],
    ] as const
    for (const [id, wave] of rows) {
      expect(node(at(wave - 1), id).unlocked).toBe(false)
      expect(node(at(wave), id).reason).toBe('stage')
    }
    expect(node(at(28), 'meridian_small_cycle').unlocked).toBe(true)
    expect(node(at(27), 'meridian_small_cycle').unlocked).toBe(false)
    expect(node(at(13), 'heart_demon_ignite').unlocked).toBe(false)
    expect(node(at(13), 'gear_form_compare').spec.teachingTier).toBe('T1')
    expect(node(at(13), 'gear_form_compare').spec.crossRealmCapBypass).toBeUndefined()
    expect(at(13).pendingCuratedPick).toBeFalsy()
  })
  it('预告讲清首笔用料，战备丹仍要金丹，天门仍要四印', () => {
    expect(node(at(162, 4), 'alchemy_fire_and_pills').progressHint).toContain('20 株青灵草')
    expect(node(at(163, 3), 'alchemy_fire_and_pills').unlocked).toBe(false)
    expect(node(at(163, 4), 'alchemy_fire_and_pills').unlocked).toBe(true)
    expect(node(at(164, 4), 'gear_affix_reforge').progressHint).toContain('1 洗练石')
    expect(node(at(97, 2), 'rebirth_gate_first').state).toBe('shrouded')
    expect(node(at(98, 2), 'rebirth_gate_first').state).toBe('teaser')
    expect(node(at(200, 4), 'rebirth_gate_first').unlocked).toBe(false)
  })
})
