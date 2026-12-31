import { productionClock, cofferEvolutionPatch } from './cofferEvolutionEngine';
import { cultivationRate } from './progressionEngine';
import { sideStoneCap, sweepEconomy, gateLoot, towerHerbDropUnlocked, isResourceSinkUnlocked, convertBlockedLootToStones } from './resourceDisclosure';
import { elapseLives } from './chronicle/livesClock';
import { markSignatures } from './chronicle/livesCarry';
import { passage } from './towerPassage';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { makeLog } from '../utils/gameLog';
import { VEIN_MAP } from '../data/sect';
import { PILL_MAP } from '../data/pills';
import { suppressionYield } from './towerSuppression';
import { diagnoseOfflineReturn } from './returnLedger/readiness28';
import { closeReturn } from './returnLedger/boundary';
import { canSetRetreatIntent, swordVaultBonuses } from './sinkEngine';
import { advanceLivingTower, economySideRoutes, towerProbe } from './towerAutoEngine';
import { advanceStarIdle } from './talentEngine';
import { journeyDaoClues, witnessedDaoClue } from './daoLadderEngine';
import { recordLawProof } from './lawEngine';
import { effectiveRelics } from './gearSetEngine';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { alchemyTravelClues, recordAlchemyProof, successfulBrews } from './alchemyEngine';
import { reconcileCurios } from './curioEngine';
import { seededRandom } from '../utils/random';
import { BAZAAR_FREE_REROLLS, BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { OFFLINE_BASE_HOURS, OFFLINE_EXTENSION_HOURS, OFFLINE_ECONOMY, RETREAT_INTENTS } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
import { LONGEVITY_CHEST_INTERVAL_SEC, longevityChestContents } from '../data/longevity';
import { REALMS, realmForState, realmSpiritReference } from '../data/realms';
import { towerBenefits } from './towerProgress';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import { RELICS } from '../data/relicsAndTechniques';
import type { ChestFocus, GameState, IdleClock, LongevityChestRewards, OfflineSummary } from '../types/game';
import { advanceFurnace, alchemyPrivileges, canAutoWarm, furnaceReserveStop, furnaceStock, herbBill, warmSeconds } from './alchemyEngine';
import { divinedEssence, rollUpperRelic } from './ascensionEngine';
import { advanceClones, cloneCapacity, emptyCloneReport, hasFurnaceClone } from './cloneEngine';
import { evaluateGameCave, practiceArrayExpPatch } from './caveGrid';
import { STUDY_DAY } from './progressionEconomy/daoStudy';
import { advanceDaoDay, backgroundDaoPatch, DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch } from './daoMasteryEngine';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { advanceGarden, rollFarmMutations } from './farmEngine';
import { creditDaoEssence, lawRules, sweepEssence } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { effectiveSweepWave } from './mathCurves';
import { recordMeridianUse, settleMeridianCultivation } from './meridianEngine';
import { advanceSect, emptySectReport } from './sectEngine';
import { sectElderSpeed } from './sectLegacyEngine';
import { advancePaidRefining } from './returnLedger/strike';
import { completePracticeTrial } from './trialEngine';
import { overflowTemper, relicSpiritLevel, dewBonus, toxicityDecayPerSec, warmRelic } from './progressionEngine';
import { rememberPillBrewed } from './questEngine';
import { awardOrigin23, collectWithOrigin } from './battleRewards/origin23';
import { excludedTowerRelics } from './battleRewards/tower';
import { offlineGuardianYield, readStarGuardians } from './starGuardians/engine';

export const OFFLINE_NOTICE_SEC = 600;
export const FULL_EFFICIENCY_CAP_SEC = OFFLINE_BASE_HOURS * 3600;
export const SWEEP_INTERVAL_SEC = OFFLINE_ECONOMY.sweepSeconds;

export interface OfflineApplyResult {
  nextState: Partial<GameState>;
  summary: OfflineSummary;
}

export function offlineEfficiencyCap(state: Pick<GameState, 'daoUpgrades' | 'activeDestinyId' | 'realmIndex' | 'learnedLaws' | 'equippedLaws' | 'daoTiers' | 'awakenedSingularities' | 'daoEvidence'> & Parameters<typeof towerBenefits>[0]): number {
  const daoHours = (state.daoUpgrades.dao_offline_extend ?? 0) * OFFLINE_EXTENSION_HOURS;
  const destinyHours = destinyBonuses(state)?.offlineHours ?? 0;
  return FULL_EFFICIENCY_CAP_SEC + (daoHours + destinyHours + (lawRules(state).offlineHours ?? 0) +
    towerBenefits(state).offlineHours) * 3600;
}

export function redeemLongevityChests(state: GameState, all = false, focus: ChestFocus = 'balanced') {
  const rewards: LongevityChestRewards = {
    count: 0, relicEssence: 0, reforgeStones: 0, spiritStones: 0, spirit: 0, mutatedHerbs: {}, timeDew: 0, daoEssence: 0, immortalSeekTokens: 0,
  };
  const longevityChests = { ...state.longevityChests };
  for (const { index } of REALMS) {
    const available = longevityChests[index];
    if (!available) continue;
    const count = all ? available : 1;
    const contents = longevityChestContents(index, state.grandTowerScale === 600 ? { ...state, bestTowerWave: 0 } : state);
    if (count === available) delete longevityChests[index];
    else longevityChests[index] = available - count;
    rewards.count += count;
    const canFocus = focus !== 'balanced' && (focus !== 'dao' || index >= 8);
    const converted = canFocus ? Math.floor(contents.baseStones * .60 * count) : 0;
    rewards.spiritStones += contents.spiritStones * count - converted;
    const extraHerbs = focus === 'herbs' ? Math.floor(converted / (70 + 20 * index)) : 0;
    const paid = gateLoot(state, {
      herb: extraHerbs,
      daoEssence: focus === 'dao' ? Math.floor(converted / 800) : 0,
      essence: focus === 'essence' ? Math.floor(converted / 80) : 0,
    });
    rewards.spiritStones += paid.stones;
    rewards.daoEssence += paid.daoEssence;
    rewards.relicEssence += paid.essence;
    rewards.spirit += contents.spirit * count;
    rewards.timeDew += contents.timeDew * count;
    rewards.daoEssence += contents.daoEssence * count;
    rewards.immortalSeekTokens += contents.immortalSeekTokens * count;
    const plants = contents.herbCount * count + paid.herb;
    if (plants) increment(rewards.mutatedHerbs, contents.herbId, plants);
    if (!all) break;
  }
  if (!rewards.count) return null;
  const longevityEssenceOpens = state.longevityEssenceOpens + (focus === 'essence' ? rewards.count : 0);
  const bonus = gateLoot(state, { reforge: Math.floor(longevityEssenceOpens / 3) - Math.floor(state.longevityEssenceOpens / 3) });
  rewards.reforgeStones = bonus.reforge;
  rewards.spiritStones += bonus.stones;

  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  for (const [id, count] of Object.entries(rewards.mutatedHerbs)) {
    herbs[id] = (herbs[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  }
  const daoEssence = creditDaoEssence(state.daoEssence, rewards.daoEssence);
  rewards.daoEssence = daoEssence - state.daoEssence;
  return {
    rewards,
    nextState: {
      longevityChests, herbs, daoEssence, discoveredCodex: [...discovered],
      relicEssence: state.relicEssence + rewards.relicEssence,
      reforgeStones: state.reforgeStones + rewards.reforgeStones, longevityEssenceOpens,
      spirit: state.spirit + rewards.spirit,
      spiritStones: state.spiritStones + rewards.spiritStones,
      timeDew: state.timeDew + rewards.timeDew,
      immortalSeekTokens: state.immortalSeekTokens + rewards.immortalSeekTokens,
    },
  };
}

export { sideStoneCap };

export function settleSideIncome(state: GameState, seconds: number, cave: number, clones: number, sect: number) {
  const cap = sideStoneCap(state) * seconds;
  const dispatch = clones + sect;
  const share = dispatch > cap ? cap / dispatch : 1;
  const split = (value: number, unit = 1) => {
    const whole = Math.floor((value + 1e-8) / unit);
    return [whole, Math.max(0, value - whole * unit)];
  };
  const [caveStones, caveStoneCarry] = split(state.caveStoneCarry + Math.min(cave, cap));
  const [cloneStones, cloneStoneCarry] = split(state.cloneStoneCarry + clones * share);
  const [sectStones, dispatchStoneCarry] = split(state.dispatchStoneCarry + sect * share);
  const [essence, caveStoneOverflow] = split(state.caveStoneOverflow + Math.max(0, cave - cap), 80);
  const [memoirs, dispatchStoneOverflow] = split(state.dispatchStoneOverflow + Math.max(0, dispatch - cap), 300);
  return { caveStones, cloneStones, sectStones, essence, memoirs,
    progress: { caveStoneCarry, cloneStoneCarry, dispatchStoneCarry, caveStoneOverflow, dispatchStoneOverflow } };
}

type Summary = Omit<OfflineSummary, 'diagnosis'>;
type Stats = ReturnType<typeof computeDerivedStats>;
type Cave = ReturnType<typeof evaluateGameCave>;
type Production = Partial<GameState> & { lastHarvest?: string };
const EPS = 1e-8;
const count = (items: Record<string, number>) => Object.values(items).reduce((a, b) => a + b, 0);
const increment = (items: Record<string, number>, id: string, n: number) => { items[id] = (items[id] ?? 0) + n; };
const imprint = (s: GameState) => s.grandTowerScale === 600 ? 0 : Math.min(s.imprintedSweepWave, s.bestTowerWave);

function report(state: GameState, elapsedSec: number, effectiveSec: number): Summary {
  const overflowSec = elapsedSec - effectiveSec;
  const accumulated = state.longevityChestProgressSec + overflowSec;
  const longevityChestsGained = Math.floor(accumulated / LONGEVITY_CHEST_INTERVAL_SEC);
  const longevityChestProgressSec = accumulated % LONGEVITY_CHEST_INTERVAL_SEC;
  const intent = canSetRetreatIntent(state, state.retreatIntent) ? state.retreatIntent : 'breakthrough';
  return {
    sweepBasisWave: imprint(state),
    retreatIntentApplied: intent,
    spiritStonesBreakdown: { sweep: 0, towerAuto: 0, cave: 0, clones: 0, sect: 0 },
    relicEssenceGained: 0, bodyTemperGained: 0, towerAutoFromWave: state.bestTowerWave, towerAutoToWave: state.bestTowerWave,
    towerAutoBlockedWave: state.towerAuto.blockedBossWave, towerAutoAutoRetried: false,
    starPointsGained: 0, starDustGained: 0, bossBreakStacksGained: 0, travelMemoirsGained: 0,
    urgentDispatchSpawned: false, sweepRelicRemnants: 0,
    elapsedSec, effectiveSec, overflowSec, longevityChestsGained, longevityChestProgressSec, qiGained: 0, spiritGained: 0, timeDewGained: 0,
    spiritStonesGained: 0, daoEssenceGained: 0, immortalSeekTokensGained: 0, lawBounty: 0, herbsHarvested: {}, mutatedHerbs: {}, relicGrowth: [], relicDrops: [],
    pillsCrafted: {}, sweepRuns: 0, newCodexUnlocked: [], openedMeridians: [], clones: emptyCloneReport(), sect: emptySectReport(), refining: null,
  };
}

// The tower decides if a floor can be cleared. We only ask when its next
// reward may change the rates. Do not replay the whole night at the final rate.
function frontier(s: GameState, stats: Stats, paused: boolean) {
  if (s.grandTowerScale === 600 || paused || !s.towerAuto.enabled || !s.unlockedSystems.includes('combat') ||
      (!s.bestTowerWave && s.towerInk.trusted !== 1)) return Infinity;
  const wave = s.bestTowerWave + 1;
  const probe = towerProbe(s, stats, wave);
  if (!probe.worldOpen) return Infinity;
  const path = passage(s, s.towerInk, stats, wave, probe.ratio, wave % TOWER_BOSS_INTERVAL ? 8 : 12);
  if (!path.allowed) return Infinity;
  const earned = s.towerAuto.mode === 'push' && s.towerAuto.currentWave === wave ? s.towerAuto.progressSec : 0;
  return Math.max(EPS, path.duration - earned - (path.entrusted ? 0 : s.towerInk.momentum));
}

// Draws belong to an actual plant or batch, not to the caller's frame number.
function stream(clock: IdleClock, key: 'farms' | 'furnace', override?: () => number) {
  const salt = key === 'farms' ? 0xc0a7 : 0xf17e;
  return () => {
    const index = ++clock[key];
    return override?.() ?? seededRandom(clock.seed ^ salt ^ Math.imul(index, 0x9e3779b9))();
  };
}

const gatherAllowed = (s: GameState) => s.caveCare?.autoGather ?? (s.grandTowerScale !== 600)

function nextHarvest(s: GameState, cave: Cave, speed: number) {
  let wait = Infinity;
  if (!isResourceSinkUnlocked(s, 'herb') || !gatherAllowed(s)) return wait;
  for (const row of s.caveGrid) for (const cell of row) {
    const farm = cell.farm;
    if (cell.buildingId !== 'herb_plot' || !farm?.herbId || farm.keptSec !== undefined) continue;
    const herb = HERB_MAP[farm.herbId];
    const rate = speed * cave.cells[cell.row][cell.col].efficiencyMult;
    if (herb && rate > 0) wait = Math.min(wait, Math.max(EPS, (herb.growthSec - farm.progressSec) / rate));
  }
  return wait;
}

function harvest(s: GameState, cave: Cave, stats: Stats, dt: number, speed: number, summary: Summary,
  picked: Record<string, number>, random: () => number) {
  let changed = false;
  const herbs = { ...s.herbs };
  const codex = new Set(s.discoveredCodex);
  const add = (id: string, n: number) => {
    increment(herbs, id, n);
    increment(summary.herbsHarvested, id, n);
    codex.add(HERB_MAP[id].codexId);
  };
  const rate = summary.retreatIntentApplied === 'alchemy' ? RETREAT_INTENTS.alchemy.mutation : 1;
  const grid = s.caveGrid.map((row, r) => row.map((cell, c) => {
    if (cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return cell;
    const herb = HERB_MAP[cell.farm.herbId];
    if (!herb) return cell;
    changed = true;
    const slot = cave.cells[r][c];
    const { farm, harvests } = advanceGarden(cell.farm, herb, dt, speed * slot.efficiencyMult, gatherAllowed(s));
    if (harvests) {
      const n = harvests * (stats.lawRules?.cropCopies ?? 1);
      increment(picked, herb.id, n);
      add(herb.id, n);
      for (const { id, count } of rollFarmMutations(s, herb, harvests, slot.generatesBonusCount, stats.farmMutationBonus, random, rate)) {
        add(id, count);
        increment(summary.mutatedHerbs, id, count);
      }
    }
    return { ...cell, farm };
  }));
  return changed ? { caveGrid: grid, herbs, discoveredCodex: [...codex] } : {};
}

function sweep(s: GameState, stats: Stats, dt: number, sides: number, clock: IdleClock, summary: Summary,
  deliver: (id: string, amount: number) => void, draw?: () => number): Partial<GameState> {
  const wave = imprint(s);
  if (!wave) return {};
  const elapsed = s.sweepProgressSec + dt;
  const regular = Math.floor((elapsed + EPS) / SWEEP_INTERVAL_SEC);
  const sweepProgressSec = Math.max(0, elapsed - regular * SWEEP_INTERVAL_SEC);
  if (!regular) return { sweepProgressSec };
  const echo = stats.lawRules?.sweepEchoEvery;
  const old = clock.sweepRuns;
  clock.sweepRuns += regular;
  const runs = regular + (echo ? Math.floor(clock.sweepRuns / echo) - Math.floor(old / echo) : 0);
  const gain = summary.retreatIntentApplied === 'treasure' ? RETREAT_INTENTS.treasure.sweep : 1;
  const { dropRate, perRun, school, tokens } = sweepEconomy(s, stats.dropRateMultiplier, wave, sides, gain);
  const next = s.sweepSerial + runs;
  // Carry the amount actually earned. Repricing the old serial at the new
  // floor loses (or invents) fractional stones on the first change of seal.
  const due = (clock.sweepCarry ?? (s.sweepSerial * perRun) % 1) + runs * perRun;
  const stones = Math.floor(due + EPS);
  clock.sweepCarry = Math.max(0, due - stones);
  let blockedHerbs = 0;
  summary.sweepRuns += runs;
  const forage = towerHerbs(wave, !!s.ascensionCount);
  const owned = excludedTowerRelics(s);
  let dropSerial = 0;
  const drops: string[] = [];
  let pity = s.sweepRelicPity;
  let remnants = 0;
  for (let serial = s.sweepSerial + 1; serial <= next; serial++) {
    if (forage.length && serial % 6 === 0) {
      const value = draw?.() ?? seededRandom(clock.seed ^ Math.imul(serial, 0x1eed))();
      if (towerHerbDropUnlocked(s, wave)) deliver(forage[Math.floor(value * forage.length)].id, 1);
      else blockedHerbs++;
    }
    const trial = seededRandom(serial);
    pity += 5 / 6 * gain;
    const guaranteed = pity >= 100 - EPS;
    const opportunity = serial % 24 === 0 && trial() < Math.min(.14, .07 * dropRate);
    if (!guaranteed && !opportunity) continue;
    if (guaranteed) pity = Math.max(0, pity - 100);
    if (!clock.drops) {
      const candidates = RELICS.filter(r => !r.upperRealm && r.sweepMinWave && wave >= r.sweepMinWave && !owned.has(r.id));
      const picked = rollUpperRelic(s, wave, owned, guaranteed ? 1 : .14, trial) ?? candidates[Math.floor(trial() * candidates.length)];
      if (picked) {
        drops.push(picked.id);
        dropSerial = serial; // at most one grant in this settlement: clock.drops fences later runs
        owned.add(picked.id);
        clock.drops++;
        continue;
      }
    }
    if (guaranteed) remnants++;
  }
  clock.dropSec += regular * SWEEP_INTERVAL_SEC;
  if (clock.dropSec >= OFFLINE_ECONOMY.referenceSeconds) {
    clock.dropSec %= OFFLINE_ECONOMY.referenceSeconds;
    clock.drops = 0;
  }

  summary.relicDrops.push(...drops);
  const essence = sweepEssence(wave, next) - sweepEssence(wave, s.sweepSerial);
  const paid = gateLoot(s, {
    herb: blockedHerbs, essence: remnants * (20 + Math.floor(.6 * effectiveSweepWave(wave))),
    reforge: remnants, token: tokens(next) - tokens(s.sweepSerial),
  }, wave);
  summary.sweepRelicRemnants += paid.reforge;
  summary.spiritStonesBreakdown.sweep += stones + paid.stones;
  return {
    sweepProgressSec, sweepSerial: next, sweepRelicPity: pity, spiritStones: s.spiritStones + stones + paid.stones,
    immortalSeekTokens: s.immortalSeekTokens + paid.token,
    daoEssence: creditDaoEssence(s.daoEssence, essence * stats.tower.offlineRate * school),
    relicEssence: s.relicEssence + paid.essence,
    reforgeStones: s.reforgeStones + paid.reforge,
    ...(drops.length ? collectWithOrigin(s, drops, awardOrigin23(s, 'sweep', String(wave), dropSerial)) : {}),
  };
}

function gardenNote(s: GameState, picked: number, used: number) {
  const { alchemy: kiln } = s;
  if (!picked && !used && !s.unlockedSystems.includes('alchemy')) return;
  const base = { picked, used, stored: count(s.herbs) };
  if (kiln.batch) return { ...base, remainingSec: Math.max(0, kiln.batch.durationSec - kiln.batch.elapsedSec) };
  if (!s.unlockedSystems.includes('alchemy')) return base;
  const { saveHerb, deepMaterials } = alchemyPrivileges(s);
  const fire = alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined;
  const reserve = kiln.reserve ?? 0;
  const held = furnaceReserveStop(kiln, s.herbs, saveHerb, fire, deepMaterials)
    ? herbBill(PILL_MAP[kiln.selectedRecipeId], s.herbs, saveHerb, undefined, deepMaterials).find(row => row.cost && row.left < reserve)
    : undefined;
  const stopped = kiln.stopped === 'reserve' ? '已收火，再用会动到留草'
    : kiln.stopped === 'stock' ? '药材不足，已收火'
    : kiln.stopped === 'complete' ? '本批已经炼足'
    : !kiln.autoCraft ? '炉火已歇，等你亲自开炉'
    : !canAutoWarm(kiln, fire) ? '这炉要你亲自照看'
    : held ? HERB_MAP[held.id].name + '余 ' + held.owned + ' 株，留 ' + reserve + ' 株，暂歇炉火'
    : !furnaceStock(PILL_MAP[kiln.selectedRecipeId], s.herbs, saveHerb, undefined, deepMaterials).batches
      ? '药材尚未齐，待草熟再开炉' : undefined;
  return { ...base, stopped };
}

function produce(before: GameState, summary: Summary, paused: boolean, online: boolean, draw?: () => number): Production {
  const { effectiveSec, retreatIntentApplied: intent } = summary;
  if (!(effectiveSec > 0)) return {};
  const treasure = intent === 'treasure';
  const alchemy = intent === 'alchemy';
  const breakthrough = intent === 'breakthrough';
  const clock = productionClock(before);
  const farmRoll = stream(clock, 'farms', draw);
  const furnaceRoll = stream(clock, 'furnace', draw);
  const random = draw ?? seededRandom(clock.seed ^ before.clones.trips);
  const result: Production = { idleClock: clock, lives: elapseLives(before, summary.elapsedSec) };
  const s = { ...before, idleClock: clock };
  function apply(patch: Partial<GameState>) {
    Object.assign(result, patch);
    Object.assign(s, patch);
  }
  const cave = evaluateGameCave(s);
  const sides = economySideRoutes(s, cave.totalStonesPerSec);
  const guard = s.grandTowerScale !== 600 && hasFurnaceClone(s);
  const warmRate = alchemy ? RETREAT_INTENTS.alchemy.furnace : 1;
  const equipped = effectiveRelics(s);
  const warmth = cave.relicExpPerSec * swordVaultBonuses(s.swordVaultLevel).warmth;
  const fire = alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined;
  const enabled = s.unlockedSystems.includes('alchemy');
  const picked: Record<string, number> = {};
  const arrivals: Record<string, number> = {};
  const deliveries: Record<string, number> = {};
  let used = 0;
  let echo = false;
  let remaining = effectiveSec;
  let stats = computeDerivedStats(s, cave);
  // During one ordinary watch (the economy's existing reference span), newly
  // earned inscriptions and discoveries do not reprice breathing, dew or the
  // sword pool. Buying a node, moving a spring or changing gear still applies.
  // Store only the basis, never a trusted rate. Reopening is not a new watch.
  const startWatch = () => ({
    realm: s.realmIndex, seconds: 0, peak: Math.max(s.towerPeakWave, s.abyssBestWave),
    reward: s.towerRewardWave, codex: s.discoveredCodex.length,
  });
  let watch = clock.breath?.realm === s.realmIndex ? { ...clock.breath } : startWatch();
  const priorSeconds = watch.seconds;
  const breathing = (current: GameState) => {
    if (current === s && watch.peak === Math.max(s.towerPeakWave, s.abyssBestWave) && watch.reward === s.towerRewardWave &&
        watch.codex === s.discoveredCodex.length) return stats;
    return computeDerivedStats({ ...current, towerPeakWave: Math.min(current.towerPeakWave, watch.peak),
      abyssBestWave: Math.min(current.abyssBestWave, watch.peak), towerRewardWave: Math.min(current.towerRewardWave, watch.reward),
      discoveredCodex: current.discoveredCodex.slice(0, watch.codex) }, cave);
  };
  let breath = breathing(s);
  const deliver = (id: string, amount: number) => {
    increment(arrivals, id, amount);
    increment(summary.herbsHarvested, id, amount);
  };
  const receive = (items: Record<string, number>) => {
    if (!Object.keys(items).length) return;
    const herbs = { ...s.herbs };
    const book = new Set(s.discoveredCodex);
    for (const [id, n] of Object.entries(items)) {
      increment(herbs, id, n);
      book.add(HERB_MAP[id].codexId);
      delete items[id];
    }
    apply({ herbs, discoveredCodex: [...book] });
  };

  // [now, end): only stock already in the room may feed this stretch of fire.
  // At end: finish work, then receive plants, patrols and the new tower seal.
  while (remaining > 0) {
    const rules = stats.lawRules ?? {};
    const batch = s.alchemy.batch;
    // A hand-fired batch uses its real danger window, never a sped-up UI clock.
    const rate = batch && !batch.autoWarm ? 1 : stats.tower.offlineRate;
    const bottleHerbMult = s.grandTowerScale === 600 ? readArtifactAggregateBonuses(s).arrayAndHerbMult : 1;
    const growth = rate * stats.herbGrowthSpeed * sectElderSpeed(s) * bottleHerbMult;
    const privileges = alchemyPrivileges(s);
    const bounty = rules.offlineBounty;
    const patrol = s.towerInk.suppression;
    const towerGrass = s.grandTowerScale !== 600 && s.towerAuto.enabled && s.bestTowerWave && s.unlockedSystems.includes('combat') && towerHerbDropUnlocked(s, s.bestTowerWave)
      ? (1 - s.towerAuto.bankedLoot.herbs) * 24 * OFFLINE_ECONOMY.farmSeconds : Infinity;
    const warm = enabled && s.alchemy.autoCraft && canAutoWarm(s.alchemy, fire) && s.alchemyBrewCount < 12 &&
      furnaceStock(PILL_MAP[s.alchemy.selectedRecipeId], s.herbs, privileges.saveHerb, undefined, privileges.deepMaterials).batches > 0 &&
      !furnaceReserveStop(s.alchemy, s.herbs, privileges.saveHerb, fire, privileges.deepMaterials);
    const burn = batch ? batch.durationSec - batch.elapsedSec : warm ? warmSeconds(stats.furnaceSpeed, warmRate) : Infinity;
    const dayLeft = s.grandTowerScale === 600 ? STUDY_DAY - (s.daoMastery?.study?.daySeconds ?? 0) : Infinity;
    const boundary = Math.min(dayLeft, OFFLINE_ECONOMY.referenceSeconds - watch.seconds, frontier(s, stats, paused), nextHarvest(s, cave, growth), burn / rate, towerGrass,
      imprint(s) ? SWEEP_INTERVAL_SEC - s.sweepProgressSec : Infinity,
      patrol === null ? Infinity : suppressionYield(patrol).seconds - s.towerInk.suppressionSeconds,
      bounty ? bounty.intervalHour * 3600 - clock.bountySec : Infinity);
    const dt = Math.min(remaining, Math.max(EPS, boundary));
    const work = dt * rate;
    const practice = dt * (batch && !batch.autoWarm ? 1 : breath.tower.offlineRate);
    const qiRate = cultivationRate(s, breath.qiPerSec);
    const { opened, ...cultivation } = settleMeridianCultivation(s, qiRate, practice,
      current => cultivationRate(current, breathing(current).qiPerSec), breakthrough);
    summary.openedMeridians.push(...opened.map(node => node.name));
    const dewQi = dewBonus(s, qiRate, dt);
    const grown = cultivation.qi + dewQi;
    const realm = realmForState(s);
    const excess = s.grandTowerScale === 600 || s.realmIndex >= 2 ? Math.max(0, grown - Math.max(s.qi, realm.qiCap)) : 0;
    const old = clock.temperRealm === s.realmIndex ? clock.temperQi ?? 0 : 0;
    const convert = (amount: number) => overflowTemper(amount, realm.breakthroughReq.qi,
      breakthrough ? RETREAT_INTENTS.breakthrough.conversion : 1);
    const temper = convert(old + excess) - convert(old);
    clock.temperQi = old + excess;
    clock.temperRealm = s.realmIndex;

    const furnace = advanceFurnace({
      grandTowerScale:s.grandTowerScale, reincarnationCount:s.reincarnationCount, ascensionCount:s.ascensionCount,
      alchemy: s.alchemy, spirit: s.spirit, herbs: s.herbs, pills: s.pills, reincarnationArtifacts: s.reincarnationArtifacts,
      learnedRecipes: s.learnedRecipes, discoveredCodex: s.discoveredCodex,
    }, {
      enabled, offline:!online, autoGuard: guard, seconds: work, spiritRate: stats.spiritPerSec, spiritReference: realmSpiritReference(s.realmIndex, s),
      heatRelief: stats.suppressionHeatRelief, quality: stats.alchemyQualityBonus, cave, speed: stats.furnaceSpeed,
      autoWarmRate: warmRate, spiritFire: fire, bonusPills: destinyBonuses(s)?.bonusPills, privileges,
    }, furnaceRoll);
    if (s.grandTowerScale === 600) {
      apply(advanceDaoDay(s, dt));
      for (const node of opened) apply(grantDaoPracticeExpPatch(s, 'meridian_innate',
        DAO_PRACTICE_XP_EVENTS.meridian_innate.node, 'node', node.id));
    }
    used += furnace.usedHerbs;
    for (const brew of furnace.produced) {
      increment(summary.pillsCrafted, brew.pillId, brew.count);
      if (brew.suppression) summary.clones.suppressions++;
    }
    const side = settleSideIncome(s, dt, cave.totalStonesPerSec * dt, 0, 0);
    const surplus = gateLoot(s, { essence: side.essence });
    summary.spiritStonesBreakdown.cave += side.caveStones + surplus.stones;
    const relicSpiritExp = { ...s.relicSpiritExp };
    if (warmth > 0) for (const id of equipped) {
      relicSpiritExp[id] = warmRelic(relicSpiritExp[id] ?? 0, warmth * breath.tower.relicRate, practice);
    }
    apply({
      ...cultivation, ...furnace.state, ...recordAlchemyProof(s, furnace.produced),
      qi: grown - excess, bodyTemperExp: s.bodyTemperExp + temper, retreatBonusQi: s.retreatBonusQi + dewQi,
      alchemyBrewCount: s.alchemyBrewCount + successfulBrews(furnace.produced),
      mainQuest: rememberPillBrewed(s.mainQuest, furnace.produced),
      caveStoneCarry: side.progress.caveStoneCarry, caveStoneOverflow: side.progress.caveStoneOverflow,
      spiritStones: s.spiritStones + side.caveStones + surplus.stones, relicEssence: s.relicEssence + surplus.essence, relicSpiritExp,
      pillToxicity: Math.max(0, s.pillToxicity - (dt + 4 * Math.min(dt, s.timeWarpRemainingSec)) * toxicityDecayPerSec(s)),
      timeWarpRemainingSec: Math.max(0, s.timeWarpRemainingSec - dt),
    });
    if (online && (furnace.produced.length || opened.length)) {
      const logs = furnace.produced.map(brew => {
        const text = brew.missedTrial ? '镇焰失利，炉底留下火候遗痕' : brew.discovery ? '参透古丹方'
          : brew.suppression ? '分身压炉' : '丹炉开盖';
        return makeLog('alchemy', text + '【' + PILL_MAP[brew.pillId].name + '】×' + brew.count + '。');
      });
      if (opened.length) logs.push(makeLog('info', '前世道忆贯通 ' + opened.map(node => node.name).join('、') + '。'));
      apply({ logs: [...logs.reverse(), ...s.logs].slice(0, 40) });
    }

    if (isResourceSinkUnlocked(s, 'herb')) apply(harvest(s, cave, stats, dt, growth, summary, picked, farmRoll));
    if (bounty) {
      const interval = bounty.intervalHour * 3600;
      clock.bountySec += dt;
      if (clock.bountySec + EPS >= interval) {
        clock.bountySec = Math.max(0, clock.bountySec - interval);
        const id = bounty.herbs[Math.floor(farmRoll() * bounty.herbs.length)];
        const n = farmRoll() < bounty.chance ? bounty.criticalYield : 1;
        deliver(id, n);
        summary.lawBounty += n;
      }
    }
    const oldRuns = clock.sweepRuns;
    const serial = s.sweepSerial;
    apply(sweep(s, stats, dt, sides, clock, summary, deliver, draw));
    if (s.sweepSerial - serial > clock.sweepRuns - oldRuns) echo = true;
    // Legacy guard dispatches report their own away supplies on return.
    // An entrusted recipe, unlike a guard's single manual watch, can use deliveries.
    if (guard && !s.alchemy.entrusted) {
      for (const [id, n] of Object.entries(arrivals)) { increment(deliveries, id, n); delete arrivals[id]; }
    } else receive(arrivals);
    const tower = advanceLivingTower(s, dt, stats, sides, treasure, paused, online);
    summary.spiritStonesBreakdown.towerAuto += (tower.spiritStones ?? s.spiritStones) - s.spiritStones;
    if (tower.herbs) {
      for (const [id, qty] of Object.entries(tower.herbs)) {
        const n = qty - (s.herbs[id] ?? 0);
        if (n > 0) increment(summary.herbsHarvested, id, n);
      }
      if (patrol !== null) {
        const { material: herb, count: amount } = suppressionYield(patrol);
        const gained = (tower.herbs[herb] ?? 0) - (s.herbs[herb] ?? 0);
        const total = (summary.suppression?.count ?? 0) + gained;
        if (gained > 0) summary.suppression = { wave: patrol, herb, count: total, rounds: total / amount };
      }
    }
    apply(tower);
    apply(reconcileCurios(s, Object.keys(summary.mutatedHerbs)));
    watch.seconds += dt;
    const renewal = watch.seconds + EPS >= OFFLINE_ECONOMY.referenceSeconds;
    if (renewal) watch = startWatch();
    remaining -= dt;
    if (remaining < EPS) break;
    stats = computeDerivedStats(s, cave);
    if (renewal || opened.length) breath = breathing(s);
  }
  // Internal crop/heat boundaries can be irrational. Publish elapsed time
  // from the actual input, not a sum of their subtractions.
  const offset = (priorSeconds + effectiveSec) % OFFLINE_ECONOMY.referenceSeconds;
  watch.seconds = OFFLINE_ECONOMY.referenceSeconds - offset <= EPS ? 0 : offset;
  clock.breath = watch;
  // 后台只认有效相生时长，跨帧和重载都保存不足一点的余量。
  if (before.grandTowerScale === 600) {
    const coffer = cofferEvolutionPatch(s, effectiveSec);
    summary.spiritStonesBreakdown.towerAuto += (coffer.spiritStones ?? s.spiritStones) - s.spiritStones;
    apply(coffer);
    apply(practiceArrayExpPatch(s, effectiveSec));
  }
  // Before the market opens the guardian share joins ordinary stone income.
  // Pay only newly crossed thresholds, including across reloads and foreground ticks.
  if (before.grandTowerScale !== 600 && !isResourceSinkUnlocked(before, 'immortalSeekTokens')) {
    const span = OFFLINE_ECONOMY.referenceSeconds;
    const due = (seconds: number) => Math.floor(seconds / span) * offlineGuardianYield(before, span).tokens +
      offlineGuardianYield(before, seconds % span).tokens;
    const stones = convertBlockedLootToStones('token', due(priorSeconds + effectiveSec) - due(priorSeconds), before.realmIndex);
    if (stones) {
      apply({ spiritStones: s.spiritStones + stones });
      summary.spiritStonesBreakdown.towerAuto += stones;
    }
  }
  receive(deliveries);
  const total = count(picked);
  for (const id of equipped) {
    const from = before.relicSpiritExp[id] ?? 0;
    const to = s.relicSpiritExp[id] ?? 0;
    if (to > from) summary.relicGrowth.push({ id, exp: to - from, fromLevel: relicSpiritLevel(from), toLevel: relicSpiritLevel(to) });
  }
  const travel = alchemy ? RETREAT_INTENTS.alchemy.travel : 1;
  const swordTime = s.bossBreakProgressSec + (treasure ? effectiveSec : 0);
  apply({
    ...advanceStarIdle(s, effectiveSec, travel),
    bossBreakStacks: Math.min(4, s.bossBreakStacks + Math.floor(swordTime / 7200)),
    bossBreakProgressSec: swordTime % 7200,
    ...(s.ascensionCount ? { daoEssence: divinedEssence(s, effectiveSec) } : {}),
  });
  const initialStones = s.spiritStones;
  const clones = advanceClones(s, effectiveSec, stats.dropRateMultiplier, random, travel);
  summary.clones = { ...clones.report, suppressions: summary.clones.suppressions };
  apply(clones.nextState);
  if (before.grandTowerScale === 600 && s.clones.slots.slice(0, cloneCapacity(s)).some(slot => slot.job === 'travel')) {
    apply(backgroundDaoPatch(s, effectiveSec, clones.report.trips));
  }
  apply(recordLawProof(s, [
    ...(total ? ['emerald_rebirth'] : []),
    ...(cave.relations.some(({ kind }) => kind === 'resonate') ? ['inverted_elements'] : []),
    ...(echo ? ['mirror_imprint'] : []),
    ...(summary.lawBounty || s.timeDew > before.timeDew ? ['sumeru_wheel'] : []),
  ]));
  if (clones.report.towerRuns || summary.clones.suppressions) apply({ daoEvidence: { ...s.daoEvidence, cloneService: true } });
  if (s.qi > before.qi) apply(recordMeridianUse(s, 'gathering'));
  if (cave.hasFiveElementCycle) apply(witnessedDaoClue(s, 'meridian_innate', 'cave', random));
  apply(journeyDaoClues(s, clones.report.trips, random));
  const mutations = Object.keys(summary.mutatedHerbs);
  apply(alchemyTravelClues(s, mutations.length ? 4 : total, clones.report.trips, random, warmRate));
  const sect = advanceSect(s, effectiveSec, random);
  summary.sect = sect.report;
  apply(sect.nextState);
  const side = settleSideIncome(before, effectiveSec, 0, clones.report.stones, sect.report.stones);
  summary.clones.stones = summary.spiritStonesBreakdown.clones = side.cloneStones;
  summary.sect.stones = summary.spiritStonesBreakdown.sect = side.sectStones;
  apply({
    cloneStoneCarry: side.progress.cloneStoneCarry, dispatchStoneCarry: side.progress.dispatchStoneCarry, dispatchStoneOverflow: side.progress.dispatchStoneOverflow,
    spiritStones: initialStones + side.cloneStones + side.sectStones,
    ...(side.memoirs ? { clones: { ...s.clones, memoirs: s.clones.memoirs + side.memoirs } } : {}),
  });
  if (online) {
    if (total) result.lastHarvest = Object.entries(picked).map(([id, n]) => HERB_MAP[id].name + ' ×' + n).join('、');
    const { securedVeinId, contestedVeinId } = summary.sect;
    if (securedVeinId) apply({ logs: [makeLog('loot', '弟子攻占【' + VEIN_MAP[securedVeinId].name + '】。'), ...s.logs].slice(0, 40) });
    if (contestedVeinId) apply({ logs: [makeLog('info', '【' + VEIN_MAP[contestedVeinId].name + '】遇强敌，等候法相降临。'), ...s.logs].slice(0, 40) });
  } else {
    // The paid ritual already persists its fractional strike clock. Do not discard
    // part of a strike at a save boundary or round other production clocks up.
    const refining = advancePaidRefining(s, effectiveSec);
    summary.refining = refining.result;
    apply(refining.nextState);
    if (refining.result && summary.elapsedSec < OFFLINE_NOTICE_SEC) apply({ refiningResult: refining.result });
    apply(completePracticeTrial(s)?.nextState ?? {});
    summary.garden = gardenNote(s, total, used);
  }
  if (s.alchemy.signatures !== before.alchemy.signatures) result.lives = markSignatures(before, s.alchemy, result.lives);
  apply(reconcileCurios(s, mutations));
  return result;
}

/** Foreground trials are driven by worldStore after ordinary production. */
export function advanceIdleProduction(state: GameState, dtSec: number, towerPaused = false): Production {
  if (!(dtSec > 0) || !Number.isFinite(dtSec)) return {};
  return produce(state, report(state, dtSec, dtSec), towerPaused, true);
}

export function calculateOfflineProgress(state: GameState, rawElapsedSec: number, random?: () => number,
  towerPaused = false): OfflineApplyResult {
  const elapsedSec = Number.isFinite(rawElapsedSec) ? Math.max(0, rawElapsedSec) : 0;
  const cap = offlineEfficiencyCap(state);
  const summary = report(state, elapsedSec, Math.min(elapsedSec, cap));
  const nextState = produce(state, summary, towerPaused, false, random);
  if (elapsedSec) {
    nextState.longevityChestProgressSec = summary.longevityChestProgressSec;
    // Keeping a specimen records its age, never extra harvests beyond the cap.
    if (summary.overflowSec && state.caveGrid.some(row => row.some(cell => cell.farm?.keptSec !== undefined))) {
      nextState.caveGrid = (nextState.caveGrid ?? state.caveGrid).map(row => row.map(cell =>
        cell.farm?.keptSec === undefined ? cell : { ...cell, farm: { ...cell.farm, keptSec: cell.farm.keptSec + summary.overflowSec } }));
    }
    if (summary.longevityChestsGained) nextState.longevityChests = {
      ...state.longevityChests,
      [state.realmIndex]: (state.longevityChests[state.realmIndex] ?? 0) + summary.longevityChestsGained,
    };
    const reset = elapsedSec >= BAZAAR_REFRESH_RESET_SEC && state.unlockedSystems.includes('market');
    const bonus = state.activeSchoolId === 'wanbao' && elapsedSec >= OFFLINE_NOTICE_SEC;
    if (reset || bonus) nextState.bazaar = {
      ...state.bazaar, rerollCount: reset ? 0 : state.bazaar.rerollCount,
      freeRerolls: Math.max(state.bazaar.freeRerolls, reset ? BAZAAR_FREE_REROLLS : 0) + Number(bonus),
    };
    if (elapsedSec >= OFFLINE_NOTICE_SEC) {
      const gy = offlineGuardianYield(state, summary.effectiveSec);
      if (gy.tokens && isResourceSinkUnlocked(state, 'immortalSeekTokens')) {
        nextState.immortalSeekTokens = (nextState.immortalSeekTokens ?? state.immortalSeekTokens) + gy.tokens;
      }
      if (gy.guMortal || gy.guImmortal || gy.guVenerable || gy.apertureMat || gy.sandCyan) {
        const sg = readStarGuardians({ starGuardians: nextState.starGuardians ?? state.starGuardians });
        nextState.starGuardians = {
          ...sg,
          materials: {
            ...sg.materials,
            guMortal: sg.materials.guMortal + gy.guMortal,
            guImmortal: sg.materials.guImmortal + gy.guImmortal,
            guVenerable: sg.materials.guVenerable + gy.guVenerable,
            apertureMat: sg.materials.apertureMat + gy.apertureMat,
            sandCyan: sg.materials.sandCyan + gy.sandCyan,
          },
        };
      }
    }
  }
  const after = { ...state, ...nextState };
  summary.spiritStonesGained = after.spiritStones - state.spiritStones;
  summary.relicEssenceGained = after.relicEssence - state.relicEssence;
  summary.bodyTemperGained = after.bodyTemperExp - state.bodyTemperExp;
  summary.towerAutoToWave = after.bestTowerWave;
  summary.towerAutoBlockedWave = after.towerAuto.blockedBossWave;
  summary.towerAutoAutoRetried = state.towerAuto.mode === 'farm' &&
    (after.towerAuto.mode === 'push' || after.bestTowerWave > state.bestTowerWave);
  summary.starPointsGained = after.talentPointsEarned - state.talentPointsEarned;
  summary.starDustGained = after.starDust - state.starDust;
  summary.bossBreakStacksGained = after.bossBreakStacks - state.bossBreakStacks;
  summary.travelMemoirsGained = after.clones.memoirs - state.clones.memoirs;
  summary.urgentDispatchSpawned = after.clones.urgentNotice !== state.clones.urgentNotice && !!after.clones.urgentNotice;
  summary.qiGained = after.qi - state.qi;
  summary.spiritGained = after.spirit - state.spirit;
  summary.immortalSeekTokensGained = after.immortalSeekTokens - state.immortalSeekTokens;
  summary.timeDewGained = after.timeDew - state.timeDew;
  summary.daoEssenceGained = after.daoEssence - state.daoEssence;
  summary.newCodexUnlocked = after.discoveredCodex.filter(id => !state.discoveredCodex.includes(id));
  const receipt = { ...summary, diagnosis: diagnoseOfflineReturn(state, after, summary, computeDerivedStats(after)) };
  if (elapsedSec >= OFFLINE_NOTICE_SEC) closeReturn(receipt, state, after, cap);
  return { nextState, summary: receipt };
}
