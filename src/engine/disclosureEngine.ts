import {
  DISCLOSURE_NODE_MAP, DISCLOSURE_REGISTRY, FIVE_DOMAIN_TABS, MOUNTAIN_BUILDINGS,
  type DisclosureNodeId, type DisclosureNodeSpec, type DisclosureNodeStatus, type DomainTabStatus,
  type GearSubTabId, type MountainBuildingSnapshot,
} from '../data/fiveDomainsContract'
import { toGrandStageRef } from '../data/grandTowerContract'
import { realmCapFor } from '../data/playerLoopContract'
import { REALMS } from '../data/realms'
import type { GameState, SystemId } from '../types/game'
import { evaluateReincarnationGate } from './reincarnationArtifactEngine'

// V21 两种塔制共用版本号。新档破境时仍会批量写入旧 REALMS 前缀，
// 不能把它当成玩家已经访问名门、轮回、洗练等系统的证据。
function hasHistory(s: GameState, id: DisclosureNodeId): boolean {
  const old = s.grandTowerScale !== 600 || s.legacyMigrationFloorCap !== undefined
  const held = (system: SystemId) => s.sceneIntrosSeen.includes(system) || s.activeTab === system ||
    (s.unlockedSystems.includes(system) && (old || !REALMS[s.realmIndex].unlocksSystems.includes(system)))
  const reborn = s.reincarnationCount > 0 || s.ascensionCount > 0
  const items = s.relicLifetime?.items
  switch (id) {
    case 'core_tower_cultivation': return false // 起始节点始终按第零关解锁
    case 'coffer_jade':
    case 'coffer_golden':
    case 'coffer_creation': return false // 随当世产区进化，不用历世峰值预支。
    case 'tower_auto_push': return s.towerAuto.currentWave > 5
    case 'gear_enhance_main':
      return reborn || held('gear') || !!items?.some(o => o.enhance || o.stars > 1) ||
        Object.values(s.relicStars).some(stars => stars > 1) || (old && s.ownedRelics.length > 1)
    case 'heart_demon_ignite': return !!s.demonSlayCount || !!s.heartDemonPool?.lockedStones
    case 'meridian_small_cycle': return s.unlockedMeridians.includes('small_cycle')
    case 'meridian_regular_and_advisor': return !!s.greaterMeridianRoute || !!s.caveBlueprint
    case 'combat_counter_spell_and_gu': return Object.values(s.starGuardians?.owned ?? {}).some(g => g.natalGuLevel > 0)
    case 'sword_counter_and_mastery': return s.swordBreakerStance
    case 'gear_form_compare': return reborn || !!s.natalWeaponId || Object.values(s.weaponForgeTier).some(n => n > 0)
    case 'gear_form_tier2': return Object.values(s.weaponForgeTier).some(n => n >= 2)
    case 'gear_form_tier3': return Object.values(s.weaponForgeTier).some(n => n >= 3)
    case 'gear_forge_star':
      return reborn || held('forge') || Object.values(s.relicStars).some(n => n > 1) ||
        !!items?.some(o => o.stars > 1 || o.forge) || (old && (s.realmIndex >= 2 || s.relicEssence > 0 ||
          !!items?.some(o => (o.enhance ?? 0) >= 15)))
    case 'gear_affix_reforge':
      return !!s.pendingRelicRoll || Object.keys(s.relicAffixes).length > 0 ||
        !!items?.some(o => o.affixes || o.scars.length || o.swordSpirit) || (old && (s.realmIndex >= 3 || s.reforgeStones > 0))
    case 'gear_thunder_inscribe':
      return held('refining') || !!s.refiningTrial || !!s.refiningResult ||
        Object.keys(s.relicInscriptions).length > 0 || !!items?.some(o => o.inscription)
    case 'gear_annals_bond':
      return reborn || held('annals') || !!s.natalWeaponId || !!s.relicLifetime?.contract ||
        !!s.phantomRelicIds.length || !!s.inheritedRelicIds.length || (old && s.realmIndex >= 4)
    case 'alchemy_fire_and_pills': return !!s.spiritFire || s.battlePillSlots.some(Boolean)
    case 'star_call_altar':
      return held('talents') || !!s.starterGuardianPicked || !!Object.keys(s.starGuardians?.owned ?? {}).length ||
        s.unlockedTalents.length > 0
    case 'star_constellation_deep': return !!s.litConstellations.length || !!s.activeConstellations.length
    case 'sword_deck_practice': return !!s.swordTrials.shallowBestStage || !!s.swordTrials.puzzlesCleared?.length
    case 'cave_formation': return held('cave') || !!s.daoEvidence.caveTdStars || !!s.caveBlueprint ||
      s.caveGrid.some(row => row.some(cell => !!cell.buildingId))
    case 'cave_td_and_wonders': return !!s.daoEvidence.caveTdStars || !!s.daoEvidence.caveTdChapters
    case 'alchemy_furnace': return held('alchemy') || !!s.alchemy.batch || s.alchemyBrewCount > 0
    case 'market_bazaar': return held('market') || s.marketTurnover > 0 || s.bazaar.slots.some(slot => slot.sold || slot.locked)
    case 'market_black_and_target': return s.bazaar.slots.some(slot => slot.locked) || !!s.wishArchetype
    case 'market_night_poker': return !!s.bazaar.ghost
    case 'codex_archive': return held('codex') || !!s.claimedCodexMilestones.length || !!s.ownedCurios.length
    case 'arena_ladder': return held('arena') || !!s.defeatedMasters.length || s.arenaGauntletWins > 0
    case 'school_sects': return held('school') || !!s.activeSchoolId || !!s.earnedSchoolSeals.length
    case 'world_boss_1': return Object.values(s.worldBoss?.records ?? {}).some(r => r.totalRaids > 0 || r.everSlain)
    case 'world_boss_2': return !!s.worldBoss?.records.nether_bone_emperor?.totalRaids || !!s.worldBoss?.records.nether_bone_emperor?.everSlain
    case 'nascent_clones': return held('clones') || s.clones.trips > 0 || s.clones.slots.some(slot => slot.job !== 'idle' || slot.cycles > 0)
    case 'sect_founding': return held('sect') || !!s.sect.name || !!s.sect.disciples.length
    case 'sect_vein_rts': return !!s.sect.controlledVeins.length || !!s.sect.expedition
    case 'pocket_cosmos_seal': return !!s.pocketCores.length
    case 'concord_laws': return held('laws') || !!s.learnedLaws.length || !!s.equippedLaws.length
    case 'dual_laws_and_wheel': return s.equippedLaws.length > 1
    case 'rebirth_gate_first':
      return reborn || !!s.reincarnationArtifacts?.pendingChoices.length || !!Object.keys(s.reincarnationArtifacts?.owned ?? {}).length ||
        (old && held('prestige'))
    case 'karma_realms': return !!s.clearedKarmaRealms.length
    case 'mahayana_ascension': return s.ascensionCount > 0 || !!s.ascensionTrial || s.ascensionMirrorCleared
    case 'abyss_endless': return s.ascensionCount > 0 || s.abyssBestWave > 0
  }
}

export function evaluateDomainTabs(state: GameState): DomainTabStatus[] {
  const reached = (stage: number, realm: number) => state.bestTowerWave >= stage || state.realmIndex >= realm
  return FIVE_DOMAIN_TABS.map(spec => {
    const unlocked = reached(spec.unlockStage, spec.unlockRealmIndex) ||
      state.reincarnationCount > 0 || state.ascensionCount > 0 ||
      DISCLOSURE_REGISTRY.some(node => (node.domain === spec.id || (spec.id === 'armory' && node.gearSubTab)) &&
        hasHistory(state, node.id))
    const visible = unlocked || reached(spec.appearStage, spec.appearRealmIndex)
    return { spec, visible, unlocked, lockedHint: unlocked ? null : spec.unlockHint }
  })
}

function missingConditions(s: GameState, spec: DisclosureNodeSpec): string[] {
  const missing: string[] = []
  if (spec.unlockKind !== 'realm' && s.bestTowerWave < spec.unlockStage) {
    const current = s.bestTowerWave ? toGrandStageRef(s.bestTowerWave).label : '尚未通关'
    missing.push('还差 ' + (spec.unlockStage - s.bestTowerWave) + ' 关（当前 ' + current +
      ' / 需 ' + toGrandStageRef(spec.unlockStage).label + '）')
  }
  if (spec.unlockKind !== 'stage' && s.realmIndex < spec.unlockRealmIndex)
    missing.push('需突破至' + realmCapFor(spec.unlockRealmIndex).realmName)
  return missing
}

export function evaluateDisclosureNode(state: GameState, id: DisclosureNodeId): DisclosureNodeStatus {
  const spec = DISCLOSURE_NODE_MAP[id]
  const stage = state.bestTowerWave >= spec.unlockStage
  const realm = state.realmIndex >= spec.unlockRealmIndex
  const open = (reason: DisclosureNodeStatus['reason']): DisclosureNodeStatus =>
    ({ spec, state: 'unlocked', unlocked: true, reason, progressHint: reason === 'legacy' ? '已继承' : '已解锁' })
  const missing = missingConditions(state, spec)
  switch (spec.unlockKind) {
    case 'stage':
      if (stage) return open('stage')
      break
    case 'realm':
      if (realm) return open('realm')
      break
    case 'stage_or_realm':
      if (stage || realm) return open(stage && realm ? 'both' : stage ? 'stage' : 'realm')
      break
    case 'stage_and_realm':
      if (id === 'rebirth_gate_first') {
        if (state.reincarnationCount > 0) return open('legacy')
        const gate = evaluateReincarnationGate(state)
        if (stage && realm && gate.ready) return open('both')
        for (const seal of gate.seals) {
          if (seal.met) continue
          if (seal.id === 'world_boss') missing.push('本世需斩杀' + seal.targetText)
          if (seal.id === 'rebirth_seals')
            missing.push('还差 ' + (gate.spec.requiredRebirthSeals - (state.worldBoss?.lifeRebirthSeals ?? 0)) + ' 枚轮回信物')
        }
      } else if (id === 'sect_vein_rts' && !state.sect.name) {
        missing.push('需开宗立派')
      } else if (stage && realm) return open('both')
  }
  if (hasHistory(state, id)) return open('legacy')
  // 预告同时告诉玩家第一笔投入，不能将预告当成发奖或绕过四印的凭据。
  if (id === 'gear_affix_reforge') missing.push('强化洗练另备 1 洗练石')
  if (id === 'alchemy_fire_and_pills') missing.push('灵田先留 20 株青灵草')
  const teaser = state.bestTowerWave >= spec.teaserStage || state.realmIndex >= spec.teaserRealmIndex
  return { spec, state: teaser ? 'teaser' : 'shrouded', unlocked: false, reason: 'locked',
    progressHint: missing.join(spec.unlockKind === 'stage_or_realm' ? ' 或 ' : '，') || spec.unlockConditionLabel }
}

export function evaluateAllDisclosures(state: GameState): Record<DisclosureNodeId, DisclosureNodeStatus> {
  return Object.fromEntries(DISCLOSURE_REGISTRY.map(({ id }) =>
    [id, evaluateDisclosureNode(state, id)])) as Record<DisclosureNodeId, DisclosureNodeStatus>
}

export function evaluateMountainBuildings(state: GameState): MountainBuildingSnapshot[] {
  const buildings = MOUNTAIN_BUILDINGS.map(spec =>
    ({ spec, disclosure: evaluateDisclosureNode(state, spec.disclosureId), highlight: false }))
  const byStage = (a: MountainBuildingSnapshot, b: MountainBuildingSnapshot) =>
    a.disclosure.spec.unlockStage - b.disclosure.spec.unlockStage
  const fresh = buildings.filter(({ spec, disclosure }) => {
    const scene = spec.targetGearTab === 'inscribe' ? 'refining' : spec.targetGearTab === 'forge' ? 'forge' : spec.targetSystem
    return disclosure.unlocked && disclosure.reason !== 'legacy' && !state.sceneIntrosSeen.includes(scene)
  }).sort(byStage).at(-1)
  const next = fresh ?? buildings.filter(b => b.disclosure.state === 'teaser').sort(byStage)[0]
  if (next) next.highlight = true
  return buildings
}

export function readNextDisclosureMilestones(state: GameState, limit = 3): DisclosureNodeStatus[] {
  return DISCLOSURE_REGISTRY.filter(spec => spec.tier === 'L1')
    .map(({ id }) => evaluateDisclosureNode(state, id))
    .filter(node => !node.unlocked)
    .sort((a, b) => a.spec.unlockStage - b.spec.unlockStage)
    .slice(0, Math.max(0, limit))
}

export function isGearSubTabUnlocked(state: GameState, tab: GearSubTabId): boolean {
  // 洗练先开铭纹页，引雷仍需单独满足化神和 8-15。兵形的后续进化同理。
  return DISCLOSURE_REGISTRY.some(node => node.gearSubTab === tab && evaluateDisclosureNode(state, node.id).unlocked)
}
