import type { StoreApi } from 'zustand';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { readEmbers, updateArchive } from './keepsake';

export { readEmbers };

export function settlePending(s: State) {
  if (readEmbers(s)) updateArchive(s, () => {});
}

type State = ReturnType<typeof useWorldStore.getState>;

// The lazy view facade intentionally omits the duel constructors and narrows
// the store API. It still is the single world store; do not import a duel
// engine or create a second writer just to observe an ordinary lightning hit.
function canListen(api: typeof useWorldStore): api is typeof useWorldStore & Pick<StoreApi<State>, 'subscribe'> {
  return 'subscribe' in api && typeof api.subscribe === 'function';
}

// The payment sheet closes immediately. Watch the paid trial, not a mounted
// result modal. Wait through the synchronous saveNow following the last hit:
// neither a failed save nor a stale tab gets to publish a spark.
export function observeHighRefining() {
  const start = useWorldStore.getState();
  const trial = start.refiningTrial;
  if (!trial || trial.daoExam || (trial.tierId !== 'violet' && trial.tierId !== 'karmic')) return true;
  const tier = trial.tierId;
  if (start.saveStatus !== 'ready' || !updateArchive(start, page => {
    page.pending = { relic: trial.relicId, tier, affix: trial.affixId, began: start.lastSavedAt };
  })) return false;
  if (!canListen(useWorldStore)) return true;
  let resultSave: string | null | undefined;
  const stop = useWorldStore.subscribe((s, last) => {
    if (s.saveEpoch !== start.saveEpoch || s.saveStatus !== 'ready') return stop();
    if (s.refiningTrial) {
      if (s.refiningTrial.tierId !== tier || s.refiningTrial.relicId !== trial.relicId || s.refiningTrial.daoExam) stop();
      return;
    }
    if (last.refiningTrial) resultSave = saveSession.original();
    if (s.refiningResult?.relicId !== trial.relicId || s.refiningResult.daoProof !== undefined) return stop();
    if (resultSave === saveSession.original()) return;
    stop();
    updateArchive(s, () => {});
  });
  return true;
}
