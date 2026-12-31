import { currentExamResponse, queueInput, type ArenaState } from '../../engine/towerInk'
import { readExamThreat } from '../../engine/towerInk/examDirector'
import { cues, presentation } from '../../../docs/design/v15-combat/c5-audiovisual-lexicon.json'
import { emptyFrame, type PaintBudget } from './clock'
import type { View } from './view'

export type ExamKey = NonNullable<ReturnType<typeof readExamThreat>>['context']
export type ExamFrame = NonNullable<ReturnType<typeof examFrame>>

export function openingCurve(tick: number, still: boolean) {
  if (still) return { alpha: 1, scale: 1 }
  const { ticks, alpha, scale } = presentation.openingCurve
  const i = tick < ticks[1] ? 0 : tick < ticks[2] ? 1 : 2
  const u = (tick - ticks[i]) / (ticks[i + 1] - ticks[i])
  const lerp = (a: number[]) => a[i] + u*u*(3-2*u)*(a[i+1]-a[i])
  return { alpha: lerp(alpha), scale: lerp(scale) }
}

export function examFrame(s: ArenaState, still: boolean) {
  const h = s.exam
  if (!h || s.chainTransition || s.tick < s.stageStartTick) return
  const cue = cues.find(c => c.cueId === h.cueId)!
  const tick = s.tick - s.stageStartTick
  const opening = s.tick < h.formationUntil ? { ...openingCurve(tick, still), seal: cue.opening.seal,
    cueId: cue.cueId, capturesPointer: false, blocksInput: false } : undefined
  const r = h.redCircle, threat = r && readExamThreat(s)
  const base = { tick, cue, opening, still, extra: emptyFrame(), count: h.opportunities, passed: h.passed,
    mastery: h.mastery, side: h.phase, parts: threat?.parts }
  if (!r || !threat || threat.pending) return base
  const { context, inflight, live } = threat
  const receipt = r.state === 'answered'
  if (receipt ? s.tick >= (h.lastAnswerTick ?? -36) + 36
    : !inflight && (!live || s.tick >= r.closeTick + 36)) return base
  const phase = receipt ? 'accepted' : inflight ? 'inflight' : r.state === 'missed' ? 'resolved'
    : r.state === 'tell' ? 'telegraph' : 'open'
  const tell = phase === 'telegraph', open = phase === 'open'
  const { telegraph, open: action, feedback } = cue.states
  const fraction = tell ? (s.tick-r.tellTick)/(r.openTick-r.tellTick) : open ? (r.closeTick-s.tick)/(r.closeTick-r.openTick) : 0
  const label = receipt ? feedback.accepted.label : inflight ? '还珠在途' : tell ? telegraph.label : open ? action.label : feedback.missed.label
  const pin = { context, phase, label, cueId: cue.cueId, fraction, segments: Math.max(1, Math.ceil(fraction*3)),
    arcMotion: !still && (open || tell), icon: tell ? telegraph.icon : open ? action.icon : receipt ? '勾印' : '断横',
    style: tell ? telegraph.style : open ? action.style : feedback.style,
    ready: open && s.tick + 1 < r.closeTick && s.tick + 1 >= h.responseReadyAt,
    seconds: Math.max(0, (tell ? r.openTick-s.tick : r.closeTick-s.tick)/120) }
  const anchor = ['Q2','Q6','Q7'].includes(cue.examId) ? threat.source : r.to
  const line = cue.examId === 'Q3' || (cue.examId === 'Q4' && !threat.leap)
  return { ...base, pin, anchor, line, r }
}

export function respond(s: ArenaState, key: ExamKey, blocked: boolean) {
  if (blocked || !s.exam?.redCircle || s.exam.redCircle.state !== 'open') return false
  const input = currentExamResponse(s), t = readExamThreat(s)
  if (!input || !t?.live || key.attemptID !== input.attemptID || key.rootEventID !== input.rootEventID ||
    key.castUID !== input.castUID || key.phaseID !== input.phaseID || key.waveID !== String(input.waveID) ||
    key.targetUID !== t.context.targetUID || key.partUID !== input.partUID || key.windowId !== input.windowId ||
    s.tick + 1 >= s.exam.redCircle.closeTick || s.tick + 1 < s.exam.responseReadyAt) return false
  for (let i=s.inputs.length-1; i>=0 && s.inputs[i].tick>s.tick; i--)
    if (s.inputs[i].input.type === 'examRespond') return false
  queueInput(s, input)
  return true
}

const paths = new Map<string, Path2D>()
export function paintExam(c: CanvasRenderingContext2D, view: View, f: ExamFrame, budget: PaintBudget) {
  const { cue, opening, extra } = f
  if (opening && budget.take('effects')) {
    extra.effects++
    c.save()
    c.translate(view.width/2, view.height*.24)
    c.fillStyle = '#092023'
    c.fillRect(-98,-38,196,76)
    if (budget.take('labels')) {
      extra.labels++
      c.fillStyle = '#fff9de'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 25px "Kaiti SC",serif'
      c.fillText(opening.seal, 35, 0)
    }
    c.globalAlpha = opening.alpha
    c.translate(-58,0)
    c.scale(opening.scale,opening.scale)
    c.translate(-32,-32)
    c.strokeStyle = cue.opening.accentHex
    for (const p of cue.opening.primitives) {
      if (!paths.has(p.d)) paths.set(p.d, new Path2D(p.d))
      c.lineWidth = p.width
      c.stroke(paths.get(p.d)!)
    }
    c.restore()
  }
  if (!('pin' in f) || !['open','telegraph'].includes(f.pin.phase) || !budget.take('effects')) return
  extra.effects++
  const { pin, anchor, r } = f
  const x=view.px(anchor), y=view.py(anchor), radius=r.radius*view.unit
  const tell=pin.phase==='telegraph', color=tell ? cue.states.telegraph.inkHex : cue.states.open.inkHex
  c.save()
  c.translate(x,y)
  c.strokeStyle=color
  c.shadowColor='#092023'
  c.shadowBlur=4
  c.lineWidth=3
  if (tell) c.setLineDash(cue.states.telegraph.dash)
  for (const rad of tell ? [radius] : [radius, radius-5]) {
    c.beginPath()
    if (f.line) {
      const dx=view.px(r.from)-x, dy=view.py(r.from)-y, a=Math.atan2(dy,dx)
      c.arc(dx,dy,rad,a-Math.PI/2,a+Math.PI/2)
      c.arc(0,0,rad,a+Math.PI/2,a+1.5*Math.PI)
      c.closePath()
    } else c.arc(0,0,Math.max(1,rad),tell?0:-1.25,tell?2*Math.PI:4.39)
    c.stroke()
  }
  c.setLineDash([])
  if (budget.take('effects')) {
    extra.effects++
    c.fillStyle=color
    c.beginPath()
    c.moveTo(0,-radius-6); c.lineTo(6,-radius); c.lineTo(0,-radius+6); c.lineTo(-6,-radius); c.closePath()
    if (tell) c.stroke()
    else c.fill()
    c.strokeStyle='#fff9de'
    c.beginPath()
    if (f.still) {
      for(let i=0;i<pin.segments;i++) { c.moveTo(i*10-13,-radius-12); c.lineTo(i*10-8,-radius-12) }
    } else c.arc(0,0,radius+7,-Math.PI/2,Math.PI*(2*pin.fraction-.5))
    c.stroke()
  }
  c.restore()
}
