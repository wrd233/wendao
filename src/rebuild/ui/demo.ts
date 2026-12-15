// G06 filename retained for the R2 UI seam. This adapter owns only transient
// interaction state: it never keeps a second world, receipt or browser save.
import type { Evening, EveningState, Game } from '../app'
import type { View } from '../runtime'

export type Reading = EveningState & { game: Game; view: View }
export type Request = Parameters<Evening['run']>[0]
export type Approval = Pick<View, 'pointer' | 'branch' | 'epoch'>

export function matches(a: Approval, b: Approval) {
  return a.pointer === b.pointer && a.branch === b.branch && a.epoch === b.epoch
}

export function canWrite(state: EveningState) {
  return !!state.game && !!state.view && state.mode === 'writer' && !state.diagnostic && !state.pending && !state.uncertain
}

export function phase(state: EveningState, error: string) {
  if (state.pending) return 'submitting'
  return error || state.uncertain || state.diagnostic ? 'error' : 'ready'
}

// Never allow a stale click from the previous render to acquire the latest
// version. Dismissing an in-flight dialog silences its navigation, NOT its
// real transaction. Any later result comes back via the single app store.
export class PageGate {
  private generation = 0
  private busy = false

  leave() { this.generation++ }

  async submit(desk: Pick<Evening, 'run' | 'current'>, action: Request, seen: Approval) {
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
