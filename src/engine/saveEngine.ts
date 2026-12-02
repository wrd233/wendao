import { STORY_CHAPTERS, STORY_CHAPTER_MAP, type StoryChapterId, type HeartChoice, type StoryGoal } from '../data/mainQuest';
import { SIDE_QUESTS, type SideQuestId } from '../data/sideQuests';
import { specialTowerFloor } from '../data/roguelike';
import { CURIO_MAP, type CurioId } from '../data/curios';
import { CODEX_MILESTONES, curioSlots } from './curioEngine';
import { equipmentPatch, normalizeEquipment } from './gearSetEngine';
import { CONSTELLATION_MAP, CONSTELLATION_POINT_COST, type ConstellationId } from '../data/constellations';
import { STAR_CORE_MAP, type StarCoreId } from '../data/starCores';
import { constellationSlots, emptyStarCoreSockets, normalizeStarCoreSockets, TALENT_PRESET_LIMIT } from './constellationEngine';
import { SPIRIT_FIRES, type SpiritFireId } from '../data/alchemyDepth';
import { REFORGE_AFFIXES, type RelicAffix, type RelicAffixes } from '../data/gearDepth';
import { ARENA_MASTER_MAP, type MasterId } from '../data/arena';
import { MAX_SCHOOL_RANK, SCHOOL_TRIAL_MAP, SCHOOLS, type SchoolId, type SchoolRank } from '../data/schools';
import { DEDUCTION_EXCHANGE_LIMIT, TALENT_MAP, TALENT_POINT_LIMIT } from '../data/talents';
import { CURATED_OPTION_MAP } from './curatedPickEngine';
import { normalizeTalentAllocation, realmTalentMilestones, towerTalentMilestones } from './talentEngine';
import { BLACK_MARKET_PRODUCT_MAP, BAZAAR_FREE_REROLLS, BAZAAR_PRODUCT_MAP, BAZAAR_SLOT_COUNT, bazaarTargets } from '../data/bazaar';
import { EPIC_PITY, MAX_ITEM_STARS, MYTHIC_PITY, TOWER_BOSS_INTERVAL } from '../data/gacha';
import { ARCHETYPE_LABEL } from '../data/roguelike';
import { seededRandom } from '../utils/random';
import { createBazaarState, makeBazaarSlot, schoolBazaarDiscount } from './bazaarEngine';
import { createGachaState } from './gachaEngine';
import { CLONE_JOBS, JOURNEY_MAP, MAX_JOURNEY_NOTICES } from '../data/clones';
import { ASCENSION_RITE, IMMORTAL_TALENT_MAP } from '../data/ascension';
import { POCKET_CORE_LIMIT } from '../data/balance';
import { CAVE_BUILDING_MAP, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING } from '../data/buildings';
import { CODEX_MAP } from '../data/codex';
import { DAO_UPGRADE_MAP, DESTINY_MAP } from '../data/destinies';
import { CAVE_LEYLINES, CAVE_LEYLINE_COUNT } from '../data/formations';
import { HERB_MAP } from '../data/herbs';
import { LAW_MAP, lawCodexId } from '../data/laws';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../data/longevity';
import { ALL_MERIDIANS, GREATER_MERIDIAN_ROUTES, type GreaterMeridianRoute } from '../data/meridians';
import { FIRE_MODES, PILL_MAP } from '../data/pills';
import { DISCIPLE_JOBS, DISCIPLE_TRAITS, FAITH_CAP, MAX_DISCIPLE_RANK, MAX_DISCIPLES, SECT_CYCLE_SECONDS, SPIRIT_ROOTS, VEIN_MAP } from '../data/sect';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../data/refining';
import { PRACTICE_TRIAL_MAP } from '../data/trials';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { AlchemyBatch, CaveBlueprint, CaveLeyline, FireMode, FurnaceWarmup, GameState, LogEntry, PocketCore, SystemId, TribulationState } from '../types/game';
import { isKnownRecipe } from './alchemyEngine';
import { validEpochInheritance } from './ascensionEngine';
import { createCloneState } from './cloneEngine';
import { createSectState } from './sectEngine';
import type { AscensionTrial, CloneJob, CloneState, DiscipleJob, EpochInheritance,
  LightningState, RefiningTrial, RelicInscription, SectState } from '../types/longLife';
import { CAVE_EXPANSION, hasValidFootprints } from './caveFootprint';
import { CAVE_GRID_SIZE, createEmptyCaveGrid, generateCaveLeylines } from './caveGrid';
import { checkpointUnlocked } from './combat/runRules';
import { lawSlots } from './lawEngine';
import { calculateOfflineProgress, OFFLINE_NOTICE_SEC } from './offlineEngine';
import { migrateMainQuest, normalizeMainQuest, reconcileLegacyVolumes } from './questEngine';
import { inheritanceSlots, techniqueSlots } from './trialEngine';
import { strikeDuration } from './tribulationEngine';
import { lastTowerMilestone } from './towerProgress';
import { legacySceneIntros, normalizeSceneIntros } from './sceneIntroProgress';

export const SAVE_KEY = 'wendao_changsheng_save_v1';
export const SCHEMA_VERSION = 17;
const MAX_BACKUP_SIZE = 256_000;

export function makeLog(kind: LogEntry['kind'], text: string): LogEntry {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    kind,
    text,
  };
}

export function createInitialState(now = Date.now(), leylineRandom = seededRandom(now)): GameState {
  return {
    schemaVersion: SCHEMA_VERSION,
    lastSavedAt: now,
    activeTab: 'meridian',
    unlockedSystems: ['meridian', 'combat', 'codex'],
    soundEnabled: true,
    screenShakeEnabled: true,
    mainQuest: {},
    storyChoices: {},
    storyBossVictories: [],
    storyMarks: [],
    sideQuestProgress: {},
    sideQuestBest: {},
    greaterMeridianRoute: null,
    chiefDiscipleId: null,
    sectDefenseWins: 0,
    sectInvasion: null,
    arenaGauntletWins: 0,
    clearedSpecialFloors: [],
    permanentRelicIds: [],
    starCoreShards: 0,

    realmIndex: 0,
    realmSubStage: 0,
    ascensionMirrorCleared: false,
    immortalRank: 0,
    realmCelebration: null,
    goldenCoreGrade: 0,
    tribulationFoundation: 0,
    tribulation: null,
    tribulationResult: null,
    qi: 20,
    spirit: 10,
    bodyTemperExp: 0,
    deductionPoints: 0,
    deductionPointsEarned: 0,
    talentPoints: 0,
    talentPointsEarned: 0,
    unlockedTalents: [],
    talentRanks: {},
    litConstellations: [],
    activeConstellations: [],
    ownedStarCores: [],
    starCoreSockets: emptyStarCoreSockets(),
    talentPresets: Array(TALENT_PRESET_LIMIT).fill(null),
    rewardedTalentKeystones: [],
    talentRespecs: 0,
    deductionTalentExchanges: 0,
    defeatedMasters: [],
    activeSchoolId: null,
    schoolRank: 0,
    claimedSchoolTrials: [],
    earnedSchoolSeals: [],
    lifeStartTreasureDraws: 0,
    pendingCuratedPick: null,
    queuedCuratedPicks: [],
    longevityChests: {},
    longevityChestProgressSec: 0,
    immortalSeekTokens: 0,
    wishArchetype: null,
    bazaar: createBazaarState(seededRandom(now)),
    gacha: createGachaState(),
    spiritStones: 75,
    pillToxicity: 0,
    heartDemon: 0,
    timeDew: 3, // 赠送少量岁月凝露方便新玩家体验加速
    timeWarpRemainingSec: 0,

    unlockedMeridians: ['dantian'],
    meridianFlowFocus: 'qi',
    meridianOverclockLevel: 0,

    caveGrid: createEmptyCaveGrid(),
    caveLeylines: generateCaveLeylines(leylineRandom),
    caveBlueprint: null,
    pocketCores: [],
    selectedBuildingId: 'spirit_spring',
    selectedSeedId: 'green_spirit_grass',
    daoEssence: 0,
    learnedLaws: [],
    equippedLaws: [],

    herbs: { green_spirit_grass: 4, corrosive_vine: 2 },
    pills: {},
    learnedRecipes: [],
    spiritFires: [],
    spiritFire: null,
    battlePillSlots: [null, null],
    alchemy: {
      fireMode: 'gentle',
      selectedRecipeId: 'qi_gathering_pill',
      autoCraft: false,
      batch: null,
    },

    unlockedTechniques: ['tech_qingyun_sword'],
    equippedTechniques: ['tech_qingyun_sword'],
    ownedRelics: ['relic_wooden_sword'],
    ...equipmentPatch({ weapon: 'relic_wooden_sword', armor: null, artifact: null, ornament: null, natal: null }),
    relicAffixes: {},
    pendingRelicRoll: null,
    rescueEvent: null,
    reforgeStones: 0,
    relicStars: { relic_wooden_sword: 1 },
    techniqueStars: { tech_qingyun_sword: 1 },
    relicSpiritExp: { relic_wooden_sword: 0 },

    bestTowerWave: 0,
    towerStartWave: null,
    towerPeakWave: 0,
    towerRewardWave: 0,
    towerTokenWave: 0,
    sceneIntrosSeen: [],
    imprintedSweepWave: 0,
    clones: createCloneState(),
    sect: createSectState(),
    relicInscriptions: {},
    refiningTrial: null,
    refiningResult: null,

    ownedCurios: [],
    equippedCurios: [],
    farmMutationRecords: [],
    claimedCodexMilestones: [],
    discoveredCodex: ['codex_herb_green', 'codex_relic_bamboo', 'codex_tech_qingyun'],

    reincarnationCount: 0,
    lifeStartCodexCount: 3,
    daoFruits: 0,
    daoUpgrades: {},
    activeDestinyId: null,
    pendingDestinyChoices: [],
    inheritedRelicIds: [],
    trials: { activeId: null, completed: [] },
    ascensionCount: 0,
    immortalSource: 0,
    immortalTalents: {},
    abyssBestWave: 0,
    epochInheritance: null,
    ascensionTrial: null,
    ascensionResult: null,

    pendingOfflineSummary: null,
    logs: [makeLog('info', '初入仙途，一盏玄灯伴身。先引气冲开穴位，或前往秘境试剑！')],
  };
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || !value || Array.isArray(value)) throw new Error('Invalid save structure');
  return value as Record<string, unknown>;
}

function number(value: unknown, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Invalid save number');
  return Math.min(max, value);
}

function boolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Error('Invalid save setting');
  return value;
}

function ids(value: unknown, known: object, fallback: string[] = []): string[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string')) throw new Error('Invalid collection');
  return [...new Set(value.filter((id: string) => Object.hasOwn(known, id)))];
}

function ownId(value: unknown, known: object): string | null {
  return typeof value === 'string' && Object.hasOwn(known, value) ? value : null;
}

function inventory(value: unknown, known: object, fallback: Record<string, number> = {}) {
  if (value === undefined) return fallback;
  return Object.fromEntries(Object.entries(object(value))
    .filter(([id]) => Object.hasOwn(known, id))
    .map(([id, amount]) => [id, number(amount, 0)]));
}

function normalizeBazaar(value: unknown, school: SchoolId | null, rank: SchoolRank | 0): GameState['bazaar'] {
  const raw = object(value);
  if (!Array.isArray(raw.slots) || raw.slots.length !== BAZAAR_SLOT_COUNT + Number(!!school)) throw new Error('Invalid bazaar shelf');
  const schoolDiscount = schoolBazaarDiscount(school, rank);

  const slots = raw.slots.map((entry, index) => {
    const slot = object(entry);
    const id = ownId(slot.productId, BAZAAR_PRODUCT_MAP);
    if (!id || (school && index === BAZAAR_SLOT_COUNT ? !SCHOOLS[school].stock.includes(id) : BAZAAR_PRODUCT_MAP[id].category === 'curated' || Object.hasOwn(BLACK_MARKET_PRODUCT_MAP, id))) {
      throw new Error('Invalid bazaar product');
    }
    const discount = number(slot.discount, schoolDiscount, .62);
    return {
      ...makeBazaarSlot(BAZAAR_PRODUCT_MAP[id], discount, boolean(slot.bonusCopy, false)),
      locked: boolean(slot.locked, false), sold: boolean(slot.sold, false),
    };
  });
  const oddity = raw.oddity ? object(raw.oddity) : {};
  const odditySlot = oddity.slot ? object(oddity.slot) : {};
  const oddityId = ownId(odditySlot.productId, BLACK_MARKET_PRODUCT_MAP);
  return {
    ...(oddityId ? { oddity: {
      expiresAt: number(oddity.expiresAt, 0),
      slot: { ...makeBazaarSlot(BLACK_MARKET_PRODUCT_MAP[oddityId], number(odditySlot.discount, 0, .62)),
        locked: boolean(odditySlot.locked, false), sold: boolean(odditySlot.sold, false) },
    } } : {}),
    slots, rerollCount: Math.floor(number(raw.rerollCount, 0)),
    freeRerolls: Math.floor(number(raw.freeRerolls, BAZAAR_FREE_REROLLS)),
    seeds: inventory(raw.seeds, bazaarTargets('seed')), scrolls: inventory(raw.scrolls, bazaarTargets('scroll')),
    blueprints: inventory(raw.blueprints, bazaarTargets('blueprint')),
  };
}

function normalizeGacha(value: unknown): GameState['gacha'] {
  const raw = object(value);
  return {
    pityEpic: Math.floor(number(raw.pityEpic, 0, EPIC_PITY - 1)),
    pityMythic: Math.floor(number(raw.pityMythic, 0, MYTHIC_PITY - 1)),
    totalDraws: Math.floor(number(raw.totalDraws, 0)),
    heavenShards: Math.floor(number(raw.heavenShards, 0)),
  };
}

function normalizeStars(owned: string[], value?: unknown) {
  const raw = value === undefined ? {} : object(value);
  return Object.fromEntries(owned.map((id) => [id, Math.max(1, Math.floor(number(raw[id], 1, MAX_ITEM_STARS)))]));
}

function normalizeLongevityChests(value: unknown): GameState['longevityChests'] {
  if (value === undefined) return {};
  const record = object(value);
  const counts: GameState['longevityChests'] = {};
  for (const { index } of REALMS) {
    const count = Math.floor(number(record[index], 0));
    if (count > 0) counts[index] = count;
  }
  return counts;
}

function normalizeClones(value: unknown): CloneState {
  if (value === undefined) return createCloneState();
  const clones = object(value);
  const trips = Math.floor(number(clones.trips, 0));
  const slots = createCloneState().slots.map((slot, index) => {
    const raw = Array.isArray(clones.slots) ? clones.slots[index] : undefined;
    if (!raw) return slot;
    const entry = object(raw);
    const job = (ownId(entry.job, CLONE_JOBS) ?? 'idle') as CloneJob;
    return { job, cycles: Math.floor(number(entry.cycles, 0)), progressSec: number(entry.progressSec, 0, CLONE_JOBS[job].seconds) };
  });
  const notices: CloneState['notices'] = [];
  for (const raw of Array.isArray(clones.notices) ? clones.notices : []) {
    if (notices.length >= MAX_JOURNEY_NOTICES) break;
    const notice = object(raw);
    const eventId = ownId(notice.eventId, JOURNEY_MAP);
    const serial = Math.floor(number(notice.serial, 0, trips));
    if (eventId && serial > 0 && !notices.some((item) => item.serial === serial)) notices.push({ serial, eventId });
  }
  return { slots, trips, notices, fragments: Math.floor(number(clones.fragments, 0)) };
}

function normalizeSect(value: unknown): SectState {
  if (value == null) return createSectState();
  const raw = object(value);
  const name = typeof raw.name === 'string' && raw.name.trim() ? [...raw.name.trim()].slice(0, 16).join('') : null;
  if (!name) return createSectState();
  const disciples: SectState['disciples'] = [];
  for (const item of (Array.isArray(raw.disciples) ? raw.disciples : [])) {
    if (disciples.length >= MAX_DISCIPLES) break;
    const data = object(item);
    const id = Math.floor(number(data.id, 0));
    const root = ownId(data.root, SPIRIT_ROOTS);
    const trait = ownId(data.trait, DISCIPLE_TRAITS);
    if (!id || !root || !trait || disciples.some((disciple) => disciple.id === id)) continue;
    disciples.push({
      id, root, trait, name: typeof data.name === 'string' ? [...data.name].slice(0, 16).join('') : `弟子 ${id}`,
      rank: Math.max(1, Math.floor(number(data.rank, 1, MAX_DISCIPLE_RANK))),
      job: (ownId(data.job, DISCIPLE_JOBS) ?? 'mine') as DiscipleJob,
      progressSec: number(data.progressSec, 0, SECT_CYCLE_SECONDS),
    });
  }
  const controlledVeins = ids(raw.controlledVeins, VEIN_MAP);
  const order = Math.floor(number(raw.serial, 0));
  let expedition: SectState['expedition'] = null;
  if (raw.expedition) {
    const pending = object(raw.expedition);
    const veinId = ownId(pending.veinId, VEIN_MAP);
    const discipleId = Math.floor(number(pending.discipleId, 0));
    if (veinId && !controlledVeins.includes(veinId) && VEIN_MAP[veinId].prerequisite.every((id) => controlledVeins.includes(id)) &&
      disciples.some((disciple) => disciple.id === discipleId && disciple.job === 'guard')) {
      expedition = {
        veinId, discipleId, contested: boolean(pending.contested, false),
        remainingSec: number(pending.remainingSec, 0, VEIN_MAP[veinId].seconds),
      };
    }
  }
  return { name, disciples, controlledVeins, expedition, faith: number(raw.faith, 0, FAITH_CAP),
    serial: Math.max(order, ...disciples.map((disciple) => disciple.id)) };
}

function normalizeInscriptions(raw: unknown, owned: readonly string[]) {
  const records: Record<string, RelicInscription> = {};
  if (raw === undefined) return records;
  for (const relicId of owned) {
    const value = object(raw)[relicId];
    if (!value) continue;
    const record = object(value);
    const id = ownId(record.id, INSCRIPTION_MAP);
    const tierId = ownId(record.tierId, REFINING_TIER_MAP);
    if (id && tierId) records[relicId] = { id, tierId };
  }
  return records;
}

function normalizePocketCores(raw: unknown): PocketCore[] {
  if (!Array.isArray(raw)) return [];
  const cores: PocketCore[] = [];
  for (const value of raw.slice(0, POCKET_CORE_LIMIT)) {
    const core = object(value);
    const id = number(core.id, 0);
    const generation = number(core.generation, 0);
    if (!Number.isInteger(id) || id < 1 || id > POCKET_CORE_LIMIT || cores.some((entry) => entry.id === id) ||
      !Number.isInteger(generation) || generation < 1) continue;
    cores.push({ id, generation, qiPerSec: number(core.qiPerSec, 0),
      spiritPerSec: number(core.spiritPerSec, 0), relicExpPerSec: number(core.relicExpPerSec, 0) });
  }
  return cores;
}

function normalizeGrid(raw: unknown, cores: readonly PocketCore[]): GameState['caveGrid'] {
  if (!Array.isArray(raw) || (raw.length !== CAVE_GRID_SIZE && raw.length !== CAVE_EXPANSION.size)) throw new Error('Invalid cave grid');
  const installed = new Set<number>();
  const grid = raw.map((row, r) => {
    if (!Array.isArray(row) || row.length !== raw.length) throw new Error('Invalid cave row');
    return row.map((rawCell, c) => {
      const cell = object(rawCell);
      const buildingId = ownId(cell.buildingId, CAVE_BUILDING_MAP);
      if (!buildingId) return { row: r, col: c, buildingId };
      const level = Math.max(1, Math.floor(number(cell.level, 1, MAX_BUILDING_LEVEL)));
      if (buildingId === POCKET_CORE_BUILDING) {
        const core = cores.find((entry) => entry.id === cell.pocketCoreId);
        if (!core || installed.has(core.id)) return { row: r, col: c, buildingId: null };
        installed.add(core.id);
        return { row: r, col: c, buildingId, level, pocketCoreId: core.id };
      }
      if (buildingId !== 'herb_plot' || !cell.farm) return { row: r, col: c, buildingId, level };
      const farm = object(cell.farm);
      const herbId = ownId(farm.herbId, HERB_MAP);
      return {
        row: r, col: c, buildingId, level,
        farm: { herbId, progressSec: number(farm.progressSec, 0, herbId ? Number.MAX_SAFE_INTEGER : 0), plantedAt: number(farm.plantedAt, 0) },
      };
    });
  });
  if (!hasValidFootprints(grid)) throw new Error('Invalid cave footprint');
  return grid;
}

function normalizeLeylines(value: unknown, seed: number, extra: number): CaveLeyline[] {
  const leylines: CaveLeyline[] = [];
  if (Array.isArray(value)) {
    for (const entry of value) {
      const { row, col, kind } = object(entry);
      if (typeof row !== 'number' || typeof col !== 'number' || !Number.isInteger(row) || !Number.isInteger(col) ||
        row < 0 || col < 0 || row >= CAVE_GRID_SIZE || col >= CAVE_GRID_SIZE ||
        leylines.some((line) => line.row === row && line.col === col)) continue;
      const validKind = ownId(kind, CAVE_LEYLINES) as CaveLeyline['kind'] | null;
      if (validKind) leylines.push({ row, col, kind: validKind });
      if (leylines.length === CAVE_LEYLINE_COUNT + extra) break;
    }
  }
  return generateCaveLeylines(seededRandom(seed), leylines, extra);
}

function normalizeBlueprint(value: unknown): CaveBlueprint | null {
  if (!Array.isArray(value) || (value.length !== CAVE_GRID_SIZE && value.length !== CAVE_EXPANSION.size) ||
    value.some((row) => !Array.isArray(row) || row.length !== value.length)) return null;
  const blueprint = value.map((row) => (row as unknown[]).map((id) => id === POCKET_CORE_BUILDING ? null : ownId(id, CAVE_BUILDING_MAP)));
  return blueprint.some((row) => row.some(Boolean)) ? blueprint : null;
}

function normalizeRelicAffixes(value: unknown): RelicAffixes | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const read = (entry: unknown): RelicAffix | null => {
    const { id, grade } = object(entry);
    const known = ownId(id, REFORGE_AFFIXES) as RelicAffix['id'] | null;
    return known && (grade === 0 || grade === 1 || grade === 2) ? { id: known, grade } : null;
  };
  const [first, second] = value.map(read);
  return first && second && first.id !== second.id ? [first, second] : null;
}

function normalizeBatch(value: unknown): AlchemyBatch | null {
  if (value == null) return null;
  const batch = object(value);
  const recipeId = ownId(batch.recipeId, PILL_MAP);
  const spiritFire = ownId(batch.spiritFire, SPIRIT_FIRES) as SpiritFireId | null;
  const fire = ownId(batch.fireMode, FIRE_MODES) as FireMode | null;
  const experiment = batch.experiment === true;
  if (!recipeId || PILL_MAP[recipeId].basePillId || (PILL_MAP[recipeId].isWaste && !(recipeId === 'waste_pill' && experiment)) || !fire) throw new Error('Invalid alchemy batch');
  const baseDuration = FIRE_MODES[fire].seconds;
  const durationSec = number(batch.durationSec, baseDuration, baseDuration * 2);
  if (durationSec <= 0) throw new Error('Invalid alchemy duration');
  return {
    recipeId, ...(spiritFire && recipeId !== 'waste_pill' ? { spiritFire } : {}), fireMode: fire, durationSec, elapsedSec: number(batch.elapsedSec, 0, durationSec),
    failChance: recipeId === 'waste_pill' ? 1 : number(batch.failChance, .95, .95),
    corrupted: boolean(batch.corrupted, false), ...(experiment ? { experiment: true as const } : {}),
    ...(batch.heatFloor === undefined ? {} : { heatFloor: number(batch.heatFloor, 0, 100) }),
  };
}

function normalizeFurnaceWarmup(alchemy: Record<string, unknown>, schemaVersion: number): FurnaceWarmup | undefined {
  if (schemaVersion === 1 && alchemy.batch == null) {
    return furnaceWarmup(alchemy.selectedRecipeId, alchemy.craftProgress, alchemy.furnaceInstability);
  }
  if (schemaVersion < 9 || alchemy.legacyWarmup == null) return;
  const warmup = object(alchemy.legacyWarmup);
  return furnaceWarmup(warmup.recipeId, warmup.progress, warmup.instability);
}

function furnaceWarmup(recipe: unknown, rawProgress: unknown, rawInstability: unknown): FurnaceWarmup | undefined {
  const recipeId = ownId(recipe, PILL_MAP);
  if (!recipeId || PILL_MAP[recipeId].isWaste) return;
  const progress = number(rawProgress, 0, 100);
  const instability = number(rawInstability, 0, 100);
  return progress > 0 || instability > 0 ? { recipeId, progress, instability } : undefined;
}

function normalizeLightning(trial: Record<string, unknown>, strikes: number, maxHp: number, allowLaw = false): LightningState {
  const strike = Math.floor(number(trial.strike, 0, strikes - 1));
  const hit = trial.lastHit ? object(trial.lastHit) : null;
  return {
    strike, strikeTimeLeft: number(trial.strikeTimeLeft, strikeDuration(strike), strikeDuration(strike)),
    hp: number(trial.hp, maxHp, maxHp), relicCharges: Math.floor(number(trial.relicCharges, 0, 3)),
    guard: trial.guard === 'spirit' || trial.guard === 'relic' || (allowLaw && trial.guard === 'law') ? trial.guard : null,
    insight: number(trial.insight, 0, 27),
    lastHit: hit ? { damage: number(hit.damage, 0), absorbed: number(hit.absorbed, 0) } : null,
  };
}

function normalizeInheritance(value: unknown, state: Pick<GameState, 'ownedRelics' | 'relicInscriptions' | 'pocketCores'>): EpochInheritance | null {
  if (!value || typeof value !== 'object') return null;
  const choice = object(value);
  if (choice.kind === 'core' && typeof choice.id === 'number') return validEpochInheritance(state, { kind: 'core', id: choice.id });
  if (choice.kind === 'relic' && typeof choice.id === 'string') return validEpochInheritance(state, { kind: 'relic', id: choice.id });
  return null;
}

function normalizeAscension(value: unknown, state: GameState): AscensionTrial | null {
  if (value == null) return null;
  if (state.realmIndex !== MAHAYANA_REALM_INDEX || state.tribulation || state.refiningTrial) throw new Error('Invalid ascension ritual');
  const trial = object(value);
  const maxHp = Math.max(ASCENSION_RITE.baseHp, number(trial.maxHp, ASCENSION_RITE.baseHp, ASCENSION_RITE.baseHp + 24));
  return {
    ...normalizeLightning(trial, ASCENSION_RITE.lightning.length, maxHp, true),
    maxHp, lawCharges: Math.floor(number(trial.lawCharges, 0, 4)), strain: Math.floor(number(trial.strain, 0, 6)),
    inheritance: normalizeInheritance(trial.inheritance, state),
  };
}

function normalizeTrial(value: unknown, index: number): TribulationState | null {
  if (value == null) return null;
  const trial = object(value);
  const realm = REALMS[index + 1];
  if (!realm?.tribulation || trial.targetRealmIndex !== realm.index) throw new Error('Invalid realm trial');
  return { ...normalizeLightning(trial, realm.tribulation.lightning.length, 100), targetRealmIndex: realm.index };
}

function normalizeRefining(value: unknown, index: number, owned: readonly string[]): RefiningTrial | null {
  if (value == null) return null;
  const data = object(value);
  const relicId = ownId(data.relicId, RELIC_MAP);
  const tierId = ownId(data.tierId, REFINING_TIER_MAP);
  const affixId = ownId(data.affixId, INSCRIPTION_MAP);
  if (!relicId || !owned.includes(relicId) || !tierId || !affixId || index < REFINING_TIER_MAP[tierId].realmIndex) throw new Error('Invalid refining trial');
  const maxHp = Math.max(100, number(data.maxHp, 100, 132));
  return {
    ...normalizeLightning(data, REFINING_TIER_MAP[tierId].lightning.length, maxHp),
    relicId, tierId, affixId, maxHp, strain: Math.floor(number(data.strain, 0, 3)),
  };
}

function normalizeLogs(value: unknown, fallback: LogEntry[]): LogEntry[] {
  if (!Array.isArray(value)) return fallback;
  return value.filter((row): row is LogEntry =>
    !!row && typeof row.id === 'string' && typeof row.text === 'string' &&
    row.text.length <= 400 && Number.isFinite(row.timestamp) &&
    ['info', 'breakthrough', 'loot', 'alchemy', 'prestige'].includes(row.kind),
  ).slice(0, 25);
}

const MERIDIAN_IDS = Object.fromEntries(ALL_MERIDIANS.map((node) => [node.id, node]));
const STORY_GOAL_IDS = Object.fromEntries(STORY_CHAPTERS.flatMap(({ goals }) => goals.map((id) => [id, true])));

function normalizeStory(data: Record<string, unknown>) {
  const rawChoices = data.storyChoices ? object(data.storyChoices) : {};
  const storyChoices: Partial<Record<StoryChapterId, HeartChoice>> = {};
  for (const { id } of STORY_CHAPTERS) {
    const choice = rawChoices[id];
    if (choice === 'resolve' || choice === 'mercy') storyChoices[id] = choice;
  }
  const sideQuestProgress = data.sideQuestProgress ? object(data.sideQuestProgress) : {};
  const sideQuestBest = data.sideQuestBest ? object(data.sideQuestBest) : {};
  const sideProgress = (source: Record<string, unknown>, cap: (quest: typeof SIDE_QUESTS[number]) => number) =>
    Object.fromEntries(SIDE_QUESTS.flatMap((quest) => {
      const value = Math.floor(number(source[quest.id], 0, cap(quest)));
      return value ? [[quest.id, value]] : [];
    })) as Partial<Record<SideQuestId, number>>;
  return {
    storyChoices,
    storyBossVictories: (ids(data.storyBossVictories, STORY_CHAPTER_MAP) as StoryChapterId[]).filter((id) => storyChoices[id]),
    storyMarks: ids(data.storyMarks, STORY_GOAL_IDS) as StoryGoal[],
    sideQuestProgress: sideProgress(sideQuestProgress, (quest) => quest.goals.length),
    sideQuestBest: sideProgress(sideQuestBest, () => Number.MAX_SAFE_INTEGER),
    sectDefenseWins: Math.floor(number(data.sectDefenseWins, 0)),
    arenaGauntletWins: Math.floor(number(data.arenaGauntletWins, 0)),
    clearedSpecialFloors: Array.isArray(data.clearedSpecialFloors) ?
      [...new Set(data.clearedSpecialFloors.filter((wave): wave is number => Number.isSafeInteger(wave) && !!specialTowerFloor(wave)))] : [],
  };
}

function normalizeV44(data: Record<string, unknown>, realm: number, wave: number, totalDraws: number,
  activeSchoolId: SchoolId | null, earnedSchoolSeals: SchoolId[], initial: GameState, ascensionCount: number) {
  const historicalPoints = Math.min(TALENT_POINT_LIMIT, realmTalentMilestones(realm) + towerTalentMilestones(wave));
  if (Number(data.schemaVersion) < 14) {
    return { talentPoints: historicalPoints, talentPointsEarned: historicalPoints, lifeStartTreasureDraws: totalDraws };
  }
  const talentPointsEarned = Math.floor(number(data.talentPointsEarned, 0, TALENT_POINT_LIMIT));
  const ownedStarCores = ids(data.ownedStarCores, STAR_CORE_MAP) as StarCoreId[];
  const slotsState = { realmIndex: realm, ownedStarCores, ascensionCount };
  const starCoreSockets = normalizeStarCoreSockets(slotsState, Array.isArray(data.starCoreSockets) ? data.starCoreSockets : []);
  const litConstellations = (ids(data.litConstellations, CONSTELLATION_MAP) as ConstellationId[])
    .slice(0, Math.floor(talentPointsEarned / CONSTELLATION_POINT_COST));
  const normalizeStars = (value: unknown) => (ids(value, CONSTELLATION_MAP) as ConstellationId[])
    .filter((id) => litConstellations.includes(id)).slice(0, constellationSlots(slotsState));
  const activeConstellations = normalizeStars(data.activeConstellations);
  const selected = ids(data.unlockedTalents, TALENT_MAP);
  const ranks = data.talentRanks === undefined
    ? Object.fromEntries(selected.map((id) => [id, 1])) : inventory(data.talentRanks, TALENT_MAP);
  const allocation = normalizeTalentAllocation({ ...initial, ...slotsState, talentPointsEarned, litConstellations, starCoreSockets }, ranks);
  const unlockedTalents = Object.keys(allocation.talentRanks).sort((a, b) => selected.indexOf(a) - selected.indexOf(b));
  const presets = Array.isArray(data.talentPresets) ? data.talentPresets : [];
  const talentPresets = Array.from({ length: TALENT_PRESET_LIMIT }, (_, index) => {
    const preset = presets[index] ? object(presets[index]) : {};
    if (typeof preset.name !== 'string' || !preset.name.trim()) return null;
    return {
      name: preset.name.trim().slice(0, 32),
      talentRanks: Object.fromEntries(Object.entries(inventory(preset.talentRanks, TALENT_MAP))
        .map(([id, rank]) => [id, Math.min(TALENT_MAP[id].maxRank, Math.floor(rank))]).filter(([, rank]) => Number(rank) >= 1)),
      activeConstellations: normalizeStars(preset.activeConstellations),
      starCoreSockets: normalizeStarCoreSockets(slotsState, Array.isArray(preset.starCoreSockets) ? preset.starCoreSockets : []),
    };
  });
  const claimed = ids(data.claimedSchoolTrials, SCHOOL_TRIAL_MAP);
  const claimedSchoolTrials = activeSchoolId ? SCHOOLS[activeSchoolId].trials.map(({ id }) => id)
    .filter((_, index, all) => all.slice(0, index + 1).every((id) => claimed.includes(id))) : [];
  const pending = data.pendingCuratedPick ? ids(object(data.pendingCuratedPick).optionIds, CURATED_OPTION_MAP) : [];
  const [first, second, third] = pending;
  const pendingCuratedPick: GameState['pendingCuratedPick'] = pending.length === 3 ? { optionIds: [first, second, third] } : null;
  const queuedCuratedPicks = pendingCuratedPick && Array.isArray(data.queuedCuratedPicks)
    ? data.queuedCuratedPicks.map((wish) => ownId(wish, ARCHETYPE_LABEL) as GameState['wishArchetype']) : [];
  return {
    ...allocation, talentPointsEarned, unlockedTalents, litConstellations, activeConstellations, ownedStarCores, starCoreSockets, talentPresets,
    rewardedTalentKeystones: ids(data.rewardedTalentKeystones, TALENT_MAP).filter((id) => TALENT_MAP[id].keystone),
    talentRespecs: Math.floor(number(data.talentRespecs, 0)),
    deductionTalentExchanges: Math.floor(number(data.deductionTalentExchanges, 0, DEDUCTION_EXCHANGE_LIMIT)),
    activeSchoolId, earnedSchoolSeals, claimedSchoolTrials, pendingCuratedPick, queuedCuratedPicks,
    lifeStartTreasureDraws: Math.floor(number(data.lifeStartTreasureDraws, 0, totalDraws)),
  };
}

export function parseSave(raw: string, now = Date.now()): GameState | null {
  if (raw.length > MAX_BACKUP_SIZE) return null;
  try {
    const data = object(JSON.parse(raw));
    const index = data.realmIndex;
    if (typeof data.schemaVersion !== 'number' || !Number.isInteger(data.schemaVersion) ||
      data.schemaVersion < 1 || data.schemaVersion > SCHEMA_VERSION ||
      typeof index !== 'number' || !Number.isInteger(index) || !REALMS[index] ||
      typeof data.qi !== 'number' || typeof data.lastSavedAt !== 'number' ||
      typeof data.spirit !== 'number' || typeof data.spiritStones !== 'number') return null;

    const savedAt = number(data.lastSavedAt, now);
    const initial = createInitialState(savedAt);
    const hasMarketData = data.schemaVersion >= 12;
    const alchemy = object(data.alchemy);
    const legacyWarmup = normalizeFurnaceWarmup(alchemy, data.schemaVersion);
    const recipe = ownId(alchemy.selectedRecipeId, PILL_MAP);
    const learnedRecipes = ids(data.learnedRecipes, PILL_MAP).filter((id) => PILL_MAP[id].hidden);
    const unlockedSystems = [...REALMS[index].unlocksSystems];
    const reincarnationCount = Math.floor(number(data.reincarnationCount, 0));
    const ascensionCount = data.schemaVersion >= 9 ? Math.floor(number(data.ascensionCount, 0)) : 0;
    if (index === IMMORTAL_REALM_INDEX && ascensionCount === 0) return null;
    if ((reincarnationCount || ascensionCount) && !unlockedSystems.includes('prestige')) unlockedSystems.push('prestige');
    const unlockedTechniques = ids(data.unlockedTechniques, TECHNIQUE_MAP, initial.unlockedTechniques);
    const ownedRelics = ids(data.ownedRelics, RELIC_MAP, initial.ownedRelics);
    const rawTrials = data.trials === undefined ? {} : object(data.trials);
    const trials = { activeId: ownId(rawTrials.activeId, PRACTICE_TRIAL_MAP), completed: ids(rawTrials.completed, PRACTICE_TRIAL_MAP) };
    const legacyRelic = ownId(data.inheritedRelicId, RELIC_MAP);
    const inheritedRelicIds = ids(data.inheritedRelicIds, RELIC_MAP, legacyRelic ? [legacyRelic] : [])
      .filter((id) => ownedRelics.includes(id)).slice(0, inheritanceSlots({ trials }));
    const daoUpgrades = inventory(data.daoUpgrades, DAO_UPGRADE_MAP);
    const bestTowerWave = Math.floor(number(data.bestTowerWave, 0));
    const abyssBestWave = ascensionCount ? Math.floor(number(data.abyssBestWave, 0)) : 0;
    const towerPeakWave = Math.max(bestTowerWave, abyssBestWave,
      data.schemaVersion >= 10 ? Math.floor(number(data.towerPeakWave, 0)) : 0);
    const savedReward = data.schemaVersion >= 10 ? Math.floor(number(data.towerRewardWave, 0)) : 0;
    const pending = ids(data.pendingDestinyChoices, DESTINY_MAP).slice(0, 3);
    const activeTab = data.activeTab as SystemId;
    const pocketCores = data.schemaVersion >= 9 ? normalizePocketCores(data.pocketCores) : [];
    const learnedLaws = data.schemaVersion >= 9 ? ids(data.learnedLaws, LAW_MAP) : [];
    const discoveredCodex = [...new Set([...ids(data.discoveredCodex, CODEX_MAP, initial.discoveredCodex), ...learnedLaws.map(lawCodexId)])];
    const ownedCurios = ids(data.ownedCurios, CURIO_MAP) as CurioId[];
    const claimedCodexMilestones = CODEX_MILESTONES.map(({ entries }) => entries)
      .filter((entries) => Array.isArray(data.claimedCodexMilestones) && data.claimedCodexMilestones.includes(entries) && discoveredCodex.length >= entries);
    const equippedCurios = (ids(data.equippedCurios, CURIO_MAP) as CurioId[])
      .filter((id) => ownedCurios.includes(id)).slice(0, curioSlots({ realmIndex: index, claimedCodexMilestones }));
    const immortalTalents = ascensionCount ? Object.fromEntries(Object.entries(inventory(data.immortalTalents, IMMORTAL_TALENT_MAP))
      .map(([id, rank]) => [id, Math.min(IMMORTAL_TALENT_MAP[id].maxRank, Math.floor(rank))])) : {};
    const selectedBuilding = data.selectedBuildingId === POCKET_CORE_BUILDING ? null : ownId(data.selectedBuildingId, CAVE_BUILDING_MAP);

    const tribulation = normalizeTrial(data.tribulation, index);
    const refiningTrial = normalizeRefining(data.refiningTrial, index, ownedRelics);
    if (tribulation && refiningTrial) return null;

    const activeSchoolId = data.schemaVersion >= 14 && index >= 2 ? ownId(data.activeSchoolId, SCHOOLS) as SchoolId | null : null;
    const schoolRank = activeSchoolId
      ? Math.max(SCHOOLS[activeSchoolId].minRealm ? 0 : 1, Math.floor(number(data.schemaVersion >= 15 ? data.schoolRank : undefined, 1, MAX_SCHOOL_RANK))) as SchoolRank | 0
      : 0;
    const earnedSchoolSeals = data.schemaVersion >= 14 ? ids(data.earnedSchoolSeals, SCHOOLS) as SchoolId[] : [];
    const spiritFires = ids(data.spiritFires, SPIRIT_FIRES) as SpiritFireId[];
    if ((savedReward >= 15 || bestTowerWave >= 15) && !spiritFires.includes('lotus')) spiritFires.push('lotus');
    const spiritFire = spiritFires.includes(data.spiritFire as SpiritFireId) ? data.spiritFire as SpiritFireId : null;
    const savedSlots = Array.isArray(data.battlePillSlots) ? data.battlePillSlots : [];
    const pillSlot = (index: number) => {
      const id = ownId(savedSlots[index], PILL_MAP);
      return id && PILL_MAP[id].battleOnly ? id : null;
    };
    const savedAffixes = data.relicAffixes ? object(data.relicAffixes) : {};
    const relicAffixes = Object.fromEntries(ownedRelics.flatMap((id) => {
      const affixes = normalizeRelicAffixes(savedAffixes[id]);
      return affixes ? [[id, affixes]] : [];
    }));
    const pendingRoll = data.pendingRelicRoll ? object(data.pendingRelicRoll) : {};
    const pendingId = typeof pendingRoll.relicId === 'string' && ownedRelics.includes(pendingRoll.relicId) ? pendingRoll.relicId : null;
    const pendingAffixes = normalizeRelicAffixes(pendingRoll.affixes);
    const gacha = hasMarketData ? normalizeGacha(data.gacha) : initial.gacha;
    const migrated: GameState = {
      ...initial, realmIndex: index, unlockedSystems,
      realmSubStage: data.realmSubStage === 0 || data.realmSubStage === 1 || data.realmSubStage === 2 ? data.realmSubStage : index > 0 ? 2 : 0,
      ascensionMirrorCleared: index === MAHAYANA_REALM_INDEX && data.ascensionMirrorCleared === true,
      immortalRank: ascensionCount ? Math.min(5, Math.floor(number(data.immortalRank, 0))) : 0,
      activeTab: pending.length > 0 && unlockedSystems.includes('prestige') ? 'prestige' :
        unlockedSystems.includes(activeTab) ? activeTab : initial.activeTab,
      lastSavedAt: Math.min(now, savedAt),
      soundEnabled: boolean(data.soundEnabled, initial.soundEnabled),
      screenShakeEnabled: boolean(data.screenShakeEnabled, initial.screenShakeEnabled),
      goldenCoreGrade: Math.floor(number(data.goldenCoreGrade, 0, 9)),
      qi: number(data.qi, initial.qi, Infinity),
      spirit: number(data.spirit, initial.spirit, Infinity),
      ...(data.schemaVersion >= 11 ? {
        bodyTemperExp: number(data.bodyTemperExp, 0, Infinity),
        deductionPoints: number(data.deductionPoints, 0, Infinity),
        deductionPointsEarned: number(data.deductionPointsEarned, 0, Infinity),
        longevityChests: normalizeLongevityChests(data.longevityChests),
        longevityChestProgressSec: Math.floor(number(data.longevityChestProgressSec, 0, LONGEVITY_CHEST_INTERVAL_SEC - 1)),
        immortalSeekTokens: Math.floor(number(data.immortalSeekTokens, 0)),
      } : {}),
      spiritStones: number(data.spiritStones, initial.spiritStones),
      pillToxicity: number(data.pillToxicity, 0),
      heartDemon: number(data.heartDemon, 0),
      timeDew: number(data.timeDew, initial.timeDew),
      timeWarpRemainingSec: number(data.timeWarpRemainingSec, 0),
      tribulationFoundation: number(data.tribulationFoundation, 0, REALMS.filter((realm) => realm.tribulation).length * 7),
      tribulation, refiningTrial,
      unlockedMeridians: [...new Set(['dantian', ...ids(data.unlockedMeridians, MERIDIAN_IDS).filter((id) => (MERIDIAN_IDS[id].realm ?? 0) <= index)])],
      meridianFlowFocus: data.meridianFlowFocus === 'sword' || data.meridianFlowFocus === 'spirit'
        ? data.meridianFlowFocus : 'qi',
      meridianOverclockLevel: data.schemaVersion >= 13 ? Math.floor(number(data.meridianOverclockLevel, 0)) : 0,
      caveGrid: normalizeGrid(data.caveGrid, pocketCores),
      caveLeylines: data.schemaVersion >= 13 ? normalizeLeylines(data.caveLeylines, savedAt, Number(earnedSchoolSeals.includes('xuantian'))) : initial.caveLeylines,
      caveBlueprint: data.schemaVersion >= 7 ? normalizeBlueprint(data.caveBlueprint) : initial.caveBlueprint,
      pocketCores,
      selectedBuildingId: data.selectedBuildingId === null ? null : selectedBuilding ?? initial.selectedBuildingId,
      selectedSeedId: ownId(data.selectedSeedId, HERB_MAP) ?? initial.selectedSeedId,
      daoEssence: data.schemaVersion >= 9 ? number(data.daoEssence, 0) : 0,
      learnedLaws,
      equippedLaws: data.schemaVersion >= 9 ? ids(data.equippedLaws, LAW_MAP)
        .filter((id) => learnedLaws.includes(id)).slice(0, lawSlots({ realmIndex: index, immortalTalents })) : [],
      herbs: inventory(data.herbs, HERB_MAP, initial.herbs),
      pills: inventory(data.pills, PILL_MAP),
      spiritFires, spiritFire, battlePillSlots: [pillSlot(0), pillSlot(1)],
      relicAffixes, pendingRelicRoll: pendingId && pendingAffixes ? { relicId: pendingId, affixes: pendingAffixes } : null,
      reforgeStones: Math.floor(number(data.reforgeStones, 0)),
      learnedRecipes,
      alchemy: {
        fireMode: (ownId(alchemy.fireMode, FIRE_MODES) ?? initial.alchemy.fireMode) as FireMode,
        selectedRecipeId: recipe && isKnownRecipe(PILL_MAP[recipe], learnedRecipes) ? recipe : initial.alchemy.selectedRecipeId,
        autoCraft: boolean(alchemy.autoCraft, false),
        batch: normalizeBatch(alchemy.batch),
        ...(legacyWarmup ? { legacyWarmup } : {}),
      },
      unlockedTechniques,
      equippedTechniques: ids(data.equippedTechniques, TECHNIQUE_MAP, initial.equippedTechniques)
        .filter((id) => unlockedTechniques.includes(id)).slice(0, techniqueSlots({ trials })),
      ownedRelics,
      relicStars: normalizeStars(ownedRelics, hasMarketData ? data.relicStars : undefined),
      techniqueStars: normalizeStars(unlockedTechniques, hasMarketData ? data.techniqueStars : undefined),
      ...(hasMarketData ? {
        wishArchetype: ownId(data.wishArchetype, ARCHETYPE_LABEL) as GameState['wishArchetype'],
        bazaar: normalizeBazaar(data.bazaar, activeSchoolId, schoolRank),
        gacha,
      } : {}),
      ...normalizeV44(data, index, bestTowerWave, gacha.totalDraws, activeSchoolId, earnedSchoolSeals, initial, ascensionCount),
      schoolRank,
      defeatedMasters: data.schemaVersion >= 15 ? ids(data.defeatedMasters, ARENA_MASTER_MAP) as MasterId[] : [],
      ...normalizeEquipment({ realmIndex: index, trials }, ownedRelics,
        ids(data.equippedRelics, RELIC_MAP, initial.equippedRelics), data.schemaVersion >= 16 && data.equippedBySlot ? object(data.equippedBySlot) : undefined),
      relicSpiritExp: inventory(data.relicSpiritExp, RELIC_MAP, initial.relicSpiritExp),
      bestTowerWave,
      towerStartWave: data.schemaVersion >= 10 && typeof data.towerStartWave === 'number'
        && checkpointUnlocked(data.towerStartWave, bestTowerWave) ? data.towerStartWave : null,
      towerPeakWave,
      towerRewardWave: lastTowerMilestone(Math.min(savedReward, towerPeakWave + 1)),
      towerTokenWave: TOWER_BOSS_INTERVAL * Math.floor((hasMarketData
        ? number(data.towerTokenWave, 0, towerPeakWave + 1)
        : Math.max(towerPeakWave, Math.min(savedReward, towerPeakWave + 1))) / TOWER_BOSS_INTERVAL),
      imprintedSweepWave: Math.floor(number(data.imprintedSweepWave, 0, bestTowerWave)),
      clones: normalizeClones(data.clones),
      sect: normalizeSect(data.sect), relicInscriptions: normalizeInscriptions(data.relicInscriptions, ownedRelics),
      discoveredCodex, ownedCurios, equippedCurios, claimedCodexMilestones, farmMutationRecords: ids(data.farmMutationRecords, HERB_MAP), reincarnationCount,
      lifeStartCodexCount: Math.floor(number(data.lifeStartCodexCount, reincarnationCount ? discoveredCodex.length : initial.lifeStartCodexCount, discoveredCodex.length)),
      daoFruits: number(data.daoFruits, 0),
      daoUpgrades: Object.fromEntries(Object.entries(daoUpgrades).map(([id, level]) => [id, Math.min(DAO_UPGRADE_MAP[id].maxLevel, Math.floor(level))])),
      activeDestinyId: ownId(data.activeDestinyId, DESTINY_MAP),
      pendingDestinyChoices: unlockedSystems.includes('prestige') ? pending : [],
      inheritedRelicIds, trials,
      ascensionCount,
      immortalSource: ascensionCount ? number(data.immortalSource, 0) : 0,
      immortalTalents,
      abyssBestWave,
      logs: normalizeLogs(data.logs, initial.logs),
    };
    if (data.schemaVersion >= 17) {
      Object.assign(migrated, normalizeStory(data));
      migrated.permanentRelicIds = ids(data.permanentRelicIds, RELIC_MAP).filter((id) => ownedRelics.includes(id));
      migrated.starCoreShards = Math.floor(number(data.starCoreShards, 0));
      if (index >= 5 && migrated.unlockedMeridians.includes('great_cycle')) {
        migrated.greaterMeridianRoute = ownId(data.greaterMeridianRoute, GREATER_MERIDIAN_ROUTES) as GreaterMeridianRoute | null;
      }
      if (index >= 6) {
        migrated.chiefDiscipleId = migrated.sect.disciples.find(({ id }) => id === data.chiefDiscipleId)?.id ?? null;
        const invasion = data.sectInvasion ? object(data.sectInvasion) : {};
        if (typeof invasion.veinId === 'string' && migrated.sect.controlledVeins.includes(invasion.veinId) &&
            invasion.serial === migrated.sectDefenseWins + 1) migrated.sectInvasion = { veinId: invasion.veinId, serial: invasion.serial };
      }
    }
    migrated.epochInheritance = data.schemaVersion >= 9 ? normalizeInheritance(data.epochInheritance, migrated) : null;
    migrated.ascensionTrial = data.schemaVersion >= 9 ? normalizeAscension(data.ascensionTrial, migrated) : null;
    migrated.mainQuest = data.schemaVersion < 8 ? migrateMainQuest(migrated) : normalizeMainQuest(data.mainQuest);
    migrated.sceneIntrosSeen = data.schemaVersion < 10 ? legacySceneIntros(migrated) : normalizeSceneIntros(data.sceneIntrosSeen);
    if (data.rescueEvent) {
      const rescue = object(data.rescueEvent);
      if (rescue.source === 'clones' && index >= 5 && migrated.clones.notices.some(({ eventId, serial }) =>
        eventId === 'robber_pass' && serial === rescue.serial)) {
        migrated.rescueEvent = { source: 'clones', serial: Number(rescue.serial) };
      } else if (rescue.source === 'sect') {
        const expedition = migrated.sect.expedition;
        if (expedition?.contested && expedition.veinId === rescue.veinId && expedition.discipleId === rescue.discipleId) {
          migrated.rescueEvent = { source: 'sect', veinId: expedition.veinId, discipleId: expedition.discipleId };
        }
      }
    }
    if (data.schemaVersion < 16) {
      if (migrated.defeatedMasters.includes('mo_xuanji')) migrated.bazaar.blueprints.sword_corridor ??= 1;
      if (migrated.defeatedMasters.includes('bai_wenshan')) migrated.bazaar.blueprints.thunder_hall ??= 1;
    }
    if (migrated.defeatedMasters.includes('lei_zhaoheng') && !migrated.spiritFires.includes('thunder')) migrated.spiritFires.push('thunder');
    if (migrated.discoveredCodex.includes('codex_world_moon_ferry') && !migrated.spiritFires.includes('moon')) migrated.spiritFires.push('moon');
    return data.schemaVersion < 9 && index >= VOID_REALM_INDEX
      ? reconcileLegacyVolumes(migrated)
      : migrated;
  } catch {
    return null;
  }
}

const SAVE_FIELDS = Object.keys(createInitialState()) as (keyof GameState)[];

export function serializeSave(state: GameState, now = Date.now()): string {
  const values = Object.fromEntries(SAVE_FIELDS.map((key) => [key, state[key]]));
  return JSON.stringify({
    ...values,
    ...normalizeEquipment(state, state.ownedRelics, state.equippedRelics,
      equipmentPatch(state.equippedBySlot).equippedRelics.join() === state.equippedRelics.join() ? state.equippedBySlot : undefined),
    schemaVersion: SCHEMA_VERSION, lastSavedAt: now,
    realmCelebration: null, pendingOfflineSummary: null, tribulationResult: null, refiningResult: null, ascensionResult: null, logs: state.logs.slice(0, 25),
  });
}

export function resumeCultivation(state: GameState, now = Date.now(), pending = state.pendingOfflineSummary): GameState {
  const elapsed = Math.max(0, Math.floor((now - state.lastSavedAt) / 1000));
  const { nextState, summary } = calculateOfflineProgress(state, elapsed);
  return { ...state, ...nextState, lastSavedAt: now, pendingOfflineSummary: elapsed >= OFFLINE_NOTICE_SEC ? summary : pending };
}

export function encodeSave(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

export function decodeSave(code: string): GameState | null {
  if (code.length > MAX_BACKUP_SIZE * 2) return null;
  try {
    const bytes = Uint8Array.from(atob(code.trim()), (char) => char.charCodeAt(0));
    return parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}
