import type { GameState } from '../../types/game';
import type { InkResult, InkSetup } from '../../engine/towerFusion';

type Snapshot = GameState & { saveEpoch: number; saveStatus?: string };
type Capture = { before: Snapshot; after: Snapshot; setup: string; result: InkResult };
const receipts = new WeakMap<GameState['towerInk'], Capture>();

// One in-page receipt at an accepted native settlement. Nothing in V21 is
// created, and a launch, unpaid result, or imported history cannot write here.
export function rememberAcceptedTower28(before: Snapshot, after: Snapshot, setup: string, result: InkResult) {
  receipts.set(after.towerInk, { before, after, setup, result });
}

export function readAcceptedTower28(s: Snapshot) {
  const r = receipts.get(s.towerInk);
  if (!r || r.after.saveEpoch !== s.saveEpoch || r.after.reincarnationCount !== s.reincarnationCount ||
      r.after.ascensionCount !== s.ascensionCount || s.saveStatus !== 'ready') return null;
  const setup = JSON.parse(r.setup) as InkSetup;
  const eventId = ['tower', s.saveEpoch, s.reincarnationCount, s.ascensionCount, s.towerInk.bouts, setup.floor].join(':');
  return { before: r.before, after: r.after, setup, result: structuredClone(r.result), eventId };
}
