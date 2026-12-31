import { useRef, useState, useImperativeHandle, type Ref } from 'react'
import type { ExamFrame, ExamKey } from './examView'

export type ExamRailHandle = { show: (f?: ExamFrame) => void }

export function ExamRail({ ref, activate }: { ref: Ref<ExamRailHandle>, activate: (key: ExamKey) => void }) {
  const [frame, show] = useState<ExamFrame>()
  const pressed = useRef<ExamKey | undefined>(undefined)
  useImperativeHandle(ref, () => ({ show }), [])
  if (!frame) return null
  const { cue, opening, parts } = frame
  const pin = 'pin' in frame ? frame.pin : undefined
  const result = pin?.phase === 'accepted' ? 'accepted' : pin?.phase === 'resolved' ? 'missed' : undefined
  const action = cue.states.open.label
  return <div className="ti-exam">
    <div>
      <strong data-testid={opening ? 'exam-opening' : undefined} data-exam={cue.examId} data-tick={frame.tick}>
        {cue.opening.seal} · {cue.examName}
      </strong>
      <span data-testid={result && 'exam-result'} data-result={result} aria-live="polite">
        {result === 'accepted' ? '✓ ' : result ? '— ' : pin?.phase === 'telegraph' ? '◇ 将至 · ' : ''}
        {pin?.phase === 'open' ? '◆ ' + action : pin?.label ?? cue.states.telegraph.label}
        {parts ? ' · 已拆 '+(parts.total-parts.left)+'/'+parts.total : frame.side ? ' · 第'+frame.side+'相' : ''}
      </span>
    </div>
    <small>{pin && ['telegraph','open'].includes(pin.phase) ?
      <>{frame.still && '━'.repeat(pin.segments)} {pin.seconds.toFixed(1)}秒</>
      : frame.mastery ? '精通' : frame.passed ? '过线' : '第'+(frame.count+1)+'拍'}</small>
    <button type="button" data-testid="exam-response" data-window={cue.windowId} data-cue={cue.cueId}
      data-phase={pin?.phase ?? 'closed'} data-context={pin && JSON.stringify(pin.context)}
      aria-disabled={!pin?.ready} aria-keyshortcuts="T" aria-label={action+'（T）'}
      onPointerDown={() => { pressed.current = pin?.ready ? pin.context : undefined }}
      onPointerCancel={() => { pressed.current = undefined }}
      onBlur={() => { pressed.current = undefined }}
      onKeyDown={e => { if (e.repeat) e.preventDefault() }}
      onClick={e => {
        const key = e.detail === 0 ? pin?.context : pressed.current
        pressed.current = undefined
        if (key && pin?.ready) activate(key)
      }}>{action}<kbd>T</kbd></button>
  </div>
}
