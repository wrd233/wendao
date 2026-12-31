import { memo, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useInkScene } from '../../../audio/useInkScene'
import { beginCampaign, readCampaignBook, type CampaignBook } from '../../../engine/caveDao/campaignBook'
import { createDefense, type Defense, type Mode } from '../../../engine/caveDao/defense'
import { useWorldStore } from '../../../store/worldStore'
import { Campaign } from './Campaign'
import { ValleyBattle } from './ValleyBattle'
import './valleyBattle.css'

export type DefenseRun = { game: Defense; book: CampaignBook }

function LivingFormation({ onClose: leave, retained }: { onClose: (pause?: DefenseRun) => void; retained?: DefenseRun }) {
  const onClose = () => leave()
  const modal = useRef<HTMLDialogElement>(null)
  // Keep the original campaign and its settlement identity in this tab only.
  const [run, setRun] = useState<DefenseRun | undefined>(() => {
    if (retained?.game.status !== 'playing') return
    const book = readCampaignBook(useWorldStore.getState())
    if (!book.error && JSON.stringify(book) === JSON.stringify(retained.book)) return retained
  })
  const [stale, setStale] = useState(!!retained && !run)
  const [trial, setTrial] = useState<Defense>()
  const sequence = useRef(0)
  const cancel = useRef<() => void>(onClose)
  useInkScene('pond')

  function launch(level: number, endless: boolean, mode: Mode) {
    const book = readCampaignBook(useWorldStore.getState())
    setStale(false)
    sequence.current++
    setRun({ book, game: beginCampaign(book, level, endless, mode) })
  }
  function practice() {
    // Detached state, no archive token. The suspended campaign keeps its clock.
    setTrial(createDefense({ stage: 1, seed: 81019, lesson: true }))
  }
  useLayoutEffect(() => {
    const node = modal.current!
    const previous = document.activeElement
    node.showModal()
    node.focus({ preventScroll: true })
    return () => {
      node.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    if (!run && !trial) cancel.current = onClose
    modal.current?.focus({ preventScroll: true })
  }, [run, trial, onClose])
  return createPortal(<dialog ref={modal} className="wfl" aria-label="护山大阵 · 选择关卡"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); cancel.current() }}
    onKeyDown={e => { e.stopPropagation() }}
    onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
    {run && <ValleyBattle key={sequence.current} resumed={run === retained} onSuspend={() => leave(run)} game={run.game} book={run.book} suspended={!!trial}
      cancel={cancel} onAgain={() => launch(run.game.stage, run.game.endless, run.game.options.mode)} onPractice={practice}
      onCampaign={() => setRun(undefined)} onClose={onClose} />}
    {trial && <ValleyBattle key="drill" game={trial} cancel={cancel}
      onCampaign={() => setTrial(undefined)} onClose={onClose} />}
    {stale && !trial && <p className="vyl-notice" role="status">阵图或战绩已变，旧阵已停，请重新选关。</p>}
    {!run && !trial && <Campaign onStart={launch} onLesson={practice} onClose={onClose} />}
  </dialog>, document.body)
}

export default memo(LivingFormation)
