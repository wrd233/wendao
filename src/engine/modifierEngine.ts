import { INSCRIPTION_MAP } from '../data/refining';
import { inscriptionModifiers } from './refiningEngine';
import { sectFormationBasis } from './sectEngine';
import { CODEX_ENTRIES, getActiveSynergies } from '../data/codex';
import { DESTINY_MAP, sectResonance } from '../data/destinies';
import { MERIDIAN_NODES } from '../data/meridians';
import { immortalTalentRank } from '../data/ascension';
import { getRealmByIndex, IMMORTAL_REALM_INDEX } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import type { CombatLayers, DerivedStats, StatId, StatLayers, StatModifier, TriggerRule } from '../types/modifiers';
import { relicSpiritLevel } from './progressionEngine';
import { evaluateGameCave } from './caveGrid';
import { astralPower } from './ascensionEngine';
import { activeLaws, lawRules } from './lawEngine';
import { caveInfusionRate, effectiveHeartDemon, effectiveToxicity } from './mathCurves';
import { towerBenefits } from './towerProgress';

const BASE_STATS: Record<StatId, number> = {
  qiPerSec: 1.5,
  spiritPerSec: 0.3,
  spiritMax: 30,
  swordDamage: 14,
  swordCount: 1,
  swordAttackSpeed: 1.1,
  thunderDamageMultiplier: 1,
  ultimateDamageMultiplier: 1,
  swordTrueFraction: 0,
  critChance: 0.08,
  critMultiplier: 1.75,
  poisonDamageMultiplier: 1,
  caveLaserDps: 0,
  herbGrowthSpeed: 1,
  alchemyQualityBonus: 0,
  breakthroughSuccessBonus: 0,
  dropRateMultiplier: 1,
};

function statLayers(stat: StatId, modifiers: StatModifier[], bridgeFlat = 0, bridgeMore = 1): StatLayers {
  let flat = BASE_STATS[stat];
  let additive = 0;
  let more = 1;
  for (const m of modifiers) {
    if (m.stat !== stat) continue;
    if (m.bucket === 'flat') flat += m.value;
    else if (m.bucket === 'additive') additive += m.value;
    else if (m.bucket === 'more') more *= m.value;
  }
  const additiveFactor = Math.max(0.1, 1 + additive);
  return { flat, additive: additiveFactor, more, bridgeFlat, bridgeMore, result: (flat + bridgeFlat) * additiveFactor * more * bridgeMore };
}

function computeStat(stat: StatId, modifiers: StatModifier[]): number {
  return statLayers(stat, modifiers).result;
}

/**
 * 统一分层乘区 & 跨系统黑科技桥接计算器
 */
export function computeDerivedStats(
  state: GameState,
  caveEval = evaluateGameCave(state),
): DerivedStats & { combatLayers: CombatLayers } {
  const modifiers: StatModifier[] = [];
  const activeTriggers: TriggerRule[] = [];
  let hasPoisonBridge = false;
  let hasCaveLaserBridge = false;
  const rules = lawRules(state);

  const realm = getRealmByIndex(state.realmIndex);
  const vigor = immortalTalentRank(state, 'immortal_vigor');
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX && state.ascensionCount > 0;
  const celestialMight = (immortal ? astralPower(state) : 1) * (1 + .28 * vigor);
  if (immortal) {
    modifiers.push(
      { id: 'immortal_sword', source: '太初道身', stat: 'swordDamage', bucket: 'flat', value: 5400 },
      { id: 'immortal_swords', source: '太初道身', stat: 'swordCount', bucket: 'flat', value: 5 },
      { id: 'immortal_rapidity', source: '太初道身', stat: 'swordAttackSpeed', bucket: 'flat', value: .95 },
      { id: 'immortal_laser', source: '太初道身', stat: 'caveLaserDps', bucket: 'flat', value: 1800 },
      { id: 'immortal_breath', source: '太初道身', stat: 'qiPerSec', bucket: 'flat', value: 1250 },
    );
  }
  if (celestialMight > 1) {
    for (const stat of ['swordDamage', 'caveLaserDps', 'thunderDamageMultiplier', 'ultimateDamageMultiplier'] as const) {
      modifiers.push({ id: `ascendant_${stat}`, source: '仙阶与不朽道体', stat, bucket: 'more', value: celestialMight });
    }
  }
  const tide = immortalTalentRank(state, 'mortal_tide');
  if (tide && state.realmIndex < IMMORTAL_REALM_INDEX) {
    modifiers.push({ id: 'mortal_tide', source: '仙源·返照人间', stat: 'qiPerSec', bucket: 'more', value: 1 + tide * 1.2 });
  }
  modifiers.push({
    id: 'realm_spirit_cap',
    source: realm.name,
    stat: 'spiritMax',
    bucket: 'flat',
    value: realm.spiritCapBonus,
  });
  if (realm.cultivationMultiplier) {
    modifiers.push({ id: 'realm_cultivation', source: realm.name, stat: 'qiPerSec', bucket: 'more', value: realm.cultivationMultiplier });
  }

  if (state.realmIndex >= 2) {
    modifiers.push({
      id: 'realm_sword_more', source: realm.name, stat: 'swordDamage', bucket: 'more',
      value: 1 + .15 * (state.realmIndex - 1),
    });
  }

  // 金丹品阶加成（1品最佳 ×2.0，9品 ×1.15）
  if (state.goldenCoreGrade > 0) {
    const coreMult = 1.15 + ((9 - state.goldenCoreGrade) / 8) * 0.85;
    modifiers.push({
      id: 'core_qi_more',
      source: `${state.goldenCoreGrade}品金丹`,
      stat: 'qiPerSec',
      bucket: 'more',
      value: coreMult,
    });
    modifiers.push({
      id: 'core_sw_more',
      source: `${state.goldenCoreGrade}品金丹`,
      stat: 'swordDamage',
      bucket: 'more',
      value: coreMult,
    });
  }

  if (state.tribulationFoundation > 0) {
    modifiers.push({
      id: 'tribulation_foundation',
      source: '九霄渡劫',
      stat: 'swordDamage',
      bucket: 'more',
      value: 1 + state.tribulationFoundation * 0.015,
    });
  }

  // 1. 经脉与分流聚焦
  for (const node of MERIDIAN_NODES) {
    if (state.unlockedMeridians.includes(node.id)) {
      modifiers.push(...node.modifiers);
    }
  }
  if (state.meridianFlowFocus === 'qi') {
    modifiers.push({ id: 'focus_qi', source: '经脉导流·吐纳', stat: 'qiPerSec', bucket: 'additive', value: 0.35 });
  } else if (state.meridianFlowFocus === 'sword') {
    modifiers.push({ id: 'focus_sw', source: '经脉导流·剑心', stat: 'swordDamage', bucket: 'additive', value: 0.4 });
  } else {
    modifiers.push({ id: 'focus_sp', source: '经脉导流·悟道', stat: 'spiritPerSec', bucket: 'additive', value: 0.5 });
  }

  // 2. 洞府五行阵产出
  const destiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  if (caveEval.totalQiPerSec > 0) {
    modifiers.push({
      id: 'cave_qi',
      source: '洞府五行阵',
      stat: 'qiPerSec',
      bucket: 'flat',
      value: caveInfusionRate(caveEval.totalQiPerSec),
    });
  }
  if (caveEval.totalSpiritPerSec > 0) {
    modifiers.push({
      id: 'cave_sp',
      source: '洞府蒲团',
      stat: 'spiritPerSec',
      bucket: 'flat',
      value: caveEval.totalSpiritPerSec,
    });
  }
  if (caveEval.furnaceQualityBonus > 0) {
    modifiers.push({
      id: 'cave_alch',
      source: '洞府丹台',
      stat: 'alchemyQualityBonus',
      bucket: 'flat',
      value: caveEval.furnaceQualityBonus,
    });
  }

  // 3. 功法与法宝（含法宝温养灵性成长）
  for (const tid of state.equippedTechniques) {
    const t = TECHNIQUE_MAP[tid];
    if (!t) continue;
    modifiers.push(...t.modifiers);
    if (t.triggers) activeTriggers.push(...t.triggers);
    if (t.bridgeEffect === 'toxicity_to_damage') hasPoisonBridge = true;
    if (t.bridgeEffect === 'cave_qi_to_laser') hasCaveLaserBridge = true;
  }

  for (const rid of state.equippedRelics) {
    const r = RELIC_MAP[rid];
    if (!r) continue;
    modifiers.push(...r.modifiers);
    if (r.triggers) activeTriggers.push(...r.triggers);
    const inscription = state.relicInscriptions[rid];
    if (inscription) {
      modifiers.push(...inscriptionModifiers(rid, inscription));
      const triggers = INSCRIPTION_MAP[inscription.id].triggers;
      if (triggers) activeTriggers.push(...triggers);
    }
    if (r.bridgeEffect === 'toxicity_to_damage') hasPoisonBridge = true;
    if (r.bridgeEffect === 'cave_qi_to_laser') hasCaveLaserBridge = true;

    const spiritExp = state.relicSpiritExp[rid] ?? 0;
    const spiritLevel = relicSpiritLevel(spiritExp);
    if (spiritLevel > 0) {
      modifiers.push({
        id: `relic_lvl_${rid}`,
        source: `${r.name}·器灵Lv.${spiritLevel}`,
        stat: 'swordDamage',
        bucket: 'additive',
        value: spiritLevel * 0.12,
      });
    }
  }

  // 4. 《万象仙录》图鉴被动与套装羁绊
  const discoveredSet = new Set(state.discoveredCodex);
  for (const entry of CODEX_ENTRIES) {
    if (discoveredSet.has(entry.id)) {
      modifiers.push(entry.passiveModifier);
    }
  }
  for (const synergy of getActiveSynergies(state.discoveredCodex)) {
    modifiers.push(...synergy.modifiers);
    if (synergy.triggers) activeTriggers.push(...synergy.triggers);
  }
  const codexCritBonus = discoveredSet.size * 0.04;
  if (codexCritBonus > 0) {
    modifiers.push({
      id: 'codex_crit_scale',
      source: '万象图鉴底蕴',
      stat: 'critMultiplier',
      bucket: 'flat',
      value: codexCritBonus,
    });
  }

  // 5. 先天命格与永久道果
  if (destiny) {
    modifiers.push(...destiny.modifiers);
    if (destiny.specialFlags?.toxicImmunityAndBoost) hasPoisonBridge = true;
  }

  const daoQiLv = state.daoUpgrades.dao_qi_mult ?? 0;
  if (daoQiLv > 0) {
    modifiers.push({
      id: 'dao_qi',
      source: '道果·太初引灵',
      stat: 'qiPerSec',
      bucket: 'more',
      value: Math.pow(1.35, daoQiLv),
    });
  }
  const daoSwLv = state.daoUpgrades.dao_sword_mult ?? 0;
  const daoSwordMultiplier = 1.3 ** daoSwLv;
  if (daoSwLv > 0) {
    modifiers.push({
      id: 'dao_sw',
      source: '道果·历世剑魂',
      stat: 'swordDamage',
      bucket: 'more',
      value: daoSwordMultiplier,
    });
    modifiers.push({
      id: 'dao_laser', source: '道果·历世剑魂', stat: 'caveLaserDps',
      bucket: 'more', value: daoSwordMultiplier,
    });
  }
  const daoSpLv = state.daoUpgrades.dao_spirit_cap ?? 0;
  if (daoSpLv > 0) {
    modifiers.push({
      id: 'dao_sp',
      source: '道果·紫府扩容',
      stat: 'spiritMax',
      bucket: 'flat',
      value: daoSpLv * 80,
    });
  }

  // === 计算基础导出属性 ===
  const tower = towerBenefits(state);
  modifiers.push(
    { id: 'tower_qi', source: '镇妖碑', stat: 'qiPerSec', bucket: 'more', value: tower.qiRate },
    { id: 'tower_spirit', source: '镇妖碑', stat: 'spiritPerSec', bucket: 'more', value: tower.spiritRate },
    { id: 'tower_herbs', source: '镇妖碑', stat: 'herbGrowthSpeed', bucket: 'more', value: tower.farmRate },
  );
  const qiPerSec = computeStat('qiPerSec', modifiers);

  // 6. 跨系统黑科技桥接（Cross-System Bridges）
  let poisonMultiplierFromToxicity = 1;
  if (hasPoisonBridge && state.pillToxicity > 0) {
    const demonicFocus = 1 + effectiveHeartDemon(state.heartDemon) / 800;
    poisonMultiplierFromToxicity = 1 + 0.09 * effectiveToxicity(state.pillToxicity, rules.toxinThreshold) ** .75 * demonicFocus;
  }

  let laserDpsFromCaveQi = 0;
  if (hasCaveLaserBridge && caveEval.totalQiPerSec > 0) {
    laserDpsFromCaveQi = caveEval.totalQiPerSec * 0.85;
  }

  const spiritPerSec = computeStat('spiritPerSec', modifiers);
  const spiritMax = computeStat('spiritMax', modifiers);
  const swordCount = Math.max(1, Math.floor(computeStat('swordCount', modifiers)));
  const swordAttackSpeed = computeStat('swordAttackSpeed', modifiers);
  const critChance = Math.min(0.95, computeStat('critChance', modifiers));
  const critMultiplier = computeStat('critMultiplier', modifiers);
  const herbGrowthSpeed = computeStat('herbGrowthSpeed', modifiers);
  const alchemyQualityBonus = computeStat('alchemyQualityBonus', modifiers);
  const breakthroughSuccessBonus = computeStat('breakthroughSuccessBonus', modifiers);
  const dropRateMultiplier = computeStat('dropRateMultiplier', modifiers);

  const sectMore = daoSwordMultiplier * sectResonance(state.daoUpgrades.dao_sect_resonance) *
    (1 + discoveredSet.size * .01) * (destiny?.bonuses?.sectFormation ?? 1) * celestialMight;
  const sect = sectFormationBasis(state, sectMore);
  const combatLayers: CombatLayers = {
    sword: statLayers('swordDamage', modifiers),
    poison: statLayers('poisonDamageMultiplier', modifiers, 0, poisonMultiplierFromToxicity),
    laser: statLayers('caveLaserDps', modifiers, laserDpsFromCaveQi),
    thunder: statLayers('thunderDamageMultiplier', modifiers),
    sect: { flat: sect.flat, additive: 1, more: sectMore, bridgeFlat: 0, bridgeMore: sect.bridge,
      compression: sect.compression, result: sect.damage },
  };

  return {
    qiPerSec,
    caveQiPerSec: caveEval.totalQiPerSec,
    spiritPerSec,
    spiritMax,
    swordDamage: combatLayers.sword.result,
    swordCount,
    swordAttackSpeed,
    critChance,
    critMultiplier,
    poisonDamageMultiplier: combatLayers.poison.result,
    caveLaserDps: combatLayers.laser.result,
    sectFormationDps: combatLayers.sect.result,
    thunderDamageMultiplier: combatLayers.thunder.result,
    ultimateDamageMultiplier: computeStat('ultimateDamageMultiplier', modifiers),
    swordTrueFraction: Math.min(.6, computeStat('swordTrueFraction', modifiers)),
    herbGrowthSpeed,
    furnaceSpeed: (destiny?.bonuses?.furnaceSpeed ?? 1) * tower.furnaceRate,
    tower,
    alchemyQualityBonus,
    breakthroughSuccessBonus,
    dropRateMultiplier,
    activeTriggers,
    lawRules: rules,
    activeLawIds: activeLaws(state).map((law) => law.id),
    combatLayers,
    bridges: {
      poisonMultiplierFromToxicity,
      laserDpsFromCaveQi,
      codexCritBonus,
    },
  };
}
