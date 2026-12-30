// Subscribe only while the (lazy) journey/recap host is alive. No write, storage,
// navigation or private second goal table. A fresh tab hasn't witnessed last night.
import type { GameState, OfflineSummary } from '../../types/game';
import { receiptWindow } from './boundary';
import { readSettledReturn } from './index';

type Live = GameState & { saveEpoch: number };
type Store = { getState(): Live; subscribe(listener: (after: Live, before: Live) => void): () => void };

const intent = (s: Live) => ({
  tracking: s.tracking,
  dao: s.tracking === 'dao' ? s.trackedDaoId : null,
  // Do not choose an instance by species. No recorded original book means unknown.
  wornOriginals: s.relicLifetime ? { ...s.relicLifetime.slots } : null,
  // Saved battle configuration (not a claim about the last button, win or mastery).
  tower: s.towerInk.started ? {
    form: s.towerInk.form, stance: s.towerInk.stance, auto: s.towerInk.auto,
    requested: s.towerInk.requested, bouts: s.towerInk.bouts,
    equipped: [...s.equippedRelics],
  } : null,
});
const stock = (s: Live) => ({
  choice: { head: s.pendingCuratedPick?.optionIds.slice() ?? null, queue: s.queuedCuratedPicks.slice(),
    count: Number(!!s.pendingCuratedPick) + s.queuedCuratedPicks.length },
  longevity: { byRealm: { ...s.longevityChests },
    count: Object.values(s.longevityChests).reduce<number>((a, v) => a + (v ?? 0), 0) },
});
function observe(before: Live, after: Live, receipt: OfflineSummary) {
  const a = stock(before), b = stock(after), oldHead = a.choice.head;
  const prefix = oldHead === null ? a.choice.queue.length === 0 :
    before.pendingCuratedPick === after.pendingCuratedPick && !!b.choice.head && oldHead.length === b.choice.head.length &&
    oldHead.every((v, i) => v === b.choice.head?.[i]) &&
    a.choice.queue.length <= b.choice.queue.length && a.choice.queue.every((v, i) => v === b.choice.queue[i]);
  const choiceAdded = prefix && b.choice.count >= a.choice.count ? b.choice.count - a.choice.count : null;
  const byRealm = new Set([...Object.keys(a.longevity.byRealm), ...Object.keys(b.longevity.byRealm)]);
  const consistent = [...byRealm].every(k => {
    const i = Number(k);
    return (b.longevity.byRealm[i] ?? 0) - (a.longevity.byRealm[i] ?? 0) ===
      (i === before.realmIndex ? receipt.longevityChestsGained : 0);
  }) && b.longevity.count - a.longevity.count === receipt.longevityChestsGained;
  return { before: a, after: b, choiceAdded, queuePreserved: prefix,
    longevityAdded: consistent ? receipt.longevityChestsGained : null,
    whenLeft: intent(before) };
}

/** C can install on a lazy game surface before leaving, read during the return
 * overlay, and dispose on unmount. The input is the real Store, not a replay
 * callback. If the observer wasn't present, report current rights as current
 * only; even identical timestamps/option strings cannot fabricate a receipt.
 * currentReturn() remains sufficient for ordinary reports. */
export function watchJourneyReturn(store: Store) {
  let observation: { epoch: number; life: number; ascension: number; receipt: OfflineSummary;
    value: ReturnType<typeof observe> } | null = null;
  let active = true;
  const unsubscribe = store.subscribe((after, before) => {
    if (after.saveEpoch !== before.saveEpoch || after.reincarnationCount !== before.reincarnationCount ||
        after.ascensionCount !== before.ascensionCount) { observation = null; return; }
    const receipt = after.pendingOfflineSummary;
    if (receipt === before.pendingOfflineSummary) return;
    observation = null;
    if (!receipt) return;
    const window = receiptWindow(receipt);
    // Simulate-offline UI and imported/copied historical summaries are not a
    // verified new elapsed-time window. Autosave during a hidden interval can
    // advance before.lastSavedAt; only the native settlement knows its start.
    if (!window || after.lastSavedAt < window.before.anchor + receipt.elapsedSec * 1000 ||
        before.spiritStones !== window.before.stones || after.spiritStones !== window.after.stones) return;
    observation = { epoch: after.saveEpoch, life: after.reincarnationCount, ascension: after.ascensionCount,
      receipt, value: observe(before, after, receipt) };
  });
  return {
    read(options?: Parameters<typeof readSettledReturn>[1]) {
      const s = store.getState(), o = observation;
      const matched = active && o && o.epoch === s.saveEpoch && o.life === s.reincarnationCount &&
        o.ascension === s.ascensionCount && o.receipt === s.pendingOfflineSummary ? o : null;
      // Never give a second recommendation or infer that an unattended return
      // taught anything. The sole action lives in journal.action; it can be null.
      return { status: !active ? 'closed' as const : matched ? 'observed' as const : 'current-only' as const,
        current: { intent: intent(s), inventory: stock(s) },
        atReturn: matched ? structuredClone(matched.value) : null,
        journal: readSettledReturn(s, options) };
    },
    stop() { if (active) { active = false; observation = null; unsubscribe(); } },
  };
}
