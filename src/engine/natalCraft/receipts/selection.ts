import type { GameState } from '../../../types/game';
import { CURATED_OPTION_MAP, resolveCuratedPick } from '../../curatedPickEngine';
import { previewCuratedPick } from '../../treasurePreview';
import { acceptActualBag } from './reconcile';
import { equal, pity, queue, replayTape, validHead } from './shared';

/** Inspect *one already executed* choice. Apply no patch; never peek at any deferred RNG.
 * Re-run just the award branch against an empty tail, through the real resolver. */
export function inspectChoice(before: GameState, after: GameState, optionId: string, rngTape?: readonly number[]) {
  const a = queue(before), b = queue(after);
  if (!validHead(a) || !validHead(b) || !a.head?.includes(optionId) || !Object.hasOwn(CURATED_OPTION_MAP, optionId)) return null;
  const preview = previewCuratedPick(before).options.find(x => x?.optionId === optionId);
  const patch = resolveCuratedPick({ ...before, queuedCuratedPicks: [] }, optionId, () => { throw Error('award branch rolled a box'); });
  const reconciliation = patch && acceptActualBag({ ...before, ...patch }, after);
  if (!preview || !reconciliation || !equal(pity(before), pity(after)) ||
    b.total !== a.total - 1 || !equal(a.directions.slice(1), b.directions) || (!!a.directions.length !== !!b.head)) return null;
  if(rngTape){
    const rng=replayTape(rngTape);if(!rng)return null;
    try{
      const replay=resolveCuratedPick(before,optionId,rng.take);
      if(!replay || rng.used()!==rngTape.length || !equal(queue({...before,...replay}),b))return null;
    }catch{return null;}
  }
  return { optionId, nextRollProof:rngTape?'tape-replayed' as const:'actual-options-only' as const, reconciliation, kind: preview.kind, targetId: preview.targetId, grant: preview.equipmentGrant,
    stockBefore: preview.stockBefore, stockAfter: preview.stockAfter, resources: preview.resources,
    newAndWearable: preview.newAndWearable, cost: { boxes: 1, tokens: 0, stones: 0 },
    pityBefore: pity(before), pityAfter: pity(after),
    /** Real next three only, never projected in advance. Equal contents do not mean same head. */
    oldOptions: a.head, nextOptions: b.head, nextDirection: a.directions.length ? a.directions[0] : null,
    nextFromDeferred: !!a.directions.length };
}
