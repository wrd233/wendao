import { artifactCombatModifiers } from './towerInk/artifactCombat'
import { swordShare } from './swordDaoEngine';
import { activeSealRelease, daoTierRelease } from './daoLadderEngine';
import { activeGearSets, effectiveRelics } from './gearSetEngine';
import { singularityActive } from '../data/singularities';
import { gearCombosUnlocked } from './progressionUnlocks';
import { activeCurioResonances, curioModifiers } from './curioEngine';
import { hasStarCore } from './constellationEngine';
import { hasConstellation } from './constellationEngine';
import { NATAL_FORGE_TIERS, activeTechniqueCombos } from '../data/gearDepth';
import { activeTechniqueCombat, equippedAffixes, effectiveNatalForgeTier, techniqueMasteryInfo, techniqueMasteryRank } from './gearDepthEngine';
import { equipmentTraining } from './equipmentCollection';
import { natalRelicBonus } from './gearSetEngine';
import { hasKarmaClear } from '../data/karmaRealms';
import { realmMartialTraining } from '../data/heartDemon';
import { PRESTIGE_PER_MASTER } from '../data/arena';
import { schoolRankScale } from '../data/schools';
import { SOFT_CAPS } from '../data/balance';
import { goldenPill, hasTalent, spiritResonance, talentModifiers } from './talentEngine';
import { ATTRIBUTE_BASE, ATTRIBUTE_LABELS, ATTRIBUTE_STAT_WEIGHTS, BODY_TEMPER_SCALE } from '../data/attributes';
import { POCKET_CORE_BUILDING } from '../data/buildings';
import type { AttributeId, AttributeSource, SixAttributes } from '../types/attributes';
import { INSCRIPTION_MAP } from '../data/refining';
import { inscriptionModifiers } from './refiningEngine';
import { sectFormationBasis } from './sectEngine';
import { CODEX_ENTRIES, getActiveSynergies } from '../data/codex';
import { activeDestinies, destinyBonuses, DESTINY_MAP, sectResonance } from '../data/destinies';
import { CAVE_FORMATIONS } from '../data/formations';
import { ALL_MERIDIANS, GREATER_MERIDIANS } from '../data/meridians';
import { immortalTalentRank } from '../data/ascension';
import { getRealmByIndex, IMMORTAL_REALM_INDEX } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import type { StatModifier, TriggerRule } from '../types/modifiers';
import { relicSpiritLevel } from './progressionEngine';
import { evaluateGameCave, type CaveEvalSummary } from './caveGrid';
import { astralPower } from './ascensionEngine';
import { lawRules } from './lawEngine';
import { caveInfusionRate, effectiveHeartDemon, effectiveToxicity, hyperbolic } from './mathCurves';
import { greaterMeridianModifiers, meridianLayerOpen, meridianOverclockAttributes } from './meridianEngine';
import { towerBenefits } from './towerProgress';
import { activeRelicInscription, legacyUnsealScale, PHANTOM_STAGES, phantomStage, refineMultiplier, scaleBonus, scaleModifier } from './phantomEngine';

const combatMaturity = (scale: number) => scale <= 1 ? scale : 1 + .45 * hyperbolic(scale - 1, 1);

const RELIC_STAR_MULTIPLIERS = [1, 1, 1.35, 1.85, 2.55, 3.55] as const;

export function relicStarMultiplier(stars = 1): number {
  const clamped = Math.max(1, Math.min(5, Math.floor(stars)));
  return RELIC_STAR_MULTIPLIERS[clamped];
}

export function itemStarMultiplier(stars = 1): number {
  const clamped = Math.max(1, Math.floor(stars));
  if (clamped === 1) return 1;
  return 1 + (clamped - 1) * .12 + (clamped >= 3 ? .12 : 0) + (clamped >= 5 ? .18 : 0);
}

export function computeAttributeBasis(state: GameState, caveEval: CaveEvalSummary) {
  const legacyScale = legacyUnsealScale(state.realmIndex);
  // Ordinary system bonuses share one pool. Realm force and late rule changes retain their own layers.
  const pool = (modifier: StatModifier): StatModifier => modifier.bucket === 'more' && modifier.value >= 1 ?
    { ...modifier, bucket: 'additive', value: modifier.value - 1 } : modifier;
  const modifiers: StatModifier[] = [...talentModifiers(state), ...curioModifiers(state)].map(pool);
  const combat = artifactCombatModifiers(state)
  for (const [source, value] of [
    ['太古收藏', combat.bond], ['轮回长生录', combat.chronicle], ['镇世碑', combat.aura],
    ['鸿蒙悟道碑', combat.stele], ['剑道', combat.swordDamage], ['锻神破甲', 1 + combat.armorBreak],
  ] as const) {
    if (value > 1) for (const stat of ['swordDamage', 'caveLaserDps'] as const)
      modifiers.push({ id: source + stat, source, stat, bucket: 'more', value })
  }
  const curioPower = hasStarCore(state, 'curio_core') ? activeCurioResonances(state).length : 0;
  if (curioPower) modifiers.push({ id: 'curio_core', source: '博古映星核', stat: 'ultimateDamageMultiplier', bucket: 'additive', value: .18 * curioPower });
  const comboShare = swordShare(state, 'combo');
  const setShare = swordShare(state, 'set');
  for (const combo of gearCombosUnlocked(state) ? activeTechniqueCombos(state.equippedTechniques) : []) {
    const apexBoost = combo.pair.some((id) => techniqueMasteryRank(state.techniqueMasteryExp?.[id] ?? 0) >= 5) ? 1.5 : 1;
    modifiers.push({
      id: combo.id, source: combo.name, stat: combo.stat,
      bucket: combo.stat === 'swordTrueFraction' ? 'more' : 'additive',
      value: Number(combo.stat === 'swordTrueFraction') + (combo.scale - 1) * apexBoost * (1 + comboShare),
    });
  }
  const techCombat = activeTechniqueCombat(state);
  modifiers.push(...techCombat.modifiers.map(pool));
  const gearSets = activeGearSets(state);
  for (const set of gearSets) {
    if (set.four) modifiers.push({ id: set.id + '_four', source: set.name, stat: set.stat, bucket: 'more',
      value: 1 + (set.value - 1) * (1 + .40 * setShare) });
  }
  for (const { rule, value } of equippedAffixes(state)) if ('stat' in rule) modifiers.push({
    id: `reforge_${rule.stat}`, source: rule.name, stat: rule.stat, bucket: 'flat', value,
  });
  if (state.activeSchoolId === 'qingyun') modifiers.push({
    id: 'qingyun_sword', source: '青云剑宗', stat: 'swordDamage', bucket: 'additive', value: .18 * schoolRankScale(state.schoolRank),
  });
  const activeTriggers: TriggerRule[] = [];
  let hasPoisonBridge = hasTalent(state, 'alchemy_bane') || hasTalent(state, 'alchemy_plague') || state.activeSchoolId === 'jiuyou';
  let hasCaveLaserBridge = hasTalent(state, 'cave_ray');
  const currentLaws = lawRules(state);
  const baneSeal = state.earnedSchoolSeals.includes('jiuyou') ? scaleBonus(1.30, legacyScale) : 1;
  const rules = baneSeal > 1 ? {
    ...currentLaws, toxinThreshold: (currentLaws.toxinThreshold ?? SOFT_CAPS.toxicity.threshold) * baneSeal,
  } : currentLaws;

  const realm = getRealmByIndex(state.realmIndex);
  const vigor = immortalTalentRank(state, 'immortal_vigor');
  const immortal = state.realmIndex === IMMORTAL_REALM_INDEX && state.ascensionCount > 0;
  const celestialMight = scaleBonus((immortal ? astralPower(state) : 1) * (1 + .24 * hyperbolic(vigor, 3)), legacyScale);
  if (immortal) {
    modifiers.push(
      { id: 'immortal_swords', source: '太初道身', stat: 'swordCount', bucket: 'flat', value: 1 },
      { id: 'immortal_rapidity', source: '太初道身', stat: 'swordAttackSpeed', bucket: 'flat', value: .20 },
    );
  }
  if (celestialMight > 1) {
    for (const stat of ['swordDamage', 'caveLaserDps'] as const) {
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

  const force = realmMartialTraining(state.realmIndex) * (1 + .08 * state.realmSubStage);
  for (const stat of ['swordDamage', 'caveLaserDps'] as const) {
    modifiers.push({ id: `realm_${stat}`, source: realm.name, stat, bucket: 'more', value: force });
  }

  if (state.goldenCoreGrade > 0) {
    const coreMult = 1.12 + ((9 - state.goldenCoreGrade) / 8) * .33;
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
      value: 1 + .22 * hyperbolic(state.tribulationFoundation, 15),
    });
  }

  // 1. 经脉与分流聚焦
  for (const node of ALL_MERIDIANS) {
    if (meridianLayerOpen(state, node) && state.unlockedMeridians.includes(node.id)) {
      modifiers.push(...(node.id === 'small_cycle' ? node.modifiers : node.modifiers.map(pool)));
    }
  }
  modifiers.push(...greaterMeridianModifiers(state).map(pool));
  if (state.meridianFlowFocus === 'qi') {
    modifiers.push({ id: 'focus_qi', source: '经脉导流·吐纳', stat: 'qiPerSec', bucket: 'additive', value: 0.35 });
  } else if (state.meridianFlowFocus === 'sword') {
    modifiers.push({ id: 'focus_sw', source: '经脉导流·剑心', stat: 'swordDamage', bucket: 'additive', value: 0.4 });
  } else {
    modifiers.push({ id: 'focus_sp', source: '经脉导流·悟道', stat: 'spiritPerSec', bucket: 'additive', value: 0.5 });
  }

  if (state.realmIndex >= 2) modifiers.push({ id: 'cycle_breath', source: '周天气海', stat: 'qiPerSec', bucket: 'flat', value: 53 });

  // 2. 洞府五行阵产出
  const destiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  const destinies = activeDestinies(state);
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

  // 3. 功法与法宝（含法宝温养灵性成长、本命祭炼与功法五重悟道）
  for (const tid of state.equippedTechniques) {
    const t = TECHNIQUE_MAP[tid];
    if (!t) continue;
    const { stars, refinement } = equipmentTraining(state, 'technique', tid);
    const mastery = techniqueMasteryInfo(state, tid);
    const scale = combatMaturity(itemStarMultiplier(stars) * refineMultiplier(refinement) * mastery.scale);
    modifiers.push(...t.modifiers.map((modifier) => pool(scaleModifier(modifier, scale))));
    if (t.triggers) activeTriggers.push(...t.triggers);
    if (t.bridgeEffect === 'toxicity_to_damage') hasPoisonBridge = true;
    if (t.bridgeEffect === 'cave_qi_to_laser') hasCaveLaserBridge = true;
  }

  for (const rid of effectiveRelics(state)) {
    const r = RELIC_MAP[rid];
    if (!r) continue;
    const stage = phantomStage(state, rid);
    const training = equipmentTraining(state, 'relic', rid);
    const starBonus = stage >= 2 ? itemStarMultiplier(training.stars) - 1 : 0;
    const natal = natalRelicBonus(state, rid);
    const isNatalWeapon = state.natalWeaponId === rid;
    const forgeTier = isNatalWeapon && stage >= 2 ? effectiveNatalForgeTier(state, rid) : 0;
    const baseForge = NATAL_FORGE_TIERS[Math.min(2, forgeTier)].scale;
    const forgeScale = baseForge + (NATAL_FORGE_TIERS[forgeTier].scale - baseForge) * daoTierRelease(state, 'gear_soul', 4);
    const natalScale = (natal ? 1.20 : 1) * forgeScale;
    const ancientDouble = isNatalWeapon && forgeTier >= 2 && stage >= 3 ? 2 : 1;
    const refinement = stage === 4 ? refineMultiplier(training.refinement + (natal ? 2 : 0)) : 1;
    const baseScale = PHANTOM_STAGES[stage].baseScale
    const relief = r.slot === 'weapon' ? combat.sealRelief : 0
    const scale = (baseScale + (1 - baseScale) * relief) *
      combatMaturity((1 + starBonus * (hasTalent(state, 'alchemy_stars') ? 1.65 : 1)) * refinement * natalScale);
    modifiers.push(...r.modifiers.map((modifier) => pool(scaleModifier(modifier, scale))));
    if (stage >= 3) {
      if (r.triggers) activeTriggers.push(...r.triggers);
      if (r.bridgeEffect === 'toxicity_to_damage') hasPoisonBridge = true;
      if (r.bridgeEffect === 'cave_qi_to_laser') hasCaveLaserBridge = true;
    }
    const inscription = activeRelicInscription(state, rid);
    if (inscription) {
      const strength = (natal ? 1.20 : 1) * ancientDouble * (hasKarmaClear(state, 'thunder_pool') ? 1.25 : 1);
      modifiers.push(...inscriptionModifiers(rid, inscription, strength));
      const triggers = INSCRIPTION_MAP[inscription.id].triggers;
      if (triggers) activeTriggers.push(...triggers);
    }
    const spiritExp = state.relicSpiritExp[rid] ?? 0;
    const spiritLevel = stage === 4 ? relicSpiritLevel(spiritExp) : 0;
    if (spiritLevel > 0) {
      modifiers.push({
        id: `relic_lvl_${rid}`,
        source: `${r.name}·器灵Lv.${spiritLevel}`,
        stat: 'swordDamage',
        bucket: 'additive',
        value: spiritLevel * 0.12 * (natal ? 1.20 : 1) * ancientDouble,
      });
    }
  }

  // 4. 《万象仙录》图鉴被动与套装羁绊
  const discoveredSet = new Set(state.discoveredCodex);
  for (const entry of CODEX_ENTRIES) {
    if (discoveredSet.has(entry.id)) {
      modifiers.push(pool(scaleModifier(entry.passiveModifier, legacyScale)));
    }
  }
  const synergies = getActiveSynergies(state.discoveredCodex, state.realmIndex);
  for (const synergy of synergies) {
    modifiers.push(...synergy.modifiers.map((modifier) => pool(scaleModifier(modifier, legacyScale))));
    if (synergy.triggers) activeTriggers.push(...synergy.triggers);
  }
  const codexCritBonus = discoveredSet.size * 0.04 * legacyScale;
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
  for (const d of destinies) {
    modifiers.push(...d.modifiers);
    if (d.specialFlags?.toxicImmunityAndBoost) hasPoisonBridge = true;
  }

  const daoQiLv = state.daoUpgrades.dao_qi_mult ?? 0;
  if (daoQiLv > 0) {
    modifiers.push({
      id: 'dao_qi',
      source: '道果·太初引灵',
      stat: 'qiPerSec',
      bucket: 'more',
      value: 1 + 1.5 * hyperbolic(daoQiLv, 3),
    });
  }
  const daoSwLv = state.daoUpgrades.dao_sword_mult ?? 0;
  const daoSwordMultiplier = 1 + .70 * hyperbolic(daoSwLv, 4);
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
      value: daoSpLv * 80 * legacyScale,
    });
  }

  if (state.lifeDoctrine === 'polymath') {
    for (const [index, modifier] of modifiers.entries()) {
      if (modifier.bucket === 'additive') modifiers[index] = { ...modifier, value: modifier.value * 1.45 };
    }
  }

  // === 计算基础导出属性 ===
  const tower = towerBenefits(state);
  modifiers.push(
    { id: 'tower_qi', source: '镇妖碑', stat: 'qiPerSec', bucket: 'more', value: tower.qiRate },
    { id: 'tower_spirit', source: '镇妖碑', stat: 'spiritPerSec', bucket: 'more', value: tower.spiritRate },
    { id: 'tower_herbs', source: '镇妖碑', stat: 'herbGrowthSpeed', bucket: 'more', value: tower.farmRate },
  );
  const sectMore = daoSwordMultiplier * scaleBonus(sectResonance(state.daoUpgrades.dao_sect_resonance), legacyScale) *
    (1 + discoveredSet.size * .01 * legacyScale) * (destinyBonuses(state)?.sectFormation ?? 1) * celestialMight *
    spiritResonance(state) * (hasTalent(state, 'spirit_faith') ? 1.35 : 1);
  const sect = sectFormationBasis(state, sectMore);
  const baneToxicity = goldenPill(state) && !singularityActive(state, 'alchemy_sage') ? 0 : effectiveToxicity(state.pillToxicity, rules.toxinThreshold);
  const baneHeartDemon = effectiveHeartDemon(state.heartDemon, SOFT_CAPS.heartDemon.threshold * baneSeal);
  const attributes = readAttributes(state, caveEval, modifiers, {
    baneToxicity, baneHeartDemon, tower, sectDamage: sect.damage,
    codexCount: discoveredSet.size, destiny, synergies,
  });
  return { combat, attributes, modifiers, activeTriggers, hasPoisonBridge, hasCaveLaserBridge, rules, tower,
    baneToxicity, baneHeartDemon, sect, sectMore, codexCritBonus, destiny, gearSets };
}

export function computeSixAttributes(state: GameState, caveEval = evaluateGameCave(state)): SixAttributes {
  return computeAttributeBasis(state, caveEval).attributes;
}

function readAttributes(state: GameState, cave: CaveEvalSummary, modifiers: StatModifier[], context: {
  baneToxicity: number;
  baneHeartDemon: number;
  tower: ReturnType<typeof towerBenefits>;
  sectDamage: number;
  codexCount: number;
  destiny: (typeof DESTINY_MAP)[string] | null;
  synergies: ReturnType<typeof getActiveSynergies>;
}): SixAttributes {
  const legacyScale = legacyUnsealScale(state.realmIndex);
  const sources = {
    qiPower: new Map<string, number>(), physique: new Map<string, number>(), swordDao: new Map<string, number>(),
    spiritSense: new Map<string, number>(), fortune: new Map<string, number>(), karmaBane: new Map<string, number>(),
  };
  const add = (id: AttributeId, label: string, value: number) => {
    if (value) sources[id].set(label, (sources[id].get(label) ?? 0) + value);
  };
  for (const { id: modifierId, source, stat, bucket, value } of modifiers) {
    const weight = ATTRIBUTE_STAT_WEIGHTS[stat];
    if (!weight || modifierId === 'cave_qi' || modifierId === 'cave_sp') continue;
    const [id, reference] = weight;
    const normalized = bucket === 'flat' ? Math.log1p(value / reference) :
      bucket === 'more' ? Math.log(value) : Math.log1p(value);
    add(id, source, 50 * normalized);
  }

  const active = new Set(cave.formations.map(({ id }) => id));
  const fourSymbols = active.has('four_symbols') ? CAVE_FORMATIONS.four_symbols.attributeMultiplier : 1;
  const addCave = (id: AttributeId, label: string, points: number) => {
    add(id, label, points * (id === 'qiPower' || id === 'physique' ? fourSymbols : 1));
  };
  const caveQiPoints = 50 * Math.log1p(caveInfusionRate(cave.totalQiPerSec) / 12);
  const caveSpiritPoints = 50 * Math.log1p(cave.totalSpiritPerSec / 2);
  let meditation = 0;
  let weightedMeditation = 0;
  for (const row of cave.cells) {
    for (const cell of row) {
      const buildingId = state.caveGrid[cell.row][cell.col].buildingId;
      const caveLabel = buildingId === POCKET_CORE_BUILDING ? '掌中洞天' : '洞府五行阵';
      const { attributeMultiplier: multiplier } = cell;
      if (buildingId === 'meditation_mat') {
        meditation += cell.efficiencyMult;
        weightedMeditation += cell.efficiencyMult * multiplier;
      }
      if (cell.qiPerSec) addCave('qiPower', caveLabel, caveQiPoints * (cell.qiPerSec / cave.totalQiPerSec) * multiplier);
      if (cell.spiritPerSec) addCave('spiritSense', caveLabel, caveSpiritPoints * (cell.spiritPerSec / cave.totalSpiritPerSec) * multiplier);
      for (const [id, points] of Object.entries(cell.attributes)) addCave(id as AttributeId, caveLabel, points * multiplier);
    }
  }
  if (meditation) addCave('physique', '洞府蒲团', 10 * Math.log1p(meditation) * (weightedMeditation / meditation));
  if (active.has('water_wood')) addCave('qiPower', CAVE_FORMATIONS.water_wood.name, CAVE_FORMATIONS.water_wood.qiPower);
  if (active.has('yin_yang_swords')) addCave('swordDao', CAVE_FORMATIONS.yin_yang_swords.name, CAVE_FORMATIONS.yin_yang_swords.swordDao);
  if (active.has('samadhi_fire')) addCave('spiritSense', CAVE_FORMATIONS.samadhi_fire.name, CAVE_FORMATIONS.samadhi_fire.spiritSense);
  if (active.has('reverse_bane')) addCave('karmaBane', CAVE_FORMATIONS.reverse_bane.name, CAVE_FORMATIONS.reverse_bane.karmaBane);
  for (const [id, value] of Object.entries(meridianOverclockAttributes(state))) add(id as AttributeId, '经脉注能', value);
  add('karmaBane', '丹毒', 25 * Math.log1p(context.baneToxicity / 120));
  add('karmaBane', '心魔', 20 * Math.log1p(context.baneHeartDemon / 80));
  for (const { rule, value } of equippedAffixes(state)) if ('attribute' in rule) add(rule.attribute, rule.name, value);
  for (const id of Object.keys(ATTRIBUTE_LABELS) as AttributeId[]) {
    if (hasConstellation(state, 'ziwei')) add(id, '紫微帝星', 30 + state.realmIndex * 10);
    if (hasStarCore(state, 'curio_core')) add(id, '博古映星核', 24 * activeCurioResonances(state).length);
    add(id, '境内修为', state.realmSubStage * (8 + state.realmIndex * 6));
    add(id, '上界道果', state.immortalRank * 110 * legacyScale);
    if (id === 'physique' && state.earnedSchoolSeals.includes('jingang')) add(id, '金刚道印', 95 * legacyScale);
    if (id === 'spiritSense' && state.earnedSchoolSeals.includes('taixu')) add(id, '太虚道印', 95 * legacyScale);
    if (id === 'fortune' && state.earnedSchoolSeals.includes('xingqiong')) add(id, '星穹道印', 95 * legacyScale);
  }
  add('physique', '九霄渡劫', 6 * state.tribulationFoundation);
  add('physique', '宗门香火', 12 * Math.log1p(state.sect.faith / 480));
  add('swordDao', '宗门香火合击', 9 * Math.log1p(context.sectDamage / 100));
  add('fortune', '万象图鉴底蕴', context.codexCount * 1.5 * legacyScale);
  add('fortune', '镇妖碑首通', 10 * Math.log1p(context.tower.achieved / 5) + context.tower.mutChance * 80);
  if (context.destiny?.bonuses?.mutationChance) add('fortune', context.destiny.name, context.destiny.bonuses.mutationChance * 80);
  for (const synergy of context.synergies) add('fortune', synergy.name, (synergy.mutationChanceBonus ?? 0) * 80 * legacyScale);

  const temper = powerGrowth(state.bodyTemperExp / BODY_TEMPER_SCALE);
  const deduction = powerGrowth(state.deductionPointsEarned);
  add('qiPower', '灵力淬体', 24 * temper);
  add('physique', '灵力淬体', 36 * temper);
  add('spiritSense', '万念推演', 25 * deduction);
  add('fortune', '万念推演', 16 * deduction);

  for (const node of GREATER_MERIDIANS) if (meridianLayerOpen(state, node) && state.unlockedMeridians.includes(node.id)) add(node.attribute, node.name, node.group === 'regular' ? 18 : 32);
  if (state.unlockedMeridians.includes('mingmen')) add('physique', '命门穴', 12);
  if (hasTalent(state, 'path_foundation')) add('physique', '百脉筑基', 35);
  if (hasTalent(state, 'path_heaven')) {
    for (const id of Object.keys(ATTRIBUTE_LABELS) as AttributeId[]) add(id, '天门问道', 45);
  }
  if (hasTalent(state, 'fortune_luck')) add('fortune', '福星入命', 65);
  const baneReserve = context.baneToxicity + context.baneHeartDemon;
  if (hasTalent(state, 'alchemy_bane')) {
    add('karmaBane', '以煞养道', 75 * Math.log1p(baneReserve / 45));
    add('swordDao', '以煞养道', 60 * Math.log1p(baneReserve / 45));
  }
  if (state.activeSchoolId === 'jiuyou') {
    const conversion = Math.log1p(baneReserve / 65) * schoolRankScale(state.schoolRank);
    add('swordDao', '九幽魔殿', 45 * conversion);
    add('qiPower', '九幽魔殿', 55 * conversion);
  }

  function reading(id: AttributeId) {
    add(id, '天骄威望', state.defeatedMasters.length * PRESTIGE_PER_MASTER);
    const total = () => ATTRIBUTE_BASE + [...sources[id].values()].reduce((sum, value) => sum + value, 0);
    if (id === 'swordDao' && state.activeSchoolId === 'qingyun') add(id, '青云剑宗', total() * .12 * schoolRankScale(state.schoolRank));
    if (id === 'swordDao' && state.earnedSchoolSeals.includes('qingyun')) add(id, '青云道印', total() * .05 * legacyScale);
    if (hasTalent(state, 'cave_body')) add(id, '洞天即身', total() * (1.06 ** active.size - 1));
    if (singularityActive(state, 'cave_world')) add(id, '自生灵海', 95 * Math.log1p(cave.totalQiPerSec / 80) * activeSealRelease(state, 'cave_world'));
    if (singularityActive(state, 'meridian_innate')) add(id, '四脉同流', total() * 2.8 * activeSealRelease(state, 'meridian_innate'));
    const entries: AttributeSource[] = [...sources[id]].map(([label, value]) => ({ label, value }));
    entries.sort((a, b) => b.value - a.value);
    const growth = entries.reduce((sum, entry) => sum + entry.value, 0);
    const positiveGrowth = Math.max(0, growth);
    return {
      reading: { label: ATTRIBUTE_LABELS[id], value: ATTRIBUTE_BASE + growth,
        sources: [{ label: '先天底蕴', value: ATTRIBUTE_BASE }, ...entries] },
      // Scores can grow indefinitely. Their added combat and production layers approach a modest ceiling.
      weight: positiveGrowth / (800 + positiveGrowth),
    };
  }

  const qi = reading('qiPower');
  const body = reading('physique');
  const sword = reading('swordDao');
  const spirit = reading('spiritSense');
  const luck = reading('fortune');
  const bane = reading('karmaBane');
  const heatRelief = spirit.weight * 8;
  return {
    qiPower: { ...qi.reading,
      effects: { qiRateMultiplier: 1 + qi.weight * .22, laserMultiplier: 1 + qi.weight * .15 },
      summary: `吐纳 +${percent(qi.weight * .22)}，星轨伤害 +${percent(qi.weight * .15)}` },
    physique: { ...body.reading,
      effects: { healthMultiplier: 1 + body.weight * .30, damageReduction: body.weight * .16 },
      summary: `锁妖塔气血 +${percent(body.weight * .30)}，受击减伤 ${percent(body.weight * .16)}` },
    swordDao: { ...sword.reading,
      effects: { swordDamageMultiplier: 1 + sword.weight * .18, attackSpeedMultiplier: 1 + sword.weight * .10 },
      summary: `飞剑伤害 +${percent(sword.weight * .18)}，攻速 +${percent(sword.weight * .10)}` },
    spiritSense: { ...spirit.reading,
      effects: { critChanceBonus: spirit.weight * .06, critMultiplierBonus: spirit.weight * .15, suppressionHeatRelief: heatRelief },
      summary: `暴击率 +${percent(spirit.weight * .06)}，暴伤 +${percent(spirit.weight * .15)}，压炉火候门槛 −${heatRelief.toFixed(1)}` },
    fortune: { ...luck.reading,
      effects: { mutationChanceBonus: luck.weight * .08, dropRateMultiplier: 1 + luck.weight * .20 },
      summary: `灵田变异率 +${percent(luck.weight * .08)}，基础掉落倍率 +${percent(luck.weight * .20)}` },
    karmaBane: { ...bane.reading,
      effects: { poisonMultiplier: 1 + bane.weight * .22, thunderMultiplier: 1 + bane.weight * .18, ultimateMultiplier: 1 + bane.weight * .15 },
      summary: `毒爆 +${percent(bane.weight * .22)}，落雷 +${percent(bane.weight * .18)}，神通 +${percent(bane.weight * .15)}` },
  };
}

const powerGrowth = (investment: number) => Math.expm1(.30 * Math.log1p(investment));
const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
