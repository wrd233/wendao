import { SINK_CURVES, RETREAT_INTENTS } from '../data/balance';
import { BATTLE_PILL_CONDENSATION, PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { FAITH_CAP } from '../data/sect';
import type { GameState, RetreatIntentId } from '../types/game';
import { hyperbolic, softcap } from './mathCurves';
import { isKnownRecipe } from './alchemyEngine';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { activePracticeTrial } from './trialEngine';

export type LevelSink = keyof typeof SINK_CURVES;

export function canSetRetreatIntent(state: GameState, intent: RetreatIntentId) {
  return state.realmIndex >= RETREAT_INTENTS[intent].realm && (intent !== 'treasure' || state.bestTowerWave > 0);
}

export function sinkLevelCost(id: LevelSink, level: number) {
  const { base, growth } = SINK_CURVES[id];
  return Math.floor(base * growth ** level);
}

export function buySinkLevels(state: GameState, id: LevelSink, milestone = false) {
  const curve = SINK_CURVES[id];
  if (state.realmIndex < curve.realm) return null;
  let level = state[curve.level];
  let balance = state[curve.currency];
  const target = milestone ? 5 * (Math.floor(level / 5) + 1) : level + 1;
  while (level < target) {
    const cost = sinkLevelCost(id, level);
    if (!Number.isSafeInteger(cost) || balance < cost) break;
    balance -= cost;
    level++;
  }
  return level === state[curve.level] ? null : { [curve.level]: level, [curve.currency]: balance };
}

export function leylineBonuses(level: number) {
  const { threshold, exponent } = SINK_CURVES.leyline;
  const effective = softcap(level, threshold, exponent);
  return { qi: 1 + .75 * hyperbolic(effective, 16), might: 1 + .44 * hyperbolic(effective, 18),
    farming: level >= 5 ? 1.10 : 1, adjacency: level >= 10 ? .06 : 0,
    mutation: level >= 15 ? .03 : 0, core: level >= 20 ? .94 : .92 };
}

export function swordVaultBonuses(level: number) {
  const { threshold, exponent } = SINK_CURVES.swordVault;
  const effective = softcap(level, threshold, exponent);
  return { might: 1 + .41 * hyperbolic(effective, 18), warmth: 1 + .80 * hyperbolic(effective, 15) };
}

export function starDustBonuses(level: number) {
  const { threshold, exponent } = SINK_CURVES.starDust;
  const weight = hyperbolic(softcap(level, threshold, exponent), 15);
  return { effect: 1 + .28 * weight, might: 1 + .108 * weight };
}

export function basePillSurplus(state: GameState, id: string) {
  const pill = PILL_MAP[id];
  return pill && !pill.isWaste && !pill.battleOnly && !pill.potency
    ? Math.max(0, (state.pills[id] ?? 0) - 20) : 0;
}

export function combinePills(state: GameState, id: string, battlePillId?: string) {
  const output = battlePillId ?? id + '_fine';
  const recipe = PILL_MAP[output];
  if (state.realmIndex < 4 || activePracticeTrial(state)?.rules.forbidPills ||
      state.spirit < 15 || basePillSurplus(state, id) < 10 || !recipe) return null;
  if (battlePillId ? !alchemyFireUnlocked(state) || BATTLE_PILL_CONDENSATION[id] !== battlePillId ||
      !isKnownRecipe(recipe, state.learnedRecipes) : recipe.battleOnly) return null;
  return {
    spirit: state.spirit - 15,
    pills: { ...state.pills, [id]: state.pills[id] - 10, [output]: (state.pills[output] ?? 0) + 1 },
    combinedFinePills: battlePillId ? state.combinedFinePills :
      { ...state.combinedFinePills, [output]: (state.combinedFinePills[output] ?? 0) + 1 },
  };
}

export function refinePills(state: GameState, id: string) {
  const amount = basePillSurplus(state, id);
  if (state.realmIndex < 4 || !amount || activePracticeTrial(state)?.rules.forbidPills) return null;
  const previous = state.pillRefinedCounts[id] ?? 0;
  const delta = softcap(previous + amount, 720, .62) - softcap(previous, 720, .62);
  const perPill = 84 * REALMS[state.realmIndex].breakthroughReq.qi / REALMS[4].breakthroughReq.qi;
  return {
    pills: { ...state.pills, [id]: state.pills[id] - amount },
    pillRefinedCounts: { ...state.pillRefinedCounts, [id]: previous + amount },
    pillRefinedEssence: state.pillRefinedEssence + delta,
    bodyTemperExp: state.bodyTemperExp + perPill * delta,
    spirit: state.spirit + 1.25 * delta,
  };
}

export function tributePills(state: GameState, id: string, discipleId: number) {
  const disciple = state.sect.disciples.find((member) => member.id === discipleId);
  const amount = 10 * Math.floor(basePillSurplus(state, id) / 10);
  if (state.realmIndex < 6 || !state.sect.name || !disciple || !amount || activePracticeTrial(state)?.rules.forbidPills) return null;
  const previous = state.pillTributeCounts[discipleId] ?? 0;
  const delta = hyperbolic(previous + amount, 1200) - hyperbolic(previous, 1200);
  return {
    pills: { ...state.pills, [id]: state.pills[id] - amount },
    pillTributeCounts: { ...state.pillTributeCounts, [discipleId]: previous + amount },
    sect: { ...state.sect, faith: Math.min(FAITH_CAP, state.sect.faith + Math.floor(1440 * delta)) },
    discipleTraining: { ...state.discipleTraining, [discipleId]: (state.discipleTraining[discipleId] ?? 0) + Math.floor(4000 * delta) },
  };
}

export function insightCost(wave: number, level: number) {
  return Math.ceil((80 + wave * 18) * 1.55 ** level);
}

export function bossInsightBonuses(level: number, stacks: number) {
  const insightBreakBonus = level >= 2 ? .22 : level === 1 ? .12 : 0;
  return { breakBonus: Math.min(.94, insightBreakBonus + .18 * stacks), insightBreakBonus,
    intentStacks: stacks, warning: level >= 2 ? .08 : 0, resistance: level === 3 ? .88 : 1 };
}

export function buyBossInsight(state: GameState, target: 'tower' | 'demon', index: number) {
  if (state.realmIndex < 2) return null;
  const wave = target === 'tower' ? index : REALMS[state.realmIndex].breakthroughReq.minTowerWave;
  if (!wave || (target === 'tower' ? wave % 5 !== 0 || wave > state.bestTowerWave + 5 :
      index !== state.realmIndex + 1 || !REALMS[index] || index < 4)) return null;
  const key = target + ':' + index;
  const level = state.bossInsightLevels[key] ?? 0;
  const cost = insightCost(wave, level);
  const guardReserve = state.realmIndex === 10 ? 432 : 9 * (4 + (state.realmIndex + 1) * 3);
  if (level >= 3 || state.spirit < cost + guardReserve) return null;
  return { spirit: state.spirit - cost, bossInsightLevels: { ...state.bossInsightLevels, [key]: level + 1 } };
}
