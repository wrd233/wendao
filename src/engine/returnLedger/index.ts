/**
 * Optional, on-demand consumer of the existing settlement. Never writes, claims,
 * advances the live Store or guesses the sources of unrecorded item changes.
 */
import type { GameState, OfflineStoneBreakdown } from '../../types/game';
import { nextAction, type NextQuery } from '../nextAction';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../../data/longevity';
import { PILL_MAP } from '../../data/pills';
import { receiptWindow } from './boundary';
import { OFFLINE_NOTICE_SEC, offlineEfficiencyCap } from '../offlineEngine';
import { towerTreasurePayout } from '../towerProgress';
import { TIME_DEW_CAP } from '../progressionEngine';
import { offlineReturnFacts, type OfflineReceipt } from '../offlineReturnEngine';
import { resumeCultivation, serializeSave } from '../saveEngine';

type Context = 'same-settlement' | 'retained-only' | 'unrecorded' | 'mismatch';
const sources = ['sweep', 'towerAuto', 'cave', 'clones', 'sect'] as const satisfies readonly (keyof OfflineStoneBreakdown)[];
const finite = (n: number | undefined) => typeof n === 'number' && Number.isFinite(n) ? n : null;
const total = (v: Record<string, number> | undefined) => v && Object.values(v).every(Number.isFinite)
  ? Object.values(v).reduce((a, b) => a + b, 0) : null;
function sumKnown(...a: (number | null)[]) {
  return a.every((x): x is number => x !== null) ? a.reduce((n, x) => n + x, 0) : null;
}
function diff(a: number | null, b: number | null) { return a !== null && b !== null ? a - b : null; }
const equalJson = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.entries(a).filter(([, v]) => v !== undefined), right = Object.entries(b).filter(([, v]) => v !== undefined);
  return left.length === right.length && left.every(([k, v]) => Object.hasOwn(b, k) && equalJson(v, Reflect.get(b, k)));
};

type LiveOptions = Pick<NextQuery, 'target' | 'tracking' | 'onboarding' | 'mounted'>;
type Boundary = NonNullable<ReturnType<typeof receiptWindow>>;
function inventoryDelta(start: Record<string,number>, end: Record<string,number>) {
  return [...new Set([...Object.keys(start), ...Object.keys(end)])].flatMap(id => {
    const delta = (end[id] ?? 0) - (start[id] ?? 0);
    return delta ? [{id, delta}] : [];
  });
}
function project(state: GameState, receipt: OfflineReceipt | null, before: GameState | undefined, context: Context,
  mismatch: string | null, observed?: Boundary, options?: LiveOptions) {
  const query = nextAction(state, { ...options, source: 'offline', summary: context === 'same-settlement' ? receipt : null, before });
  const facts = context === 'retained-only' || !query.offline ? offlineReturnFacts(state, receipt, before) : query.offline;
  const stored = total(observed?.after.herbs ?? state.herbs);
  const start = observed ? total(observed.before.herbs) : before ? total(before.herbs) : null;
  const herbsNet = diff(stored, start);
  const reportedEnd = finite(receipt?.garden?.stored);
  // herbsHarvested already includes incidental sweep, tower, mutation and law drops;
  // clone and sect inventories are settled afterwards. garden.picked, mutations,
  // suppression and bounties are subsets, never extra credits.
  const fieldAndRoutes = total(receipt?.herbsHarvested);
  const clones = total(receipt?.clones?.herbs);
  const sect = total(receipt?.sect?.herbs);
  const gross = sumKnown(fieldAndRoutes, clones, sect);
  const herbSources = [receipt?.herbsHarvested, receipt?.clones?.herbs, receipt?.sect?.herbs];
  const grossById = gross === null ? null : herbSources.reduce<Record<string, number>>((acc, source) => {
    for (const [id, value] of Object.entries(source ?? {})) acc[id] = (acc[id] ?? 0) + value;
    return acc;
  }, {});
  const used = finite(receipt?.garden?.used);
  const herbsExpectedNet = diff(gross, used);
  const stoneSources = sources.map(source => ({ source, amount: finite(receipt?.spiritStonesBreakdown?.[source]) }));
  const stoneSourceTotal = sumKnown(...stoneSources.map(row => row.amount));
  const reportedStoneNet = finite(receipt?.spiritStonesGained);
  const stoneNet = observed ? observed.after.stones - observed.before.stones : before ? state.spiritStones - before.spiritStones : null;
  const pillsGross = total(receipt?.pillsCrafted);
  const pillsNet = observed ? diff(total(observed.after.pills), total(observed.before.pills)) : before ? diff(total(state.pills), total(before.pills)) : null;
  const fixedAward = observed ? towerTreasurePayout(observed.before.paidWave, observed.after.paidWave, observed.after.ascended)
    : before ? towerTreasurePayout(before.towerRewardWave, state.towerRewardWave, state.ascensionCount > 0) : null;
  const milestoneDew = observed || before ? fixedAward?.dew ?? 0 : null;
  const herbDeltas = observed ? inventoryDelta(observed.before.herbs, observed.after.herbs) : facts.ledger?.inventoryNet?.herbs ?? null;
  const spentById = observed && grossById && herbDeltas && used !== null && herbsExpectedNet === herbsNet
    ? observedUse(grossById, herbDeltas, used) : null;
  const missing: string[] = [];
  if (start === null) missing.push('before.inventory');
  if (fieldAndRoutes === null) missing.push('herbsHarvested');
  if (clones === null) missing.push('clones.herbs');
  if (sect === null) missing.push('sect.herbs');
  if (used === null) missing.push('garden.used');
  if (pillsGross === null) missing.push('pillsCrafted');
  if (reportedStoneNet === null) missing.push('spiritStonesGained');
  for (const { source, amount } of stoneSources) if (amount === null) missing.push('spiritStonesBreakdown.' + source);
  const issues: string[] = [];
  const herbResidual = diff(herbsNet, herbsExpectedNet), sourceResidual = diff(reportedStoneNet, stoneSourceTotal);
  const stoneReceiptResidual = diff(stoneNet, reportedStoneNet), pillResidual = diff(pillsNet, pillsGross);
  if (herbResidual !== null && herbResidual !== 0) issues.push('herbs.unexplained');
  if ((observed || before) && reportedEnd !== null && stored !== reportedEnd) issues.push('garden.stored');
  if (pillResidual !== null && pillResidual !== 0) issues.push('pills.unexplained');
  if (sourceResidual !== null && sourceResidual !== 0) issues.push('stones.sources');
  if (stoneReceiptResidual !== null && stoneReceiptResidual !== 0) issues.push('stones.receipt');
  if (observed && grossById && used !== null && herbResidual === 0 && !spentById) issues.push('herbs.sourcesById');
  if (mismatch) issues.push(mismatch);
  // A historical fragment can record one event without ruling out the others.
  const eventKeys = ['towerAutoToWave','towerAutoFromWave','relicGrowth','relicDrops','newCodexUnlocked',
    'openedMeridians','longevityChestsGained','starPointsGained','bossBreakStacksGained','travelMemoirsGained',
    'urgentDispatchSpawned'] as const;
  const knownEvents = eventKeys.filter(k=>receipt?.[k] !== undefined).length;
  const eventCoverage = !knownEvents && !receipt?.suppression && !receipt?.refining ? 'none'
    : knownEvents === eventKeys.length ? 'recorded' : 'partial';
  const important = eventCoverage === 'recorded' || facts.events?.length ? facts.events : null;
  return {
    context, duration: facts.duration, life: facts.life, tower: facts.tower, conditions: facts.conditions,
    important, highlights: receipt?.diagnosis?.highlights ?? null,
    // One live navigation decision; the settlement diagnosis remains labelled as historical.
    action: query.primary, focus: query.focus, settlementDiagnosis: receipt?.diagnosis ?? null,
    net: facts.ledger?.net ?? null, unknownNet: facts.ledger?.unknownNet ?? null,
    herbs: { start, end: observed || before ? stored : null, recordedEnd: reportedEnd, net: herbsNet, gross,
      sources: { fieldAndRoutes, clones, sect }, gardenPicked: finite(receipt?.garden?.picked),
      used, expectedNet: herbsExpectedNet, unexplained: herbResidual,
      byInventory: herbDeltas, grossById },
    dew: { net: finite(receipt?.timeDewGained), includingTowerMilestones: milestoneDew, passiveCap: TIME_DEW_CAP,
      chargeRoomNow: Math.max(0, TIME_DEW_CAP - state.timeDew), abovePassiveCap: Math.max(0, state.timeDew - TIME_DEW_CAP) },
    consumption: { furnaceHerbs: used, grossSpiritSpent: null, grossStonesSpent: null },
    stones: { net: stoneNet, reportedNet: reportedStoneNet, sources: stoneSources,
      sourceTotal: stoneSourceTotal, unexplained: sourceResidual, snapshotResidual: stoneReceiptResidual },
    pills: { gross: pillsGross, net: pillsNet, unexplained: pillResidual, byId: facts.ledger?.crafted ?? null,
      byInventory: observed ? inventoryDelta(observed.before.pills, observed.after.pills) : facts.ledger?.inventoryNet?.pills ?? null },
    fixedAward, // Null may mean no gift or no observation; see coverage.
    observed: !!observed,
    coverage: { events: eventCoverage, fixedAward: !!(before || observed), returnedChests: observed !== undefined },
    // Overflow of this visit, accumulated remainder and time until the next chest are different clocks.
    recordedAt: observed ? { startMs: observed.before.anchor,
      endMs: observed.before.anchor + (receipt?.elapsedSec ?? 0) * 1000,
      realm: observed.after.realm, stage: observed.after.stage } : null,
    timeBudget: { cap: observed?.cap ?? (before ? offlineEfficiencyCap(before) : null),
      elapsed: finite(receipt?.elapsedSec), productive: finite(receipt?.effectiveSec), overflow: finite(receipt?.overflowSec),
      bankedBefore: observed?.before.carry ?? before?.longevityChestProgressSec ?? null,
      bankedAfter: finite(receipt?.longevityChestProgressSec), chestsEarned: finite(receipt?.longevityChestsGained),
      secondsPerChest: LONGEVITY_CHEST_INTERVAL_SEC },
    chestRedemptionsAfterReturn: observed ? observed.redemptions.map(r => ({...r, mutatedHerbs:{...r.mutatedHerbs}})) : null,
    details: { furnace: facts.furnace, mutations: facts.ledger?.mutated ?? null,
      sweepBasis: facts.ledger?.sweepBasis ?? null, sweeps: facts.ledger?.sweeps ?? null,
      gardenUsedById: spentById,
      // Do not count failed/waste pills as successful consumables.
      consumablePills: receipt?.pillsCrafted && Object.keys(receipt.pillsCrafted).every(id => PILL_MAP[id])
        ? Object.entries(receipt.pillsCrafted).reduce((n,[id,q]) => n+(PILL_MAP[id].isWaste ? 0 : q),0) : null,
    }, missing, issues,
  };
}

/** In the closed production window the furnace is the only herb sink. Credit
 * by exact item ID, not by interpolating its recipe/heat/production volume. */
function observedUse(gross:Record<string,number>, net:{id:string;delta:number}[], expected:number) {
  const use = {...gross};
  for (const {id,delta} of net) use[id]=(use[id] ?? 0)-delta;
  const rows=Object.entries(use).filter(([,n])=>n!==0);
  if (rows.some(([,n])=>!Number.isSafeInteger(n)||n<0) || rows.reduce((n,[,q])=>n+q,0)!==expected) return null;
  return Object.fromEntries(rows);
}

/** Production query: a Store returns through resumeCultivation/calculateOfflineProgress.
 * Identity binds the original receipt to frozen opening and closing inventory, even
 * after spending or independently opening a longevity chest. No replay, I/O or grant.
 * Never accept a previously remembered receipt in a new file: read this Store's current
 * receipt only. Missing V21 modal data remains unknown. clear via dismissOfflineSummary. */
export function readSettledReturn(state: GameState, options?: LiveOptions) {
  const receipt=state.pendingOfflineSummary;
  const observed=receipt ? receiptWindow(receipt) : undefined;
  return project(state, receipt, undefined, observed ? 'same-settlement' : receipt ? 'retained-only' : 'unrecorded',
    null, observed, options);
}

/** Atomic observation for an isolated simulation: run the real entry once and consume its own receipt. */
export function settleReturnForReview(before: GameState, at: number, towerPaused = false) {
  if (!Number.isFinite(at) || !Number.isFinite(before.lastSavedAt)) throw new RangeError('return.at');
  const state = resumeCultivation(before, at, before.pendingOfflineSummary, towerPaused);
  const receipt = at - before.lastSavedAt >= OFFLINE_NOTICE_SEC * 1000 ? state.pendingOfflineSummary : null;
  return { state, receipt, ledger: project(state, receipt, before, receipt ? 'same-settlement' : 'unrecorded', null) };
}

/** Use on a live read or a desensitized save. A bare V21 export contains no modal receipt.
 * Without before: preserve historical receipt values, never attach current quantities to them.
 * With before: replay the SAME save window. Reject a mismatched endpoint, a retained receipt from a
 * previous short visit, or a changed rule/stock. Missing or partial evidence is not a zero. */
export function readReturnLedger(state: GameState, receipt: OfflineReceipt | null = state.pendingOfflineSummary,
  before?: GameState, towerPaused = false) {
  if (!before) return project(state, receipt, undefined, receipt ? 'retained-only' : 'unrecorded', null);
  const mismatch = (field: string) => project(state, null, undefined, 'mismatch', field);
  if (!Number.isFinite(state.lastSavedAt) || !Number.isFinite(before.lastSavedAt) || state.lastSavedAt < before.lastSavedAt)
    return mismatch('pair.time');
  const compared = resumeCultivation(before, state.lastSavedAt, null, towerPaused);
  const raw = (s: GameState) => JSON.parse(serializeSave(s, s.lastSavedAt)) as Record<string, unknown>;
  // Logs can carry a wall-clock stamp; all economic/save fields must still match.
  const a = raw(state), b = raw(compared);
  delete a.logs; delete b.logs;
  if (!equalJson(a, b)) return mismatch('pair.state');
  const actual = compared.pendingOfflineSummary;
  if (receipt) {
    if (!actual || !Object.keys(receipt).length || Object.entries(receipt).some(([k, v]) => !equalJson(v, Reflect.get(actual, k))))
      return mismatch('pair.receipt');
    if (!equalJson(receipt, actual)) return project(state, receipt, undefined, 'retained-only', 'pair.incomplete-receipt');
  }
  return project(state, receipt, before, receipt ? 'same-settlement' : 'unrecorded', null);
}
