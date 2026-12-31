import { inkSynth, type InkNote } from '../../audio/inkSynth'
import type { ArenaState } from '../../engine/towerInk'
import type { ExamFrame } from './examView'

type Stage = 'telegraph' | 'open' | 'accepted'
const priority = { telegraph: 1, accepted: 2, open: 3 }

/** Only edges seen since the last actual paint may compete. A resumption,
 * resize or delayed frame cannot regenerate an edge from the current phase. */
export class ExamScore {
  private last = -Infinity
  private candidate?: { tick: number, stage: Stage, cast: string, close: number }
  private observed = -1

  discard() { this.candidate = undefined }

  listen(s: ArenaState, muted: boolean) {
    const h = s.exam, r = h?.redCircle, tick = s.tick
    if (!h || !r || tick <= this.observed) return
    this.observed = tick
    const stage = tick === r.openTick ? 'open' : tick === h.lastAnswerTick ? 'accepted'
      : tick === r.tellTick ? 'telegraph' : undefined
    if (!stage || muted || !inkSynth.examReady) return
    const old = this.candidate
    if (!old || priority[stage] > priority[old.stage] || (stage === old.stage &&
      (r.closeTick < old.close || (r.closeTick === old.close && r.castUID < old.cast))))
      this.candidate = { tick, stage, cast: r.castUID, close: r.closeTick }
  }

  present(f: ExamFrame | undefined, blocked: boolean) {
    const edge = this.candidate
    this.discard()
    if (!edge || blocked || !f || !('pin' in f) || f.pin.context.castUID !== edge.cast ||
      edge.tick - this.last < 12 || f.pin.phase !== edge.stage) return
    const { name, intervalSeconds, notes } = f.cue.audio[edge.stage]
    const sent = inkSynth.playInk(name, intervalSeconds, notes as unknown as readonly InkNote[])
    if (!sent) return
    this.last = edge.tick
    return { ...sent, context:f.pin.context, stage:edge.stage, tick:edge.tick, method:'playInk',
      name, intervalSeconds, notes, muted:false, paused:false, hidden:false, dedupedAgainstSameRootLegacy:true }
  }
}
