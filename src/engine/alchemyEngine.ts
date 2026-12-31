import { getEffectiveCapsWithDao } from './realmCapEngine';
import { DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch, grantFirstProof } from './daoMasteryEngine';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { alchemyTrialUnlocked } from './progressionUnlocks';
import { recordDaoActivity, verifyDaoClue } from './daoLadderEngine';
import { doctrineCost, singularityActive } from '../data/singularities';
import { hasConstellation } from './constellationEngine';
import type { SpiritFireId } from '../data/alchemyDepth';
import { schoolRankScale } from '../data/schools';
import { CRAFTABLE_PILLS, FIRE_MODES, PILL_MAP, RECIPE_NOTES } from '../data/pills';
import { HERB_MAP } from '../data/herbs';
import { CAVE_FORMATIONS } from '../data/formations';
import { REALMS } from '../data/realms';
import type { AlchemyBatch, FireMode, GameState, PillConfig, RecipeSignature } from '../types/game';
import { goldenPill, hasTalent } from './talentEngine';
import { evaluateGameCave, type CaveEvalSummary } from './caveGrid';
import { hasKarmaClear } from '../data/karmaRealms';
import { retreatQiAllowance, spiritRecovery } from './progressionEngine';
import { pillMultiplier } from './trialEngine';

export const SUPPRESSION_THRESHOLD = 74;
const EXPERIMENT_SPIRIT_COST = 32;
const MUTATION_HERBS = new Set(Object.values(HERB_MAP).flatMap(({ mutatesIntoId, ascendedMutationId }) =>
  [mutatesIntoId, ascendedMutationId].filter(Boolean)));
type AlchemyInventory = Pick<GameState, 'herbs' | 'pills' | 'learnedRecipes' | 'discoveredCodex' | 'reincarnationArtifacts'>;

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

type Kiln = GameState['alchemy'];
export const HERB_RESERVES = [0, 20, 50, 100] as const;
const recipeKeys = new Set(CRAFTABLE_PILLS.map(pill => pill.id));
const isRow = (raw: unknown): raw is Record<string, unknown> =>
  raw !== null && typeof raw === 'object' && !Array.isArray(raw);
const isSignature = (raw: unknown): raw is RecipeSignature => isRow(raw) &&
  typeof raw.name === 'string' && /^[\p{L}\p{N}·]{1,6}$/u.test(raw.name) &&
  (raw.note === 'warm' || raw.note === 'clear');

export function canInscribe(kiln: Kiln, signature: RecipeSignature) {
  const { selectedRecipeId: id, batch } = kiln;
  return !!kiln.mastered?.[id] && recipeKeys.has(id) && !PILL_MAP[id].battleOnly &&
    (!batch || (!!batch.autoWarm && batch.recipeId === id)) && isSignature(signature);
}

// Absent options are left absent, including in untouched V20/21 saves.
// Invalid opt-ins must never silently enable a debiting action.
export function readKilnSettings(raw: unknown): Partial<Kiln> {
  if (!isRow(raw)) throw new Error('丹炉记录缺失');
  const settings: Partial<Kiln> = {};
  if (raw.orderOnly !== undefined && raw.orderOnly !== true) throw Error('无效炉务')
  if (raw.gentleProof !== undefined && (!Array.isArray(raw.gentleProof) ||
      !raw.gentleProof.every(id => recipeKeys.has(id)) || new Set(raw.gentleProof).size !== raw.gentleProof.length))
    throw Error('文火手证不符')
  if (raw.stopped !== undefined && (typeof raw.stopped !== 'string' ||
      !['stock','reserve','complete','revoked','changed','offline','save'].includes(raw.stopped)))
    throw Error('无效收火原因')
  if (raw.order !== undefined) {
    const o = raw.order as NonNullable<Kiln['order']>
    if (!isRow(o) || !recipeKeys.has(o.recipeId) || typeof o.offline !== 'boolean' ||
        ![o.life,o.ascension,o.remaining,o.reserve].every(n => Number.isSafeInteger(n) && n >= 0) ||
        !o.remaining || (o.target !== undefined && (!Number.isSafeInteger(o.target) || o.target < 1)) ||
        !Array.isArray(o.bill) || o.bill.length !== Object.keys(PILL_MAP[o.recipeId].ingredients).length ||
        !o.bill.every(r => r && typeof r.id === 'string' && Number.isSafeInteger(r.cost) && r.cost >= 0 &&
          Number.isSafeInteger(r.need) && r.need >= r.cost)) throw Error('续炉授权不完整')
  }
  if (raw.mastered !== undefined) {
    if (!isRow(raw.mastered)) throw new Error('熟路须逐方记录');
    const mastered: Kiln['mastered'] = {};
    for (const [id, fire] of Object.entries(raw.mastered)) {
      if (!recipeKeys.has(id) || !(fire === 'gentle' || fire === 'fierce' || fire === 'demonic')) throw new Error('未知丹方或火候');
      mastered[id] = fire;
    }
    settings.mastered = mastered;
  }
  if (Array.isArray(raw.gentleProof) &&
      raw.gentleProof.some(id => !Object.hasOwn(settings.mastered ?? {},id))) throw Error('文火手证须有对应熟路')
  if (raw.reserve !== undefined) {
    if (typeof raw.reserve !== 'number' || !HERB_RESERVES.some(n => n === raw.reserve)) throw new Error('留草底线不在档位内');
    settings.reserve = raw.reserve;
  }
  if (raw.entrusted !== undefined) {
    if (typeof raw.entrusted !== 'boolean' || (raw.entrusted && (raw.autoCraft !== true ||
        typeof raw.selectedRecipeId !== 'string' || !Object.hasOwn(settings.mastered ?? {}, raw.selectedRecipeId)))) {
      throw new Error('托管须由已悟丹方开启');
    }
    settings.entrusted = raw.entrusted;
  }
  if (raw.signatures !== undefined) {
    if (!isRow(raw.signatures)) throw new Error('独门方须逐方记录');
    const signatures: Kiln['signatures'] = {};
    for (const [id, entry] of Object.entries(raw.signatures)) {
      if (!Object.hasOwn(settings.mastered ?? {}, id) || PILL_MAP[id].battleOnly || !isSignature(entry)) throw new Error('独门方失真');
      signatures[id] = { name: entry.name, note: entry.note };
    }
    settings.signatures = signatures;
  }
  if (isRow(raw.batch) && (raw.batch.entrusted || raw.batch.signature) &&
      (typeof raw.batch.recipeId !== 'string' || !Object.hasOwn(settings.mastered ?? {}, raw.batch.recipeId))) {
    throw new Error('在制独门方未经传授');
  }
  return settings;
}

export function readBatchSettings(raw: unknown): Partial<AlchemyBatch> {
  if (!isRow(raw)) throw new Error('在制记录缺失');
  const settings: Partial<AlchemyBatch> = {};
  if (raw.entrusted !== undefined) {
    if (raw.entrusted !== true || raw.autoWarm !== true || raw.experiment ||
        typeof raw.recipeId !== 'string' || !recipeKeys.has(raw.recipeId)) throw new Error('在制托管方失真');
    settings.entrusted = true;
  }
  if (raw.signature !== undefined) {
    if (!isSignature(raw.signature) || raw.experiment || typeof raw.recipeId !== 'string' ||
        !recipeKeys.has(raw.recipeId) || PILL_MAP[raw.recipeId].battleOnly ||
        (raw.autoWarm && !raw.entrusted) || RECIPE_NOTES[raw.signature.note].fire !== raw.fireMode) {
      throw new Error('在制方笺失真');
    }
    settings.signature = { name: raw.signature.name, note: raw.signature.note };
  }
  return settings;
}

export function finishKiln(kiln: Kiln, batch: AlchemyBatch, result: AlchemyResult, byClone = false): Kiln {
  const next = { ...kiln, batch: null };
  if (batch.autoWarm || byClone || PILL_MAP[result.pillId].isWaste) return next;
  const id = batch.recipeId;
  const proof = kiln.gentleProof ?? Object.keys(kiln.mastered ?? {}).filter(key =>
    kiln.mastered?.[key] === 'gentle' && !kiln.signatures?.[key])
  const earned = batch.fireMode === 'gentle' && !batch.spiritFire && !batch.signature && !batch.experiment &&
    !batch.mutationTrial && (PILL_MAP[result.pillId].basePillId ?? result.pillId) === id
  return {
    ...next, mastered: { ...kiln.mastered, [id]: batch.fireMode },
    ...(kiln.orderOnly && {gentleProof:earned && !proof.includes(id) ? [...proof,id] : proof}),
    ...(batch.signature ? { signatures: { ...kiln.signatures, [id]: batch.signature } } : {}),
  };
}

export function setEntrusted(kiln: Kiln, enabled: boolean): Kiln {
  if (kiln.orderOnly) return enabled ? kiln : stopWarm(kiln, 'revoked')
  if (enabled && (!recipeKeys.has(kiln.selectedRecipeId) || !kiln.mastered?.[kiln.selectedRecipeId])) return kiln;
  return { ...kiln, autoCraft: enabled, entrusted: enabled };
}

function signedResult(batch: AlchemyBatch, result: AlchemyResult): AlchemyResult {
  const { signature, recipeId } = batch;
  if (!signature || PILL_MAP[result.pillId].isWaste) return result;
  const grade = result.pillId.slice(recipeId.length);
  return { ...result, pillId: `${recipeId}_${signature.note}${grade}` };
}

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

export const warmSeconds = (speed = 1, rate = 1) => Math.max(95, 105 / speed) / rate;

export function furnaceStock(recipe: PillConfig, herbs: GameState['herbs'], saveHerb = false, fire?: SpiritFireId, deep = 1) {
  const materials = alchemyMaterials(recipe, saveHerb, fire, deep);
  const missing = materials.filter(([id, cost]) => (herbs[id] ?? 0) < cost);
  const batches = missing.length ? 0 : Math.min(...materials.map(([id, cost]) =>
    keepsMain(recipe, id, saveHerb, fire) ? Infinity : Math.floor(herbs[id] / cost)));
  return { batches, missing };
}

const keepsMain = (recipe: PillConfig, id: string, saveHerb: boolean, fire?: SpiritFireId) =>
  indexOfMain(recipe) === id && recipe.ingredients[id] === 1 && saveHerb && fire !== 'moon';

const indexOfMain = (recipe: PillConfig) => Object.keys(recipe.ingredients)[0];

// A warm batch already paid its ingredients. Hand firing starts a fresh
// timing window with the original recipe and fire, never a second debit.
export function takeOverWarmBatch(batch: AlchemyBatch, quality: number, cave: CaveEvalSummary, speed: number) {
  if (!batch.autoWarm) return null;
  const plan = alchemyPlan(PILL_MAP[batch.recipeId], batch.fireMode, quality, cave, speed);
  return batch.signature ? { ...plan, signature: batch.signature } : plan;
}

export function startAlchemyBatch(
  recipe: PillConfig, fire: FireMode, herbs: Record<string, number>, quality: number, cave: CaveEvalSummary,
  speed = 1, saveHerb = false, spiritFire?: SpiritFireId, deepMaterials = 1,
) {
  const bill = herbBill(recipe, herbs, saveHerb, spiritFire, deepMaterials);
  if (recipe.isWaste || recipe.basePillId || bill.some(row => !(row.owned >= row.need))) return null;
  const stock = { ...herbs };
  for (const { id, left } of bill) stock[id] = left;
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
  const result = rollCelestial(batch, random, firePower * celestialRate) ?? (manual && (batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD)
    ? { pillId: `${batch.recipeId}_fine`, count: 2 + bonusPills } : gradedResult(batch, 2 + bonusPills));
  return signedResult(batch, result);
}

export function purifyAlchemyResult(result: AlchemyResult, enabled = false): AlchemyResult {
  if (!enabled || !PILL_MAP[result.pillId].isWaste) return result;
  return { pillId: result.pillId.endsWith('_nether') ? result.pillId : 'refined_waste_pill', count: result.count + 1 };
}

export function settleAlchemyResult(state: AlchemyInventory, { pillId, count }: AlchemyResult) {
  if (state.reincarnationArtifacts && !PILL_MAP[pillId].isWaste) {
    const bonus = readArtifactAggregateBonuses(state);
    count *= bonus.alchemyYieldMult;
    if (bonus.guaranteedFine && Object.hasOwn(PILL_MAP, pillId + '_fine')) pillId += '_fine';
  }
  return { pillId, count };
}

export function creditAlchemyResult(state: AlchemyInventory, result: AlchemyResult) {
  return storeBrew(state, settleAlchemyResult(state, result));
}

export function storeBrew(state: AlchemyInventory, { pillId, count }: AlchemyResult) {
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
  if (batch.autoWarm) return false;
  const progress = batch.elapsedSec / batch.durationSec;
  return batch.mutationTrial
    ? progress >= batch.mutationTrial.opens && progress <= batch.mutationTrial.closes
    : furnaceDanger(batch) >= SUPPRESSION_THRESHOLD - heatRelief;
}

export function canSuppress(batch: AlchemyBatch | null, spirit: number, heatRelief = 0): boolean {
  return !!batch && batch.elapsedSec < batch.durationSec && spirit >= suppressionCost(batch) && inFurnaceWindow(batch, heatRelief);
}

export function recordAlchemyProof(state: GameState, results: readonly { pillId: string; autoWarm?: true; experiment?: true; discovery?: boolean; missedTrial?: boolean; manualGold?: boolean; fireProof?: boolean }[]) {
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
  const xp = DAO_PRACTICE_XP_EVENTS.alchemy_sage;
  const real = results.filter(row => !row.autoWarm && !PILL_MAP[row.pillId].isWaste);
  const total = real.reduce((sum, row) => sum + xp.brew + (row.manualGold ? xp.suppress : 0), 0);
  const practice = state.grandTowerScale === 600 && total
    ? grantDaoPracticeExpPatch(state, 'alchemy_sage', total, 'brew', undefined, real.length) : {};
  const hidden = real.map(row => PILL_MAP[row.pillId].basePillId ?? row.pillId)
    .filter(id => PILL_MAP[id].hidden && !state.learnedRecipes.includes(id));
  return { daoEvidence: next.daoEvidence, daoClues: next.daoClues, ...practice,
    ...(state.grandTowerScale === 600 && hidden.length
      ? grantFirstProof({ ...state, ...practice }, 'alchemy_sage', hidden) : {}) };
}

export function manualAlchemyProof(state: GameState, batch: AlchemyBatch, result: AlchemyResult) {
  const manualGold = !!batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD;
  const fireProof = !!batch.spiritFire && advancedIngredients(batch, Object.keys(PILL_MAP[batch.recipeId].ingredients));
  return recordAlchemyProof(state, [{ ...result, manualGold, fireProof, experiment: batch.experiment }]);
}

export function alchemyTravelClues(state: GameState, harvests: number, trips: number, random = Math.random, clueRate = 1) {
  let next = state;
  const clueRandom = clueRate === 1 ? random : () => random() / clueRate;
  for (let i = 0; i < Math.min(harvests, 4); i++) next = { ...next, ...recordDaoActivity(next, 'alchemy_sage', [{ source: 'cave' }], clueRandom) };
  for (let i = 0; i < Math.min(trips, 4); i++) next = { ...next, ...recordDaoActivity(next, 'alchemy_sage', [{ source: 'clones' }], clueRandom) };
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
  if (celestial) return signedResult(batch, celestial);
  if (random() < batch.failChance) {
    const count = (batch.corrupted ? 2 : 1) + extraWastePills;
    if (batch.spiritFire === 'nether') return { pillId: 'refined_waste_pill_nether', count: Math.round(count * 2 * firePower) };
    return { pillId: batch.corrupted ? 'refined_waste_pill' : 'waste_pill', count };
  }
  const count = random() < FIRE_MODES[batch.fireMode].extraYield + doublePillChance + (batch.spiritFire === 'thunder' ? .35 * firePower : 0) ? 2 : 1;
  return signedResult(batch, gradedResult(batch, count + (batch.experiment ? bonusPills : 0)));
}

export function advanceAlchemyBatch(
  batch: AlchemyBatch, seconds: number, random = Math.random, bonusPills = 0, formation?: FormationYield, firePower = 1, celestialRate = 1,
) {
  const elapsedSec = batch.elapsedSec + seconds;
  if (batch.durationSec - elapsedSec > 1e-8) {
    return { batch: { ...batch, elapsedSec }, result: null, remainingSec: 0 };
  }
  return {
    batch: null, result: batch.mutationTrial ? { pillId: 'refined_waste_pill', count: 1 }
      : resolveAlchemyBatch(batch, random, bonusPills, formation, firePower, celestialRate),
    // Snap an exact endpoint instead of accidentally paying for a phantom next batch.
    remainingSec: elapsedSec - batch.durationSec > 1e-8 ? elapsedSec - batch.durationSec : 0,
  };
}

type FurnaceState = AlchemyInventory & Pick<GameState, 'alchemy' | 'spirit'> &
  Partial<Pick<GameState, 'grandTowerScale' | 'reincarnationCount' | 'ascensionCount'>>;

export interface FurnaceConditions {
  offline?: boolean;
  enabled: boolean;
  autoGuard: boolean;
  seconds: number;
  spiritRate: number;
  spiritReference: number;
  heatRelief?: number;
  quality: number;
  cave: CaveEvalSummary;
  speed?: number;
  autoWarmRate?: number;
  spiritFire?: SpiritFireId;
  bonusPills?: number;
  privileges?: ReturnType<typeof alchemyPrivileges>;
}

interface FurnaceOutput extends AlchemyResult {
  autoWarm?: true;
  suppression: boolean;
  discovery: boolean;
  experiment?: true;
  missedTrial?: true;
}

function nextGuardTime(batch: AlchemyBatch, seconds: number, spirit: number, rate: number, reference: number, heatRelief: number): number | null {
  const cost = suppressionCost(batch);
  const need = Math.max(0, cost - spirit);
  if (need > 0 && rate <= 0) return null;
  const full = Math.min(need, Math.max(0, 2.5 * reference - spirit));
  const first = need === 0 ? 0 : (full + 4 * (need - full)) / rate;
  const end = Math.min(seconds, batch.durationSec - batch.elapsedSec);
  // Sample the real danger curve inside this interval, including when an offline step crosses the window.
  for (let time = first; time <= end && batch.elapsedSec + time < batch.durationSec; time = Math.min(end, time + .02)) {
    if (canSuppress({ ...batch, elapsedSec: batch.elapsedSec + time }, cost, heatRelief)) return time;
    if (time === end) break;
  }
  return null;
}

export function canAutoWarm(alchemy: Kiln, spiritFire?: SpiritFireId) {
  const id = alchemy.selectedRecipeId;
  if (!recipeKeys.has(id)) return false;
  if (alchemy.orderOnly || alchemy.order) return !!alchemy.order && alchemy.entrusted === true &&
    alchemy.order.recipeId === id && !spiritFire && provedGentle(alchemy)
  if (alchemy.entrusted) return !!alchemy.mastered?.[id];
  return alchemy.fireMode === 'gentle' && !spiritFire && !PILL_MAP[id].hidden && !PILL_MAP[id].battleOnly;
}

// Need (what must be present) and cost (what leaves storage) differ when
// the recipe keeps its single main herb. Preview and actual debit share this bill.
export function herbBill(recipe: PillConfig, herbs: GameState['herbs'], saveHerb = false, fire?: SpiritFireId, deep = 1) {
  return alchemyMaterials(recipe, saveHerb, fire, deep).map(([id, need]) => {
    const cost = keepsMain(recipe, id, saveHerb, fire) ? 0 : need;
    const owned = herbs[id] ?? 0;
    return { id, need, cost, owned, left: owned - cost };
  });
}

// A reserve is not the reason for stopping if even the bill cannot be paid.
// Entrusted fire never consumes an equipped spirit fire or its discounts.
export function furnaceReserveStop(kiln: Kiln, herbs: GameState['herbs'], saveHerb = false, fire?: SpiritFireId, deep = 1) {
  const reserve = kiln.reserve ?? 0;
  if (!reserve || !kiln.autoCraft || !canAutoWarm(kiln, fire)) return false;
  const recipe = PILL_MAP[kiln.selectedRecipeId];
  const bill = herbBill(recipe, herbs, saveHerb, undefined, deep);
  return bill.every(row => row.owned >= row.need) && bill.some(row => row.cost && row.left < reserve);
}

function beginWarm(kiln: Kiln, herbs: GameState['herbs'], conditions: FurnaceConditions) {
  const { spiritFire, speed, quality, cave, privileges, autoWarmRate } = conditions;
  if (!kiln.autoCraft || !canAutoWarm(kiln, spiritFire) ||
      furnaceReserveStop(kiln, herbs, privileges?.saveHerb, spiritFire, privileges?.deepMaterials)) return null;
  const id = kiln.selectedRecipeId;
  const signature = !kiln.order && kiln.entrusted ? kiln.signatures?.[id] : undefined;
  const fire = signature ? RECIPE_NOTES[signature.note].fire : !kiln.order && kiln.entrusted ? kiln.mastered?.[id] : 'gentle';
  if (!fire) return null;
  const started = startAlchemyBatch(PILL_MAP[id], fire, herbs, quality, cave, speed, privileges?.saveHerb, undefined, privileges?.deepMaterials);
  if (!started) return null;
  const batch: AlchemyBatch = {
    ...started.batch, durationSec: warmSeconds(speed, autoWarmRate), failChance: 0, corrupted: false, autoWarm: true,
    ...(kiln.entrusted ? { entrusted: true } : {}), ...(signature ? { signature } : {}),
  };
  // Count actual debits here, not net herb stock after byproducts appear.
  const usedHerbs = Object.keys(PILL_MAP[id].ingredients).reduce((sum, key) =>
    sum + (herbs[key] - started.herbs[key]), 0);
  return { batch, herbs: started.herbs, usedHerbs };
}

const PLAIN_PILL_QI_SHARE: Readonly<Record<string, number>> = {
  qi_gathering_pill: 0.0004,
  toxic_fiend_pill: 0.0004,
  star_breakthrough_pill: 0.002,
  hidden_crimson_light: 0.0025,
  hidden_void_bloom: 0.0035,
};

export interface PillConsumePreview {
  baseQiTotal: number;
  scaledBonus: number;
  uncappedScaledBonus: number;
  totalQi: number;
  totalSpirit: number;
  toxicityDelta: number;
  nextToxicity: number;
  combinedUsed: number;
  remainingAllowance: number;
  realmQiReq: number;
  manualShare: number;
  combinedShare: number;
}

export function pillManualQiShare(pillId: string): number {
  const pill = PILL_MAP[pillId];
  if (!pill || pill.isWaste || pill.battleOnly || !(pill.effects.qiGain ?? 0)) return 0;
  if (pill.potency) return pillId.endsWith('_celestial') ? 0.022 : 0.015;
  const baseId = pill.basePillId ?? pillId;
  return PLAIN_PILL_QI_SHARE[baseId] ?? 0.0004;
}

// 配方没有显式品阶。沿用基础丹方归类，落款不改变品阶，上品和仙品各自再抬一档。
export function canConsumePillTier(state: GameState, pillId: string) {
  if (!Object.hasOwn(PILL_MAP, pillId)) return false;
  const pill = PILL_MAP[pillId];
  const id = pill.basePillId ?? pillId;
  const tier = pill.isWaste ? 1 : id === 'hidden_void_bloom' ? 5 :
    id === 'hidden_reverie_pill' || id === 'hidden_crimson_light' ? 4 :
    pill.hidden || pill.battleOnly || id === 'star_breakthrough_pill' || id === 'frost_thunder_pill' ? 3 :
    id === 'qi_gathering_pill' ? 1 : 2;
  const extra = pillId.includes('_celestial') ? 2 : pillId.includes('_fine') ? 1 : 0;
  return tier + extra <= getEffectiveCapsWithDao(state).pillTierCap;
}

export function effectiveAlchemyCap(state: GameState) {
  const { pillTierCap, alchemyDoseCapMult, realm } = getEffectiveCapsWithDao(state);
  return { pillTierCap, alchemyDoseCapMult, battlePillSlotsCap: realm.battlePillSlotsCap,
    toxicityCap: 600 * Math.max(1, pillTierCap) * alchemyDoseCapMult,
    fineQiAllowance: retreatQiAllowance(state) * alchemyDoseCapMult };
}

export function evaluatePillConsume(state: GameState, pillId: string, count = 1, options?: { ignoreInventory?: boolean }): PillConsumePreview | null {
  const pill = PILL_MAP[pillId];
  if (!pill || pill.battleOnly || (state.grandTowerScale === 600 && !canConsumePillTier(state, pillId))) return null;
  const requested = Math.max(0, Math.floor(count));
  const amount = options?.ignoreInventory ? requested : Math.min(requested, state.pills[pillId] ?? 0);
  if (!amount) return null;

  const effectiveness = pillMultiplier(state) * (pill.potency ?? 1);
  const rawTox = pill.effects.toxicityDelta === undefined ? pill.baseToxicity : pill.effects.toxicityDelta * effectiveness;
  const wastePotency = pill.isWaste && evaluateGameCave(state).formations.some(({ id }) => id === 'reverse_bane')
    ? CAVE_FORMATIONS.reverse_bane.wastePotencyMultiplier : 1;
  const appliedToxPerPill = (goldenPill(state) && !singularityActive(state, 'alchemy_sage') ? Math.min(0, rawTox) : rawTox) * wastePotency;
  const toxicityDelta = appliedToxPerPill * amount;
  const nextToxicity = Math.max(0, state.pillToxicity + toxicityDelta);

  const baseId = pill.basePillId ?? pillId;
  const realmQiReq = REALMS[state.realmIndex].breakthroughReq.qi;
  const baseQi = baseId === 'qi_gathering_pill' ? Math.min(1800, .00012 * realmQiReq) : pill.effects.qiGain ?? 0;
  const baseQiTotal = baseQi * amount * effectiveness;

  const combinedUsed = pill.potency ? Math.min(amount, state.combinedFinePills[pillId] ?? 0) : 0;
  const manualShare = pillManualQiShare(pillId);
  const combinedShare = pill.potency && baseQi > 0 ? 0.005 : 0;
  const uncappedScaledBonus = baseQi > 0 && !pill.isWaste
    ? realmQiReq * (combinedShare * combinedUsed + manualShare * (amount - combinedUsed))
    : 0;
  const cap = state.grandTowerScale === 600 ? effectiveAlchemyCap(state) : null;
  if (cap && toxicityDelta > 0 && nextToxicity > cap.toxicityCap && !singularityActive(state, 'alchemy_sage')) return null;
  const remainingAllowance = Math.max(0, (cap?.fineQiAllowance ?? retreatQiAllowance(state)) - state.retreatBonusQi);
  const scaledBonus = Math.min(uncappedScaledBonus, remainingAllowance);

  return {
    baseQiTotal,
    scaledBonus,
    uncappedScaledBonus,
    totalQi: baseQiTotal + scaledBonus,
    totalSpirit: (pill.effects.spiritGain ?? 0) * amount * effectiveness,
    toxicityDelta,
    nextToxicity,
    combinedUsed,
    remainingAllowance,
    realmQiReq,
    manualShare,
    combinedShare,
  };
}

export function advanceFurnace(state: FurnaceState, conditions: FurnaceConditions, random = Math.random) {
  const { enabled, autoGuard, spiritRate, spiritReference, heatRelief = 0, cave, bonusPills, privileges } = conditions;
  let seconds = conditions.seconds;
  let next = state;
  let spirit = state.spirit;
  const produced: FurnaceOutput[] = [];
  let usedHerbs = 0;

  const guarded = !!(state.grandTowerScale === 600 || state.alchemy.orderOnly || state.alchemy.order)
  if (guarded && !enabled && next.alchemy.order) next = {...next, alchemy:stopWarm(next.alchemy,'changed')}
  while (enabled && seconds > 0) {
    let current = next.alchemy;
    let batch = current.batch;
    if (!batch) {
      if (guarded) {
        const reason = warmStopReason(next, conditions)
        if (reason) {
          if (current.order || current.autoCraft) next = {...next, alchemy:stopWarm(current,reason)}
          break
        }
      }
      if (!isKnownRecipe(PILL_MAP[current.selectedRecipeId], next.learnedRecipes)) break;
      const started = beginWarm(current, next.herbs, conditions);
      if (!started) break;
      batch = started.batch;
      usedHerbs += started.usedHerbs;
      if (current.order) {
        const remaining = current.order.remaining - 1
        current = remaining ? {...current, order:{...current.order, remaining}} : stopWarm(current,'complete')
      }
      next = { ...next, alchemy:current, herbs: started.herbs };
    }

    const guardAt = !guarded && autoGuard && !batch.autoWarm && !batch.mutationTrial && !batch.signature
      ? nextGuardTime(batch, seconds, spirit, spiritRate, spiritReference, heatRelief) : null;
    const advanced = guardAt === null
      ? advanceAlchemyBatch(batch, seconds, random, bonusPills, cave, privileges?.firePower, privileges?.celestialRate)
      : { batch: null, result: suppressedAlchemyResult(batch, bonusPills, cave.extraWastePills, random, privileges?.firePower, privileges?.celestialRate),
        remainingSec: seconds - guardAt };
    spirit += spiritRecovery(spirit, spiritReference, spiritRate, seconds - advanced.remainingSec);
    if (guardAt !== null) spirit = Math.max(0, spirit - suppressionCost(batch));
    next = { ...next, alchemy: { ...next.alchemy, batch: advanced.batch } };
    if (advanced.result) {
      const result = settleAlchemyResult(next, purifyAlchemyResult(advanced.result, privileges?.purifyWaste));
      const credited = storeBrew(next, result);
      if (!PILL_MAP[result.pillId].isWaste) spirit += (privileges?.spiritPerPill ?? 0) * result.count + fireSpiritRefund(batch, result, privileges?.firePower);
      produced.push({ ...result, ...(batch.autoWarm && { autoWarm: true }), ...(batch.experiment && { experiment: true }), ...(batch.mutationTrial && { missedTrial: true }), suppression: guardAt !== null, discovery: next.learnedRecipes !== credited.learnedRecipes });
      next = { ...next, ...credited, alchemy: finishKiln(current, batch, result, guardAt !== null) };
    }
    seconds = advanced.remainingSec;
  }
  if (next.alchemy.order && !next.alchemy.batch) {
    const reason = warmStopReason(next, conditions)
    if (reason) next = {...next, alchemy:stopWarm(next.alchemy,reason)}
  }
  return { state: { ...next, spirit: spirit + spiritRecovery(spirit, spiritReference, spiritRate, seconds) }, produced, usedHerbs };
}

type StopReason = NonNullable<Kiln['stopped']>
export function stopWarm(kiln: Kiln, stopped: StopReason): Kiln {
  return {...kiln, order:undefined, autoCraft:false, entrusted:false, stopped}
}

// Old saves only recorded the last fire. Never infer a gentle result from a
// fierce/demonic entry. New successes survive later changes of technique.
function provedGentle(k: Kiln) {
  const id = k.selectedRecipeId, recipe = PILL_MAP[id]
  return recipeKeys.has(id) && !recipe.battleOnly && !recipe.hidden && !k.signatures?.[id] &&
    k.fireMode === 'gentle' && (k.gentleProof?.includes(id) ?? k.mastered?.[id] === 'gentle')
}

export type WarmLimits = { batches:number; reserve:number; offline:boolean; target?:number }
function storedCount(pills: GameState['pills'], recipe: string) {
  return Object.entries(pills).reduce((sum,[id,n]) =>
    sum + (id === recipe || PILL_MAP[id]?.basePillId === recipe ? n : 0),0)
}
const costRows = (rows:ReturnType<typeof herbBill>) => rows.map(({id,need,cost}) => ({id,need,cost}))

export function previewWarmOrder(s: GameState, limits: WarmLimits) {
  const k = s.alchemy, id = k.selectedRecipeId
  if (s.grandTowerScale !== 600 || !s.unlockedSystems.includes('alchemy') || k.order || k.batch ||
      s.spiritFire || !provedGentle(k) || !isKnownRecipe(PILL_MAP[id],s.learnedRecipes) ||
      !limits || !Number.isSafeInteger(limits.batches) || limits.batches < 1 ||
      !HERB_RESERVES.some(n => n === limits.reserve) || typeof limits.offline !== 'boolean' ||
      (limits.target !== undefined && (!Number.isSafeInteger(limits.target) || limits.target < 1))) return null
  const {saveHerb, deepMaterials} = alchemyPrivileges(s)
  const rows = herbBill(PILL_MAP[id],s.herbs,saveHerb,undefined,deepMaterials)
  const stored = storedCount(s.pills,id)
  if (rows.some(r => r.owned < r.need || r.left < limits.reserve) || (limits.target && stored >= limits.target)) return null
  const order = {recipeId:id, life:s.reincarnationCount, ascension:s.ascensionCount, remaining:limits.batches,
    target:limits.target, offline:limits.offline, reserve:limits.reserve, bill:costRows(rows)}
  return {order, rows, stored}
}

function warmStopReason(s: FurnaceState, conditions: FurnaceConditions): StopReason | null {
  const k = s.alchemy, o = k.order
  if (!o || !k.autoCraft || !canAutoWarm(k,conditions.spiritFire) ||
      o.life !== s.reincarnationCount || o.ascension !== s.ascensionCount || o.reserve !== (k.reserve ?? 0) ||
      !isKnownRecipe(PILL_MAP[o.recipeId],s.learnedRecipes)) return 'changed'
  if (!o.offline && conditions.offline) return 'offline'
  if (o.remaining < 1 || (o.target && storedCount(s.pills,o.recipeId) >= o.target)) return 'complete'
  const bill = herbBill(PILL_MAP[o.recipeId],s.herbs,conditions.privileges?.saveHerb,undefined,conditions.privileges?.deepMaterials)
  if (JSON.stringify(costRows(bill)) !== JSON.stringify(o.bill)) return 'changed'
  if (bill.some(row => row.owned < row.need)) return 'stock'
  return bill.some(row => row.left < o.reserve) ? 'reserve' : null
}

// On entry to the 600-floor rules a legacy toggle never signs a new order.
// In-flight ingredients have already been paid, even after a revocation.
export function manualKiln(k: Kiln): Kiln {
  return {...k, orderOnly:true, autoCraft:false, entrusted:false, order:undefined}
}
