import { activeSealRelease } from './daoLadderEngine';
import { swordCombat, swordShare } from './swordDaoEngine';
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
import { effectiveRelics, gearCombat } from './gearSetEngine';
import { constellationCombat, hasConstellation, hasStarCore } from './constellationEngine';
import { combatStyle } from './combat/styleEffects';
import { realmMartialTraining } from '../data/heartDemon';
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

const boundedIncrease = (value: number, limit: number) => value <= 0 ? value : limit * hyperbolic(value, limit);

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
  const attack = stat === 'swordDamage' || stat === 'caveLaserDps';
  const additiveFactor = Math.max(.1, 1 + (attack ? boundedIncrease(additive, 1.1) : softcap(additive, 1.65, .55)));
  if (stat === 'swordDamage') flat = BASE_STATS.swordDamage + boundedIncrease(flat - BASE_STATS.swordDamage, 24);
  if (stat === 'caveLaserDps') flat = boundedIncrease(flat, 28);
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
  const { attributes, modifiers, activeTriggers, hasPoisonBridge, hasCaveLaserBridge, rules, tower,
    baneToxicity, baneHeartDemon, sect, sectMore, codexCritBonus, destiny, gearSets: sets } = computeAttributeBasis(state, caveEval);
  const baseStyle = combatStyle(state);
  const style = hasGreaterMeridianRoute(state, 'thunder') ? { ...baseStyle, rageRate: baseStyle.rageRate * 1.25 } : baseStyle;
  const active = new Set(caveEval.formations.map(({ id }) => id));
  const caveWorld = activeSealRelease(state, 'cave_world');
  const alchemySage = activeSealRelease(state, 'alchemy_sage');
  const gearSoul = singularityActive(state, 'gear_soul');
  const meridianInnate = activeSealRelease(state, 'meridian_innate');
  const marketTycoon = activeSealRelease(state, 'market_tycoon');
  const sealMight = singularityMultiplier(state);
  const seaMight = caveWorld ? 1 + .30 * hyperbolic(caveEval.totalQiPerSec, 330) * caveWorld : 1;
  const leyline = leylineBonuses(state.leylineLevel);
  const swordVault = swordVaultBonuses(state.swordVaultLevel);
  const dust = starDustBonuses(state.starDustLevel);
  const sinkMight = leyline.might * swordVault.might * dust.might;
  const wornRelics = effectiveRelics(state);
  const swordArchetypes = gearSoul ? new Set(wornRelics.map((id) => RELIC_MAP[id].archetype)) : null;
  const idleRelics = swordArchetypes ? [...new Set(state.ownedRelics)].filter((id) =>
    !wornRelics.includes(id) && (state.legacyV20Privileges?.fullSeals.includes('gear_soul') ||
      !state.phantomRelicIds.includes(id) && !state.starterReplicaIds.includes(id)) &&
    swordArchetypes.has(RELIC_MAP[id].archetype)).length : 0;
  const waterWood = active.has('water_wood') ? CAVE_FORMATIONS.water_wood : null;
  const swordArray = active.has('yin_yang_swords') ? CAVE_FORMATIONS.yin_yang_swords : null;
  const baneArray = active.has('reverse_bane') ? CAVE_FORMATIONS.reverse_bane : null;
  const { qiPower, physique, swordDao, spiritSense, fortune, karmaBane } = attributes;
  const star = (id: Parameters<typeof hasConstellation>[1]) => hasConstellation(state, id);
  const gear = gearCombat(state, sets);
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
    (hasTwo('tianji') ? .4 * state.spiritStones / (state.spiritStones + 12000) + .3 * state.discoveredCodex.length / (state.discoveredCodex.length + 50) : 0) +
    (hasStarCore(state, 'set_core') ? .15 * activatedBonuses : 0);
  const starMight = 1 + boundedIncrease(tianfu - 1, .55);
  const swordEffects = swordCombat(state, sets);
  const damageMore = starMight * sealMight * sinkMight * swordEffects.layer;
  const dual = hasStarCore(state, 'dual_core');
  const qiPerSec = computeStat('qiPerSec', modifiers) * qiPower.effects.qiRateMultiplier * (star('gouchen') ? 1.25 : 1);

  // 跨系统桥接
  const baneTalent = hasTalent(state, 'alchemy_bane');
  const toxinFuel = baneToxicity + (baneTalent ? .8 * baneHeartDemon : 0);
  const poisonMultiplierFromToxicity = alchemySage ? 1 + 1.4 * hyperbolic(toxinFuel, 210) * alchemySage :
    hasPoisonBridge ? 1 + (baneTalent ? 1.4 : 1) * hyperbolic(toxinFuel, 165) : 1;

  let laserDpsFromCaveQi = 0;
  if ((caveWorld || hasCaveLaserBridge || hasTalent(state, 'cave_battle') || hasTalent(state, 'cave_apex')) && caveEval.totalQiPerSec > 0) {
    const conversion = caveWorld ? 5 * caveWorld : hasTalent(state, 'cave_battle') ? 3 : hasTalent(state, 'cave_body') ? 1.65 + caveEval.formations.length * .30 :
      state.equippedTechniques.includes('tech_earth_manual') && state.equippedTechniques.includes('tech_five_elements_cannon') ? 1.55 : .85;
    laserDpsFromCaveQi = 15 * conversion * hyperbolic(caveEval.totalQiPerSec, 200);
  }

  const spiritPerSec = computeStat('spiritPerSec', modifiers) * OFFLINE_ECONOMY.spiritRate[state.realmIndex] / BASE_STATS.spiritPerSec *
    (1 + .23 * hyperbolic(active.size, 2));
  const spiritMax = computeStat('spiritMax', modifiers);
  // 升星带来的小数剑数转入攻速，使整柄飞剑之间仍有成长。
  const effectiveSwordCount = 1 + boundedIncrease(computeStat('swordCount', modifiers) - 1, 4.2);
  const swordCount = style.heavySword ? 1 : Math.max(1, Math.floor(effectiveSwordCount / (star('qisha') ? 2 : 1)));
  const swordAttackSpeed = (1.1 + boundedIncrease(computeStat('swordAttackSpeed', modifiers) - 1.1, .85)) * swordDao.effects.attackSpeedMultiplier *
    (style.heavySword ? 1 : Math.max(1, effectiveSwordCount / (star('qisha') ? 2 : 1)) / swordCount) * (star('qisha') ? 1.85 : 1);
  const fortuneConversion = (hasTalent(state, 'fortune_embodied') || hasTalent(state, 'fortune_weapon')) ? fortunePotential(fortune.value) : 0;
  const rawCrit = computeStat('critChance', modifiers) + spiritSense.effects.critChanceBonus + (swordArray?.critChanceBonus ?? 0) + .18 * fortuneConversion;
  const critChance = Math.min(.95, rawCrit);
  const stars = constellationCombat(state, Math.max(0, rawCrit - .95), active.size);
  const critMultiplier = 1.75 + boundedIncrease(computeStat('critMultiplier', modifiers) - 1.75 + spiritSense.effects.critMultiplierBonus + .95 * fortuneConversion, 1.45);
  const herbGrowthSpeed = leyline.farming * computeStat('herbGrowthSpeed', modifiers) * (waterWood?.herbGrowthMultiplier ?? 1) * (star('qinglong') ? 1.50 : 1) *
    (hasStarCore(state, 'dawn_core') ? 1 + .25 * spiritMax / (spiritMax + 500) : 1);
  const alchemyQualityBonus = computeStat('alchemyQualityBonus', modifiers);
  const breakthroughSuccessBonus = computeStat('breakthroughSuccessBonus', modifiers);
  const dropRateMultiplier = computeStat('dropRateMultiplier', modifiers) * fortune.effects.dropRateMultiplier * (star('tanlang') ? 2 : 1) * (1 + 1.4 * marketTycoon);

  const resonance = spiritResonance(state);
  const temper = Math.sqrt(state.bodyTemperExp / BODY_TEMPER_SCALE);
  // 淬体直接增强飞剑和星轨，共用有上限的独立乘区。
  const temperedMight = 1 + .65 * temper / (3 + temper);
  if (hasTalent(state, 'body_blood')) modifiers.push({
    id: 'body_blood', source: '气血如洪', stat: 'swordDamage', bucket: 'flat', value: physique.value * .12,
  });
  if (dual) modifiers.push({ id: 'dual_core', source: '双轨星核', stat: 'swordDamage', bucket: 'flat', value: .06 * spiritMax });
  // Poison, thunder and ultimates inherit the sword layer in live combat.
  // Their relative coefficients must not apply the full seal multiplier a second time.
  const natalResonance = 1 + .08 * natalIdleResonanceCount(state);
  const techCombat = activeTechniqueCombat(state);
  const natalSpirit = natalSpiritCombat(state);
  const relativeLayer = (stat: 'poisonDamageMultiplier' | 'thunderDamageMultiplier', bridge: number) => {
    const layer = statLayers(stat, modifiers, 0, bridge);
    return { ...layer, result: 1 + boundedIncrease(layer.result - 1, 1.35) };
  };
  const combatLayers = {
    sword: statLayers('swordDamage', modifiers, 0, swordDao.effects.swordDamageMultiplier * (resonance + temperedMight - 1) *
      damageMore * (1 + .24 * hyperbolic(idleRelics, 4) * swordShare(state, 'idle')) * natalResonance),
    poison: relativeLayer('poisonDamageMultiplier', poisonMultiplierFromToxicity *
      (1 + boundedIncrease(karmaBane.effects.poisonMultiplier - 1, .55)) * (baneArray?.poisonMultiplier ?? 1)),
    laser: statLayers('caveLaserDps', modifiers, laserDpsFromCaveQi, qiPower.effects.laserMultiplier *
      (resonance + temperedMight - 1) * damageMore * seaMight),
    thunder: relativeLayer('thunderDamageMultiplier', 1 + boundedIncrease(karmaBane.effects.thunderMultiplier - 1 + caveEval.thunderDamageBonus, .65)),
    sect: { flat: sect.flat, additive: 1, more: sectMore, bridgeFlat: 0, bridgeMore: sect.bridge,
      compression: sect.compression, result: 15 * hyperbolic(sect.damage, 330) * realmMartialTraining(state.realmIndex) * damageMore },
  };

  return {
    attributes,
    playerHealthMultiplier: physique.effects.healthMultiplier * (1 + style.jadeBody) * (style.frenzy ? .7 : 1) * (dual ? 1 + .4 * state.qi / (state.qi + 2500) : 1) * (meridianInnate ? 1 + 2.8 * meridianInnate : hasGreaterMeridianRoute(state, 'body') ? 1.23 : 1) * techCombat.hpMult,
    playerDamageReduction: Math.min(.65, physique.effects.damageReduction + style.guard + (hasGreaterMeridianRoute(state, 'body') ? .08 : 0) + techCombat.damageReduction),
    suppressionHeatRelief: spiritSense.effects.suppressionHeatRelief,
    farmMutationBonus: leyline.mutation + mutationBonus(state) + (waterWood?.farmMutationBonus ?? 0) + (rules.mutationChance ?? 0) + tower.mutChance + fortune.effects.mutationChanceBonus +
      .08 * Number(hasTalent(state, 'alchemy_herbs')) + .24 * Number(hasTalent(state, 'cave_garden')) + .16 * Number(state.activeSchoolId === 'baicao') * schoolRankScale(state.schoolRank) +
      .03 * Number(state.earnedSchoolSeals.includes('baicao')) * legacyUnsealScale(state.realmIndex),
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
    ultimateDamageMultiplier: 1 + boundedIncrease(computeStat('ultimateDamageMultiplier', modifiers) * karmaBane.effects.ultimateMultiplier - 1 + .30 * Number(star('ziwei')), 1.35),
    swordTrueFraction: Math.min(.6, computeStat('swordTrueFraction', modifiers) + (star('qisha') ? .30 : 0) + (dual ? .10 : 0) +
      (hasStarCore(state, 'eclipse_core') ? .06 * Math.min(4, computeStat('ultimateDamageMultiplier', modifiers)) : 0)),
    herbGrowthSpeed,
    furnaceSpeed: (destiny?.bonuses?.furnaceSpeed ?? 1) * tower.furnaceRate * (hasFurnaceClone(state) ? cloneJobSpeed(state, 'furnace') : 1),
    tower,
    alchemyQualityBonus,
    breakthroughSuccessBonus,
    dropRateMultiplier,
    activeTriggers,
    gear,
    natalSpirit,
    combatForm: resolveCombatForm(state, sets),
    techCombat,
    chief: chiefDiscipleCombat(state),
    swordDao: swordEffects,
    singularities: {
      multiplier: sealMight,
      swordExecution: swordShare(state, 'execute'),
      styleSkill: 1 + .25 * activeSealRelease(state, 'talent_sovereign'),
      toxinShield: .50 * -Math.expm1(-toxinFuel / 240) * alchemySage,
      goldRain: marketTycoon * (.8 + 2.3 * state.spiritStones / (state.spiritStones + 36_000)),
      elders: elderCombat(state),
    },
    stars: { ...stars, burn: stars.burn * gear.starPower, shieldFraction: stars.shieldFraction * gear.starPower * dust.effect,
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
      openingSwordIntent: state.activeSchoolId === 'qingyun' ? 1 : 0,
    },
    style,
    lawRules: rules,
    activeLawIds: activeLaws(state).map((law) => law.id),
    combatLayers,
    growthLayers: { sinkMight, leylineMight: leyline.might, vaultMight: swordVault.might, starDustMight: dust.might,
      starMight, martialTraining: realmMartialTraining(state.realmIndex) * (1 + .08 * state.realmSubStage),
      caveInfusion: modifiers.find(({ id }) => id === 'cave_qi')?.value ?? 0,
      cultivation: modifiers.find(({ id }) => id === 'realm_cultivation')?.value ?? 1,
      celestialMight: modifiers.find(({ id }) => id === 'ascendant_swordDamage')?.value ?? 1 },
    bridges: {
      poisonMultiplierFromToxicity,
      laserDpsFromCaveQi,
      codexCritBonus,
    },
  };
}
