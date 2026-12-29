import { enhanceCapFor } from './natalCraft/growth/training';
import { ODDITY_SLOT_INDEX } from '../data/bazaar';
import { rankGateWave } from '../data/heartDemon';
import { SINGULARITIES } from '../data/singularities';
import { marketSlot } from './bazaarEngine';
import { daoTierStatus } from './daoLadderEngine';
import type { DaoObjective } from './singularityEngine';
import { cloneCapacity } from './cloneEngine';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, extraordinaryMeridiansUnlocked, sectFoundingUnlocked, starExtensionsUnlocked } from './progressionUnlocks';
import { STORY_CHAPTERS, STORY_GOAL_DETAILS, type StoryChapterId, type StoryGoal, type HeartChoice } from '../data/mainQuest';
import { SIDE_QUESTS, type SideQuestId } from '../data/sideQuests';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { grantStarCore } from './constellationEngine';
import { grantCurio } from './curioEngine';
import { talentPointGrant } from './talentEngine';
import { SCHOOL_LIST } from '../data/schools';
import { schoolAdmission } from './schoolEngine';
import { computeSixAttributes } from './attributeEngine';
import { grantTreasure } from './gachaEngine';
import { ABYSS_START } from '../data/abyss';
import { IMMORTAL_TALENTS } from '../data/ascension';
import { DEDUCTION_SPIRIT_COST } from '../data/attributes';
import { CAVE_BUILDING_MAP, CAVE_BUILDINGS } from '../data/buildings';
import { HERB_MAP, PLANTABLE_HERBS } from '../data/herbs';
import { GRAND_QUEST_STAGES, grandQuestTitle, MAIN_QUEST, type MainQuestId, type MainQuestProgress, type MainQuestStep } from '../data/mainQuest';
import { MERIDIAN_NODES } from '../data/meridians';
import { HIDDEN_PILLS, PILL_MAP } from '../data/pills';
import { CONCORD_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { TECHNIQUES } from '../data/relicsAndTechniques';
import { SPIRIT_VEINS, VEIN_MAP } from '../data/sect';
import type { DaoClue, GameState, SingularityId, SystemId } from '../types/game';
import { canSuppress, hasIngredients, type AlchemyResult } from './alchemyEngine';
import { canStartAscension, immortalTalentCost } from './ascensionEngine';
import { nascentCloneProgress, firstNascentStarReady, daoPaths, pathGates } from './questProgressFacts';
import { caveBuildPayment, caveRules, evaluateGameCave, generationOrder, type CaveEvalSummary, type GridPosition } from './caveGrid';
import { checkpointUnlocked } from './combat/runRules';
import { caveOccupants,cavePositionKey } from './caveFootprint';
import { canPlantHerb, herbSeedPrice } from './farmEngine';
import { affordableMeridians } from './meridianEngine';
import { sectFoundingCost } from './sectEngine';
import { activeLaws, nextWeavableLaw } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { highestPocketGeneration, inspectPocketSeal, installedPocketIds } from './pocketCosmosEngine';
import { canLearnTechnique, TIME_DEW_CAP } from './progressionEngine';
import { availableVein, recruitmentCost } from './sectEngine';
import type { BreakthroughGate } from './tribulationEngine';

const STARTER_TECHNIQUE = 'tech_qingyun_sword';
const CYCLE_NODE_COUNT = MERIDIAN_NODES.filter(({ id }) => id !== 'mingmen').length - 1;

export interface QuestRoute {
  system: SystemId;
  anchor: string;
  hint: string;
  stepHint?: string;
}

const route = (system: SystemId, anchor: string, hint: string, stepHint?: string): QuestRoute =>
  stepHint ? { system, anchor, hint, stepHint } : { system, anchor, hint };
const tower = (hint = '点击入塔试剑') => route('combat', 'tower-enter', hint);
const abyss = (state: GameState) => {
  if (!state.ascensionCount) return cultivationRoute(state);
  if (state.grandTowerScale === 600) return tower(grandQuestTitle('abyss_first'));
  return checkpointUnlocked(ABYSS_START, state.bestTowerWave)
    ? route('combat', 'abyss-enter', `从第 ${ABYSS_START} 层进入深渊`)
    : tower(`先打通锁妖塔第 ${ABYSS_START - 1} 层`);
};
const restoreStones = () => tower('入塔积攒灵石');
const meditate = () => route('meridian', 'dantian', '点丹田吐纳');

export { nascentCloneProgress, firstNascentStarReady } from './questProgressFacts';

export function rebirthPreviewReady(state: GameState, cave = evaluateGameCave(state)) {
  if (state.realmIndex < 5) return false;
  if (state.bestTowerWave >= 45 || state.activeSchoolId) return true;
  const attributes = computeSixAttributes(state, cave);
  return SCHOOL_LIST.some(([id]) => schoolAdmission(state, id, cave, attributes).eligible);
}

export function rememberQuest(progress: MainQuestProgress, id: MainQuestId): MainQuestProgress {
  return progress[id] ? progress : { ...progress, [id]: 'complete' };
}

export function rememberPillBrewed(progress: MainQuestProgress, results: readonly AlchemyResult[]) {
  return results.some(({ pillId }) => !PILL_MAP[pillId].isWaste) ? rememberQuest(progress, 'first_pill') : progress;
}

export function rememberTechnique(progress: MainQuestProgress, equipped: readonly string[]) {
  return equipped.some(nonStarter) ? rememberQuest(progress, 'new_technique') : progress;
}

function firstGeneration(cave: CaveEvalSummary) {
  return cave.relations.some(({ kind }) => kind === 'generate');
}

export function rememberCaveGeneration(state: GameState, caveGrid: GameState['caveGrid']) {
  return !state.mainQuest.first_generation && firstGeneration(evaluateGameCave({ ...state, caveGrid }))
    ? rememberQuest(state.mainQuest, 'first_generation') : state.mainQuest;
}

type Progress = [current: number, target: number];
type Measure = (state: GameState, cave?: CaveEvalSummary) => Progress;
type PathFacts = ReturnType<typeof pathGates>;
const pathFacts = (s: GameState, c?: CaveEvalSummary) => pathGates(s, canStartAscension, c?.totalQiPerSec, c);
type Locate = (state: GameState, cave?: CaveEvalSummary, pass?: PathFacts) => QuestRoute;

function reading(state: GameState, step: MainQuestStep, cave?: CaveEvalSummary): Progress {
  return FIXED_GOALS[step.id][0](state, cave);
}

function accomplished(state: GameState, step: MainQuestStep, cave?: CaveEvalSummary) {
  if (state.mainQuest[step.id]) return true;
  const [current, target] = reading(state, step, cave);
  return current >= target;
}

export function rememberBeforeRebirth(state: GameState): MainQuestProgress {
  const cave = evaluateGameCave(state);
  return MAIN_QUEST.reduce((progress, step) => accomplished(state, step, cave) || step.id === 'deity_or_rebirth'
    ? rememberQuest(progress, step.id) : progress, state.mainQuest);
}

export function currentStep(state: GameState) {
  const step = MAIN_QUEST.find(({ id }) => {
    const status = state.mainQuest[id];
    return status !== 'claimed' && status !== 'archived';
  });
  return step && state.grandTowerScale === 600 ? { ...step, title: titleFor(state, step.id, step.title) } : step;
}

// Keep UI-facing diagnostics in the on-demand preview. These are internal
// finite rule outcomes, not persisted IDs or a configurable rule table.
const enum RewardGate { Open, Incomplete, Capacity, UnknownTarget, InvalidChoice, AlreadyClaimed, SystemLocked }
export type RewardGateLabels = {
  [RewardGate.Open]: null; [RewardGate.Incomplete]: 'incomplete'; [RewardGate.Capacity]: 'capacity';
  [RewardGate.UnknownTarget]: 'unknown-target'; [RewardGate.InvalidChoice]: 'invalid-choice';
  [RewardGate.AlreadyClaimed]: 'already-claimed'; [RewardGate.SystemLocked]: 'system-locked';
};

/** Room before the transaction (dew is fractional during normal cultivation). */
export const dewRoom = (state: Pick<GameState, 'timeDew'>) => Math.max(0, TIME_DEW_CAP - state.timeDew);

export function fixedBlock(state: GameState, step: MainQuestStep) {
  if (!accomplished(state, step)) return RewardGate.Incomplete;
  return step.reward.kind === 'dew' && step.reward.amount > dewRoom(state) ? RewardGate.Capacity : RewardGate.Open;
}

export function fixedRewardReady(state: GameState) {
  const step = currentStep(state);
  return step && !fixedBlock(state, step) ? payableStep(state, step) : null;
}

// All-or-nothing capacity is checked before entering this common resource ledger.
// Keep quest settlement independent of the item catalogue, which imports
// curated picks and indirectly the quest engine during module initialization.
export function forgeAvailable(s: GameState): boolean {
  return s.realmIndex >= 2 || s.unlockedSystems.includes('forge') || s.relicEssence > 0 ||
    s.reincarnationCount > 0 || s.ascensionCount > 0 ||
    !!s.relicLifetime?.items.some(o => o.owner === 'self' && o.phase === 'body' &&
      (o.enhance ?? 0) >= Math.min(15, enhanceCapFor(o, s)));
}

type Supplies = Partial<Record<'stones' | 'dew' | 'essence' | 'grass' | 'spirit', number>>;

/** Quest-only exchange at settlement time. One green seed, or the stone/essence
 * ratio of a two-star upgrade. Never convert an existing balance. */
export function questSupplies(s: GameState, reward: Supplies): Supplies {
  let { stones = 0, grass = 0, essence = 0 } = reward;
  if (s.realmIndex < 2) {
    if (grass && !s.unlockedSystems.includes('cave')) {
      stones += grass * HERB_MAP.green_spirit_grass.seedCostStones;
      grass = 0;
    }
    if (essence && !forgeAvailable(s)) {
      stones += essence * 4;
      essence = 0;
    }
  }
  return { stones, grass, essence, dew: reward.dew, spirit: reward.spirit };
}

export function payableStep(s: GameState, step: MainQuestStep): MainQuestStep {
  if (step.reward.kind !== 'grass') return step;
  const { stones } = questSupplies(s, { grass: step.reward.amount });
  // The store receipt accepts only literal catalogue rows, but renders a numeric reward.
  return stones ? { ...step, reward: { kind: 'stones', amount: stones } } as MainQuestStep : step;
}

function withSupplies(s: GameState, patch: Partial<GameState>, reward: Supplies) {
  const { stones, dew, essence, grass, spirit } = questSupplies(s, reward);
  if (stones) patch.spiritStones = s.spiritStones + stones;
  if (dew) patch.timeDew = s.timeDew + dew;
  if (essence) patch.relicEssence = s.relicEssence + essence;
  if (spirit) patch.spirit = s.spirit + spirit;
  if (grass) patch.herbs = { ...s.herbs, green_spirit_grass: (s.herbs.green_spirit_grass ?? 0) + grass };
  return patch;
}

/** @internal Materialize a previously checked step without inventing historical input. */
export function fixedRewardPatch(s: GameState, step: MainQuestStep, archive = false) {
  return withSupplies(s, { mainQuest: { ...s.mainQuest, [step.id]: archive ? 'archived' : 'claimed' } },
    { [step.reward.kind]: step.reward.amount });
}

export function claimQuestReward(state: GameState, id: MainQuestId): Partial<GameState> | null {
  const step = fixedRewardReady(state);
  return step?.id === id ? fixedRewardPatch(state, step) : null;
}

function meridianRoute(state: GameState) {
  const next = affordableMeridians(state)[0];
  return next ? route('meridian', `meridian-${next.id}`, `点亮${next.name}`) : meditate();
}

function caveCellRoute(cell: GridPosition, hint: string) {
  return route('cave', `cave-cell-${cell.row}-${cell.col}`, hint);
}

function placementRoute(state: GameState, buildingId: string, cell: GridPosition, hint: string) {
  const building = CAVE_BUILDING_MAP[buildingId];
  const gap = Math.ceil(caveBuildPayment(state, buildingId).stones - state.spiritStones);
  if (gap > 0) return tower(`建${building.name}还差 ${gap} 灵石，入塔攒石`);
  return state.selectedBuildingId === buildingId ? caveCellRoute(cell, hint)
    : route('cave', `cave-building-${buildingId}`, `选${building.name}`);
}

const adjacent = (a: GridPosition, b: GridPosition) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

function generationRoute(state: GameState) {
  const cells = state.caveGrid.flat();
  const occupied=caveOccupants(state.caveGrid);
  const empty = cells.filter(cell=>!occupied.has(cavePositionKey(cell)));
  const order = generationOrder(caveRules(state).reversed);
  for (const placed of cells) {
    if (!placed.buildingId) continue;
    const near = empty.find((cell) => adjacent(placed, cell));
    if (!near) continue;
    const index = order.indexOf(CAVE_BUILDING_MAP[placed.buildingId].element);
    const next = CAVE_BUILDINGS.find(({ element }) => element === order[(index + 1) % order.length])!;
    return placementRoute(state, next.id, near, `在此摆${next.name}`);
  }
  const pairStart = empty.find((cell) => empty.some((neighbor) => adjacent(cell, neighbor)));
  return pairStart ? placementRoute(state, 'spirit_spring', pairStart, '在此摆灵泉')
    : route('cave', 'cave-remove', '腾出两格相邻空地');
}

function plantRoute(state: GameState) {
  const cells = state.caveGrid.flat();
  const plots = cells.filter((cell) => cell.buildingId === 'herb_plot' && cell.farm?.keptSec === undefined);
  // A free plot takes precedence over replacing an existing plant and its accrued work.
  const plot = plots.find(cell=>!cell.farm?.herbId) ?? plots.find((cell) => cell.farm?.herbId !== state.selectedSeedId) ?? plots[0];
  if (plot) {
    if (state.selectedBuildingId === null) return route('cave', 'cave-building-herb_plot', '退出拆除，选灵田');
    const herb = HERB_MAP[state.selectedSeedId];
    if (canPlantHerb(herb, state) && state.spiritStones >= herbSeedPrice(herb, state) && plot.farm?.herbId !== herb.id) {
      return caveCellRoute(plot, `种下${herb.name}`);
    }
    const alternative = PLANTABLE_HERBS.find((seed) => seed.id !== plot.farm?.herbId &&
      canPlantHerb(seed, state) && state.spiritStones >= herbSeedPrice(seed, state));
    if (alternative) return route('cave', `cave-seed-${alternative.id}`, `选${alternative.name}种子`);
    const price = Math.min(...PLANTABLE_HERBS
      .filter(seed => seed.id !== plot.farm?.herbId && canPlantHerb(seed, state))
      .map(seed => herbSeedPrice(seed, state)));
    return price > state.spiritStones && Number.isFinite(price)
      ? tower(`买种还差 ${Math.ceil(price - state.spiritStones)} 灵石，入塔攒石`) : restoreStones();
  }
  const occupied=caveOccupants(state.caveGrid);
  const empty = cells.find(cell=>!occupied.has(cavePositionKey(cell)));
  return empty ? placementRoute(state, 'herb_plot', empty, '在空地开一块灵田')
    : route('cave', 'cave-remove', '先腾一格建灵田');
}

export function cloneRoute(state: GameState, readLetter = false) {
  if (readLetter && state.rescueEvent?.source === 'clones' && state.clones.notices.length === 1 && state.clones.notices[0].serial===state.rescueEvent.serial && !state.clones.urgentNotice) {
    return route('clones', 'clone-rescue', '先解救被困分身', '点【老祖救场】解围，待下一封游历信札再裁定');
  }
  if (readLetter && (state.clones.notices.length || state.clones.urgentNotice)) return route('clones', 'journey-letter', '打开一封信札');
  const slots = state.clones.slots.slice(0, cloneCapacity(state));
  if (!slots.length) return cultivationRoute(state);
  if (readLetter && slots.some(slot => slot.job === 'travel')) {
    return route('clones', 'journey-wait', '分身游历中，等候回信');
  }
  const travel = slots.findIndex(({ job }) => job === 'travel');
  const idle = slots.findIndex(({ job }) => job === 'idle');
  // All other active jobs are tower/furnace: if no seat is empty, keep one
  // of the already established role and suggest changing a different seat.
  const index = idle >= 0 ? idle : travel === 0 ? 1 : 0;
  return route('clones', `clone-job-${index}`, travel >= 0 ? '派另一具分身扫塔或守炉' : '将分身派去游历');
}

function firstNascentStarRoute(state: GameState): QuestRoute | null {
  if (state.realmIndex !== 5 || !firstNascentStarReady(state)) return null;
  if (state.talentPoints > 0) return route('talents', 'nascent-first-star', '点亮第一枚星印');
  if (!state.clones.notices.length && state.spirit >= DEDUCTION_SPIRIT_COST) {
    return route('talents', 'talent-enlighten', '燃念悟道，点亮第一枚星印');
  }
  return null;
}

function foundingRoute(state: GameState) {
  if (!sectFoundingUnlocked(state)) return route('sect', 'sect-found', '证宗道一重，开启山门');
  return state.spiritStones < sectFoundingCost(state) ? restoreStones() : route('sect', 'sect-found', '给山门取名');
}

function veinRoute(state: GameState) {
  const { sect } = state;
  if (!sect.name) return foundingRoute(state);
  if (!sect.disciples.length) return state.spiritStones < recruitmentCost(state) ? restoreStones() : route('sect', 'sect-recruit', '先招一位弟子');
  if (sect.expedition?.contested) return route('sect', 'sect-manifest', '查看法相降临条件');
  if (sect.expedition) return route('sect', `sect-node-${sect.expedition.veinId}`, '弟子正在出征');
  if (!sect.disciples.some((disciple) => disciple.job === 'guard')) return route('sect', 'sect-first-job', '把弟子调入护宗战堂');
  const next = SPIRIT_VEINS.find(({ id }) => availableVein(state, id));
  return next ? route('sect', `sect-node-${next.id}`, `点选${VEIN_MAP[next.id].name}出征`) : route('sect', 'sect-map', '查看灵脉版图');
}

const refineRoute = () => route('refining', 'refine-start', '为法宝引雷淬铭');

function pocketPlacementRoute(state: GameState): QuestRoute | null {
  const installed = installedPocketIds(state.caveGrid);
  const core = state.pocketCores.filter((item) => !installed.has(item.id)).sort((a, b) => b.generation - a.generation)[0];
  return core ? route('cave', `pocket-place-${core.id}`, '选核，再点空格嵌入') : null;
}

function pocketSealRoute(state: GameState, nested = false): QuestRoute {
  if (nested && !installedPocketIds(state.caveGrid).size) {
    const placement = pocketPlacementRoute(state);
    if (placement) return placement;
  }
  const draft = inspectPocketSeal(state);
  if (!draft.reason) return route('cave', 'pocket-seal', '封装当前洞府');
  if (draft.reason === 'capacity') return pocketPlacementRoute(state) ?? route('cave', 'pocket-prepare', '查看洞天核');
  return route('cave', 'pocket-prepare', draft.reason === 'output' ? '补足阵盘聚灵' : '按阵谱摆大周天');
}

function lawRoute(state: GameState): QuestRoute {
  const next = nextWeavableLaw(state);
  if (next) return route('laws', `law-weave-${next.id}`, state.learnedLaws.includes(next.id) ? '装配已悟法则' : '用道韵领悟法则');
  return route('laws', 'law-essence', '查道韵来处');
}

export function gateRoute(state: GameState, gate: BreakthroughGate): QuestRoute {
  switch (gate.id) {
    case 'qi': return meditate();
    case 'spirit': return route('meridian', 'meridian-spirit', '切到神识导流');
    case 'cycle': return meridianRoute(state);
    case 'dao-proof': {
      if (gate.system === 'combat') return tower();
      if (gate.system === 'alchemy') return furnaceRoute(state, false);
      if (gate.system === 'sect') return veinRoute(state);
      // Before opening the kiln, the alchemy seal can mean keeping a plant.
      // The cave is shared with formation, so a system id alone isn't enough.
      const proof = daoPaths(state)?.closest;
      if (proof?.id === 'alchemy') {
        const kept = state.caveGrid.flat().find(c => c.farm?.keptSec !== undefined);
        return kept ? caveCellRoute(kept, proof.clue) : plantRoute(state);
      }
      return generationRoute(state);
    }
    case 'tower':
    case 'trial_tower': return tower();
    case 'stones': return restoreStones();
    case 'cave': return generationRoute(state);
    case 'codex': return route('codex', 'codex-collection', '查看尚未收录的图鉴');
    case 'faith': return state.sect.name ? route('sect', 'sect-map', '灵脉与战堂会积攒香火') : foundingRoute(state);
    case 'veins': return veinRoute(state);
    case 'inscription': return refineRoute();
    case 'pocket': return pocketSealRoute(state, gate.required >= 2);
    case 'laws': {
      const equipped=activeLaws(state),next=nextWeavableLaw(state);
      if(equipped.length<gate.required&&next&&state.learnedLaws.includes(next.id))return lawRoute(state);
      const pending = equipped.find(({ id }) => !state.daoEvidence.verifiedLaws?.includes(id));
      return pending ? route('laws', `law-weave-${pending.id}`, `查看《${pending.name}》的真法印证`) : lawRoute(state);
    }
    default: return route(gate.system, '', gate.label);
  }
}

// Use the same doors as attemptBreakthrough; the active practice trial is an
// independent objective, not an extra mandatory condition on the next realm.
export function cultivationRoute(state: GameState, cave?: CaveEvalSummary, pass?: PathFacts): QuestRoute {
  if (state.pendingDestinyChoices.length) return route('prestige', 'destiny-choice', '先选本世命格');
  if (!REALMS[state.realmIndex + 1]) return route('prestige', 'ascend-ranks', '查看上界五重仙阶并叩关');
  const { gates, ready, requiresAscension } = pass ?? pathFacts(state, cave);
  if (ready) return requiresAscension ?
    route('prestige', 'ascend-start', '选纪元传承，叩仙门') : route('meridian', 'breakthrough', '点此破境');
  const missing = gates.find((gate) => gate.id !== 'qi' && gate.current < gate.required) ??
    gates.find((gate) => gate.current < gate.required);
  return missing ? gateRoute(state, missing) : route('meridian', 'breakthrough', '查看破境条件');
}

function furnaceRoute(state: GameState, experiment: boolean) {
  const { batch, fireMode } = state.alchemy;
  if (canSuppress(batch, state.spirit, computeDerivedStats(state).suppressionHeatRelief)) return route('alchemy', 'furnace-suppress', '趁此刻压炉');
  if (batch && !batch.autoWarm) return route('alchemy', 'furnace', '等炉火升起');
  if (experiment && alchemyExperimentsUnlocked(state)) {
    const match = HIDDEN_PILLS.find((pill) => Object.entries(pill.ingredients).every(([id, count]) => (state.herbs[id] ?? 0) >= count));
    const herbs = match && Object.keys(match.ingredients).map((id) => HERB_MAP[id].name).join('与');
    return route('alchemy', 'alchemy-experiment', herbs ? `试投${herbs}` : '查看古丹方灵材线索');
  }
  if (experiment && fireMode === 'gentle') return route('alchemy', 'furnace-fierce', '切换武火，再开炉压成上品丹');
  if (batch) return route('alchemy', 'furnace', '静候文火出丹');
  const hasHerbs = hasIngredients(PILL_MAP[state.alchemy.selectedRecipeId], state.herbs);
  if (experiment && hasHerbs) return route('alchemy', 'furnace-start', state.daoTiers.alchemy_sage === 1 ? '丹道一重已证，可寻残方' : '黄金窗口手压上品丹，破丹道一重后开启两味试药');
  return hasHerbs ? route('alchemy', 'furnace-start', '点此投药开炉') : route('alchemy', 'furnace-ingredients', '查看丹方需要的灵草');
}

// A fixed goal's reading and next legal action belong together. Chapter,
// mountain and return callers all traverse exactly these 34 definitions.
const binary = (met: boolean): Progress => [Number(met), 1];
const manualMark: Measure = () => [0, 1]; // only the recorded action can satisfy it
const realmMilestone = (index: number): [Measure, Locate] => [s => binary(s.realmIndex >= index), cultivationRoute];
type GrandGoal = keyof typeof GRAND_QUEST_STAGES;
function towerMilestone(id: GrandGoal, legacy: number | [Measure, Locate]): [Measure, Locate] {
  const [read, locate]: [Measure, Locate] = typeof legacy === 'number' ? [s => [s.bestTowerWave, legacy], () => tower()] : legacy;
  return [
    (s, cave) => s.grandTowerScale === 600
      ? [id.startsWith('abyss') ? s.abyssBestWave : s.bestTowerWave, GRAND_QUEST_STAGES[id]] : read(s, cave),
    (s, cave, pass) => s.grandTowerScale === 600 ? tower(grandQuestTitle(id)) : locate(s, cave, pass),
  ];
}
function titleFor(state: GameState, id: StoryGoal, title: string) {
  return state.grandTowerScale === 600 && Object.hasOwn(GRAND_QUEST_STAGES, id) ? grandQuestTitle(id as GrandGoal) : title;
}
const imprintMilestone = (wave: number, hint: string): [Measure, Locate] => [
  s => [s.imprintedSweepWave, wave],
  s => s.imprintedSweepWave < wave && s.bestTowerWave >= wave ? route('combat', 'tower-imprint', hint)
    : wave === ABYSS_START ? abyss(s) : tower(),
];
const nonStarter = (id: string) => id !== STARTER_TECHNIQUE;
const FIXED_GOALS: Record<MainQuestId, [Measure, Locate]> = {
  meditate: [manualMark, meditate],
  first_meridian: [s => [s.unlockedMeridians.length - 1, 1], meridianRoute],
  tower_two: towerMilestone('tower_two', 2),
  small_cycle: [
    s => [s.unlockedMeridians.includes('small_cycle') ? CYCLE_NODE_COUNT
      : Math.min(s.unlockedMeridians.length - 1, CYCLE_NODE_COUNT - 1), CYCLE_NODE_COUNT],
    (s, cave) => s.realmIndex === 0 && !affordableMeridians(s).length && s.qi >= REALMS[0].breakthroughReq.qi
      ? cultivationRoute(s, cave) : meridianRoute(s),
  ],
  foundation: realmMilestone(2),
  first_generation: [ (s, cave) => [firstGeneration(cave ?? evaluateGameCave(s)) ? 2
    : Number(s.caveGrid.flat().some(cell => cell.buildingId)), 2], generationRoute ],
  plant_herb: [manualMark, plantRoute],
  inspect_sword: [manualMark, () => route('gear', 'gear-inspect', '展开法宝详情')],
  tower_ten: towerMilestone('tower_ten', 10),
  imprint_ten: towerMilestone('imprint_ten', imprintMilestone(10, '点此拓印战绩')),
  golden_core: realmMilestone(4),
  first_pill: [s => binary(s.learnedRecipes.length > 0 ||
    Object.entries(s.pills).some(([id, count]) => count > 0 && PILL_MAP[id] && !PILL_MAP[id].isWaste)), s => furnaceRoute(s, false)],
  hidden_recipe: [s => binary(s.learnedRecipes.length > 0), s => furnaceRoute(s, true)],
  new_technique: [
    s => [s.equippedTechniques.some(nonStarter) ? 2 : Number(s.unlockedTechniques.some(nonStarter)), 2],
    s => {
      const learned = s.unlockedTechniques.find(nonStarter);
      const next = learned ?? TECHNIQUES.find(t => nonStarter(t.id) && canLearnTechnique(s, t))?.id;
      return next ? route('gear', `gear-technique-${next}`, learned ? '点此运转功法' : '点此参悟新功法') : restoreStones();
    },
  ],
  tower_twenty: towerMilestone('tower_twenty', 20),
  nascent_soul: realmMilestone(5),
  dispatch_clone: [s => [nascentCloneProgress(s), 2], s => cloneRoute(s)],
  journey_letter: [
    s => [s.clones.notices.length ? 1 : s.clones.trips > 0 ? 2 : 0, 2],
    s => s.clones.notices.length || s.clones.urgentNotice ? cloneRoute(s, true) : firstNascentStarRoute(s) ?? cloneRoute(s, true),
  ],
  deity_or_rebirth: [s => binary(s.realmIndex >= 6 || s.reincarnationCount > 0),
    (s, cave, pass = pathFacts(s, cave)) => (!pass.ready && firstNascentStarRoute(s)) || cultivationRoute(s, cave, pass)],
  found_sect: [s => binary(!!s.sect.name), foundingRoute],
  recruit_disciple: [s => binary(s.sect.disciples.length > 0),
    s => !s.sect.name ? foundingRoute(s) : s.spiritStones < recruitmentCost(s) ? restoreStones()
      : route('sect', 'sect-recruit', '点此招纳弟子')],
  first_vein: [({ sect }) => [sect.controlledVeins.length ? 4 : sect.expedition ? sect.expedition.contested ? 3 : 2
    : Number(sect.disciples.some(d => d.job === 'guard')), 4], veinRoute],
  first_inscription: [s => binary(Object.keys(s.relicInscriptions).length > 0), refineRoute],
  void_refiner: realmMilestone(VOID_REALM_INDEX),
  seal_pocket: [s => binary(s.pocketCores.length > 0), s => pocketSealRoute(s)],
  place_pocket: [s => binary(installedPocketIds(s.caveGrid).size > 0), s => pocketPlacementRoute(s) ?? pocketSealRoute(s)],
  concord_realm: realmMilestone(CONCORD_REALM_INDEX),
  weave_law: [s => binary(activeLaws(s).length > 0), lawRoute],
  nest_pocket: [s => binary(highestPocketGeneration(s) >= 2), s => pocketSealRoute(s, true)],
  mahayana_realm: realmMilestone(MAHAYANA_REALM_INDEX),
  ascend_immortal: [s => binary(s.ascensionCount > 0), cultivationRoute],
  immortal_talent: [s => binary(Object.values(s.immortalTalents).some(level => level > 0)), s => {
    const first = IMMORTAL_TALENTS.find(t => s.immortalSource >= immortalTalentCost(t, 0));
    return first ? route('prestige', `immortal-talent-${first.id}`, '用仙源铭刻天赋') : abyss(s);
  }],
  abyss_first: towerMilestone('abyss_first', [s => [s.abyssBestWave, ABYSS_START], abyss]),
  abyss_imprint: towerMilestone('abyss_imprint', imprintMilestone(ABYSS_START, '点此拓印深渊战绩')),
};

function stepRoute(state: GameState, step: MainQuestStep, cave?: CaveEvalSummary, pass?: PathFacts): QuestRoute {
  if (state.pendingDestinyChoices.length || state.realmIndex < step.realm || !state.unlockedSystems.includes(step.system)) {
    return cultivationRoute(state, cave, pass);
  }
  return FIXED_GOALS[step.id][1](state, cave, pass);
}

export function mainQuestStepRoute(state: GameState, id: MainQuestId): QuestRoute {
  const step = MAIN_QUEST.find((item) => item.id === id)!;
  return stepRoute(state, step);
}

// Keep the old optional argument for call-site compatibility. A caller's stale
// array of legacy gates cannot override the rules used by the actual action.
export function mainQuestView(state: GameState, cave = evaluateGameCave(state), _legacyGates?: BreakthroughGate[]) {
  const step = currentStep(state);
  if (!step) return null;
  const [value, max] = reading(state, step, cave);
  const ready = state.mainQuest[step.id] === 'complete' || value >= max;
  const locked = state.realmIndex < step.realm;
  const approachingRealm = locked || FIXED_GOALS[step.id][1] === cultivationRoute || step.id === 'deity_or_rebirth';
  const pass = approachingRealm && !ready ? pathFacts(state, cave) : undefined;
  const gates = pass?.gates;
  return {
    step, current: value, required: max,
    position: MAIN_QUEST.findIndex(({ id }) => id === step.id) + 1,
    total: MAIN_QUEST.length,
    ready,
    progress: ready ? 1 : gates?.length ? gates.filter(g => g.current >= g.required).length / gates.length : value / max,
    lockedUntil: locked && !ready ? REALMS[step.realm].name : undefined,
    rebirthPreview: step.id === 'deity_or_rebirth' && !ready && rebirthPreviewReady(state, cave),
    route: ready ? null : stepRoute(state, step, cave, pass),
  };
}

type ChapterOnlyGoal = Exclude<StoryGoal, MainQuestId>;
const chapterReadings: Record<ChapterOnlyGoal, Measure> = {
  chief_appointed: s => binary(s.chiefDiscipleId !== null),
  star_home: s => [s.unlockedTalents.length, 8],
  two_constellations: s => [s.litConstellations.length, 2],
  socket_core: s => [s.starCoreSockets.filter(Boolean).length, 1],
  meridian_route: s => binary(s.greaterMeridianRoute !== null),
  two_laws: s => [s.learnedLaws.length, 2], three_laws: s => [s.learnedLaws.length, 3],
  tower_fifty: s => s.grandTowerScale === 600 ? [Math.max(s.towerPeakWave, s.bestTowerWave), GRAND_QUEST_STAGES.tower_fifty] : [s.towerPeakWave, 50],
  fourth_star: s => [s.activeConstellations.length, 4],
  abyss_rank_one: s => [s.immortalRank, 1], abyss_rank_three: s => [s.immortalRank, 3], abyss_rank_five: s => [s.immortalRank, 5],
  abyss_hundred: s => [s.abyssBestWave, s.grandTowerScale === 600 ? GRAND_QUEST_STAGES.abyss_hundred : 100],
  codex_eighty: s => [s.discoveredCodex.length, 80],
  arena_streak: s => [s.arenaGauntletWins, 1],
};

export function storyGoalProgress(state: GameState, goal: StoryGoal, cave?: CaveEvalSummary): Progress {
  if (Object.hasOwn(chapterReadings, goal)) {
    return state.storyMarks.includes(goal) ? [1, 1] : chapterReadings[goal as ChapterOnlyGoal](state);
  }
  const id = goal as MainQuestId;
  return state.mainQuest[id] ? [1, 1] : FIXED_GOALS[id]?.[0](state, cave) ?? [0, 1];
}

function readChapter(state: GameState, chapter: typeof STORY_CHAPTERS[number], cave: CaveEvalSummary) {
  const steps = chapter.goals.map((id) => {
    const [current, target] = storyGoalProgress(state, id, cave);
    const step = MAIN_QUEST.find(step => step.id === id);
    const { title, system } = step ?? STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS];
    return { id, title: titleFor(state, id, title), system, current, target, completed: current >= target };
  });
  const choice = state.storyChoices[chapter.id];
  const won = state.storyBossVictories.includes(chapter.id);
  const ready = state.realmIndex >= chapter.realm && steps.every(s => s.completed);
  return { ...chapter, steps, choice, won, ready, resolved: !!choice || won, challengeReady: !!choice && !won };
}

export function storyChaptersView(state: GameState, cave = evaluateGameCave(state)) {
  return STORY_CHAPTERS.map(chapter => readChapter(state, chapter, cave));
}

/** A click/duel needs only one chapter; it uses the exact same facts as the book. */
export function storyChapterView(state: GameState, id: StoryChapterId) {
  const chapter = STORY_CHAPTERS.find(c => c.id === id);
  return chapter && readChapter(state, chapter, evaluateGameCave(state));
}

export function storyRewardDecision(state: GameState, id: StoryChapterId, choice: HeartChoice): Partial<GameState> | Exclude<RewardGate, RewardGate.Open> {
  const chapter = storyChapterView(state, id);
  if (!chapter) return RewardGate.UnknownTarget;
  if (!Object.hasOwn(chapter.choices, choice)) return RewardGate.InvalidChoice;
  if (chapter.choice) return RewardGate.AlreadyClaimed;
  if (!chapter.ready) return RewardGate.Incomplete;
  const reward = chapter.choices[choice];
  const storyChoices = { ...state.storyChoices, [id]: choice };
  if (reward.type === 'supplies') return reward.dew && reward.dew > dewRoom(state) ? RewardGate.Capacity
    : withSupplies(state, { storyChoices }, reward);
  const core = reward.type === 'core';
  if (!state.unlockedSystems.includes(core ? 'talents' : 'codex')) return RewardGate.SystemLocked;
  return core ? { storyChoices, ownedStarCores: grantStarCore(state, reward.reward) }
    : { storyChoices, ...grantCurio(state, reward.reward) };
}

export function chooseStoryPath(state: GameState, id: StoryChapterId, choice: HeartChoice): Partial<GameState> | null {
  const result = storyRewardDecision(state, id, choice);
  return typeof result === 'number' ? null : result;
}

// Fixed chapter targets, calibrated against assisted duels at the chapter's
// final milestone. A player returning with better equipment keeps that advantage.
export const STORY_ELITE_HP: Record<StoryChapterId, number> = {
  awakening: 28_000, foundation_sword: 76_000, golden_truth: 132_000,
  wandering_soul: 470_000, sect_banner: 420_000, buried_stars: 360_000,
  pocket_world: 800_000, weaving: 1_100_000, heaven_gate: 1_750_000,
  immortal_crossing: 3_100_000, upper_world: 3_100_000, primordial: 2_850_000,
};

export function storyFirstKillStones(realm: number) {
  return Math.floor(90 * 1.8 ** realm);
}

export function recordStoryVictory(state: GameState, id: StoryChapterId): Partial<GameState> | null {
  const chapter = storyChapterView(state, id);
  if (!chapter?.challengeReady) return null;
  return { ...talentPointGrant(state, 2), storyBossVictories: [...state.storyBossVictories, id],
    spiritStones: state.spiritStones + storyFirstKillStones(chapter.realm) };
}

export function sideQuestView(state: GameState) {
  const countSet = (id: 'qingming' | 'jiuyou') => state.ownedRelics.filter((relic) => RELIC_MAP[relic]?.gearSet === id).length;
  const metrics = {
    fires: state.discoveredSpiritFires.length, qingming: countSet('qingming'), constellations: state.litConstellations.length,
    jiuyou: countSet('jiuyou'), curios: state.ownedCurios.length, disciples: state.sect.disciples.length,
    meridians: state.unlockedMeridians.length, veins: state.sect.controlledVeins.length, journeys: state.clones.trips,
    masters: state.defeatedMasters.length, depth: state.abyssBestWave, recipes: state.learnedRecipes.length,
  };
  return SIDE_QUESTS.map((quest) => {
    const claimed = state.sideQuestProgress[quest.id] ?? 0;
    const current = Math.max(metrics[quest.metric], state.sideQuestBest[quest.id] ?? 0);
    const goals = state.grandTowerScale === 600 && quest.metric === 'depth'
      ? [GRAND_QUEST_STAGES.abyss_first, rankGateWave(1, state), rankGateWave(2, state)] as const : quest.goals;
    return { ...quest, goals, current, claimed, ready: claimed < goals.length && current >= goals[claimed] };
  });
}

export function rememberStoryAchievements(state: GameState) {
  const marks = new Set(state.storyMarks);
  for (const chapter of STORY_CHAPTERS) for (const goal of chapter.goals) {
    if (marks.has(goal) || !Object.hasOwn(chapterReadings, goal)) continue;
    const [current, target] = chapterReadings[goal as ChapterOnlyGoal](state);
    if (current >= target) marks.add(goal);
  }
  const storyMarks = [...marks];
  const sideQuestBest = { ...state.sideQuestBest };
  for (const { id, current } of sideQuestView(state)) if (current > (sideQuestBest[id] ?? 0)) sideQuestBest[id] = current;
  return { storyMarks, sideQuestBest };
}

export function claimSideQuestStage(state: GameState, id: SideQuestId): Partial<GameState> | null {
  const quest = sideQuestView(state).find((candidate) => candidate.id === id);
  if (!quest?.ready) return null;
  const count = quest.claimed + 1;
  const tracking = { sideQuestProgress: { ...state.sideQuestProgress, [id]: count },
    sideQuestBest: { ...state.sideQuestBest, [id]: quest.current } };
  if (count < quest.goals.length) return { ...tracking, ...talentPointGrant(state, 1), spiritStones: state.spiritStones + 100 * count };
  const codex = [...new Set([...state.discoveredCodex, quest.codexId])];
  const [kind, reward] = quest.reward;
  const base = { ...tracking, discoveredCodex: codex };
  switch (kind) {
    case 'core': return { ...base, ownedStarCores: grantStarCore(state, reward) };
    case 'curio': return { ...base, ...grantCurio({ ...state, discoveredCodex: codex }, reward) };
    case 'relic': return { ...base,
      ...grantTreasure({ ...state, discoveredCodex: codex }, { kind: 'relic', itemId: reward, rarity: RELIC_MAP[reward].rarity }).nextState };
    case 'points': return { ...base, ...talentPointGrant(state, reward) };
  }
}

// Pure counterparts for the chronicle/stele callers. A route is a candidate
// location, never a claim that a sheet or data-guide is currently mounted.
type SideMetric = (typeof SIDE_QUESTS)[number]['metric'];
const reachable = (state: GameState, candidate: QuestRoute) =>
  state.unlockedSystems.includes(candidate.system) ? candidate : cultivationRoute(state);

function clueCandidate(state: GameState, clue: DaoClue): QuestRoute {
  if (clue.dao === 'alchemy_sage') {
    if (clue.source === 'alchemy') return route('alchemy', 'furnace-start', '开炉触发并镇住异变丹劫');
    return route('alchemy', alchemyExperimentsUnlocked(state) ? 'alchemy-experiment' : 'alchemy-clues', '查看残卷并在两味试药印证');
  }
  if (clue.dao === 'talent_sovereign') {
    const choosing = state.carriedProofId === clue.dao && !clue.starCoreId;
    return choosing
      ? route('talents', 'talents-palace', '先择定一专精星宫')
      : route('talents', 'talents-cores', '在虚空星孔镶嵌星核');
  }
  if (clue.dao === 'market_tycoon') {
    if (clue.verified) return route('market', 'market-oddity', '回坊半价购入蒙尘奇匣');
    if (clue.source === 'alchemy') return route('alchemy', 'furnace-start', '手压上品丹验真');
    if (clue.source === 'clones') return route('clones', 'clone-job-0', '遣分身游历验真');
    return route('combat', 'tower-enter', state.grandTowerScale === 600 ? '击败 1-25 及之后的妖王验真' : '斩锁妖塔第 10 层以上妖王验真');
  }
  if (clue.dao === 'cave_world') {
    const anchor = clue.anchor ? `cave-cell-${clue.anchor.row}-${clue.anchor.col}` : 'cave-wonders';
    return route('cave', anchor, '将奇观落在寻龙交汇位');
  }
  if (clue.dao === 'meridian_innate') {
    if (clue.source === 'cave') return route('cave', 'cave-layout', '运转洞府五行大周天观真纹');
    if (clue.source === 'alchemy') return route('alchemy', 'furnace-start', '手压上品丹观真纹');
    return route('combat', 'tower-enter', '击破首领定力观真纹');
  }
  if (clue.dao === 'gear_soul') {
    if (clue.source === 'arena') return route('arena', 'arena-ladder', '登台论道引出异源器魂');
    if (clue.source === 'refining') return route('refining', 'refine-start', '承雷成铭引出异源器魂');
    return route('combat', 'tower-enter', '斩妖王引出异源器魂');
  }
  return cloneRoute(state, true);
}

function proofCandidate(state: GameState, dao: SingularityId, { action, jumpSystem }: DaoObjective, now: number): QuestRoute {
  const targetSystem = jumpSystem ?? SINGULARITIES[dao].system;
  if (!state.unlockedSystems.includes(targetSystem)) return cultivationRoute(state);
  const openClue = state.daoClues.find((c) => c.dao === dao && !c.purchased && (!c.verified || dao === 'market_tycoon'));
  if (targetSystem === 'combat') {
    return route('combat', 'tower-enter', '入锁妖塔实战印证');
  }
  if (targetSystem === 'arena') {
    return route('arena', 'arena-ladder', '登台论道亲胜宿敌');
  }
  if (targetSystem === 'refining') {
    return route('refining', 'refine-start', '引雷台亲手护持承雷成铭');
  }
  if (targetSystem === 'laws') return gateRoute(state, { id: 'laws', label: '', system: 'laws', current: 0, required: 1 });

  switch (dao) {
    case 'alchemy_sage': {
      const stats = computeDerivedStats(state);
      if (action === 'recipeClue') return route('alchemy', 'alchemy-clues', '查看残卷线索并试药');
      if (action === 'experiment') {
        return route('alchemy', alchemyExperimentsUnlocked(state) ? 'alchemy-experiment' : 'alchemy-clues', '两味试药悟出古方');
      }
      if (action === 'fire' && !state.spiritFire) {
        return route('alchemy', 'alchemy-fires', '引异火入炉再手压高品丹');
      }
      if (canSuppress(state.alchemy.batch, state.spirit, stats.suppressionHeatRelief)) {
        return route('alchemy', 'furnace-suppress', '趁黄金窗口压炉');
      }
      return route('alchemy', 'furnace-start', '开炉并在黄金窗口手压');
    }
    case 'market_tycoon': {
      if (action === 'synergy') return route('codex', 'codex-synergies', '查看图鉴羁绊缺项');
      if (action === 'synthesis') return route('codex', 'codex-synthesis', '前往奇珍合炼亲手炼成');
      if (action === 'display') return route('codex', 'codex-curios', '在洞天博古架陈列同组奇珍');
      if (action === 'collection') return route('codex', 'codex-collection', '查看万象图鉴未录条目');
      if (action === 'appraisal' && openClue) return clueCandidate(state, openClue);
      const hasOddity = !!marketSlot(state.bazaar, ODDITY_SLOT_INDEX, now, true);
      return hasOddity
        ? route('market', 'market-oddity', '锁定并购入黑市奇货')
        : route('market', 'market-bazaar', '锁定并购入仙坊货品');
    }
    case 'gear_soul': {
      if (action === 'tomb') return route('gear', 'sword-tomb', '入古剑冢挑战六关');
      if (action === 'scrolls') return route('gear', 'sword-scrolls', '查看剑意残卷收藏与装配');
      if (action === 'paths') return route('gear', 'sword-arts', '核对剑道修习与双路实证');
      if (action === 'sets') return route('gear', 'gear-sets', '筛选套装凑齐四件');
      if (action === 'mastery') {
        const main = state.mainTechniqueId ?? state.equippedTechniques[0] ?? state.unlockedTechniques[0];
        return main
          ? route('gear', `gear-technique-${main}`, '打开主修功法悟道择秘诀')
          : route('gear', 'gear-techniques', '切到功法页设为主修');
      }
      const relicId = state.natalWeaponId ?? state.equippedBySlot.weapon ?? state.ownedRelics[0];
      return relicId
        ? route('gear', `loot-relic-${relicId}`, '打开本命道兵祭炼或锁魂洗练')
        : route('gear', 'gear-inspect', '检视法宝并祭炼');
    }
    case 'cave_world': {
      if (action === 'wonder') {
        return openClue
          ? clueCandidate(state, openClue)
          : route('cave', 'cave-wonders', '选洞府奇观落位交汇处');
      }
      if (action === 'pocket') {
        return route('cave', 'pocket-seal', '打开洞天核封装或嵌回新阵');
      }
      if (action === 'formation') {
        return route('cave', 'cave-layout', '打开阵法参谋照阵谱摆阵');
      }
      return route('cave', 'cave-grid', '点击建筑一键升阶');
    }
    case 'meridian_innate': {
      if (action === 'temper') return route('meridian', 'meridian-temper', '灵气满溢后点淬体');
      if (action === 'overclock') return route('meridian', 'meridian-overclock', '为经脉灵纹注能');
      if (action === 'routes') return route('meridian', 'meridian-routes', '切换大周天行气路线');
      if (action === 'trace' && openClue) return clueCandidate(state, openClue);
      if (action === 'regular') return route('meridian', 'meridian-regular', '切十二正经冲穴');
      if (action === 'extra') return route('meridian', 'meridian-extraordinary', '切奇经八脉冲任督大周天');
      return route('meridian', 'meridian-map', '打开经脉周天图冲穴');
    }
    case 'talent_sovereign': {
      if (action === 'core') return route('talents', 'talents-cores', '在虚空星孔镶嵌星核');
      if (action === 'constellation') return route('talents', 'talents-constellations', '点亮并迎入十二星宿');
      if (action === 'fusion') return route('talents', 'talents-hybrid', '点亮跨系融合星印');
      return route('talents', 'talents-palace', '在专精星宫投入星印');
    }
    case 'sect_court': {
      if (targetSystem === 'clones') {
        if (action === 'letter') return cloneRoute(state, true);
        const assigned = state.clones.slots.slice(0, cloneCapacity(state)).findIndex(slot => slot.job === 'tower' || slot.job === 'furnace');
        return route('clones', assigned < 0 ? cloneRoute(state).anchor : `clone-job-${assigned}`, '派遣分身扫塔或守炉');
      }
      if (!state.sect.name) return foundingRoute(state);
      if (action === 'tournament') return route('sect', 'sect-tournament', '报名九州宗门大比');
      if (action === 'stele') return route('sect', 'sect-legacy', '查看祖庭英灵谱并留碑');
      if (action === 'defense') {
        return state.sectInvasion
          ? route('sect', 'sect-defense', '亲临守山击退外宗')
          : route('sect', 'sect-map', '占脉迎击外宗或救场');
      }
      if ((action === 'teach') && state.sect.disciples.length > 0) {
        const pick = state.sect.disciples.find(({ id }) => !state.sectTeaching[id]?.art || !state.sectTeaching[id]?.relicId) ?? state.sect.disciples[0];
        return route('sect', `sect-disciple-${pick.id}`, '为弟子授业赐宝或任首席');
      }
      if (action === 'disciple' || action === 'teach') {
        return route('sect', 'sect-recruit', '在弟子堂招徒分派岗位');
      }
      const nextVein = SPIRIT_VEINS.find(({ id }) => availableVein(state, id));
      return nextVein
        ? route('sect', `sect-node-${nextVein.id}`, `点选${VEIN_MAP[nextVein.id].name}夺脉`)
        : route('sect', 'sect-map', '在九州灵脉版图夺脉');
    }
  }
}

export function daoClueProgressRoute(state: GameState, clue: DaoClue): QuestRoute {
  return reachable(state, clueCandidate(state, clue));
}

export function daoProgressRoute(state: GameState, dao: SingularityId, objective: DaoObjective, now = state.lastSavedAt): QuestRoute {
  return reachable(state, proofCandidate(state, dao, objective, now));
}

function rankPrerequisite(state: GameState, dao: SingularityId, open: boolean, fallback: QuestRoute): QuestRoute {
  if (open) return fallback;
  const { detail, ready, canExam } = daoTierStatus(state, dao);
  if (!detail?.realmMet || !state.unlockedSystems.includes(detail.system)) return cultivationRoute(state);
  const unmet = detail.checklist.find(proof => !proof.met);
  return !ready && !canExam && unmet ? daoProgressRoute(state, dao, unmet) : fallback;
}

function sectPrerequisite(state: GameState) {
  return rankPrerequisite(state, 'sect_court', sectFoundingUnlocked(state), foundingRoute(state));
}

export function storyProgressRoute(state: GameState, goalId: StoryGoal): QuestRoute {
  const fixed = MAIN_QUEST.find(step => step.id === goalId);
  if (fixed) {
    if (fixed.system === 'sect' && state.unlockedSystems.includes('sect') && !state.sect.name) return sectPrerequisite(state);
    return stepRoute(state, fixed);
  }
  const extra = goalId as ChapterOnlyGoal;
  if (!state.unlockedSystems.includes(STORY_GOAL_DETAILS[extra].system)) return cultivationRoute(state);
  switch (extra) {
    case 'chief_appointed': {
      if (!state.sect.name) return sectPrerequisite(state);
      const first = state.sect.disciples[0];
      return first
        ? route('sect', `sect-disciple-${first.id}`, '任命一位亲传大弟子')
        : mainQuestStepRoute(state, 'recruit_disciple');
    }
    case 'star_home':
      return firstNascentStarRoute(state) ?? route('talents', 'talents-palace', '点亮八枚问道星印');
    case 'two_constellations':
    case 'fourth_star':
      return rankPrerequisite(state, 'talent_sovereign', starExtensionsUnlocked(state),
        route('talents', 'talents-constellations', '点亮并激活上古星宿'));
    case 'socket_core':
      return rankPrerequisite(state, 'talent_sovereign', starExtensionsUnlocked(state),
        route('talents', 'talents-cores', '在虚空星孔嵌入一枚星核'));
    case 'meridian_route':
      return state.unlockedMeridians.includes('great_cycle')
        ? route('meridian', 'meridian-routes', '运转一道大周天行气路线')
        : rankPrerequisite(state, 'meridian_innate', extraordinaryMeridiansUnlocked(state),
          route('meridian', 'meridian-extraordinary', '先贯通任督大周天'));
    case 'two_laws':
    case 'three_laws':
      return lawRoute(state);
    case 'tower_fifty':
      return route('combat', 'tower-enter', titleFor(state, 'tower_fifty', '攻破锁妖塔第 50 层'));
    case 'abyss_rank_one':
    case 'abyss_rank_three':
    case 'abyss_rank_five':
      if (REALMS[state.realmIndex + 1]) return cultivationRoute(state);
      return state.immortalRank < 5 && state.abyssBestWave < rankGateWave(state.immortalRank + 1, state) ? abyss(state)
        : route('prestige', 'ascend-ranks', '查看上界五重仙阶并叩关');
    case 'abyss_hundred':
      return state.grandTowerScale === 600 ? tower(grandQuestTitle(extra)) : abyss(state);
    case 'codex_eighty':
      return route('codex', 'codex-collection', '在万象仙录收录八十条');
    case 'arena_streak':
      return route('arena', 'arena-gauntlet', '赢得一轮群英连斩');
  }
}

function sideCandidate(state: GameState, metric: SideMetric): QuestRoute {
  switch (metric) {
    case 'fires':
      return rankPrerequisite(state, 'alchemy_sage', alchemyFireUnlocked(state),
        route('alchemy', 'alchemy-fires', '查看异火匣并收服异火'));
    case 'qingming':
      return route('gear', 'gear-sets', '筛选套装追踪青冥剑君四件');
    case 'constellations':
      return storyProgressRoute(state, 'two_constellations');
    case 'jiuyou':
      return route('gear', 'gear-sets', '筛选套装追踪九幽万蛊四件');
    case 'curios':
      return route('codex', 'codex-curios', '在洞天博古架收集与陈列奇珍');
    case 'disciples':
      return state.sect.name ? mainQuestStepRoute(state, 'recruit_disciple') : sectPrerequisite(state);
    case 'meridians':
      return route('meridian', 'meridian-map', '在经脉周天图贯通穴位');
    case 'veins':
      return state.sect.name ? veinRoute(state) : sectPrerequisite(state);
    case 'journeys':
      return cloneRoute(state, true);
    case 'masters':
      return route('arena', 'arena-ladder', '在江湖三榜击败天骄高手');
    case 'depth':
      return abyss(state);
    case 'recipes':
      return furnaceRoute(state, true);
  }
}

export function sideProgressRoute(state: GameState, metric: SideMetric): QuestRoute {
  return reachable(state, sideCandidate(state, metric));
}
