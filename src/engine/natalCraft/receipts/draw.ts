import { TREASURE_POOL } from '../../../data/gacha';
import type { GameState } from '../../../types/game';
import type { DrawResultItem, TreasureCurrency } from '../../../types/market';
import { drawTreasurePool, grantTreasure, treasureDrawUnitCost } from '../../gachaEngine';
import { acceptActualBag } from './reconcile';
import { equal, pity, queue, replayTape } from './shared';

/** Returned roll order is primary evidence. Never roll the pool a second time.
 * Reconcile the grant of every returned ID, including multiple copies and capped conversions. */
export function inspectDraw(before: GameState, after: GameState, currency: TreasureCurrency, items: readonly DrawResultItem[], rngTape?:readonly number[]) {
  if ((items.length !== 1 && items.length !== 10) || !before.unlockedSystems.includes('market') ||
    after.gacha.totalDraws !== before.gacha.totalDraws + items.length || !equal(queue(before), queue(after))) return null;
  const wallet = currency === 'token' ? 'immortalSeekTokens' : 'spiritStones', cost = treasureDrawUnitCost(before, currency) * items.length;
  if (before[wallet] < cost) return null;
  let projected = { ...before, [wallet]: before[wallet] - cost };
  let epic = before.gacha.pityEpic, mythic = before.gacha.pityMythic;
  const steps = [];
  for (const [index, item] of items.entries()) {
    const actual = TREASURE_POOL.find(x => x.kind === item.kind && x.itemId === item.itemId && x.rarity === item.rarity);
    if (!actual || (actual.upperRealm && !before.ascensionCount)) return null;
    const grant = grantTreasure(projected, actual);
    const { onTarget, ...submitted } = item;
    if (!equal(grant.result, submitted)) return null;
    const old = projected;
    projected = { ...projected, ...grant.nextState };
    epic = item.rarity === 'epic' || item.rarity === 'mythic' ? 0 : epic + 1;
    mythic = item.rarity === 'mythic' ? 0 : mythic + 1;
    if (onTarget && item.itemId !== (item.kind === 'relic' ? before.gacha.upRelicId : before.gacha.upTechniqueId)) return null;
    steps.push({ index: index + 1, ...item, essenceDelta: projected.relicEssence - old.relicEssence, pityEpic: epic, pityMythic: mythic });
  }
  const reconciliation=acceptActualBag(projected,after);
  if (!reconciliation || epic !== after.gacha.pityEpic || mythic !== after.gacha.pityMythic ||
      before.gacha.upRelicId !== after.gacha.upRelicId || before.gacha.upTechniqueId !== after.gacha.upTechniqueId) return null;
  if(rngTape){
    const rng=replayTape(rngTape);if(!rng)return null;
    try{
      const replay=drawTreasurePool(before,items.length,currency,rng.take);
      if(!replay || rng.used()!==rngTape.length || !equal(replay.items,items) || !equal(replay.nextState.gacha,after.gacha))return null;
    }catch{return null;}
  }
  return { reconciliation, issuedOrder: steps, paid: { wallet, amount: cost }, pityBefore: pity(before), pityAfter: pity(after),
    /** Miss counters are observed, not independently regenerated RNG. */
    randomEvidence:rngTape?'tape-replayed' as const:'returned-rolls-not-a-reroll' as const };
}
