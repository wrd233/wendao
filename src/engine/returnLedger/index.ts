/**
 * Optional, on-demand consumer of the existing settlement. Never writes, claims,
 * advances the live Store or guesses the sources of unrecorded item changes.
 */
import type { GameState, OfflineStoneBreakdown } from '../../types/game';
import { nextAction } from '../nextAction';
import { OFFLINE_NOTICE_SEC } from '../offlineEngine';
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

function project(state: GameState, receipt: OfflineReceipt | null, before: GameState | undefined, context: Context, mismatch: string | null) {
  const query = nextAction(state, { source: 'offline', summary: context === 'same-settlement' ? receipt : null, before });
  const facts = context === 'retained-only' || !query.offline ? offlineReturnFacts(state, receipt, before) : query.offline;
  const stored = total(state.herbs);
  const start = before ? total(before.herbs) : null;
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
  const stoneNet = before ? state.spiritStones - before.spiritStones : null;
  const pillsGross = total(receipt?.pillsCrafted);
  const pillsNet = before ? diff(total(state.pills), total(before.pills)) : null;
  const milestoneDew = before ? towerTreasurePayout(before.towerRewardWave, state.towerRewardWave, state.ascensionCount > 0)?.dew ?? 0 : null;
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
  if (before && reportedEnd !== null && stored !== reportedEnd) issues.push('garden.stored');
  if (pillResidual !== null && pillResidual !== 0) issues.push('pills.unexplained');
  if (sourceResidual !== null && sourceResidual !== 0) issues.push('stones.sources');
  if (stoneReceiptResidual !== null && stoneReceiptResidual !== 0) issues.push('stones.receipt');
  if (mismatch) issues.push(mismatch);
  return {
    context, duration: facts.duration, life: facts.life, tower: facts.tower, conditions: facts.conditions,
    important: facts.events, highlights: receipt?.diagnosis?.highlights ?? null,
    // One live navigation decision; the settlement diagnosis remains labelled as historical.
    action: query.primary, focus: query.focus, settlementDiagnosis: receipt?.diagnosis ?? null,
    net: facts.ledger?.net ?? null, unknownNet: facts.ledger?.unknownNet ?? null,
    herbs: { start, end: before ? stored : null, recordedEnd: reportedEnd, net: herbsNet, gross,
      sources: { fieldAndRoutes, clones, sect }, gardenPicked: finite(receipt?.garden?.picked),
      used, expectedNet: herbsExpectedNet, unexplained: herbResidual,
      byInventory: facts.ledger?.inventoryNet?.herbs ?? null, grossById },
    dew: { net: finite(receipt?.timeDewGained), includingTowerMilestones: milestoneDew, passiveCap: TIME_DEW_CAP,
      chargeRoomNow: Math.max(0, TIME_DEW_CAP - state.timeDew), abovePassiveCap: Math.max(0, state.timeDew - TIME_DEW_CAP) },
    consumption: { furnaceHerbs: used, grossSpiritSpent: null, grossStonesSpent: null },
    stones: { net: stoneNet, reportedNet: reportedStoneNet, sources: stoneSources,
      sourceTotal: stoneSourceTotal, unexplained: sourceResidual, snapshotResidual: stoneReceiptResidual },
    pills: { gross: pillsGross, net: pillsNet, unexplained: pillResidual, byId: facts.ledger?.crafted ?? null },
    details: { furnace: facts.furnace, mutations: facts.ledger?.mutated ?? null,
      sweepBasis: facts.ledger?.sweepBasis ?? null, sweeps: facts.ledger?.sweeps ?? null,
      gardenUsedById: null, // The old receipt records total spent, not a consumption journal.
    }, missing, issues,
  };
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
