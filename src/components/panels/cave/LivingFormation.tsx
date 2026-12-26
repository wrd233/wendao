import { memo, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useInkScene } from '../../../audio/useInkScene'
import { beginCampaign, readCampaignBook, type CampaignBook } from '../../../engine/caveDao/campaignBook'
import { createDefense, type Defense, type Mode } from '../../../engine/caveDao/defense'
import { useWorldStore } from '../../../store/worldStore'
import { Campaign } from './Campaign'
import { ValleyBattle } from './ValleyBattle'
import './valleyBattle.css'

type Run = { game: Defense; book: CampaignBook }

function LivingFormation({ onClose }: { onClose: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [run, setRun] = useState<Run>()
  const [trial, setTrial] = useState<Defense>()
  const sequence = useRef(0)
  const cancel = useRef<() => void>(onClose)
  useInkScene('pond')

  function launch(level: number, endless: boolean, mode: Mode) {
    const book = readCampaignBook(useWorldStore.getState())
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
    {run && <ValleyBattle key={sequence.current} game={run.game} book={run.book} suspended={!!trial}
      cancel={cancel} onAgain={() => launch(run.game.stage, run.game.endless, run.game.options.mode)} onPractice={practice}
      onCampaign={() => setRun(undefined)} onClose={onClose} />}
    {trial && <ValleyBattle key="drill" game={trial} cancel={cancel}
      onCampaign={() => setTrial(undefined)} onClose={onClose} />}
    {!run && !trial && <Campaign onStart={launch} onLesson={practice} onClose={onClose} />}
  </dialog>, document.body)
}

export default memo(LivingFormation)
