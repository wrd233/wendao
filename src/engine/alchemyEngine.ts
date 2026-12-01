import { schoolRankScale } from '../data/schools';
import { CRAFTABLE_PILLS, FIRE_MODES, PILL_MAP } from '../data/pills';
import { HERB_MAP } from '../data/herbs';
import type { AlchemyBatch, FireMode, FurnaceWarmup, GameState, PillConfig } from '../types/game';
import { hasTalent } from './talentEngine';
import type { CaveEvalSummary } from './caveGrid';

export const SUPPRESSION_THRESHOLD = 74;
const EXPERIMENT_SPIRIT_COST = 32;
type AlchemyInventory = Pick<GameState, 'herbs' | 'pills' | 'learnedRecipes' | 'discoveredCodex'>;
export function alchemyPrivileges(state: GameState) {
  return {
    saveHerb: hasTalent(state, 'alchemy_herbs'),
    purifyWaste: hasTalent(state, 'alchemy_waste'),
    protectMainHerb: state.activeSchoolId === 'baicao',
    spiritPerPill: state.activeSchoolId === 'baicao' ? 28 * schoolRankScale(state.schoolRank) : 0,
  };
}

export interface AlchemyResult { pillId: string; count: number }

export function hasIngredients(recipe: PillConfig, herbs: Readonly<Record<string, number>>, saveHerb = false): boolean {
  return !recipe.isWaste && Object.entries(recipe.ingredients).every(([id, count], index) =>
    (herbs[id] ?? 0) >= Math.max(1, count - Number(saveHerb && index === 0)));
}

export function alchemyPlan(recipe: PillConfig, fire: FireMode, quality: number, cave: CaveEvalSummary, speed = 1): AlchemyBatch {
  const mode = FIRE_MODES[fire];
  return {
    recipeId: recipe.id,
    fireMode: fire,
    elapsedSec: 0,
    durationSec: mode.seconds / speed,
    failChance: Math.min(.95, Math.max(.05, 1 - recipe.baseSuccessRate - Math.min(.25, quality)) +
      mode.risk + Math.min(.32, cave.wastePillToxicityBonus * .26)),
    corrupted: fire === 'demonic' || cave.wastePillToxicityBonus > 0,
  };
}

export function startAlchemyBatch(
  recipe: PillConfig, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary,
  speed = 1, savedWarmup?: FurnaceWarmup, saveHerb = false,
) {
  if (!hasIngredients(recipe, herbs, saveHerb)) return null;
  const stock = { ...herbs };
  const [main, ...others] = Object.entries(recipe.ingredients);
  stock[main[0]] -= main[1] - Number(saveHerb);
  for (const [id, count] of others) stock[id] -= count;
  const plan = alchemyPlan(recipe, fire, quality, cave, speed);
  const warmup = savedWarmup?.recipeId === recipe.id ? savedWarmup : undefined;
  const batch = warmup
    ? { ...plan, elapsedSec: plan.durationSec * warmup.progress / 100, heatFloor: warmup.instability }
    : plan;
  return { batch, herbs: stock, legacyWarmup: warmup ? undefined : savedWarmup };
}

export function isKnownRecipe(recipe: PillConfig | undefined, learned: readonly string[]): recipe is PillConfig {
  return !!recipe && !recipe.isWaste && (!recipe.hidden || learned.includes(recipe.id));
}

export function canExperiment(herbs: Readonly<Record<string, number>>, first: string, second: string, protectMainHerb = false): boolean {
  return Object.hasOwn(HERB_MAP, first) && Object.hasOwn(HERB_MAP, second) &&
    (herbs[first] ?? 0) >= (first === second && !protectMainHerb ? 2 : 1) && (herbs[second] ?? 0) >= 1;
}

export function startExperiment(
  first: string, second: string, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary, speed = 1, protectMainHerb = false,
) {
  if (!canExperiment(herbs, first, second, protectMainHerb)) return null;
  const recipe = CRAFTABLE_PILLS.find((pill) => Object.values(pill.ingredients).reduce((sum, count) => sum + count, 0) === 2 &&
    pill.ingredients[first] === (first === second ? 2 : 1) && (first === second || pill.ingredients[second] === 1));
  const stock = { ...herbs };
  if (!protectMainHerb) stock[first]--;
  stock[second]--;
  const plan = alchemyPlan(recipe ?? PILL_MAP.waste_pill, fire, quality, cave, speed);
  return { batch: { ...plan, failChance: recipe ? plan.failChance : 1, experiment: true as const }, herbs: stock };
}

export function suppressionCost(batch: AlchemyBatch): number {
  return batch.experiment ? EXPERIMENT_SPIRIT_COST : PILL_MAP[batch.recipeId].spiritCostToSuppress;
}

export function suppressedAlchemyResult(batch: AlchemyBatch, bonusPills = 0, extraWastePills = 0): AlchemyResult {
  if (batch.recipeId === 'waste_pill') return resolveAlchemyBatch(batch, () => 0, 0, { extraWastePills });
  return { pillId: batch.recipeId, count: 2 + bonusPills };
}

export function purifyAlchemyResult(result: AlchemyResult, enabled = false): AlchemyResult {
  if (!enabled || !PILL_MAP[result.pillId].isWaste) return result;
  return { pillId: 'refined_waste_pill', count: result.count + 1 };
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
  const heat = (progress * .47 + wave * .76) * fire.peak + (batch.corrupted ? 9 : 0);
  return Math.min(100, Math.max(heat, batch.heatFloor ?? 0));
}

export function canSuppress(batch: AlchemyBatch | null, spirit: number, heatRelief = 0): boolean {
  return !!batch && batch.elapsedSec < batch.durationSec &&
    spirit >= suppressionCost(batch) && furnaceDanger(batch) >= SUPPRESSION_THRESHOLD - heatRelief;
}

type FormationYield = Partial<Pick<CaveEvalSummary, 'doublePillChance' | 'extraWastePills'>>;

export function resolveAlchemyBatch(
  batch: AlchemyBatch, random = Math.random, bonusPills = 0, { doublePillChance = 0, extraWastePills = 0 }: FormationYield = {},
): AlchemyResult {
  if (random() < batch.failChance) {
    return { pillId: batch.corrupted ? 'refined_waste_pill' : 'waste_pill', count: (batch.corrupted ? 2 : 1) + extraWastePills };
  }
  const count = random() < FIRE_MODES[batch.fireMode].extraYield + doublePillChance ? 2 : 1;
  return { pillId: batch.recipeId, count: count + (batch.experiment ? bonusPills : 0) };
}

export function advanceAlchemyBatch(
  batch: AlchemyBatch, seconds: number, random = Math.random, bonusPills = 0, formation?: FormationYield,
) {
  const elapsedSec = batch.elapsedSec + seconds;
  if (elapsedSec < batch.durationSec) {
    return { batch: { ...batch, elapsedSec }, result: null, remainingSec: 0 };
  }
  return {
    batch: null, result: resolveAlchemyBatch(batch, random, bonusPills, formation),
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
  bonusPills?: number;
  privileges?: ReturnType<typeof alchemyPrivileges>;
}

interface FurnaceOutput extends AlchemyResult {
  suppression: boolean;
  discovery: boolean;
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

  for (let completed = 0; enabled && seconds > 0 && completed < 160; completed++) {
    const current = next.alchemy;
    let batch = current.batch;
    if (!batch && current.autoCraft) {
      const recipe = PILL_MAP[current.selectedRecipeId];
      const started = isKnownRecipe(recipe, next.learnedRecipes)
        ? startAlchemyBatch(recipe, current.fireMode, next.herbs, quality, cave, speed, current.legacyWarmup, privileges?.saveHerb) : null;
      if (started) {
        batch = started.batch;
        next = { ...next, herbs: started.herbs, alchemy: { ...current, legacyWarmup: started.legacyWarmup } };
      }
    }
    if (!batch) break;

    const guardAt = autoGuard ? nextGuardTime(batch, seconds, spirit, spiritRate, heatRelief) : null;
    const advanced = guardAt === null ? advanceAlchemyBatch(batch, seconds, random, bonusPills, cave) : {
      batch: null, result: suppressedAlchemyResult(batch, bonusPills, cave.extraWastePills), remainingSec: seconds - guardAt,
    };
    spirit = guardAt === null
      ? spirit + (seconds - advanced.remainingSec) * spiritRate
      : Math.max(0, spirit + guardAt * spiritRate - suppressionCost(batch));
    next = { ...next, alchemy: { ...next.alchemy, batch: advanced.batch } };
    if (advanced.result) {
      const result = purifyAlchemyResult(advanced.result, privileges?.purifyWaste);
      const credited = creditAlchemyResult(next, result);
      if (!PILL_MAP[result.pillId].isWaste) spirit += (privileges?.spiritPerPill ?? 0) * result.count;
      produced.push({ ...result, suppression: guardAt !== null, discovery: next.learnedRecipes !== credited.learnedRecipes });
      next = { ...next, ...credited };
    }
    seconds = advanced.remainingSec;
  }
  return { state: { ...next, spirit: spirit + seconds * spiritRate }, produced };
}
