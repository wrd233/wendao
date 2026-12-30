// Load with the host's recap panel, not with the application shell.
import { readSettledReturn } from '../../engine/returnLedger';
import { useWorldStore } from '../worldStore';

export function currentReturn(options?: Parameters<typeof readSettledReturn>[1]) {
  const state = useWorldStore.getState();
  return { journal: readSettledReturn(state,options),
    ticket: { epoch: state.saveEpoch, receipt: state.pendingOfflineSummary } as const };
}

/** A delayed closing callback from the preceding file or night cannot touch
 * this file's current receipt. Closing never replays, opens a chest, or saves. */
export function dismissSeenReturn(ticket: ReturnType<typeof currentReturn>['ticket']) {
  const state = useWorldStore.getState();
  if (state.saveEpoch !== ticket.epoch) return { ok:false, reason:'different-file' } as const;
  if (!ticket.receipt || state.pendingOfflineSummary !== ticket.receipt)
    return { ok:false, reason:'different-receipt' } as const;
  state.dismissOfflineSummary();
  return {ok:true} as const;
}
