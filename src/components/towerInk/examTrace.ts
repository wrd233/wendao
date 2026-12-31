import type { ArenaState } from '../../engine/towerInk'
import { readExamThreat, traceExamContacts } from '../../engine/towerInk/examDirector'
import type { Observation, ObservationContext } from '../../engine/towerInk/observation'
import { fingerprint } from '../../engine/towerFusion'
import { cues } from '../../../docs/design/v15-combat/c5-audiovisual-lexicon.json'
import type { FrameUse } from './clock'
import type { ExamScore } from './examScore'
import type { ExamFrame, ExamKey } from './examView'

type WindowRecord = {
  context: ExamKey; t0: number; openTick: number; closeTick: number; inflight: boolean
  terminal?: string; terminalTick?: number; legitimate?: boolean
}
type Intent = { kind: 'examRespond'; context: ExamKey; tick: number; origin: 'player'; accepted: boolean; device: string; paused: boolean; hidden: boolean; repeated: boolean }
type Span = { kind: string; startTick: number; endTick: number; fromFrameID: number; toFrameID: number }

/** Build-time opt-in. The build identity and the frozen diagnosis producer
 * are independent; the trace records the former, never a guessed git id. */
export function traceEnabled() {
  return import.meta.env.VITE_EXAM_TRACE === '1'
}

export class ExamTrace {
  private frames: object[] = []
  private audio: object[] = []
  private intents: Intent[] = []
  private windows: WindowRecord[] = []
  private lifecycle: Span[] = []
  private witnesses: object[] = []
  private suspended?: Span
  private frameID = 0
  private previous = 0
  private truncated = false
  private observed = 0

  constructor(s: ArenaState, private context: ObservationContext, private rows: readonly Observation[]) {
    traceExamContacts(s)
  }

  intent(key: ExamKey, tick: number, device: string) {
    this.intents.push({ kind:'examRespond', context:key, tick:tick+1, device, paused:!!this.suspended, hidden:typeof document!=='undefined' && document.hidden, repeated:false, origin:'player', accepted:false })
  }

  freeze(kind: string, tick: number) {
    if (this.suspended) return
    this.suspended = { kind, startTick:tick, endTick:tick, fromFrameID:this.frameID+1, toFrameID:this.frameID }
    this.lifecycle.push(this.suspended)
  }

  observe(s: ArenaState) {
    if (this.suspended) {
      this.suspended.endTick = s.tick-1
      this.suspended = undefined
    }
    const r = s.exam?.redCircle
    if (!r) return
    const t = readExamThreat(s)
    let w = this.windows.at(-1)
    if (!t) {
      if (w && !w.terminal) { w.terminal='withdrawn'; w.terminalTick=s.tick }
      return
    }
    if (s.tick === r.tellTick) {
      w = { context:t.context, t0:r.tellTick, openTick:r.openTick, closeTick:r.closeTick, inflight:false }
      this.windows.push(w)
    }
    if (!w || w.context.rootEventID !== t.context.rootEventID) return
    const i = this.intents.at(-1)
    if (i && i.tick === s.tick && i.context.rootEventID === t.context.rootEventID) i.accepted = t.requested === s.tick
    w.inflight = t.inflight
    if (w.terminal || t.inflight || t.pending) return
    if (r.state === 'answered') {
      w.terminal = 'accepted'
      w.terminalTick = s.tick
      const type = cues.find(x=>x.cueId===s.exam?.cueId)?.states.feedback.accepted.observationType
      const evidenceIndices: number[] = []
      let observationIndex = -1, contactTick: number | undefined
      for (; this.observed<this.rows.length; this.observed++) {
        const row = this.rows[this.observed]
        if (!row.accepted || row.rootEventID !== t.context.rootEventID) continue
        if (row.type === 'ticket') contactTick=row.tick
        if (row.castUID !== r.castUID) continue
        if (row.type === type) observationIndex=this.observed
        if (row.type.startsWith('exam.evidence.')) evidenceIndices.push(this.observed)
      }
      if (observationIndex < 0 || contactTick === undefined || !evidenceIndices.length) return
      const facts=evidenceIndices.map(index=>this.rows[index])
      const hits=facts.filter(x=>x.type==='exam.evidence.live-hit' && x.tick===contactTick)
      const body=facts.find(x=>x.type==='exam.evidence.real-body-hit')
      const core=facts.find(x=>x.type==='exam.evidence.return-core-hit')
      const truth = {
        Q1: { sameCohort:new Set(hits.map(x=>x.targetUID)).size>=3, sameNativeAction:hits.every(x=>x.rootEventID===t.context.rootEventID) }, Q2:{}, Q3:{},
        Q4: { realBody:body?.targetUID===r.sourceUID, shadow:body?.targetUID!==r.sourceUID }, Q5: { exposed:facts.some(x=>x.type==='exam.evidence.exposed-hit') },
        Q6: { partsRemaining:t.parts?.left, partsTotal:t.parts?.total, allParts:t.parts?.left===0 },
        Q7: { effectApplied:this.rows.some(x=>x.castUID===r.castUID && x.type==='exam.supply.delivered') },
        Q8: { coreUID:core?.targetUID, coreAlive:core?.targetUID===r.sourceUID && core.unit==='pending-delivery', refunded:false },
      }[s.exam!.questionId]
      this.witnesses.push({context:t.context, observationIndex, evidenceIndices, contactTick, truth})
    } else if (!t.live || r.state === 'missed') {
      w.terminal = t.live ? 'missed' : 'withdrawn'
      w.legitimate = t.live
      w.terminalTick=s.tick
    }
  }

  paint(s: ArenaState, f: ExamFrame, drawUsed: FrameUse, motionReduced: boolean, sound: ReturnType<ExamScore['present']>) {
    if (this.frameID >= 8000) { this.truncated=true; return }
    const frameID = ++this.frameID
    if (this.suspended) this.suspended.toFrameID=frameID
    const pin = 'pin' in f ? f.pin : undefined
    const result = pin?.phase==='accepted' ? 'accepted' : pin?.phase==='resolved' ? 'missed' : undefined
    this.frames.push({frameID, tick:s.tick, logicStartTick:Math.min(s.tick,this.previous+1), motionReduced,
      opening:f.opening, drawUsed, avExtra:f.extra, visiblePinCount:1,
      pin:pin && {...pin,outlineContext:pin.context,labelContext:pin.context},
      result:result && {context:pin?.context,result}})
    if (sound) this.audio.push({...sound,frameID})
    this.previous=s.tick
  }

  snapshot(s: ArenaState) {
    const metadata = { ...this.context, inputTapeHash:fingerprint(s.inputs) }
    const roots = new Set(this.windows.map(w=>w.context.rootEventID))
    const observations = this.rows.map(row=>({...row,inputTapeHash:metadata.inputTapeHash}))
    const native = new Set(observations.filter(o=>o.origin==='native' && o.accepted).map(o=>o.rootEventID))
    // Only native exam roots with a successful ledger debit. Their derived
    // actions carry no energy, production settlement or permanent investment.
    const consumptions = observations.filter(o=>o.type==='ticket' && o.accepted && roots.has(o.rootEventID) && native.has(o.rootEventID))
      .map(o=>({attemptID:o.attemptID,rootEventID:o.rootEventID,origin:'native',energyRefund:0,
        mintedRoots:0,permanentMultiplierAdded:0,rewardAdded:0}))
    return { schema:'v15.exam-trace.v1', authority:'engine-observation', ...metadata, hz:120,
      floor:s.setup.floor, examId:s.exam?.questionId, complete:s.status!=='running', truncated:this.truncated,
      windows:this.windows, frames:this.frames, observations, intents:this.intents, witnesses:this.witnesses,
      audio:this.audio, lifecycle:this.lifecycle, consumptions }
  }
}
