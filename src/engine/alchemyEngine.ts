import { alchemyTrialUnlocked } from './progressionUnlocks';
import { recordDaoActivity, verifyDaoClue } from './daoLadderEngine';
import { doctrineCost } from '../data/singularities';
import { hasConstellation } from './constellationEngine';
import type { SpiritFireId } from '../data/alchemyDepth';
import { schoolRankScale } from '../data/schools';
import { CRAFTABLE_PILLS, FIRE_MODES, PILL_MAP } from '../data/pills';
import { HERB_MAP } from '../data/herbs';
import type { AlchemyBatch, FireMode, GameState, PillConfig } from '../types/game';
import { hasTalent } from './talentEngine';
import type { CaveEvalSummary } from './caveGrid';
import { hasKarmaClear } from '../data/karmaRealms';

export const SUPPRESSION_THRESHOLD = 74;
const EXPERIMENT_SPIRIT_COST = 32;
const MUTATION_HERBS = new Set(Object.values(HERB_MAP).flatMap(({ mutatesIntoId, ascendedMutationId }) =>
  [mutatesIntoId, ascendedMutationId].filter(Boolean)));
type AlchemyInventory = Pick<GameState, 'herbs' | 'pills' | 'learnedRecipes' | 'discoveredCodex'>;

export function collectSpiritFire(state: Pick<GameState, 'spiritFires' | 'discoveredSpiritFires'>, id: SpiritFireId) {
  return {
    spiritFires: state.spiritFires.includes(id) ? state.spiritFires : [...state.spiritFires, id],
    discoveredSpiritFires: state.discoveredSpiritFires.includes(id) ? state.discoveredSpiritFires : [...state.discoveredSpiritFires, id],
  };
}

export function alchemyPrivileges(state: GameState) {
  return {
    deepMaterials: (state.alchemyBrewCount >= 12 ? 1.25 : 1) * doctrineCost(state, 'alchemy_sage'),
    saveHerb: hasTalent(state, 'alchemy_herbs'),
    purifyWaste: hasTalent(state, 'alchemy_waste') || hasTalent(state, 'alchemy_apex'),
    firePower: hasConstellation(state, 'zhuque') ? 1.5 : 1,
    celestialRate: hasKarmaClear(state, 'venom_chasm') ? 2 : 1,
    protectMainHerb: state.activeSchoolId === 'baicao',
    spiritPerPill: state.activeSchoolId === 'baicao' ? 28 * schoolRankScale(state.schoolRank) : 0,
  };
}

export interface AlchemyResult { pillId: string; count: number }

export function alchemyMaterials(recipe: PillConfig, saveHerb = false, fire?: SpiritFireId, deepMaterials = 1) {
  return Object.entries(recipe.ingredients).map(([id, count], index) => {
    const reduced = fire === 'moon' ? Math.ceil(count / 2) : count;
    const cost = recipe.battleOnly || recipe.hidden ? Math.max(1, Math.round(reduced * deepMaterials)) : reduced;
    return [id, Math.max(1, cost - Number(saveHerb && index === 0))] as const;
  });
}

export function hasIngredients(recipe: PillConfig, herbs: Readonly<Record<string, number>>, saveHerb = false, fire?: SpiritFireId, deepMaterials = 1): boolean {
  return !recipe.isWaste && !recipe.basePillId && alchemyMaterials(recipe, saveHerb, fire, deepMaterials).every(([id, count]) => (herbs[id] ?? 0) >= count);
}

export function alchemyPlan(recipe: PillConfig, fire: FireMode, quality: number, cave: CaveEvalSummary, speed = 1, spiritFire?: SpiritFireId): AlchemyBatch {
  const mode = FIRE_MODES[fire];
  return {
    recipeId: recipe.id,
    fireMode: fire,
    elapsedSec: 0,
    durationSec: mode.seconds / speed,
    failChance: Math.min(.95, Math.max(.05, 1 - recipe.baseSuccessRate - Math.min(.25, quality)) +
      mode.risk + Math.min(.32, cave.wastePillToxicityBonus * .26)),
    ...(spiritFire ? { spiritFire } : {}),
    corrupted: fire === 'demonic' || cave.wastePillToxicityBonus > 0,
  };
}

const indexOfMain = (recipe: PillConfig) => Object.keys(recipe.ingredients)[0];

export function startAlchemyBatch(
  recipe: PillConfig, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary,
  speed = 1, saveHerb = false, spiritFire?: SpiritFireId, deepMaterials = 1,
) {
  if (!hasIngredients(recipe, herbs, saveHerb, spiritFire, deepMaterials)) return null;
  const stock = { ...herbs };
  for (const [id, count] of alchemyMaterials(recipe, saveHerb, spiritFire, deepMaterials)) {
    const savedSingle = indexOfMain(recipe) === id && recipe.ingredients[id] === 1 && saveHerb && spiritFire !== 'moon';
    stock[id] -= savedSingle ? 0 : count;
  }
  return { batch: alchemyPlan(recipe, fire, quality, cave, speed, spiritFire), herbs: stock };
}

export function isKnownRecipe(recipe: PillConfig | undefined, learned: readonly string[]): recipe is PillConfig {
  return !!recipe && !recipe.isWaste && !recipe.basePillId && (!recipe.hidden || learned.includes(recipe.id));
}

export function canExperiment(herbs: Readonly<Record<string, number>>, first: string, second: string, protectMainHerb = false): boolean {
  return Object.hasOwn(HERB_MAP, first) && Object.hasOwn(HERB_MAP, second) &&
    (herbs[first] ?? 0) >= (first === second && !protectMainHerb ? 2 : 1) && (herbs[second] ?? 0) >= 1;
}

export function startExperiment(
  first: string, second: string, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary, speed = 1, protectMainHerb = false, spiritFire?: SpiritFireId,
) {
  if (!canExperiment(herbs, first, second, protectMainHerb)) return null;
  const recipe = CRAFTABLE_PILLS.find((pill) => Object.values(pill.ingredients).reduce((sum, count) => sum + count, 0) === 2 &&
    pill.ingredients[first] === (first === second ? 2 : 1) && (first === second || pill.ingredients[second] === 1));
  const stock = { ...herbs };
  if (!protectMainHerb) stock[first]--;
  stock[second]--;
  const plan = alchemyPlan(recipe ?? PILL_MAP.waste_pill, fire, quality, cave, speed, recipe ? spiritFire : undefined);
  return { batch: { ...plan, failChance: recipe ? plan.failChance : 1, experiment: true as const }, herbs: stock };
}

export function suppressionCost(batch: AlchemyBatch): number {
  return batch.experiment ? EXPERIMENT_SPIRIT_COST : PILL_MAP[batch.recipeId].spiritCostToSuppress;
}

export function suppressedAlchemyResult(batch: AlchemyBatch, bonusPills = 0, extraWastePills = 0,
  random = Math.random, firePower = 1, celestialRate = 1, manual = false): AlchemyResult {
  if (batch.recipeId === 'waste_pill') return resolveAlchemyBatch(batch, () => 0, 0, { extraWastePills });
  return rollCelestial(batch, random, firePower * celestialRate) ?? (manual && (batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD)
    ? { pillId: `${batch.recipeId}_fine`, count: 2 + bonusPills } : gradedResult(batch, 2 + bonusPills));
}

export function purifyAlchemyResult(result: AlchemyResult, enabled = false): AlchemyResult {
  if (!enabled || !PILL_MAP[result.pillId].isWaste) return result;
  return { pillId: result.pillId.endsWith('_nether') ? result.pillId : 'refined_waste_pill', count: result.count + 1 };
}

export function creditAlchemyResult(state: AlchemyInventory, { pillId, count }: AlchemyResult) {
  const recipeId = PILL_MAP[pillId].basePillId ?? pillId;
  const hidden = PILL_MAP[recipeId].hidden;
  const learned = !!hidden && !state.learnedRecipes.includes(recipeId);
  const byproduct = hidden?.byproductHerbId;
  return {
    pills: { ...state.pills, [pillId]: (state.pills[pillId] ?? 0) + count },
    herbs: byproduct ? { ...state.herbs, [byproduct]: (state.herbs[byproduct] ?? 0) + 1 } : state.herbs,
    learnedRecipes: learned ? [...state.learnedRecipes, recipeId] : state.learnedRecipes,
    discoveredCodex: hidden ? [...new Set([...state.discoveredCodex, hidden.codexId,
      ...(byproduct ? [HERB_MAP[byproduct].codexId] : [])])] : state.discoveredCodex,
  };
}

export const successfulBrews = (results: readonly AlchemyResult[]) =>
  results.filter(({ pillId }) => !PILL_MAP[pillId].isWaste).length;

export function furnaceDanger(batch: AlchemyBatch): number {
  const progress = Math.min(1, batch.elapsedSec / batch.durationSec);
  const fire = FIRE_MODES[batch.fireMode];
  const wave = .57 * Math.sin(progress * Math.PI) ** 2 + .43 * Math.sin(progress * Math.PI * 2.33) ** 2;
  const heat = (progress * .47 + wave * .76) * fire.peak + (batch.corrupted ? 9 : 0);
  return Math.min(100, heat);
}

function advancedIngredients(batch: AlchemyBatch, ingredients: readonly string[]) {
  const recipe = PILL_MAP[batch.recipeId];
  return !!(recipe.hidden || recipe.battleOnly || ingredients.some((id) => MUTATION_HERBS.has(id) || HERB_MAP[id].rarity === 'epic' || HERB_MAP[id].rarity === 'mythic'));
}

export function mutationTrialBatch(state: GameState, batch: AlchemyBatch, ingredients: readonly string[]): AlchemyBatch {
  if (PILL_MAP[batch.recipeId].isWaste || !alchemyTrialUnlocked(state) || state.daoEvidence.potionTrials ||
    !advancedIngredients(batch, ingredients)) return batch;
  const relief = Math.min(.17, (state.daoEvidence.failedPotionTrials ?? 0) * .035);
  return { ...batch, durationSec: Math.max(4, batch.durationSec),
    mutationTrial: { opens: .51 - relief, closes: .68 + relief } };
}

export function stabilizeFirstFire(batch: AlchemyBatch, promised: boolean) {
  return promised && batch.spiritFire && !batch.mutationTrial ? { ...batch, failChance: 0 } : batch;
}

export function inFurnaceWindow(batch: AlchemyBatch, heatRelief = 0) {
  const progress = batch.elapsedSec / batch.durationSec;
  return batch.mutationTrial
    ? progress >= batch.mutationTrial.opens && progress <= batch.mutationTrial.closes
    : furnaceDanger(batch) >= SUPPRESSION_THRESHOLD - heatRelief;
}

export function canSuppress(batch: AlchemyBatch | null, spirit: number, heatRelief = 0): boolean {
  return !!batch && batch.elapsedSec < batch.durationSec && spirit >= suppressionCost(batch) && inFurnaceWindow(batch, heatRelief);
}

export function recordAlchemyProof(state: GameState, results: readonly { pillId: string; experiment?: true; missedTrial?: boolean; manualGold?: boolean; fireProof?: boolean }[]) {
  let next = state;
  for (const result of results) {
    const { pillId, experiment, missedTrial, manualGold, fireProof } = result;
    const pill = PILL_MAP[pillId];
    const recipeId = pill.basePillId ?? pillId;
    const e = next.daoEvidence;
    if (missedTrial) {
      const clue = next.daoClues.some(({ dao, source }) => dao === 'alchemy_sage' && source === 'alchemy') ? next.daoClues
        : [...next.daoClues, { dao: 'alchemy_sage', source: 'alchemy', verified: false } as const];
      next = { ...next, daoClues: clue, daoEvidence: { ...e, failedPotionTrials: (e.failedPotionTrials ?? 0) + 1 } };
    }
    if (experiment && PILL_MAP[recipeId].hidden) {
      next = { ...next, daoEvidence: { ...next.daoEvidence, experimentalRecipes: [...new Set([...(e.experimentalRecipes ?? []), recipeId])] } };
      const clue = next.daoClues.find(({ dao, verified, source, recipeId: target }) => dao === 'alchemy_sage' && !verified && source !== 'alchemy' && (!target || target === recipeId));
      if (clue) next = { ...next, ...verifyDaoClue(next, clue.dao, clue.source) };
    }
    if (manualGold && pill.basePillId && !pill.isWaste) {
      next = { ...next, ...verifyDaoClue(next, 'market_tycoon', 'alchemy'), daoEvidence: {
        ...next.daoEvidence, manualBrews: Math.min(1, (e.manualBrews ?? 0) + 1),
        ...(fireProof ? { fireBrews: Math.min(3, (e.fireBrews ?? 0) + 1) } : {}),
      } };
    }
  }
  return { daoEvidence: next.daoEvidence, daoClues: next.daoClues };
}

export function manualAlchemyProof(state: GameState, batch: AlchemyBatch, result: AlchemyResult) {
  const manualGold = !!batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD;
  const fireProof = !!batch.spiritFire && advancedIngredients(batch, Object.keys(PILL_MAP[batch.recipeId].ingredients));
  return recordAlchemyProof(state, [{ ...result, manualGold, fireProof, experiment: batch.experiment }]);
}

export function alchemyTravelClues(state: GameState, harvests: number, trips: number, random = Math.random) {
  let next = state;
  for (let i = 0; i < Math.min(harvests, 4); i++) next = { ...next, ...recordDaoActivity(next, 'alchemy_sage', [{ source: 'cave' }], random) };
  for (let i = 0; i < Math.min(trips, 4); i++) next = { ...next, ...recordDaoActivity(next, 'alchemy_sage', [{ source: 'clones' }], random) };
  return { daoClues: next.daoClues, daoPity: next.daoPity };
}

type FormationYield = Partial<Pick<CaveEvalSummary, 'doublePillChance' | 'extraWastePills'>>;

function rollCelestial(batch: AlchemyBatch, random: () => number, rate: number): AlchemyResult | null {
  return batch.spiritFire === 'chaos' && random() < .25 * rate ? { pillId: `${batch.recipeId}_celestial`, count: 2 } : null;
}

function gradedResult(batch: AlchemyBatch, count: number): AlchemyResult {
  return { pillId: batch.spiritFire === 'lotus' ? `${batch.recipeId}_fine` : batch.recipeId, count };
}

export function fireSpiritRefund(batch: AlchemyBatch, result: AlchemyResult, firePower = 1) {
  return batch.spiritFire === 'lotus' && result.pillId.endsWith('_fine') ? 22 * result.count * firePower : 0;
}

export function resolveAlchemyBatch(
  batch: AlchemyBatch, random = Math.random, bonusPills = 0, { doublePillChance = 0, extraWastePills = 0 }: FormationYield = {},
  firePower = 1, celestialRate = 1,
): AlchemyResult {
  const celestial = rollCelestial(batch, random, firePower * celestialRate);
  if (celestial) return celestial;
  if (random() < batch.failChance) {
    const count = (batch.corrupted ? 2 : 1) + extraWastePills;
    if (batch.spiritFire === 'nether') return { pillId: 'refined_waste_pill_nether', count: Math.round(count * 2 * firePower) };
    return { pillId: batch.corrupted ? 'refined_waste_pill' : 'waste_pill', count };
  }
  const count = random() < FIRE_MODES[batch.fireMode].extraYield + doublePillChance + (batch.spiritFire === 'thunder' ? .35 * firePower : 0) ? 2 : 1;
  return gradedResult(batch, count + (batch.experiment ? bonusPills : 0));
}

export function advanceAlchemyBatch(
  batch: AlchemyBatch, seconds: number, random = Math.random, bonusPills = 0, formation?: FormationYield, firePower = 1, celestialRate = 1,
) {
  const elapsedSec = batch.elapsedSec + seconds;
  if (elapsedSec < batch.durationSec) {
    return { batch: { ...batch, elapsedSec }, result: null, remainingSec: 0 };
  }
  return {
    batch: null, result: batch.mutationTrial ? { pillId: 'refined_waste_pill', count: 1 }
      : resolveAlchemyBatch(batch, random, bonusPills, formation, firePower, celestialRate),
    remainingSec: elapsedSec - batch.durationSec,
  };
}

type FurnaceState = AlchemyInventory & Pick<GameState, 'alchemy' | 'spirit'>;

export interface FurnaceConditions {
  enabled: boolean;
  autoGuard: boolean;
  seconds: number;
  spiritRate: number;
  heatRelief?: number;
  quality: number;
  cave: CaveEvalSummary;
  speed?: number;
  spiritFire?: SpiritFireId;
  bonusPills?: number;
  privileges?: ReturnType<typeof alchemyPrivileges>;
  stableFirstFire?: boolean;
}

interface FurnaceOutput extends AlchemyResult {
  suppression: boolean;
  discovery: boolean;
  experiment?: true;
  missedTrial?: true;
}

function nextGuardTime(batch: AlchemyBatch, seconds: number, spirit: number, rate: number, heatRelief: number): number | null {
  const cost = suppressionCost(batch);
  if (spirit < cost && rate <= 0) return null;
  const first = spirit >= cost ? 0 : (cost - spirit) / rate;
  const end = Math.min(seconds, batch.durationSec - batch.elapsedSec);
  // Sample the real danger curve inside this interval, including when an offline step crosses the window.
  for (let time = first; time <= end && batch.elapsedSec + time < batch.durationSec; time = Math.min(end, time + .02)) {
    if (canSuppress({ ...batch, elapsedSec: batch.elapsedSec + time }, cost, heatRelief)) return time;
    if (time === end) break;
  }
  return null;
}

export function advanceFurnace(state: FurnaceState, conditions: FurnaceConditions, random = Math.random) {
  const { enabled, autoGuard, spiritRate, heatRelief = 0, quality, cave, speed, bonusPills, privileges } = conditions;
  let seconds = conditions.seconds;
  let next = state;
  let spirit = state.spirit;
  const produced: FurnaceOutput[] = [];
  let usedStableFire = false;

  for (let completed = 0; enabled && seconds > 0 && completed < 160; completed++) {
    const current = next.alchemy;
    let batch = current.batch;
    if (!batch && current.autoCraft) {
      const recipe = PILL_MAP[current.selectedRecipeId];
      const started = isKnownRecipe(recipe, next.learnedRecipes)
        ? startAlchemyBatch(recipe, current.fireMode, next.herbs, quality, cave, speed, privileges?.saveHerb, conditions.spiritFire, privileges?.deepMaterials) : null;
      if (started) {
        batch = stabilizeFirstFire(started.batch, !!conditions.stableFirstFire && !usedStableFire);
        if (batch !== started.batch) usedStableFire = true;
        next = { ...next, herbs: started.herbs };
      }
    }
    if (!batch) break;

    const guardAt = autoGuard && !batch.mutationTrial ? nextGuardTime(batch, seconds, spirit, spiritRate, heatRelief) : null;
    const advanced = guardAt === null
      ? advanceAlchemyBatch(batch, seconds, random, bonusPills, cave, privileges?.firePower, privileges?.celestialRate)
      : { batch: null, result: suppressedAlchemyResult(batch, bonusPills, cave.extraWastePills, random, privileges?.firePower, privileges?.celestialRate),
        remainingSec: seconds - guardAt };
    spirit = guardAt === null
      ? spirit + (seconds - advanced.remainingSec) * spiritRate
      : Math.max(0, spirit + guardAt * spiritRate - suppressionCost(batch));
    next = { ...next, alchemy: { ...next.alchemy, batch: advanced.batch } };
    if (advanced.result) {
      const result = purifyAlchemyResult(advanced.result, privileges?.purifyWaste);
      const credited = creditAlchemyResult(next, result);
      if (!PILL_MAP[result.pillId].isWaste) spirit += (privileges?.spiritPerPill ?? 0) * result.count + fireSpiritRefund(batch, result, privileges?.firePower);
      produced.push({ ...result, ...(batch.experiment && { experiment: true }), ...(batch.mutationTrial && { missedTrial: true }), suppression: guardAt !== null, discovery: next.learnedRecipes !== credited.learnedRecipes });
      next = { ...next, ...credited };
    }
    seconds = advanced.remainingSec;
  }
  return { state: { ...next, spirit: spirit + seconds * spiritRate }, produced, usedStableFire };
}
