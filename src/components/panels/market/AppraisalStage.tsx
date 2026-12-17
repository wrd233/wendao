import { lazy, Suspense, useRef, useState, useSyncExternalStore } from 'react'
import { useInkScene } from '../../../audio/useInkScene'
import { getPowerMode, subscribePower } from '../../../utils/powerProfile'
import { openLesson, tryLesson, type Lesson } from '../../../engine/marketDao/lesson'
import { appraise } from '../../../engine/marketDao/score'
import type { Action } from '../../../engine/marketDao/types'
import { readMarketBook, writeMarketBook, type MarketAct, type MarketAction } from '../../../engine/marketDao/world'
import { AntiqueScene } from './AntiqueArt'
import { AppraisalTable } from './AppraisalTable'
import { AppraisalHall, FieldGuide, LastFerry } from './AppraisalHall'
import { AppraisalSheet, useMarketDialog } from './AppraisalSheet'
import { AppraisalLesson } from './AppraisalLesson'
import { BloodChest, NightShop } from './AppraisalTrade'
import { useInkReplay } from './inkReplay'
import { sound } from './inkSound'
import './appraisal.css'
import './appraisalRooms.css'

const MarketTale = lazy(() => import('./MarketTale'))
const practiceMark = 'wendao:market-lesson:v1'
function isNew(owner: string) {
  try { return localStorage.getItem(practiceMark) !== owner } catch { return true }
}

export default function AppraisalStage({ close }: { close: () => void }) {
  useInkScene('market')
  const panel = useMarketDialog()
  const [book, publish] = useState(readMarketBook)
  const [lesson, teach] = useState<Lesson | null>(() => isNew(book.owner) ? openLesson() : null)
  const [picked, select] = useState<string[]>([])
  const rest = useRef<string[]>([])
  const [page, show] = useState<'exit' | 'guide' | null>(null)
  const [story, tell] = useState<MarketAct | null>(null)
  const [notice, warn] = useState('')
  const [fast, hasten] = useState(false)
  const [waiting, wait] = useState(false)
  const mutex = useRef(false)
  const power = useSyncExternalStore(subscribePower, getPowerMode)
  const { play, active, beat, sequence, locked, cancel } = useInkReplay(power, fast)
  const run = lesson?.table ?? book.run
  const preview = run && appraise(run, picked)
  const blocked = waiting || active

  function enterLesson() {
    if (mutex.current || locked()) return
    rest.current = picked
    select([])
    teach(openLesson())
  }
  function finishLesson() {
    cancel()
    teach(null)
    select(rest.current)
    // This is a device hint, NOT market progress. Do not touch either save.
    try { localStorage.setItem(practiceMark, book.owner) } catch { /* Safe to show it again. */ }
  }
  function pick(ids: string[]) {
    if (mutex.current || locked()) return
    if (lesson) {
      if (lesson.step !== 1 || ids.some(id => !lesson.pair.includes(id))) return
      if (ids.length === 2) teach({ ...lesson, step: 2 })
    }
    select(ids)
  }
  function leave() {
    if (lesson) finishLesson()
    else if (!mutex.current && !locked() && !story) {
      if (!run || run.phase === 'won' || run.phase === 'lost') close()
      else show('exit')
    }
  }

  // Persist once BEFORE the first note. Old display state remains on the cloth
  // through the chain. Closing the tab mid-beat only ever restores the new state.
  async function commit(action: MarketAction) {
    if (lesson || mutex.current || locked()) return false
    mutex.current = true
    wait(true)
    warn('')
    try {
      const result = await writeMarketBook(book, action)
      if (!result.ok) {
        warn(result.error)
        select([])
        publish(readMarketBook())
        return false
      }
      const reveal = () => {
        publish(result.book)
        if (action.type !== 'move') select([])
        show(null)
      }
      const last = result.book.run?.last
      if (action.type !== 'hammer' || !last || !play(last, reveal)) reveal()
      if (action.type === 'move' || action.type === 'swap') sound('switch', 0)
      if (action.type === 'buy' || action.type === 'craft' || action.type === 'raise' || action.type === 'box') sound('buy', 0)
      return true
    } finally {
      mutex.current = false
      wait(false)
    }
  }
  function send(action: Action) {
    if (mutex.current || locked()) return
    if (!lesson) { void commit(action); return }
    const result = tryLesson(lesson, action)
    if (result === lesson) return
    if (action.type === 'hammer' && result.table.last) play(result.table.last, () => teach(result))
    else {
      teach(result)
      sound(action.type === 'move' ? 'switch' : 'buy', 0)
    }
  }

  const controls = { blocked, exit: leave, again: enterLesson }
  return <dialog ref={panel} className="ad-stage" data-appraisal data-phase={run?.phase ?? 'hall'}
    data-watch={run?.watch} data-score={run?.score} data-tutorial={lesson?.step}
    data-sequence={sequence} data-ids={picked.join(' ')} data-preview={preview?.total} data-beat={beat && beat.kind + '-' + beat.index}
    data-power={power} data-fast={fast} aria-label="夜渡鬼市 · 掌眼乘局"
    onCancel={e => { e.preventDefault(); leave() }}>
    <AntiqueScene power={power} />
    {!run && <AppraisalHall {...controls} book={book} tell={tell}
      start={(difficulty, school) => void commit({ type: 'start', difficulty, school })} />}
    {run?.phase === 'play' && preview &&
      <AppraisalTable {...controls} run={run} lesson={lesson} selected={picked} select={pick} send={send}
        beat={beat} sequence={sequence} power={power} fast={fast} preview={preview}
        info={() => show('guide')} faster={() => hasten(!fast)} />}
    {run?.phase === 'box' && <BloodChest {...controls} run={run} send={send} />}
    {run?.phase === 'shop' && <NightShop {...controls} run={run} send={send} reward={book.reward?.note} />}
    {run && (run.phase === 'won' || run.phase === 'lost') &&
      <LastFerry {...controls} run={run} book={book} tell={tell} leave={() => void commit({ type: 'leave' })} />}
    {lesson && <AppraisalLesson lesson={lesson} count={picked.length} active={active} done={finishLesson}
      next={() => teach({ ...lesson, step: 4 })} gild={() => send({ type: 'craft', id: lesson.pair[0], craft: '点翠贴金' })} />}
    {story && <Suspense fallback={<p className="ad-notice">展卷中…</p>}>
      <MarketTale book={book} act={story} key={story} onChoice={(act, choice) => commit({ type: 'choose', act, choice })}
        onClose={() => tell(null)} />
    </Suspense>}
    {page === 'guide' && run && <FieldGuide run={run} close={() => show(null)} />}
    {page === 'exit' && <AppraisalSheet title="歇一歇？" close={() => show(null)}>
      <div className="ad-inspect">
        <p>离开后，下次还从这一更继续。</p>
        <div className="ad-row"><button className="ad-gilded" onClick={close}>离席稍歇</button>
          <button disabled={blocked} onClick={() => void commit({ type: 'leave' })}>弃局回渡口</button></div>
      </div>
    </AppraisalSheet>}
    {!lesson && (notice || book.error) && <div className="ad-notice" role="alert">{notice || book.error}
      {notice && <button onClick={() => warn('')}>知道了</button>}</div>}
  </dialog>
}
