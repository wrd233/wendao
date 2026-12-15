// Shared by the three original R2 chapters and the grand shell; only transient
// interaction state: it never keeps a second world, receipt or browser save.
import type { Evening, EveningState, Game } from '../app'
import type { View } from '../runtime'

export type Reading = EveningState & { game: Game; view: View; purse?: string; absentSword?: boolean; personalGift?: boolean }
export function purseNote(p: { availableStones: number; sealedStones: number }) {
  return p.sealedStones ? '芦津旧约封存 ' + p.sealedStones + ' 石，随身可支 ' + p.availableStones + ' 石。' : ''
}

export type Request = Parameters<Evening['run']>[0]
export type Approval = Pick<View, 'pointer' | 'branch' | 'epoch'>

export function matches(a: Approval, b: Approval) {
  return a.pointer === b.pointer && a.branch === b.branch && a.epoch === b.epoch
}

type Seen = Pick<EveningState, 'mode' | 'pending' | 'diagnostic' | 'uncertain' | 'view'> & {game: unknown}

export function canWrite(state: Seen) {
  return !!state.game && !!state.view && state.mode === 'writer' && !state.diagnostic && !state.pending && !state.uncertain
}

export function phase(state: Seen, error: string) {
  if (state.pending) return 'submitting'
  return error || state.uncertain || state.diagnostic ? 'error' : 'ready'
}

// Never allow a stale click from the previous render to acquire the latest
// version. Dismissing an in-flight dialog silences its navigation, NOT its
// real transaction. Any later result comes back via the single app store.
export class PageGate<Intent extends {kind: string} = Request> {
  private generation = 0
  private busy = false

  leave() { this.generation++ }

  async submit(desk: { run: (action: Intent) => Promise<boolean>; current: () => Seen }, action: Intent, seen: Approval) {
    if (this.busy) return 'busy'
    const current = desk.current()
    if (!current.view || !matches(current.view, seen)) return 'stale'
    if (current.pending) return 'busy'
    if (action.kind !== 'takeover' && action.kind !== 'refresh' && action.kind !== 'retry' && !canWrite(current)) {
      return 'unavailable'
    }
    this.busy = true
    const generation = this.generation
    try {
      const accepted = await desk.run(action)
      if (generation !== this.generation) return 'detached'
      return accepted ? 'accepted' : 'denied'
    } catch (error) {
      if (generation !== this.generation) return 'detached'
      throw error
    } finally {
      this.busy = false
    }
  }
}
