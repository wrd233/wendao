import { CRAFTABLE_PILLS, FIRE_MODES, PILL_MAP } from '../data/pills';
import { HERB_MAP } from '../data/herbs';
import type { AlchemyBatch, FireMode, GameState, PillConfig } from '../types/game';
import type { CaveEvalSummary } from './caveGrid';

export const SUPPRESSION_THRESHOLD = 74;
export const TOXICITY_CAP = 900;
const EXPERIMENT_SPIRIT_COST = 32;
type AlchemyInventory = Pick<GameState, 'herbs' | 'pills' | 'learnedRecipes' | 'discoveredCodex'>;
export interface AlchemyResult { pillId: string; count: number }

export function hasIngredients(recipe: PillConfig, herbs: Readonly<Record<string, number>>): boolean {
  return !recipe.isWaste && Object.entries(recipe.ingredients).every(([id, count]) => (herbs[id] ?? 0) >= count);
}

export function alchemyPlan(recipe: PillConfig, fire: FireMode, quality: number, cave: CaveEvalSummary): AlchemyBatch {
  const mode = FIRE_MODES[fire];
  return {
    recipeId: recipe.id,
    fireMode: fire,
    elapsedSec: 0,
    durationSec: mode.seconds,
    failChance: Math.min(.95, Math.max(.05, 1 - recipe.baseSuccessRate - Math.min(.25, quality)) +
      mode.risk + Math.min(.32, cave.wastePillToxicityBonus * .26)),
    corrupted: fire === 'demonic' || cave.wastePillToxicityBonus > 0,
  };
}

export function startAlchemyBatch(recipe: PillConfig, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary) {
  if (!hasIngredients(recipe, herbs)) return null;
  const stock = { ...herbs };
  for (const [id, count] of Object.entries(recipe.ingredients)) stock[id] -= count;
  return { batch: alchemyPlan(recipe, fire, quality, cave), herbs: stock };
}

export function isKnownRecipe(recipe: PillConfig | undefined, learned: readonly string[]): recipe is PillConfig {
  return !!recipe && !recipe.isWaste && (!recipe.hidden || learned.includes(recipe.id));
}

export function canExperiment(herbs: Readonly<Record<string, number>>, first: string, second: string): boolean {
  return Object.hasOwn(HERB_MAP, first) && Object.hasOwn(HERB_MAP, second) &&
    (herbs[first] ?? 0) >= (first === second ? 2 : 1) && (herbs[second] ?? 0) >= 1;
}

export function startExperiment(
  first: string, second: string, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary,
) {
  if (!canExperiment(herbs, first, second)) return null;
  const recipe = CRAFTABLE_PILLS.find((pill) => Object.values(pill.ingredients).reduce((sum, count) => sum + count, 0) === 2 &&
    pill.ingredients[first] === (first === second ? 2 : 1) && (first === second || pill.ingredients[second] === 1));
  const stock = { ...herbs };
  stock[first]--;
  stock[second]--;
  const plan = alchemyPlan(recipe ?? PILL_MAP.waste_pill, fire, quality, cave);
  return { batch: { ...plan, failChance: recipe ? plan.failChance : 1, experiment: true as const }, herbs: stock };
}

export function suppressionCost(batch: AlchemyBatch): number {
  return batch.experiment ? EXPERIMENT_SPIRIT_COST : PILL_MAP[batch.recipeId].spiritCostToSuppress;
}

export function suppressedAlchemyResult(batch: AlchemyBatch): AlchemyResult {
  if (batch.recipeId === 'waste_pill') return resolveAlchemyBatch(batch, () => 0);
  return { pillId: batch.recipeId, count: 2 };
}

export function creditAlchemyResult(state: AlchemyInventory, { pillId, count }: AlchemyResult) {
  const hidden = PILL_MAP[pillId].hidden;
  const learned = !!hidden && !state.learnedRecipes.includes(pillId);
  const byproduct = hidden?.byproductHerbId;
  return {
    pills: { ...state.pills, [pillId]: (state.pills[pillId] ?? 0) + count },
    herbs: byproduct ? { ...state.herbs, [byproduct]: (state.herbs[byproduct] ?? 0) + 1 } : state.herbs,
    learnedRecipes: learned ? [...state.learnedRecipes, pillId] : state.learnedRecipes,
    discoveredCodex: hidden ? [...new Set([...state.discoveredCodex, hidden.codexId,
      ...(byproduct ? [HERB_MAP[byproduct].codexId] : [])])] : state.discoveredCodex,
  };
}

export function furnaceDanger(batch: AlchemyBatch): number {
  const progress = Math.min(1, batch.elapsedSec / batch.durationSec);
  const fire = FIRE_MODES[batch.fireMode];
  const wave = .57 * Math.sin(progress * Math.PI) ** 2 + .43 * Math.sin(progress * Math.PI * 2.33) ** 2;
  return Math.min(100, (progress * .47 + wave * .76) * fire.peak + (batch.corrupted ? 9 : 0));
}

export function canSuppress(batch: AlchemyBatch | null, spirit: number): boolean {
  return !!batch && batch.elapsedSec < batch.durationSec &&
    spirit >= suppressionCost(batch) && furnaceDanger(batch) >= SUPPRESSION_THRESHOLD;
}

export function resolveAlchemyBatch(batch: AlchemyBatch, random = Math.random): AlchemyResult {
  if (random() < batch.failChance) {
    return { pillId: batch.corrupted ? 'refined_waste_pill' : 'waste_pill', count: batch.corrupted ? 2 : 1 };
  }
  return { pillId: batch.recipeId, count: random() < FIRE_MODES[batch.fireMode].extraYield ? 2 : 1 };
}

export function advanceAlchemyBatch(batch: AlchemyBatch, seconds: number, random = Math.random) {
  const elapsedSec = batch.elapsedSec + seconds;
  if (elapsedSec < batch.durationSec) {
    return { batch: { ...batch, elapsedSec }, result: null, remainingSec: 0 };
  }
  return { batch: null, result: resolveAlchemyBatch(batch, random), remainingSec: elapsedSec - batch.durationSec };
}
