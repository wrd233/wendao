import { STORY_CHAPTERS, STORY_GOAL_DETAILS, type StoryChapterId, type StoryGoal, type HeartChoice } from '../data/mainQuest';
import { SIDE_QUESTS, type SideQuestId } from '../data/sideQuests';
import type { CurioId } from '../data/curios';
import type { StarCoreId } from '../data/starCores';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { grantStarCore } from './constellationEngine';
import { grantCurio } from './curioEngine';
import { talentPointGrant } from './talentEngine';
import { grantTreasure } from './gachaEngine';
import { ABYSS_START } from '../data/abyss';
import { IMMORTAL_TALENTS } from '../data/ascension';
import { CAVE_BUILDING_MAP, CAVE_BUILDINGS } from '../data/buildings';
import { HERB_MAP, PLANTABLE_HERBS } from '../data/herbs';
import { MAIN_QUEST, QUEST_VOLUMES, type MainQuestId, type MainQuestProgress, type MainQuestStep } from '../data/mainQuest';
import { MERIDIAN_NODES } from '../data/meridians';
import { HIDDEN_PILLS, PILL_MAP } from '../data/pills';
import { CONCORD_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { TECHNIQUES } from '../data/relicsAndTechniques';
import { SECT_FOUNDING_COST, SPIRIT_VEINS, VEIN_MAP } from '../data/sect';
import type { GameState, SystemId } from '../types/game';
import { canSuppress, hasIngredients, type AlchemyResult } from './alchemyEngine';
import { immortalTalentCost } from './ascensionEngine';
import { caveRules, evaluateGameCave, generationOrder, type CaveEvalSummary, type GridPosition } from './caveGrid';
import { checkpointUnlocked } from './combat/runRules';
import { canPlantHerb, herbSeedPrice } from './farmEngine';
import { affordableMeridians } from './meridianEngine';
import { activeLaws, nextWeavableLaw } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { addUpToCap } from './mathCurves';
import { highestPocketGeneration, inspectPocketSeal, installedPocketIds } from './pocketCosmosEngine';
import { canLearnTechnique, TIME_DEW_CAP } from './progressionEngine';
import { availableVein, recruitmentCost } from './sectEngine';
import { breakthroughGates, meetsBreakthroughRequirements, type BreakthroughGate } from './tribulationEngine';

const STARTER_TECHNIQUE = 'tech_qingyun_sword';
const CYCLE_NODE_COUNT = MERIDIAN_NODES.filter(({ id }) => id !== 'mingmen').length - 1;

export interface QuestRoute {
  system: SystemId;
  anchor: string;
  hint: string;
}

const route = (system: SystemId, anchor: string, hint: string): QuestRoute => ({ system, anchor, hint });
const tower = (hint = '点击入塔试剑') => route('combat', 'tower-enter', hint);
const abyss = (state: GameState) => checkpointUnlocked(ABYSS_START, state.bestTowerWave)
  ? route('combat', 'abyss-enter', `从第 ${ABYSS_START} 层进入深渊`)
  : tower(`先打通锁妖塔第 ${ABYSS_START - 1} 层`);
const restoreStones = () => tower('入塔积攒灵石');
const meditate = () => route('meridian', 'dantian', '点丹田吐纳');

export function rememberQuest(progress: MainQuestProgress, id: MainQuestId): MainQuestProgress {
  return progress[id] ? progress : { ...progress, [id]: 'complete' };
}

export function rememberPillBrewed(progress: MainQuestProgress, results: readonly AlchemyResult[]) {
  return results.some(({ pillId }) => !PILL_MAP[pillId].isWaste) ? rememberQuest(progress, 'first_pill') : progress;
}

export function rememberTechnique(progress: MainQuestProgress, equipped: readonly string[]) {
  return equipped.some((id) => id !== STARTER_TECHNIQUE) ? rememberQuest(progress, 'new_technique') : progress;
}

function firstGeneration(cave: CaveEvalSummary) {
  return cave.relations.some(({ kind }) => kind === 'generate');
}

export function rememberCaveGeneration(state: GameState, caveGrid: GameState['caveGrid']) {
  return !state.mainQuest.first_generation && firstGeneration(evaluateGameCave({ ...state, caveGrid }))
    ? rememberQuest(state.mainQuest, 'first_generation') : state.mainQuest;
}

function reading(state: GameState, step: MainQuestStep, cave: CaveEvalSummary): [current: number, target: number] {
  const holes = state.unlockedMeridians.length - 1;
  const reached = (realm: number): [number, number] => [Number(state.realmIndex >= realm), 1];
  const done = (value: boolean): [number, number] => [Number(value), 1];
  switch (step.id) {
    case 'meditate': return [0, 1];
    case 'first_meridian': return [holes, 1];
    case 'tower_two': return [state.bestTowerWave, 2];
    case 'small_cycle': return state.unlockedMeridians.includes('small_cycle')
      ? [CYCLE_NODE_COUNT, CYCLE_NODE_COUNT] : [Math.min(holes, CYCLE_NODE_COUNT - 1), CYCLE_NODE_COUNT];
    case 'foundation': return reached(2);
    case 'first_generation': return [firstGeneration(cave) ? 2 : Number(state.caveGrid.flat().some((cell) => cell.buildingId)), 2];
    case 'plant_herb': return [0, 1];
    case 'inspect_sword': return [0, 1];
    case 'tower_ten': return [state.bestTowerWave, 10];
    case 'imprint_ten': return [state.imprintedSweepWave, 10];
    case 'golden_core': return reached(4);
    case 'first_pill': return done(state.learnedRecipes.length > 0 ||
      Object.entries(state.pills).some(([id, count]) => count > 0 && PILL_MAP[id] && !PILL_MAP[id].isWaste));
    case 'hidden_recipe': return done(state.learnedRecipes.length > 0);
    case 'new_technique': return [
      state.equippedTechniques.some((id) => id !== STARTER_TECHNIQUE) ? 2 : Number(state.unlockedTechniques.some((id) => id !== STARTER_TECHNIQUE)), 2,
    ];
    case 'tower_twenty': return [state.bestTowerWave, 20];
    case 'nascent_soul': return reached(5);
    case 'dispatch_clone': return done(state.clones.slots.some((slot) => slot.job !== 'idle') || state.clones.trips > 0);
    case 'journey_letter': return [state.clones.trips > 0 && !state.clones.notices.length ? 2 : Number(state.clones.notices.length > 0), 2];
    case 'deity_or_rebirth': return done(state.realmIndex >= 6 || state.reincarnationCount > 0);
    case 'found_sect': return done(!!state.sect.name);
    case 'recruit_disciple': return done(state.sect.disciples.length > 0);
    case 'first_vein': return [state.sect.controlledVeins.length > 0 ? 4 : state.sect.expedition
      ? (state.sect.expedition.contested ? 3 : 2) : Number(state.sect.disciples.some((disciple) => disciple.job === 'guard')), 4];
    case 'first_inscription': return done(Object.keys(state.relicInscriptions).length > 0);
    case 'void_refiner': return reached(VOID_REALM_INDEX);
    case 'seal_pocket': return done(state.pocketCores.length > 0);
    case 'place_pocket': return done(installedPocketIds(state.caveGrid).size > 0);
    case 'concord_realm': return reached(CONCORD_REALM_INDEX);
    case 'weave_law': return done(activeLaws(state).length > 0);
    case 'nest_pocket': return done(highestPocketGeneration(state) >= 2);
    case 'mahayana_realm': return reached(MAHAYANA_REALM_INDEX);
    case 'ascend_immortal': return done(state.ascensionCount > 0);
    case 'immortal_talent': return done(Object.values(state.immortalTalents).some((level) => level > 0));
    case 'abyss_first': return [state.abyssBestWave, 61];
    case 'abyss_imprint': return [state.imprintedSweepWave, 61];
  }
}

function accomplished(state: GameState, step: MainQuestStep, cave: CaveEvalSummary) {
  if (state.mainQuest[step.id]) return true;
  const [current, target] = reading(state, step, cave);
  return current >= target;
}

export function rememberBeforeRebirth(state: GameState): MainQuestProgress {
  const cave = evaluateGameCave(state);
  return MAIN_QUEST.reduce((progress, step) => accomplished(state, step, cave) || step.id === 'deity_or_rebirth'
    ? rememberQuest(progress, step.id) : progress, state.mainQuest);
}

export function migrateMainQuest(state: GameState): MainQuestProgress {
  const cave = evaluateGameCave(state);
  const chapter = [...QUEST_VOLUMES].reverse().find(({ realm }) => realm <= state.realmIndex)?.realm ?? 0;
  const progress: MainQuestProgress = {};
  if (state.unlockedMeridians.length > 1 || state.bestTowerWave > 0 || state.realmIndex > 0 || state.reincarnationCount > 0) {
    progress.meditate = 'archived';
  }
  if (state.caveGrid.flat().some((cell) => !!cell.farm?.herbId)) progress.plant_herb = 'archived';
  for (const step of MAIN_QUEST) {
    if ((state.realmIndex >= VOID_REALM_INDEX && step.realm < VOID_REALM_INDEX) ||
      step.realm < chapter || accomplished(state, step, cave)) progress[step.id] = 'archived';
  }
  return progress;
}

export function normalizeMainQuest(value: unknown): MainQuestProgress {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const progress: MainQuestProgress = {};
  for (const { id } of MAIN_QUEST) {
    const status = raw[id];
    if (status === 'complete' || status === 'claimed' || status === 'archived') progress[id] = status;
  }
  return progress;
}

const currentStep = (state: GameState) => MAIN_QUEST.find((step) => {
  const status = state.mainQuest[step.id];
  return status !== 'claimed' && status !== 'archived';
});

export function claimQuestReward(state: GameState, id: MainQuestId): Partial<GameState> | null {
  const step = currentStep(state);
  if (step?.id !== id || !accomplished(state, step, evaluateGameCave(state))) return null;
  return grantQuestReward(state, step);
}

function grantQuestReward(state: GameState, step: MainQuestStep): Partial<GameState> {
  const mainQuest: MainQuestProgress = { ...state.mainQuest, [step.id]: 'claimed' };
  const { kind, amount } = step.reward;
  switch (kind) {
    case 'stones': return { mainQuest, spiritStones: state.spiritStones + amount };
    case 'dew': return { mainQuest, timeDew: addUpToCap(state.timeDew, amount, TIME_DEW_CAP) };
    case 'grass': return { mainQuest, herbs: { ...state.herbs, green_spirit_grass: (state.herbs.green_spirit_grass ?? 0) + amount } };
    case 'spirit': return { mainQuest, spirit: state.spirit + amount };
  }
}

export function reconcileLegacyVolumes(state: GameState): GameState {
  let next = state;
  for (const step of MAIN_QUEST) {
    if (step.realm >= VOID_REALM_INDEX) break;
    const status = next.mainQuest[step.id];
    if (status === 'complete') next = { ...next, ...grantQuestReward(next, step) };
    if (!status) next = { ...next, mainQuest: { ...next.mainQuest, [step.id]: 'archived' } };
  }
  return next;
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
  if (state.spiritStones < building.costStones) return restoreStones();
  return state.selectedBuildingId === buildingId ? caveCellRoute(cell, hint)
    : route('cave', `cave-building-${buildingId}`, `选${building.name}`);
}

const adjacent = (a: GridPosition, b: GridPosition) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

function generationRoute(state: GameState) {
  const cells = state.caveGrid.flat();
  const empty = cells.filter((cell) => !cell.buildingId);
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
  const plots = cells.filter((cell) => cell.buildingId === 'herb_plot');
  const plot = plots.find((cell) => cell.farm?.herbId !== state.selectedSeedId) ?? plots[0];
  if (plot) {
    if (state.selectedBuildingId === null) return route('cave', 'cave-building-herb_plot', '退出拆除，选灵田');
    const herb = HERB_MAP[state.selectedSeedId];
    if (canPlantHerb(herb, state) && state.spiritStones >= herbSeedPrice(herb, state) && plot.farm?.herbId !== herb.id) {
      return caveCellRoute(plot, `种下${herb.name}`);
    }
    const alternative = PLANTABLE_HERBS.find((seed) => seed.id !== plot.farm?.herbId &&
      canPlantHerb(seed, state) && state.spiritStones >= herbSeedPrice(seed, state));
    return alternative ? route('cave', `cave-seed-${alternative.id}`, `选${alternative.name}种子`) : restoreStones();
  }
  const empty = cells.find((cell) => !cell.buildingId);
  return empty ? placementRoute(state, 'herb_plot', empty, '在空地开一块灵田')
    : route('cave', 'cave-remove', '先腾一格建灵田');
}

function cloneRoute(state: GameState, readLetter = false) {
  if (readLetter && state.clones.notices.length) return route('clones', 'journey-letter', '打开一封信札');
  if (readLetter && state.clones.slots.some((slot) => slot.job === 'travel')) {
    return route('clones', 'journey-wait', '分身游历中，等候回信');
  }
  const idle = state.clones.slots.slice(0, 2).findIndex((slot) => slot.job === 'idle');
  return route('clones', `clone-job-${Math.max(0, idle)}`, '将分身派去游历');
}

function veinRoute(state: GameState) {
  const { sect } = state;
  if (!sect.name) return state.spiritStones < SECT_FOUNDING_COST ? restoreStones() : route('sect', 'sect-found', '给山门取名');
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
    case 'qi': return state.realmIndex < 2 ? meditate() : route('cave', 'cave-grid', '布置相生阵，加快吐纳');
    case 'spirit': return route('meridian', 'meridian-spirit', '切到神识导流');
    case 'cycle': return meridianRoute(state);
    case 'tower':
    case 'trial_tower': return tower();
    case 'stones': return restoreStones();
    case 'cave': return generationRoute(state);
    case 'codex': return route('codex', 'codex-collection', '查看尚未收录的图鉴');
    case 'faith': return route('sect', 'sect-map', '灵脉与战堂会积攒香火');
    case 'veins': return veinRoute(state);
    case 'inscription': return refineRoute();
    case 'pocket': return pocketSealRoute(state, gate.required >= 2);
    case 'laws': return lawRoute(state);
    default: return route(gate.system, '', gate.label);
  }
}

function nextBreakthroughRoute(state: GameState, gates: BreakthroughGate[]) {
  if (meetsBreakthroughRequirements(state, gates)) return state.realmIndex === MAHAYANA_REALM_INDEX ?
    route('prestige', 'ascend-start', '选纪元传承，叩仙门') : route('meridian', 'breakthrough', '点此破境');
  const missing = gates.find((gate) => gate.id !== 'qi' && gate.current < gate.required) ??
    gates.find((gate) => gate.current < gate.required);
  return missing ? gateRoute(state, missing) : route('meridian', 'breakthrough', '查看破境条件');
}

function furnaceRoute(state: GameState, experiment: boolean) {
  if (state.alchemy.batch && canSuppress(state.alchemy.batch, state.spirit, computeDerivedStats(state).suppressionHeatRelief)) return route('alchemy', 'furnace-suppress', '趁此刻压炉');
  if (state.alchemy.batch) return route('alchemy', 'furnace', '等炉火升起');
  if (experiment) {
    const match = HIDDEN_PILLS.find((pill) => Object.entries(pill.ingredients).every(([id, count]) => (state.herbs[id] ?? 0) >= count));
    const herbs = match && Object.keys(match.ingredients).map((id) => HERB_MAP[id].name).join('与');
    return route('alchemy', 'alchemy-experiment', herbs ? `试投${herbs}` : '查看古丹方灵材线索');
  }
  const hasHerbs = hasIngredients(PILL_MAP[state.alchemy.selectedRecipeId], state.herbs);
  return hasHerbs ? route('alchemy', 'furnace-start', '点此投药开炉') : route('alchemy', 'furnace-ingredients', '查看丹方需要的灵草');
}

function stepRoute(state: GameState, step: MainQuestStep, gates: BreakthroughGate[]) {
  if (state.pendingDestinyChoices.length) return route('prestige', 'destiny-choice', '先选本世命格');
  if (state.realmIndex < step.realm || !state.unlockedSystems.includes(step.system)) return nextBreakthroughRoute(state, gates);
  switch (step.id) {
    case 'meditate': return meditate();
    case 'first_meridian': return meridianRoute(state);
    case 'small_cycle': return state.realmIndex === 0 && !affordableMeridians(state).length && state.qi >= REALMS[0].breakthroughReq.qi
      ? nextBreakthroughRoute(state, gates) : meridianRoute(state);
    case 'tower_two':
    case 'tower_ten':
    case 'tower_twenty': return tower();
    case 'imprint_ten': return route('combat', 'tower-imprint', '点此拓印战绩');
    case 'first_generation': return generationRoute(state);
    case 'plant_herb': return plantRoute(state);
    case 'inspect_sword': return route('gear', 'gear-inspect', '展开法宝详情');
    case 'first_pill': return furnaceRoute(state, false);
    case 'hidden_recipe': return furnaceRoute(state, true);
    case 'new_technique': {
      const learned = state.unlockedTechniques.find((id) => id !== STARTER_TECHNIQUE);
      const next = TECHNIQUES.find((technique) => technique.id !== STARTER_TECHNIQUE && canLearnTechnique(state, technique));
      return learned || next ? route('gear', `gear-technique-${learned ?? next!.id}`, learned ? '点此运转功法' : '点此参悟新功法')
        : restoreStones();
    }
    case 'dispatch_clone': return cloneRoute(state);
    case 'journey_letter': return cloneRoute(state, true);
    case 'found_sect': return state.spiritStones < SECT_FOUNDING_COST ? restoreStones() : route('sect', 'sect-found', '给山门取名');
    case 'recruit_disciple': return state.spiritStones < recruitmentCost(state) ? restoreStones() : route('sect', 'sect-recruit', '点此招纳弟子');
    case 'first_vein': return veinRoute(state);
    case 'first_inscription': return refineRoute();
    case 'seal_pocket': return pocketSealRoute(state);
    case 'place_pocket': return pocketPlacementRoute(state) ?? pocketSealRoute(state);
    case 'nest_pocket': return pocketSealRoute(state, true);
    case 'weave_law': return lawRoute(state);
    case 'immortal_talent': {
      const first = IMMORTAL_TALENTS.find((talent) => state.immortalSource >= immortalTalentCost(talent, 0));
      return first ? route('prestige', `immortal-talent-${first.id}`, '用仙源铭刻天赋')
        : abyss(state);
    }
    case 'abyss_first': return abyss(state);
    case 'abyss_imprint': return route('combat', 'tower-imprint', '点此拓印深渊战绩');
    case 'foundation':
    case 'golden_core':
    case 'nascent_soul':
    case 'deity_or_rebirth':
    case 'void_refiner':
    case 'concord_realm':
    case 'mahayana_realm':
    case 'ascend_immortal': return nextBreakthroughRoute(state, gates);
  }
}

const BREAKTHROUGH_STEPS: readonly MainQuestId[] = [
  'foundation', 'golden_core', 'nascent_soul', 'deity_or_rebirth', 'void_refiner', 'concord_realm', 'mahayana_realm', 'ascend_immortal',
];

export function mainQuestView(state: GameState, cave = evaluateGameCave(state), gates = breakthroughGates(state, cave.totalQiPerSec)) {
  const step = currentStep(state);
  if (!step) return null;
  const [value, max] = reading(state, step, cave);
  const ready = state.mainQuest[step.id] === 'complete' || value >= max;
  const locked = state.realmIndex < step.realm;
  const approachingRealm = locked || BREAKTHROUGH_STEPS.includes(step.id);
  const gateProgress = gates.filter((gate) => gate.current >= gate.required).length;
  return {
    step,
    position: MAIN_QUEST.indexOf(step) + 1,
    total: MAIN_QUEST.length,
    ready,
    progress: ready ? 1 : approachingRealm && gates.length ? gateProgress / gates.length : value / max,
    lockedUntil: locked && !ready ? REALMS[step.realm].name : undefined,
    route: ready ? null : stepRoute(state, step, gates),
  };
}

export function storyGoalProgress(state: GameState, goal: StoryGoal, cave = evaluateGameCave(state)): [number, number] {
  const legacy = MAIN_QUEST.find(({ id }) => id === goal);
  if (legacy) return state.mainQuest[legacy.id] ? [1, 1] : reading(state, legacy, cave);
  if (state.storyMarks.includes(goal)) return [1, 1];
  switch (goal) {
    case 'chief_appointed': return [Number(state.chiefDiscipleId !== null), 1];
    case 'star_home': return [state.unlockedTalents.length, 8];
    case 'two_constellations': return [state.litConstellations.length, 2];
    case 'socket_core': return [state.starCoreSockets.filter(Boolean).length, 1];
    case 'meridian_route': return [Number(state.greaterMeridianRoute !== null), 1];
    case 'two_laws': return [state.learnedLaws.length, 2];
    case 'three_laws': return [state.learnedLaws.length, 3];
    case 'tower_fifty': return [state.towerPeakWave, 50];
    case 'fourth_star': return [state.activeConstellations.length, 4];
    case 'abyss_rank_one': return [state.immortalRank, 1];
    case 'abyss_rank_three': return [state.immortalRank, 3];
    case 'abyss_rank_five': return [state.immortalRank, 5];
    case 'abyss_hundred': return [state.abyssBestWave, 100];
    case 'codex_eighty': return [state.discoveredCodex.length, 80];
    case 'arena_streak': return [state.arenaGauntletWins, 1];
    default: return [0, 1];
  }
}

export function storyChaptersView(state: GameState) {
  const cave = evaluateGameCave(state);
  return STORY_CHAPTERS.map((chapter) => {
    const steps = chapter.goals.map((id) => {
      const [current, target] = storyGoalProgress(state, id, cave);
      const legacy = MAIN_QUEST.find((step) => step.id === id);
      const { title, system } = legacy ?? STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS];
      return { id, title, system, current, target, completed: current >= target };
    });
    const choice = state.storyChoices[chapter.id];
    const won = state.storyBossVictories.includes(chapter.id);
    const ready = state.realmIndex >= chapter.realm && steps.every(({ completed }) => completed);
    return { ...chapter, steps, choice, won, ready, challengeReady: ready && !!choice && !won };
  });
}

export function chooseStoryPath(state: GameState, id: StoryChapterId, choice: HeartChoice): Partial<GameState> | null {
  const chapter = storyChaptersView(state).find((candidate) => candidate.id === id);
  if (!chapter?.ready || chapter.choice || !Object.hasOwn(chapter.choices, choice)) return null;
  const reward = chapter.choices[choice];
  const patch = reward.type === 'core' ? { ownedStarCores: grantStarCore(state, reward.reward as StarCoreId) }
    : grantCurio(state, reward.reward as CurioId);
  return { ...patch, storyChoices: { ...state.storyChoices, [id]: choice } };
}

export function recordStoryVictory(state: GameState, id: StoryChapterId): Partial<GameState> | null {
  const chapter = storyChaptersView(state).find((candidate) => candidate.id === id);
  if (!chapter?.challengeReady) return null;
  return { ...talentPointGrant(state, 2), storyBossVictories: [...state.storyBossVictories, id],
    spiritStones: state.spiritStones + Math.floor(90 * 1.8 ** chapter.realm) };
}

export function sideQuestView(state: GameState) {
  const countSet = (id: 'qingming' | 'jiuyou') => state.ownedRelics.filter((relic) => RELIC_MAP[relic]?.gearSet === id).length;
  const metrics = {
    fires: state.spiritFires.length, qingming: countSet('qingming'), constellations: state.litConstellations.length,
    jiuyou: countSet('jiuyou'), curios: state.ownedCurios.length, disciples: state.sect.disciples.length,
    meridians: state.unlockedMeridians.length, veins: state.sect.controlledVeins.length, journeys: state.clones.trips,
    masters: state.defeatedMasters.length, depth: state.abyssBestWave, recipes: state.learnedRecipes.length,
  };
  return SIDE_QUESTS.map((quest) => {
    const claimed = state.sideQuestProgress[quest.id] ?? 0;
    const current = Math.max(metrics[quest.metric], state.sideQuestBest[quest.id] ?? 0);
    return { ...quest, current, claimed, ready: claimed < quest.goals.length && current >= quest.goals[claimed] };
  });
}

export function rememberStoryAchievements(state: GameState) {
  const cave = evaluateGameCave(state);
  const storyMarks = [...new Set([...state.storyMarks, ...STORY_CHAPTERS.flatMap(({ goals }) =>
    goals.filter((id) => {
      if (MAIN_QUEST.some((step) => step.id === id)) return false;
      const [current, target] = storyGoalProgress(state, id, cave);
      return current >= target;
    }))])];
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
      permanentRelicIds: [...new Set([...state.permanentRelicIds, reward])],
      ...grantTreasure({ ...state, discoveredCodex: codex }, { kind: 'relic', itemId: reward, rarity: RELIC_MAP[reward].rarity }).nextState };
    case 'points': return { ...base, ...talentPointGrant(state, reward) };
  }
}
