import type { GameState, LongevityChestRewards, OfflineSummary } from '../../types/game';

// Receipt identity, not the device or a timestamp, is the observation key. Keep
// only the small stock books, never an entire GameState (including older receipts).
function stock(s: GameState) {
  return { herbs: { ...s.herbs }, pills: { ...s.pills }, stones: s.spiritStones,
    anchor: s.lastSavedAt, realm: s.realmIndex, stage: s.realmSubStage, paidWave: s.towerRewardWave, carry: s.longevityChestProgressSec, ascended: s.ascensionCount > 0 };
}

type Window = {
  before: ReturnType<typeof stock>; after: ReturnType<typeof stock>; cap: number;
  redemptions: LongevityChestRewards[];
};
const boundaries = new WeakMap<OfflineSummary, Window>();
export const receiptWindow = (receipt: OfflineSummary) => boundaries.get(receipt);
export function closeReturn(receipt: OfflineSummary, before: GameState, after: GameState, cap: number) {
  boundaries.set(receipt, { before: stock(before), after: stock(after), cap, redemptions: [] });
  return receipt;
}
export function noteChestRedemption(receipt: OfflineSummary | null, award: LongevityChestRewards) {
  if (receipt) boundaries.get(receipt)?.redemptions.push({ ...award, mutatedHerbs: { ...award.mutatedHerbs } });
}
