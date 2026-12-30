import { readResonanceView } from './resonanceEngine';
import { Math_floor, Math_max, Math_min, Math_sqrt } from '../data/natalCraft/builtinRules';
import { K_activeSchoolId, K_additive, K_alchemyQualityBonus, K_archetype, K_bodyTemperExp, K_bonuses, K_bucket, K_caveLaserDps, K_critChance, K_critMultiplier, K_damage, K_damageReduction, K_discoveredCodex, K_dropRateMultiplier, K_effect, K_effects, K_equippedTechniques, K_filter, K_guard, K_herbGrowthSpeed, K_includes, K_legacyV20Privileges, K_length, K_modifiers, K_ownedRelics, K_phantomRelicIds, K_poison, K_poisonDamageMultiplier, K_qiPerSec, K_realmIndex, K_realmSubStage, K_result, K_schoolRank, K_shield, K_source, K_spiritPerSec, K_spiritStones, K_stars, K_starterReplicaIds, K_style, K_sword, K_swordAttackSpeed, K_swordCount, K_swordDamage, K_swordTrueFraction, K_thunder, K_thunderDamageMultiplier, K_totalQiPerSec, K_ultimateDamageMultiplier, K_value, V_additive, V_alchemyQualityBonus, V_caveLaserDps, V_critChance, V_critMultiplier, V_dropRateMultiplier, V_gear_soul, V_herbGrowthSpeed, V_poisonDamageMultiplier, V_qiPerSec, V_spiritPerSec, V_swordAttackSpeed, V_swordCount, V_swordDamage, V_swordTrueFraction, V_tech_earth_manual, V_tech_five_elements_cannon, V_thunder, V_thunderDamageMultiplier, V_ultimateDamageMultiplier } from '../data/natalCraft/compactKeys';
import { MERIDIAN_NODES } from '../data/meridians';
import { activeSealRelease } from './daoLadderEngine';
import { swordCombat, swordShare, swordDeckPermanentBonuses } from './swordDaoEngine';
import { OFFLINE_ECONOMY } from '../data/balance';
import { leylineBonuses, starDustBonuses, swordVaultBonuses } from './sinkEngine';
import { resolveCombatForm } from './combat/combatForm';
import { singularityActive } from '../data/singularities';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { singularityMultiplier } from './singularityEngine';
import { hasGreaterMeridianRoute } from './meridianEngine';
import { hyperbolic, softcap } from './mathCurves';
import { chiefDiscipleCombat, elderCombat } from './sectEngine';
import { activeTechniqueCombat, natalIdleResonanceCount, natalSpiritCombat } from './gearDepthEngine';
import { originalMaturity } from './natalCraft/growth/battle';
import { combineTemper26 } from './natalCraft/growth/temper';
import { effectiveRelics, gearCombat } from './gearSetEngine';
import { constellationCombat, hasConstellation, hasStarCore } from './constellationEngine';
import { combatStyle } from './combat/styleEffects';
import { realmMartialTraining, subStageGains } from '../data/heartDemon';
import { schoolRankScale } from '../data/schools';
import { BODY_TEMPER_SCALE, fortunePotential } from '../data/attributes';
import { hasTalent, spiritResonance } from './talentEngine';
import { CAVE_FORMATIONS } from '../data/formations';
import type { GameState } from '../types/game';
import type { CombatLayers, DerivedStats, StatId, StatLayers, StatModifier } from '../types/modifiers';
import { computeAttributeBasis } from './attributeEngine';
import { evaluateGameCave } from './caveGrid';
import { cloneJobSpeed, hasFurnaceClone } from './cloneEngine';
import { mutationBonus } from './farmEngine';
import { activeLaws } from './lawEngine';
import { legacyUnsealScale } from './phantomEngine';

export const tribulationGrade = ({ demonTribulationBonus: g }: GameState) =>
  g === .12 || g === .25 ? g : 0;

const BASE_STATS: Record<StatId, number> = {
  [K_qiPerSec]: 1.5,
  [K_spiritPerSec]: 0.3,
  spiritMax: 30,
  [K_swordDamage]: 14,
  [K_swordCount]: 1,
  [K_swordAttackSpeed]: 1.1,
  [K_thunderDamageMultiplier]: 1,
  [K_ultimateDamageMultiplier]: 1,
  [K_swordTrueFraction]: 0,
  [K_critChance]: 0.08,
  [K_critMultiplier]: 1.75,
  [K_poisonDamageMultiplier]: 1,
  [K_caveLaserDps]: 0,
  [K_herbGrowthSpeed]: 1,
  [K_alchemyQualityBonus]: 0,
  breakthroughSuccessBonus: 0,
  [K_dropRateMultiplier]: 1,
};

const boundedIncrease = (value: number, limit: number) => value <= 0 ? value : limit * hyperbolic(value, limit);

function statLayers(stat: StatId, modifiers: StatModifier[], bridgeFlat = 0, bridgeMore = 1): StatLayers {
  let flat = BASE_STATS[stat];
  let additive = 0;
  let more = 1;
  for (const m of modifiers) {
    if (m.stat !== stat) continue;
    if (m[K_bucket] === 'flat') flat += m[K_value];
    else if (m[K_bucket] === V_additive) additive += m[K_value];
    else if (m[K_bucket] === 'more') more *= m[K_value];
  }
  const attack = stat === V_swordDamage || stat === V_caveLaserDps;
  const additiveFactor = Math_max(.1, 1 + (attack ? boundedIncrease(additive, 1.1) : softcap(additive, 1.65, .55)));
  if (stat === V_swordDamage) flat = BASE_STATS[K_swordDamage] + boundedIncrease(flat - BASE_STATS[K_swordDamage], 24);
  if (stat === V_caveLaserDps) flat = boundedIncrease(flat, 28);
  return { flat, [K_additive]: additiveFactor, more, bridgeFlat, bridgeMore, [K_result]: (flat + bridgeFlat) * additiveFactor * more * bridgeMore };
}

// Only the small cycle belongs to the spine. Later meridians and optional
// equipment live in the residual flat/additive and trigger channels.
export function coreMeridians(unlocked?: readonly string[]) {
  const mods = MERIDIAN_NODES.filter(n => !unlocked || unlocked.includes(n.id)).flatMap(n => n.modifiers);
  const sword = statLayers('swordDamage', mods);
  const speed = 1.1 + boundedIncrease(computeStat('swordAttackSpeed', mods) - 1.1, .85);
  const count = 1 + boundedIncrease(computeStat('swordCount', mods) - 1, 4.2);
  const crit = computeStat('critChance', mods);
  const tempo = speed * count * (1 + crit * (BASE_STATS.critMultiplier - 1));
  return { sword, tempo, dps: sword.result * tempo };
}

function computeStat(stat: StatId, modifiers: StatModifier[]): number {
  return statLayers(stat, modifiers)[K_result];
}

/**
 * 统一分层乘区 & 跨系统黑科技桥接计算器
 */
export function computeDerivedStats(
  state: GameState,
  caveEval = evaluateGameCave(state),
): DerivedStats & { combatLayers: CombatLayers; caveProjection: number } {
  const { combat, attributes, [K_modifiers]: modifiers, activeTriggers, hasPoisonBridge, hasCaveLaserBridge, rules, tower,
    baneToxicity, baneHeartDemon, sect, sectMore, codexCritBonus, destiny, gearSets: sets } = computeAttributeBasis(state, caveEval);
  const gains = subStageGains(state[K_realmIndex], state[K_realmSubStage]);
  // Replace the existing realm factors once, before resolving combat layers.
  if (gains.breath > 1) {
    for (const mod of modifiers) {
      if (mod.id === 'realm_swordDamage' || mod.id === 'realm_caveLaserDps') mod.value = gains.martial;
    }
    modifiers.push({ id: 'minor_breath', source: '炼气小境', stat: V_qiPerSec, bucket: 'more', value: gains.breath });
  }
  const baseStyle = combatStyle(state);
  const style = hasGreaterMeridianRoute(state, V_thunder) ? { ...baseStyle, rageRate: baseStyle.rageRate * 1.25 } : baseStyle;
  const active = new Set(caveEval.formations.map(({ id }) => id));
  const caveWorld = activeSealRelease(state, 'cave_world');
  const alchemySage = activeSealRelease(state, 'alchemy_sage');
  const gearSoul = singularityActive(state, V_gear_soul);
  const meridianInnate = activeSealRelease(state, 'meridian_innate');
  const marketTycoon = activeSealRelease(state, 'market_tycoon');
  const sealMight = singularityMultiplier(state);
  const seaMight = caveWorld ? 1 + .30 * hyperbolic(caveEval[K_totalQiPerSec], 330) * caveWorld : 1;
  const leyline = leylineBonuses(state.leylineLevel);
  const swordVault = swordVaultBonuses(state.swordVaultLevel);
  const dust = starDustBonuses(state.starDustLevel);
  const sinkMight = leyline.might + (swordVault.might - 1) + (dust.might - 1);
  const wornRelics = effectiveRelics(state);
  const swordArchetypes = gearSoul ? new Set(wornRelics.map((id) => RELIC_MAP[id][K_archetype])) : null;
  const idleRelics = swordArchetypes ? [...new Set(state[K_ownedRelics])][K_filter]((id) =>
    !wornRelics[K_includes](id) && (state[K_legacyV20Privileges]?.fullSeals[K_includes](V_gear_soul) ||
      !state[K_phantomRelicIds][K_includes](id) && !state[K_starterReplicaIds][K_includes](id)) &&
    swordArchetypes.has(RELIC_MAP[id][K_archetype]))[K_length] : 0;
  const waterWood = active.has('water_wood') ? CAVE_FORMATIONS.water_wood : null;
  const swordArray = active.has('yin_yang_swords') ? CAVE_FORMATIONS.yin_yang_swords : null;
  const baneArray = active.has('reverse_bane') ? CAVE_FORMATIONS.reverse_bane : null;
  const { qiPower, physique, swordDao, spiritSense, fortune, karmaBane } = attributes;
  const star = (id: Parameters<typeof hasConstellation>[1]) => hasConstellation(state, id);
  const gear = gearCombat(state, sets);
  const maturity = originalMaturity(state);
  // Only the missing edge joins the additive weapon channel. No extra star or fifth-slot echo.
  maturity.edge += readResonanceView(state).extraEdge;
  gear[K_shield] += maturity.ward;
  combineTemper26(gear,maturity);
  if (hasTalent(state, 'cave_apex')) gear.starChain = true;
  if (hasTalent(state, 'alchemy_apex')) gear.toxin += .2;
  if (alchemySage) gear.toxin += .6 * baneToxicity / (baneToxicity + 200) * alchemySage;
  if (hasTalent(state, 'thunder_apex')) {
    gear.thunderTribulation = true;
    gear.thunderEcho = true;
  }
  const activatedBonuses = sets.reduce((total, set) => total + Number(set.two) + Number(set.four), 0);
  const hasTwo = (id: typeof sets[number]['id']) => sets.some((set) => set.id === id && set.two);
  const tianfu = 1 + .12 * active.size * (Number(star('tianfu')) * gear.starPower + Number(hasTwo('zhoutian'))) +
    (hasTwo('tianji') ? .4 * state[K_spiritStones] / (state[K_spiritStones] + 12000) + .3 * state[K_discoveredCodex][K_length] / (state[K_discoveredCodex][K_length] + 50) : 0) +
    (hasStarCore(state, 'set_core') ? .15 * activatedBonuses : 0);
  const starMight = 1 + boundedIncrease(tianfu - 1, .55);
  const swordEffects = swordCombat(state, sets);
  const caveUpgrades = state.caveGrid.reduce(
    (sum, row) => sum + row.reduce((acc, cell) => acc + (cell.buildingId ? Math_max(0, (cell.level ?? 1) - 1) : 0), 0),
    0,
  );
  const caveDepth = caveUpgrades + (state.pocketCores?.length ?? 0) * 4;
  const caveProjection = caveEval.hasFiveElementCycle
    ? 1.06 + .04 * hyperbolic(caveEval[K_totalQiPerSec], 260) + .02 * Math_min(4, active.size) + .45 * hyperbolic(caveDepth, 16)
    : active.size >= 2
      ? 1 + .05 * hyperbolic(caveEval[K_totalQiPerSec], 220) + .02 * Math_min(4, active.size) + .24 * hyperbolic(caveDepth, 16)
      : caveDepth > 0
        ? 1 + .18 * hyperbolic(caveDepth, 16)
        : 1;
  const damageMore = starMight * sealMight * sinkMight * swordEffects.layer * (1 + maturity.edge) * maturity.starLayer * caveProjection;
  const dual = hasStarCore(state, 'dual_core');
  const g = tribulationGrade(state);
  const qiPerSec = (1 + .25 * hyperbolic(g, .25)) * computeStat(V_qiPerSec, modifiers) * qiPower[K_effects].qiRateMultiplier * (star('gouchen') ? 1.25 : 1);

  // 跨系统桥接
  const baneTalent = hasTalent(state, 'alchemy_bane');
  const toxinFuel = baneToxicity + (baneTalent ? .8 * baneHeartDemon : 0);
  const poisonMultiplierFromToxicity = alchemySage ? 1 + 1.4 * hyperbolic(toxinFuel, 210) * alchemySage :
    hasPoisonBridge ? 1 + (baneTalent ? 1.4 : 1) * hyperbolic(toxinFuel, 165) : 1;

  let laserDpsFromCaveQi = 0;
  if ((caveWorld || hasCaveLaserBridge || hasTalent(state, 'cave_battle') || hasTalent(state, 'cave_apex')) && caveEval[K_totalQiPerSec] > 0) {
    const conversion = caveWorld ? 5 * caveWorld : hasTalent(state, 'cave_battle') ? 3 : hasTalent(state, 'cave_body') ? 1.65 + caveEval.formations[K_length] * .30 :
      state[K_equippedTechniques][K_includes](V_tech_earth_manual) && state[K_equippedTechniques][K_includes](V_tech_five_elements_cannon) ? 1.55 : .85;
    laserDpsFromCaveQi = 15 * conversion * hyperbolic(caveEval[K_totalQiPerSec], 200);
  }

  const spiritPerSec = computeStat(V_spiritPerSec, modifiers) * OFFLINE_ECONOMY.spiritRate[state[K_realmIndex]] / BASE_STATS[K_spiritPerSec] *
    (1 + .23 * hyperbolic(active.size, 2));
  const spiritMax = computeStat('spiritMax', modifiers) * (1 + combat.meridian);
  // 升星带来的小数剑数转入攻速，使整柄飞剑之间仍有成长。
  const intent = swordDeckPermanentBonuses(state);
  const effectiveSwordCount = 1 + boundedIncrease(computeStat(V_swordCount, modifiers) - 1, 4.2);
  const swordCount = style.heavySword ? 1 : Math_max(1, Math_floor(effectiveSwordCount / (star('qisha') ? 2 : 1)));
  const swordAttackSpeed = (1 + (combat.swordDamage - 1) * .25) * maturity.edgeSpeed * (1.1 + boundedIncrease(computeStat(V_swordAttackSpeed, modifiers) - 1.1, .85)) * swordDao[K_effects].attackSpeedMultiplier *
    (style.heavySword ? 1 : Math_max(1, effectiveSwordCount / (star('qisha') ? 2 : 1)) / swordCount) * (star('qisha') ? 1.85 : 1);
  const fortuneConversion = (hasTalent(state, 'fortune_embodied') || hasTalent(state, 'fortune_weapon')) ? fortunePotential(fortune[K_value]) : 0;
  const rawCrit = computeStat(V_critChance, modifiers) + spiritSense[K_effects].critChanceBonus + (swordArray?.critChanceBonus ?? 0) + .18 * fortuneConversion;
  const critChance = Math_min(.95, rawCrit + intent.critChance);
  const stars = constellationCombat(state, Math_max(0, rawCrit - .95), active.size);
  const critMultiplier = intent.critMultiplier + 1.75 + boundedIncrease(computeStat(V_critMultiplier, modifiers) - 1.75 + spiritSense[K_effects].critMultiplierBonus + .95 * fortuneConversion, 1.45);
  const herbGrowthSpeed = leyline.farming * computeStat(V_herbGrowthSpeed, modifiers) * (waterWood?.herbGrowthMultiplier ?? 1) * (star('qinglong') ? 1.50 : 1) *
    (hasStarCore(state, 'dawn_core') ? 1 + .25 * spiritMax / (spiritMax + 500) : 1);
  const alchemyQualityBonus = computeStat(V_alchemyQualityBonus, modifiers);
  const breakthroughSuccessBonus = computeStat('breakthroughSuccessBonus', modifiers);
  const dropRateMultiplier = computeStat(V_dropRateMultiplier, modifiers) * fortune[K_effects][K_dropRateMultiplier] * (star('tanlang') ? 2 : 1) * (1 + 1.4 * marketTycoon);

  const resonance = spiritResonance(state);
  const temper = Math_sqrt(state[K_bodyTemperExp] / BODY_TEMPER_SCALE);
  // 淬体直接增强飞剑和星轨，共用有上限的独立乘区。
  const temperedMight = 1 + .65 * temper / (3 + temper);
  if (hasTalent(state, 'body_blood')) modifiers.push({
    id: 'body_blood', [K_source]: '气血如洪', stat: V_swordDamage, [K_bucket]: 'flat', [K_value]: physique[K_value] * .12,
  });
  if (dual) modifiers.push({ id: 'dual_core', [K_source]: '双轨星核', stat: V_swordDamage, [K_bucket]: 'flat', [K_value]: .06 * spiritMax });
  // Poison, thunder and ultimates inherit the sword layer in live combat.
  // Their relative coefficients must not apply the full seal multiplier a second time.
  const natalResonance = 1 + .08 * natalIdleResonanceCount(state);
  const techCombat = activeTechniqueCombat(state);
  const natalSpirit = natalSpiritCombat(state);
  const relativeLayer = (stat: 'poisonDamageMultiplier' | 'thunderDamageMultiplier', bridge: number) => {
    const layer = statLayers(stat, modifiers, 0, bridge);
    const excess = Math_max(0, layer[K_result] - 1);
    const tail = excess > 3.2 ? .42 * softcap(excess - 3.2, 1.8, .62) : 0;
    return { ...layer, [K_result]: 1 + boundedIncrease(excess, 1.35) + tail };
  };
  if (intent.swordDamage > 1) modifiers.push({ id: 'sword_deck', source: '问剑剑意（永久）',
    stat: V_swordDamage, bucket: 'more', value: intent.swordDamage });
  const combatLayers = {
    [K_sword]: statLayers(V_swordDamage, modifiers, 0, swordDao[K_effects].swordDamageMultiplier * (resonance + temperedMight - 1) *
      damageMore * (1 + .24 * hyperbolic(idleRelics, 4) * swordShare(state, 'idle')) * natalResonance),
    [K_poison]: relativeLayer(V_poisonDamageMultiplier, poisonMultiplierFromToxicity *
      (1 + boundedIncrease(karmaBane[K_effects].poisonMultiplier - 1, .55)) * (baneArray?.poisonMultiplier ?? 1)),
    laser: statLayers(V_caveLaserDps, modifiers, laserDpsFromCaveQi, qiPower[K_effects].laserMultiplier *
      (resonance + temperedMight - 1) * damageMore * seaMight),
    [K_thunder]: relativeLayer(V_thunderDamageMultiplier, 1 + boundedIncrease(karmaBane[K_effects].thunderMultiplier - 1 + caveEval.thunderDamageBonus, .65)),
    sect: { flat: sect.flat, [K_additive]: 1, more: sectMore, bridgeFlat: 0, bridgeMore: sect.bridge,
      compression: sect.compression, [K_result]: 15 * hyperbolic(sect[K_damage], 330) * realmMartialTraining(state[K_realmIndex]) * damageMore },
  };

  return {
    attributes,
    playerHealthMultiplier: combat.team * (1 + combat.meridian) * physique[K_effects].healthMultiplier * (1 + style.jadeBody) * (style.frenzy ? .7 : 1) * (dual ? 1 + .4 * state.qi / (state.qi + 2500) : 1) * (meridianInnate ? 1 + 2.8 * meridianInnate : hasGreaterMeridianRoute(state, 'body') ? 1.23 : 1) * techCombat.hpMult,
    playerDamageReduction: Math_min(.65, 1 - 1 / combat.team + physique[K_effects][K_damageReduction] + style[K_guard] + (hasGreaterMeridianRoute(state, 'body') ? .08 : 0) + techCombat[K_damageReduction]),
    suppressionHeatRelief: spiritSense[K_effects].suppressionHeatRelief,
    farmMutationBonus: leyline.mutation + mutationBonus(state) + (waterWood?.farmMutationBonus ?? 0) + (rules.mutationChance ?? 0) + tower.mutChance + fortune[K_effects].mutationChanceBonus +
      .08 * Number(hasTalent(state, 'alchemy_herbs')) + .24 * Number(hasTalent(state, 'cave_garden')) + .16 * Number(state[K_activeSchoolId] === 'baicao') * schoolRankScale(state[K_schoolRank]) +
      .03 * Number(state.earnedSchoolSeals[K_includes]('baicao')) * legacyUnsealScale(state[K_realmIndex]),
    [K_qiPerSec]: qiPerSec,
    caveQiPerSec: caveEval[K_totalQiPerSec],
    [K_spiritPerSec]: spiritPerSec,
    spiritMax,
    [K_swordDamage]: combatLayers[K_sword][K_result],
    [K_swordCount]: swordCount + intent.swordCount,
    [K_swordAttackSpeed]: swordAttackSpeed * intent.swordAttackSpeed,
    [K_critChance]: critChance,
    [K_critMultiplier]: critMultiplier,
    [K_poisonDamageMultiplier]: combatLayers[K_poison][K_result],
    [K_caveLaserDps]: combatLayers.laser[K_result],
    sectFormationDps: combatLayers.sect[K_result],
    [K_thunderDamageMultiplier]: combatLayers[K_thunder][K_result],
    [K_ultimateDamageMultiplier]: intent.ultimate * (1 + boundedIncrease(computeStat(V_ultimateDamageMultiplier, modifiers) * karmaBane[K_effects].ultimateMultiplier - 1 + .30 * Number(star('ziwei')), 1.35)),
    [K_swordTrueFraction]: Math_min(.6, intent.swordTrueFraction + computeStat(V_swordTrueFraction, modifiers) + (star('qisha') ? .30 : 0) + (dual ? .10 : 0) +
      (hasStarCore(state, 'eclipse_core') ? .06 * Math_min(4, computeStat(V_ultimateDamageMultiplier, modifiers)) : 0)),
    [K_herbGrowthSpeed]: herbGrowthSpeed,
    furnaceSpeed: (destiny?.[K_bonuses]?.furnaceSpeed ?? 1) * tower.furnaceRate * (hasFurnaceClone(state) ? cloneJobSpeed(state, 'furnace') : 1),
    tower,
    [K_alchemyQualityBonus]: alchemyQualityBonus,
    breakthroughSuccessBonus,
    [K_dropRateMultiplier]: dropRateMultiplier,
    activeTriggers,
    gear,
    natalSpirit,
    combatForm: resolveCombatForm(state, sets),
    techCombat,
    chief: chiefDiscipleCombat(state),
    swordDao: { ...swordEffects, poiseRate: swordEffects.poiseRate * intent.poise },
    singularities: {
      multiplier: sealMight,
      swordExecution: swordShare(state, 'execute'),
      styleSkill: 1 + .25 * activeSealRelease(state, 'talent_sovereign'),
      toxinShield: .50 * -Math.expm1(-toxinFuel / 240) * alchemySage,
      goldRain: marketTycoon * (.8 + 2.3 * state[K_spiritStones] / (state[K_spiritStones] + 36_000)),
      elders: elderCombat(state),
    },
    [K_stars]: { ...stars, burn: stars.burn * gear.starPower, shieldFraction: stars.shieldFraction * gear.starPower * dust[K_effect],
      firstStrike: 1 + (stars.firstStrike - 1) * gear.starPower },
    talentCombat: {
      redCrit: hasTalent(state, 'sword_break'),
      killStreak: hasTalent(state, 'sword_streak'),
      infiniteSword: hasTalent(state, 'sword_infinite') || hasTalent(state, 'sword_apex'),
      swordApex: hasTalent(state, 'sword_apex'),
      bodyApex: hasTalent(state, 'body_apex'),
      baneTalent,
      spiritOutputMultiplier: resonance,
      heartDemonPrimer: baneTalent ? baneHeartDemon * .8 : 0,
      openingSwordIntent: state[K_activeSchoolId] === 'qingyun' ? 1 : 0,
    },
    [K_style]: style,
    lawRules: rules,
    activeLawIds: activeLaws(state).map((law) => law.id),
    combatLayers, caveProjection,
    growthLayers: { sinkMight, leylineMight: leyline.might, vaultMight: swordVault.might, starDustMight: dust.might,
      starMight, martialTraining: gains.martial,
      caveInfusion: modifiers.find(({ id }) => id === 'cave_qi')?.[K_value] ?? 0,
      cultivation: modifiers.find(({ id }) => id === 'realm_cultivation')?.[K_value] ?? 1,
      celestialMight: modifiers.find(({ id }) => id === 'ascendant_swordDamage')?.[K_value] ?? 1 },
    bridges: {
      poisonMultiplierFromToxicity,
      laserDpsFromCaveQi,
      codexCritBonus,
    },
  };
}
