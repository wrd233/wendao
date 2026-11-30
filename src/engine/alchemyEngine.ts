import { FIRE_MODES, PILL_MAP } from '../data/pills';
import type { AlchemyBatch, FireMode, PillConfig } from '../types/game';
import type { CaveEvalSummary } from './caveGrid';

export const SUPPRESSION_THRESHOLD = 74;
export const TOXICITY_CAP = 900;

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

export function furnaceDanger(batch: AlchemyBatch): number {
  const progress = Math.min(1, batch.elapsedSec / batch.durationSec);
  const fire = FIRE_MODES[batch.fireMode];
  const wave = .57 * Math.sin(progress * Math.PI) ** 2 + .43 * Math.sin(progress * Math.PI * 2.33) ** 2;
  return Math.min(100, (progress * .47 + wave * .76) * fire.peak + (batch.corrupted ? 9 : 0));
}

export function canSuppress(batch: AlchemyBatch | null, spirit: number): boolean {
  return !!batch && batch.elapsedSec < batch.durationSec &&
    spirit >= PILL_MAP[batch.recipeId].spiritCostToSuppress && furnaceDanger(batch) >= SUPPRESSION_THRESHOLD;
}

export function resolveAlchemyBatch(batch: AlchemyBatch, random = Math.random): { pillId: string; count: number } {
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
