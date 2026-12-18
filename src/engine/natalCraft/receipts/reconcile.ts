import type { MasterId, ArenaPactId } from '../../../data/arena';
import type { GameState } from '../../../types/game';
import { reconcileCurios } from '../../curioEngine';
import { arenaVictoryReceipt, previewArenaVictory } from '../../treasurePreview';
import { equal, sameStock } from './shared';

export function acceptActualBag(projected:GameState, observed:GameState) {
  if(sameStock(projected,observed)) return {codex:[] as string[],curios:[] as string[]};
  const secondary=reconcileCurios(projected);
  if(!sameStock({...projected,...secondary},observed))return null;
  return {codex:secondary.discoveredCodex.filter(id=>!projected.discoveredCodex.includes(id)),
    curios:secondary.ownedCurios.filter(id=>!projected.ownedCurios.includes(id))};
}
/** A Store action may trigger a second notification in saveNow for discovery, after the
 * actual award was already recorded. Reconcile exactly; never accept arbitrary extra entries. */
export function inspectArenaStore(before:GameState,after:GameState,masterId:MasterId,pacts:ArenaPactId[]) {
  const forecast=previewArenaVictory(before,masterId,pacts);if(!forecast)return null;
  const direct={...after,ownedCurios:before.ownedCurios,
    discoveredCodex:[...before.discoveredCodex,...forecast.fixed.codexAdded]};
  const echo=reconcileCurios(direct);
  if(!(equal(after.discoveredCodex,direct.discoveredCodex) && equal(after.ownedCurios,direct.ownedCurios)) &&
     !(equal(after.discoveredCodex,echo.discoveredCodex) && equal(after.ownedCurios,echo.ownedCurios)))return null;
  const receipt=arenaVictoryReceipt(before,direct,masterId,pacts);
  return receipt && {receipt,reconciliation:{codex:after.discoveredCodex.filter(id=>!direct.discoveredCodex.includes(id)),
    curios:after.ownedCurios.filter(id=>!direct.ownedCurios.includes(id))}};
}
