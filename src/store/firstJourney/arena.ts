// Lazy receipt-capable arena host. It cannot provide a result, seed, policy, custom stats
// or award callback.
import type { ArenaPactId, MasterId } from '../../data/arena';
import { previewArenaEncounter } from '../../engine/battleRewards/encounter23';
import { awardOrigin23, grantWithOrigin } from '../../engine/battleRewards/origin23';
import { resolveCuratedPick } from '../../engine/curatedPickEngine';
import { readLootReceipt } from '../../engine/lootReceipt';
import type { CuratedPick } from '../../types/market';
import { arenaPatchFits27, choiceMaster27, openRanked27, type ArenaStage27 } from '../../engine/hunt27/arenaBout';
import { useWorldStore } from '../worldStore';

type Host = ArenaStage27 & {receipts:true};
const current=useWorldStore.getState;

export type ArenaChoiceTicket = Readonly<{epoch:number; optionIds:readonly string[]}>;
const heads = new WeakMap<ArenaChoiceTicket, CuratedPick>();
/** Retain this exact view with the rendered buttons. A repeated id is not a box identity. */
export function readArenaChoice():ArenaChoiceTicket|null {
  const s=current(), head=s.pendingCuratedPick;
  if (!head) return null;
  const ticket=Object.freeze({epoch:s.saveEpoch,optionIds:Object.freeze(head.optionIds.slice())});
  heads.set(ticket,head);
  return ticket;
}
export function claimArenaChoice(ticket:ArenaChoiceTicket,optionId: string) {
  const before=current(), head=before.pendingCuratedPick;
  if (!head || heads.get(ticket)!==head || ticket.epoch!==before.saveEpoch)
    return {ok:false as const,reason:'stale-choice' as const};
  if (!head.optionIds.includes(optionId)) return {ok:false as const,reason:'not-offered' as const};
  const master=choiceMaster27(head,before.saveEpoch);
  const origin=master ? awardOrigin23(before,'arena',master,'full:choice') : null;
  const paid=before.chronicleAction(s=>{
    if (s!==before) return null;
    const p=resolveCuratedPick(s,optionId,Math.random,
      origin ? (world,item)=>grantWithOrigin(world,item,origin) : undefined);
    return p && arenaPatchFits27(s,p) ? p : null;
  });
  if (!paid) return {ok:false as const,reason:'cannot-commit' as const};
  return {ok:true as const,origin,receipt:readLootReceipt(before,current(),{kind:'curated',optionId})};
}
export function readArenaEntry(id: MasterId,pacts: readonly ArenaPactId[] = []) {
  return previewArenaEncounter(current(),id,pacts);
}

export function startArenaEncounter(id:MasterId,host:Host,pacts:readonly ArenaPactId[]=[]) {
  return host.receipts===true ? openRanked27(current,id,host,pacts) : null;
}
