/** No sale is performed. Use only the visible current tea table, then ask its real resolver for a prospective patch.
 * In particular, do not identify goods by the display name, or infer payment ID from text. */
import type { GameState } from '../../types/game';
import { gatheringView, resolveGathering } from '../gatheringEngine';
import type { ItemRef } from '../itemCatalog';
import { readLootReceipt } from '../lootReceipt';
import { keyOf } from './routes';
import type { Line, Move } from './options';

export function gatheringMoves(state: GameState, now?: number): ReadonlyMap<string, Move[]> {
  const index = new Map<string, Move[]>();
  if (now === undefined || !Number.isSafeInteger(now) || now < 0 || !state.unlockedSystems.includes('market')) return index;
  const { session, merchants } = gatheringView(state, now);
  for (const merchant of merchants) for (const offer of merchant.offers) {
    if (offer.disabled || offer.receipt) continue;
    const args = [session, merchant.id, offer.id] as const;
    const patch = resolveGathering(state, { session, merchantId: merchant.id, offerId: offer.id }, now);
    if (!patch) continue;
    // Only the neutral before/after balances are used; the old API's source field is NOT evidence.
    const ledger = readLootReceipt(state, { ...state, ...patch }, { kind: 'treasure' });
    const effects: { item: ItemRef; before:number; after:number }[] = [
      ...ledger.amounts.map(r => ({item:{kind:r.kind,id:r.id},before:r.before,after:r.after})),
      ...ledger.collection.map(r => ({item:{kind:r.kind,id:r.id},before:Number(r.before),after:Number(r.after)})),
      ...ledger.equipment.filter(r => r.before.holding!==r.after.holding).map(r => ({item:{kind:r.kind,id:r.id},before:Number(r.before.holding==='true'),after:Number(r.after.holding==='true')})),
    ];
    const bill:Line[] = effects.filter(e=>e.before>e.after).map(e=>({item:e.item,current:e.before,required:e.before-e.after,deficit:0}));
    for (const e of effects) {
      if (e.before===e.after) continue;
      const key=keyOf(e.item);
      const m:Move={
        action:'actGathering', args, ready:true, blockers:[], steps:1, phase:e.before>e.after?'use':'obtain',
        consequence:offer.kind==='gift'?'give-for-favor-not-a-physical-reward':'exchange-current-tea-offer',
        detail:{session,lane:offer.kind,offer:offer.id,merchant:merchant.id,bill:bill.map(x=>({item:x.item,required:x.required})),
          effects:effects.map(x=>({item:x.item,delta:x.after-x.before})), expiresWithSession:true},
        bill, dangerous:true,
      };
      index.set(key,[...(index.get(key)??[]),m]);
    }
  }
  return index;
}
