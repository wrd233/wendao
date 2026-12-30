import type { MasterId } from '../data/arena';
import type { MainQuestId, StoryChapterId } from '../data/mainQuest';
import type { SideQuestId } from '../data/sideQuests';
import type { GameState, OfflineSummary } from '../types/game';
import type { DrawResultItem, TreasureKind } from '../types/market';
import { CURATED_OPTION_MAP } from './curatedPickEngine';
import type { OfflineApplyResult } from './offlineEngine';

type ChapterId = StoryChapterId | MainQuestId | SideQuestId;
export type LootSource =
  | { kind: 'tower'; floor: number; won: boolean }
  | { kind: 'background-tower' | 'offline' | 'longevity' | 'treasure' | 'rebirth' }
  | { kind: 'chapter'; id: ChapterId }
  | { kind: 'arena'; masterId: MasterId }
  | { kind: 'curated'; optionId: string };

type StackKind = 'resource' | 'herb' | 'pill' | 'blueprint' | 'seed' | 'scroll';
type CollectionKind = 'star-core' | 'curio' | 'spirit-fire' | 'codex';
export interface LootAmount {
  kind: StackKind;
  id: string;
  before: number;
  after: number;
  /** Net spend is negative. A balance is never added to the haul. */
  delta: number;
}
interface Identity {
  holding: 'absent' | 'replica' | 'phantom' | 'true';
  archived: boolean;
  /** Ledger training, not attenuated phantom combat stats or a replica's effective training. */
  stars: number | null;
  refinement: number | null;
}
export interface LootEquipment {
  kind: TreasureKind;
  id: string;
  before: Identity;
  after: Identity;
  acquired: 'first' | 'recollected' | 'restored-phantom' | 'replaced-replica' | null;
  /** Nonzero growth on a held, non-replica item; starting stars are not a duplicate. */
  starGain: number;
  refineGain: number;
  /** Exact attributed overflow, or null if the transaction did not expose individual conversions. */
  overflowShards: number | null;
  /** True individual draw/grant results in issue order when supplied; no inferred rolls. */
  grants: DrawResultItem[];
}

const wallets = [
  'qi', 'spirit', 'spiritStones', 'relicEssence', 'immortalSeekTokens', 'timeDew', 'daoEssence',
  'talentPoints', 'starDust', 'starCoreShards', 'reforgeStones', 'immortalSource', 'daoFruits', 'deductionPoints',
  'bodyTemperExp', 'bossBreakStacks', 'pillRefinedEssence',
] as const;

function counted(before: GameState, after: GameState) {
  const amounts: LootAmount[] = [];
  const add = (kind: StackKind, id: string, a: number, b: number) => {
    if (a !== b) amounts.push({ kind, id, before: a, after: b, delta: b - a });
  };
  for (const id of wallets) add('resource', id, before[id], after[id]);
  add('resource', 'heavenShards', before.gacha.heavenShards, after.gacha.heavenShards);
  add('resource', 'fragments', before.clones.fragments, after.clones.fragments);
  add('resource', 'memoirs', before.clones.memoirs, after.clones.memoirs);
  add('resource', 'faith', before.sect.faith, after.sect.faith);
  const chests = (s: GameState) => Object.values(s.longevityChests).reduce<number>((a, v) => a + (v ?? 0), 0);
  add('resource', 'longevityChests', chests(before), chests(after));
  function stock(kind: StackKind, a: Readonly<Record<string, number | undefined>>, b: Readonly<Record<string, number | undefined>>) {
    if (a === b) return;
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) add(kind, id, a[id] ?? 0, b[id] ?? 0);
  }
  stock('herb', before.herbs, after.herbs);
  stock('pill', before.pills, after.pills);
  stock('seed', before.bazaar.seeds, after.bazaar.seeds);
  stock('blueprint', before.bazaar.blueprints, after.bazaar.blueprints);
  stock('scroll', before.bazaar.scrolls, after.bazaar.scrolls);
  return amounts;
}

function collection(before: GameState, after: GameState) {
  const entries: { kind: CollectionKind; id: string; before: boolean; after: boolean }[] = [];
  function record(kind: CollectionKind, a: readonly string[], b: readonly string[]) {
    if (a === b) return;
    const old = new Set(a), now = new Set(b);
    for (const id of new Set([...a, ...b])) {
      if (old.has(id) !== now.has(id)) entries.push({ kind, id, before: old.has(id), after: now.has(id) });
    }
  }
  record('star-core', before.ownedStarCores, after.ownedStarCores);
  record('curio', before.ownedCurios, after.ownedCurios);
  record('spirit-fire', before.spiritFires, after.spiritFires);
  record('codex', before.discoveredCodex, after.discoveredCodex);
  return entries;
}

function identity(state: GameState, kind: TreasureKind, id: string): Identity {
  const relic = kind === 'relic';
  const held = (relic ? state.ownedRelics : state.unlockedTechniques).includes(id);
  return {
    holding: !held ? 'absent' : relic && state.phantomRelicIds.includes(id) ? 'phantom' :
      state.starterReplicaIds.includes(id) ? 'replica' : 'true',
    archived: (relic ? state.historicalRelics : state.historicalTechniques).includes(id),
    stars: (relic ? state.relicStars : state.techniqueStars)[id] ?? (held ? 1 : null),
    refinement: (relic ? state.relicRefineLevels : state.techniqueRefineLevels)[id] ?? (held ? 0 : null),
  };
}
function acquired(a: Identity, b: Identity): LootEquipment['acquired'] {
  if (b.holding !== 'true' || a.holding === 'true') return null;
  if (a.holding === 'phantom') return 'restored-phantom';
  if (a.holding === 'replica') return 'replaced-replica';
  return a.archived ? 'recollected' : 'first';
}
function boxes(s: GameState) {
  const head = s.pendingCuratedPick?.optionIds.slice() ?? null;
  return { head, queue: s.queuedCuratedPicks.slice(), count: Number(head !== null) + s.queuedCuratedPicks.length };
}

/** Supply *only* states immediately bracketing a successful synchronous transaction.
 * For a reward calculation which returns a patch, use its original input and that patch
 * (never an earlier screen entry or a later wallet). No action, save or RNG is invoked. */
export function readLootReceipt(
  before: GameState, after: GameState, source: LootSource, grants: readonly DrawResultItem[] = [],
) {
  const oldBoxes = boxes(before), newBoxes = boxes(after);
  const takenOption = source.kind === 'curated' && oldBoxes.head?.includes(source.optionId) &&
    oldBoxes.count === newBoxes.count + 1 ? CURATED_OPTION_MAP[source.optionId] : undefined;
  const equipment: LootEquipment[] = [];
  for (const kind of ['relic', 'technique'] as const) {
    const relic = kind === 'relic';
    const ids = new Set([
      ...(relic ? before.ownedRelics : before.unlockedTechniques),
      ...(relic ? after.ownedRelics : after.unlockedTechniques),
      ...grants.filter(g => g.kind === kind).map(g => g.itemId),
      ...(takenOption?.kind === kind ? [takenOption.targetId] : []),
    ]);
    for (const id of ids) {
      const a = identity(before, kind, id), b = identity(after, kind, id);
      const items = grants.filter(g => g.kind === kind && g.itemId === id);
      const selected = takenOption?.kind === kind && takenOption.targetId === id;
      if (!selected && !items.length && a.holding === b.holding && a.stars === b.stars &&
        a.refinement === b.refinement && a.archived === b.archived) continue;
      const trained = a.holding === 'true' || a.holding === 'phantom';
      // grants preserve multiple outcomes for the same ID in a ten-draw. A capped duplicate
      // with no result row cannot be attributed from a rising shard balance alone.
      const sum = (key: 'star' | 'refine') => items.reduce((n, g) => n + (key === 'star'
        ? (!g.isNew ? g.toStar - g.fromStar : 0) : g.toRefine - g.fromRefine), 0);
      equipment.push({ kind, id, before: a, after: b, acquired: acquired(a, b),
        starGain: items.length ? sum('star') : trained ? Math.max(0, (b.stars ?? 0) - (a.stars ?? 0)) : 0,
        refineGain: items.length ? sum('refine') : trained ? Math.max(0, (b.refinement ?? 0) - (a.refinement ?? 0)) : 0,
        overflowShards: items.length ? items.reduce((n, g) => n + g.shardsGained, 0) :
          selected ? after.gacha.heavenShards - before.gacha.heavenShards : null,
        grants: items.map(g => ({ ...g })),
      });
    }
  }
  const addedCount = newBoxes.count - oldBoxes.count;
  const longevityByRealm = [...new Set([...Object.keys(before.longevityChests), ...Object.keys(after.longevityChests)])]
    .map(Number).flatMap(realmIndex => {
      const a = before.longevityChests[realmIndex] ?? 0, b = after.longevityChests[realmIndex] ?? 0;
      return a !== b ? [{ realmIndex, before: a, after: b, delta: b - a }] : [];
    });
  // A newly rolled head can have *the very same three IDs*. Verified selection and count
  // come first; do not call it the old box just because the option list looks identical.
  const headOrigin: 'none' | 'retained' | 'issued' | 'queue' | 'unattributed' =
    !newBoxes.head ? 'none' : takenOption ? 'queue' : !oldBoxes.head ? 'issued' :
      oldBoxes.head.every((id, i) => newBoxes.head?.[i] === id) ? 'retained' : 'unattributed';
  return {
    source: { ...source }, amounts: counted(before, after), collection: collection(before, after), equipment, longevityByRealm,
    newRelicIds: equipment.filter(e => e.kind === 'relic' && e.acquired !== null).map(e => e.id),
    curated: { before: oldBoxes, after: newBoxes, added: Math.max(0, addedCount), removed: Math.max(0, -addedCount),
      headOrigin, newlyDeferred: Math.max(0, newBoxes.queue.length - oldBoxes.queue.length),
      selectedOptionId: takenOption?.id ?? null },
    frontier: { before: before.bestTowerWave, after: after.bestTowerWave,
      paidThroughBefore: before.towerRewardWave, paidThroughAfter: after.towerRewardWave },
  };
}
export type LootReceipt = ReturnType<typeof readLootReceipt>;

type TowerState = GameState & { saveEpoch?: number; saveStatus?: string };
type TowerBout = { bout: number; floor: number; won: boolean; wasFrontier: boolean; receipt: LootReceipt };
export interface TowerLegReceipt {
  epoch?: number; life: number; ascension: number;
  bouts: TowerBout[];
  totals: Pick<LootAmount, 'kind' | 'id' | 'delta'>[];
  newRelicIds: string[];
}

/** Replace spoils()/haul() at the successful settleInk boundary, after the existing save guard.
 * The bout counter advances at launch; re-reading the same committed bout cannot add it twice.
 * Start a new leg by omitting prior at the same boundary as TowerRun.firstLeg(). */
export function readTowerSettlement(before: TowerState, after: TowerState,
  result: { floor: number; won: boolean }, prior?: TowerLegReceipt) {
  const { floor, won } = result;
  const bout = after.towerInk.bouts, epoch = after.saveEpoch, life = after.reincarnationCount, ascension = after.ascensionCount;
  if (!Number.isSafeInteger(floor) || floor < 1 || before.towerInk === after.towerInk ||
    before.towerInk.bouts !== bout || bout < 1 ||
    before.saveEpoch !== epoch || before.reincarnationCount !== life || before.ascensionCount !== ascension ||
    (before.saveStatus !== undefined && before.saveStatus !== 'ready') ||
    (after.saveStatus !== undefined && after.saveStatus !== 'ready') ||
    !after.towerInk.seen.includes(floor) || (won && !after.towerInk.conquered.includes(floor))) return null;
  if (prior && (prior.epoch !== epoch || prior.life !== life || prior.ascension !== ascension)) return null;
  const old = prior?.bouts.find(e => e.bout === bout);
  if (prior && old) return old.floor === floor && old.won === won ? { receipt: old.receipt, leg: prior } : null;
  if (prior?.bouts.length && prior.bouts[prior.bouts.length - 1].bout > bout) return null;
  const receipt = readLootReceipt(before, after, { kind: 'tower', floor, won });
  const totals = prior?.totals.map(v => ({ ...v })) ?? [];
  for (const { kind, id, delta } of receipt.amounts) {
    const entry = totals.find(v => v.kind === kind && v.id === id);
    if (entry) entry.delta += delta;
    else totals.push({ kind, id, delta });
  }
  const leg: TowerLegReceipt = { epoch, life, ascension, totals,
    bouts: [...prior?.bouts ?? [], { bout, floor, won, wasFrontier: before.bestTowerWave + 1 === floor, receipt }],
    newRelicIds: [...new Set([...prior?.newRelicIds ?? [], ...receipt.newRelicIds])],
  };
  return { receipt, leg };
}

/** The exact patch returned by the existing main/side/story reward action, not a reimplementation
 * of its eligibility or reward table. Rejected/already claimed actions return null. */
export function readChapterLoot(before: GameState, patch: Partial<GameState> | null, id: ChapterId) {
  return patch && readLootReceipt(before, { ...before, ...patch }, { kind: 'chapter', id });
}

/** For a reopened return modal, the persisted summary is the only historical evidence.
 * Harvest is gross (including mutations), and may already have been consumed by the furnace.
 * A returning UI cannot reconstruct a pre-settlement equipment bag from today's wallet. */
export function readOfflineSummary(s: OfflineSummary) {
  return {
    elapsedSec: s.elapsedSec, effectiveSec: s.effectiveSec, overflowSec: s.overflowSec,
    frontier: { before: s.towerAutoFromWave, after: s.towerAutoToWave, blocked: s.towerAutoBlockedWave },
    newRelicIds: [...new Set(s.relicDrops)], identityEvidence: 'reported-sweep-ids-only' as const,
    sweep: { floor: s.sweepBasisWave, runs: s.sweepRuns, relicIds: [...s.relicDrops], remnants: s.sweepRelicRemnants },
    harvested: { ...s.herbsHarvested }, mutatedSubset: { ...s.mutatedHerbs }, brewed: { ...s.pillsCrafted },
    garden: s.garden ? { ...s.garden } : null, suppressed: s.suppression ? { ...s.suppression } : null,
    netReported: { qi: s.qiGained, spirit: s.spiritGained, timeDew: s.timeDewGained,
      spiritStones: s.spiritStonesGained, immortalSeekTokens: s.immortalSeekTokensGained, daoEssence: s.daoEssenceGained,
      relicEssence: s.relicEssenceGained, starDust: s.starDustGained, bodyTemperExp: s.bodyTemperGained,
      bossBreakStacks: s.bossBreakStacksGained, memoirs: s.travelMemoirsGained },
    stonesBySource: { ...s.spiritStonesBreakdown }, earnedTalentPoints: s.starPointsGained,
    contributors: {
      clones: { herbs: { ...s.clones.herbs }, fragments: s.clones.fragments },
      sect: { herbs: { ...s.sect.herbs }, fragments: s.sect.fragments, faith: s.sect.faith },
    },
    warmed: s.relicGrowth.map(r => ({ ...r })), inscribedRelicId: s.refining?.inscription ? s.refining.relicId : null,
    longevityChestsGained: s.longevityChestsGained, discoveredCodex: [...s.newCodexUnlocked],
  };
}
export function readOfflineLoot(before: GameState, result: OfflineApplyResult) {
  return { receipt: readLootReceipt(before, { ...before, ...result.nextState }, { kind: 'offline' }),
    production: readOfflineSummary(result.summary) };
}
