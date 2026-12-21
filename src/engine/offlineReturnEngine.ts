import type { GameState, OfflineSummary } from '../types/game';
// The live settlement uses the lean readiness module. Keep the old public names
// for existing return displays and replay consumers.
export {checkExitReadiness,diagnoseOfflineReturn,type OfflineReturnDiagnosis,type ReturnActionKind} from './returnLedger/readiness28';

/** Selected summary fields can be absent in retained/imported evidence. Missing is not zero. */
export type OfflineReceipt = Partial<Omit<OfflineSummary, 'diagnosis'>> & {
  diagnosis?: OfflineSummary['diagnosis'];
};
const NET_FIELDS = ['qiGained', 'spiritGained', 'spiritStonesGained', 'relicEssenceGained', 'timeDewGained',
  'daoEssenceGained', 'immortalSeekTokensGained', 'bodyTemperGained', 'starDustGained'] as const;
export type OfflineNetField = typeof NET_FIELDS[number];
export type OfflineEvent =
  | { kind: 'tower-record'; from: number; to: number; origin: 'offline' }
  | { kind: 'relic-spirit'; id: string; exp: number; from: number; to: number }
  | { kind: 'relic-drop' | 'codex' | 'opened-meridian'; id: string }
  | { kind: 'suppression'; wave: number; id: string; count: number }
  | { kind: 'overflow-chests' | 'star-points' | 'break-stacks' | 'journey-memoirs'; count: number }
  | { kind: 'dispatch' }
  | { kind: 'inscription'; id: string };
const n = (value: number | undefined) => value !== undefined && Number.isFinite(value) ? value : null;
const entries = (counts: Record<string, number>) => Object.entries(counts).filter(([, count]) => count > 0)
  .map(([id, count]) => ({ id, count }));
const changes = (before: Record<string, number>, after: Record<string, number>) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap(id => {
    const delta = (after[id] ?? 0) - (before[id] ?? 0);
    return delta ? [{ id, delta }] : [];
  });

/** 'state' is the post-settlement snapshot; 'before', when supplied, must be from THAT settlement.
 * A retained receipt alone cannot reconstruct old inventory, individual battles or who pressed a button.
 * This projection never settles time or grants anything. Pass null explicitly for a short unrecorded visit.
 */
export function offlineReturnFacts(state: GameState, receipt: OfflineReceipt | null = state.pendingOfflineSummary, before?: GameState) {
  const tower = { currentRecord: state.bestTowerWave, lifetimeRecord: state.towerPeakWave, manualLifeRecord: state.lifeManualTowerWave,
    manualVictoriesDuringAbsence: null, from: n(receipt?.towerAutoFromWave), to: n(receipt?.towerAutoToWave),
    blockRecorded: receipt?.towerAutoBlockedWave !== undefined, blockedAt: n(receipt?.towerAutoBlockedWave ?? undefined), autoRetried: receipt?.towerAutoAutoRetried ?? null };
  const life = { realm: state.realmIndex, rebirths: state.reincarnationCount, ascensions: state.ascensionCount };
  if (!receipt) return { source: 'unrecorded' as const, tower, life, ledger: null, events: null, duration: null, furnace: null, conditions: null };
  // The raw production API leaves both timestamps equal; the closed resume API never reverses them.
  // Only the furnace consumes herbs during settlement. Each item's observed loss is a lower bound
  // on consumption, even when it was also harvested. Missing bills for an open kiln are unknown.
  let inventoryNet = null;
  if (before && before.lastSavedAt <= state.lastSavedAt && before.reincarnationCount === state.reincarnationCount &&
      before.ascensionCount === state.ascensionCount &&
      (receipt.spiritStonesGained === undefined || state.spiritStones - before.spiritStones === receipt.spiritStonesGained)) {
    const herbs = changes(before.herbs, state.herbs);
    const used = receipt.garden?.used ?? (state.unlockedSystems.includes('alchemy') ? Infinity : 0);
    if (herbs.reduce((loss, { delta }) => loss - Math.min(0, delta), 0) <= used)
      inventoryNet = { herbs, pills: changes(before.pills, state.pills) };
  }
  const events: OfflineEvent[] = [];
  if (tower.from !== null && tower.to !== null && tower.to > tower.from)
    events.push({ kind: 'tower-record', from: tower.from, to: tower.to, origin: 'offline' });
  for (const x of receipt.relicGrowth ?? []) if (x.exp > 0 || x.toLevel > x.fromLevel)
    events.push({ kind: 'relic-spirit', id: x.id, exp: x.exp, from: x.fromLevel, to: x.toLevel });
  for (const id of receipt.relicDrops ?? []) events.push({ kind: 'relic-drop', id });
  for (const id of receipt.openedMeridians ?? []) events.push({ kind: 'opened-meridian', id });
  for (const id of receipt.newCodexUnlocked ?? []) events.push({ kind: 'codex', id });
  if (receipt.suppression && receipt.suppression.count > 0)
    events.push({ kind: 'suppression', wave: receipt.suppression.wave, id: receipt.suppression.herb, count: receipt.suppression.count });
  for (const [kind, count] of [['overflow-chests', receipt.longevityChestsGained], ['star-points', receipt.starPointsGained],
    ['break-stacks', receipt.bossBreakStacksGained], ['journey-memoirs', receipt.travelMemoirsGained]] as const)
    if (count !== undefined && count > 0) events.push({ kind, count });
  if (receipt.urgentDispatchSpawned) events.push({ kind: 'dispatch' });
  if (receipt.refining?.inscription) events.push({ kind: 'inscription', id: receipt.refining.relicId });
  const net = NET_FIELDS.flatMap(field => {
    const delta = n(receipt[field]);
    return delta !== null && delta !== 0 ? [{ field, delta }] : [];
  });
  return {
    source: 'summary' as const, life, tower, events,
    conditions: {
      pastEffectiveLimit: receipt.overflowSec === undefined ? null : receipt.overflowSec > 0,
      furnaceStopped: receipt.garden ? !!receipt.garden.stopped : null,
      autoBlocked: receipt.towerAutoBlockedWave === undefined ? null : receipt.towerAutoBlockedWave !== null,
    },
    duration: { elapsed: n(receipt.elapsedSec), effective: n(receipt.effectiveSec), overflow: n(receipt.overflowSec) },
    ledger: {
      // Signed net currency, gross activity and inventory changes are different things.
      net, unknownNet: NET_FIELDS.filter(field => n(receipt[field]) === null),
      stonesBySource: receipt.spiritStonesBreakdown ?? null, sweepBasis: n(receipt.sweepBasisWave), sweeps: n(receipt.sweepRuns),
      harvested: receipt.herbsHarvested ? entries(receipt.herbsHarvested) : null,
      mutated: receipt.mutatedHerbs ? entries(receipt.mutatedHerbs) : null,
      crafted: receipt.pillsCrafted ? entries(receipt.pillsCrafted) : null,
      inventoryNet,
      growthRecorded: receipt.relicGrowth !== undefined, dropsRecorded: receipt.relicDrops !== undefined,
      retreatIntent: receipt.retreatIntentApplied ?? null,
    },
    furnace: receipt.garden ?? null, // Preserve the settlement's exact stop cause, reserve and remaining time.
  };
}
