import { memo, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { inkSynth } from '../../../audio/inkSynth'
import { useInkScene } from '../../../audio/useInkScene'
import { LESSONS, type LessonStep } from '../../../data/caveDao/story'
import {
  advanceFormation, createDrill, createFormation, formationBonus, launch, readCaveBook, settleFormation,
  TICK_MS, WAVES, type FormationState, type Settlement,
} from '../../../engine/caveDao'
import { useWorldStore } from '../../../store/worldStore'
import { FormationBoard } from './FormationBoard'
import { FormationJournal, FormationStory, type Layer } from './FormationJournal'
import { ORDINALS } from './formationHands'

const lessonKey = 'wendao:cave-lesson:v1'
function practice(step: LessonStep) { return { step, game: createDrill(step) } }
function firstPractice() {
  try { if (localStorage.getItem(lessonKey) === '1') return null } catch { /* still playable */ }
  return practice(1)
}

function newRun() {
  const world = useWorldStore.getState()
  const book = readCaveBook(world)
  const seed = ((world.idleClock?.seed ?? world.lastSavedAt) + Math.imul(book.attempts, 2654435761)) >>> 0
  const game = createFormation(seed, formationBonus(world))
  return { epoch: world.saveEpoch, book, game }
}

const ended = (game: FormationState) => game.phase === 'won' || game.phase === 'lost'
type Speed = 1 | 2

// The renderer samples independently. Time in a hidden document, an open book
// or a practice interlude cannot leak into the live match. Twice the tempo is
// for battle only; handling a slip always gets the full fifteen seconds.
function useFormationClock(game: FormationState, frozen: boolean, speed: Speed, refresh: () => void) {
  const running = !frozen && !ended(game) && (!game.drill || game.phase === 'battle')
  useLayoutEffect(() => {
    if (!running) return
    let id = 0
    let last = performance.now()
    let bank = 0
    function pulse(now: number) {
      if (document.hidden) return
      const left = Math.max(0, now - last)
      last = now
      const { thunder, beams } = game.stats
      const phase = game.phase, previous = game.tick
      bank = advanceFormation(game, left, speed, bank)
      if (game.tick !== previous || phase !== game.phase) {
        if (game.stats.thunder > thunder) inkSynth.playThunder()
        else if (game.stats.beams > beams) inkSynth.play({ kind: 'charge' })
        else if (phase !== game.phase && game.phase === 'arrange') inkSynth.play({ kind: 'unroll' })
        refresh()
      }
      if (!ended(game)) id = requestAnimationFrame(pulse)
    }
    function visible() {
      cancelAnimationFrame(id)
      last = performance.now()
      if (!document.hidden && !ended(game)) id = requestAnimationFrame(pulse)
    }
    visible()
    document.addEventListener('visibilitychange', visible)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [game, running, refresh, speed])
}

function Head({ game, speed, pause, menu, toggle, step, leave }: {
  game: FormationState; speed: Speed; pause: () => void; menu: () => void
  toggle: () => void; step: LessonStep | null; leave: () => void
}) {
  const seconds = Math.ceil(game.remaining * TICK_MS / 1000)
  if (step) return <header className="wfl-head wfl-student">
    <b>演阵御潮 <i>演练</i></b>
    <span aria-label={'第' + ORDINALS[step] + '步'} className="wfl-dots">
      {[1, 2, 3, 4].map(i => <i key={i} data-lit={i <= step} />)}
    </span>
    <button type="button" data-action="skip-lesson" onClick={leave}>跳过演练</button>
  </header>
  const hp = Math.max(0, Math.min(game.hp / game.maxHp, 1)) * 100 + '%'
  return <header className="wfl-head" data-hud="">
    <div className="wfl-current">
      <span className="wfl-number">{ORDINALS[game.wave]}</span>
      <div><b>{WAVES[game.wave - 1].name}</b>
        <span className="wfl-dots" aria-label={'第' + ORDINALS[game.wave] + '潮，共六潮'}>
          {WAVES.map((w, i) => <i key={w.name} data-lit={i < game.wave} data-boss={!!w.boss} />)}
        </span>
      </div>
    </div>
    <div className="wfl-balance">
      <div className="wfl-heart" data-danger={game.hp / game.maxHp < .3}>
        <span>阵眼 <strong>{game.hp}</strong></span>
        <div role="meter" aria-label="阵眼稳固" aria-valuenow={game.hp} aria-valuemin={0} aria-valuemax={game.maxHp}>
          <i style={{ width: hp }} /><i style={{ width: hp }} />
        </div>
        <span>灵珠 <strong>{game.beads}</strong></span>
      </div>
      <span className="wfl-time" data-urgent={seconds <= 3 && game.phase === 'arrange'}>
        {game.phase === 'arrange' ? '落子调阵' : '启阵迎潮'} <b>{seconds}</b> 秒
      </span>
    </div>
    <nav aria-label="演阵指令">
      <button type="button" data-action="pause" onClick={pause} aria-label="暂歇复盘" title="暂歇复盘">歇</button>
      <button type="button" data-action="speed" onClick={toggle} aria-pressed={speed === 2}
        aria-label={'迎潮行速 ' + speed + ' 倍'} title="仅迎潮时加速">{speed}×</button>
      <button type="button" data-action="menu" onClick={menu} aria-label="阵令，演练与撤离" title="演练与撤离">令</button>
    </nav>
  </header>
}

function Lesson({ step, game, solved, next, start, finish }: {
  step: LessonStep; game: FormationState; solved: boolean; next: () => void; start: () => void; finish: () => void
}) {
  const lesson = LESSONS[step]
  const fighting = game.phase === 'battle'
  const complete = ended(game)
  const line = fighting ? (step === 3 ? '看青藤缚狼，再看火起。' : '四邻聚光 · 望向洞天核。')
    : step === 4 && complete ? '换位不耗灵珠。今日所借的阵器与洞天核，演练结束便归还。'
    : solved || complete ? lesson.answer : lesson.lead
  const nextReady = (step < 3 && solved) || (step === 3 && complete)
  return <section className="wfl-lesson" data-in-combat={fighting}>
    <div role="status">
      <h2><i>{ORDINALS[step]}</i>{lesson.title}</h2>
      <p>{line}</p>
    </div>
    {fighting ? <span className="wfl-lesson-time">{Math.ceil(game.remaining * TICK_MS / 1000)} 秒</span>
      : step === 4 && complete ? <button type="button" data-action="finish-lesson"
        className="wfl-primary" onClick={finish}>演练完成</button>
      : nextReady ? <button type="button" data-action="next-lesson"
        className="wfl-primary" onClick={next}>{step === 1 ? '趁势引火' : step === 2 ? '看一场妖潮' : '借洞天核'}</button>
      : step === 3 || solved ? <button type="button" data-action="start"
        className="wfl-primary" onClick={start}>启阵迎潮</button>
      : <span className="wfl-wait">拖到金框内松手</span>}
  </section>
}

function LivingFormation({ onClose }: { onClose: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [run, setRun] = useState(newRun)
  const [drill, setDrill] = useState(firstPractice)
  const [solved, solve] = useState(false)
  const [layers, setLayers] = useState<Layer[]>([])
  const [story, read] = useState<number>()
  const [result, setResult] = useState<Settlement>()
  const [speed, setSpeed] = useState<Speed>(1)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const finished = useRef<FormationState | null>(null)
  const game = drill?.game ?? run.game
  const step = drill?.step ?? null
  const layer = step ? undefined : layers.at(-1)
  const paused = !!(layer || story)
  const done = ended(game)
  useInkScene(game.phase === 'battle' && !paused ? 'battle' : 'pond')
  useFormationClock(game, paused, step ? 1 : speed, refresh)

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
    if (!paused) modal.current?.focus({ preventScroll: true })
  }, [game, paused])

  useLayoutEffect(() => {
    if (!done || game.drill || finished.current === game) return
    finished.current = game
    const world = useWorldStore.getState()
    const receipt = world.saveEpoch !== run.epoch || world.saveStatus !== 'ready'
      ? { book: run.book, qi: 0, marks: 0, error: '山中卷页有变。此局未录，请回洞府查看。' }
      : settleFormation(world, run.book, game)
    setResult(receipt)
    setLayers(['result'])
    if (!receipt.error) read(receipt.book.acts.find(id => !run.book.acts.includes(id)))
    inkSynth.play({ kind: game.phase === 'won' ? 'confluence' : 'seal' })
  }, [done, game, run])

  function leaveLesson() {
    // Rehearsal borrows no object from the main cave. Even a replay opened
    // over a half-played match only discards its own throwaway graph.
    try { if (localStorage.getItem(lessonKey) !== '1') localStorage.setItem(lessonKey, '1') } catch { /* device only */ }
    setDrill(null)
    solve(false)
    inkSynth.play({ kind: 'unroll' })
  }
  function again() {
    setRun(newRun())
    setResult(undefined)
    setLayers([])
    setSpeed(1)
  }
  function start() {
    if (paused || game.phase !== 'arrange' || (step && step !== 3 && !(step === 4 && solved))) return
    if (launch(game)) {
      inkSynth.play({ kind: 'charge' })
      refresh()
    }
  }
  function push(page: Layer) { setLayers(list => [...list, page]) }
  function back() {
    if (story) read(undefined)
    else if (step) leaveLesson()
    else if (layer === 'result') onClose()
    else if (layer === 'withdraw') setLayers([])
    else if (layer) setLayers(list => list.slice(0, -1))
    else push('menu')
  }

  return createPortal(<dialog ref={modal} className="wfl" aria-label="五方活阵 · 演阵御潮"
    data-formation="" data-phase={game.phase} data-wave={game.wave} data-size={game.size} data-seed={game.seed}
    data-tick={game.tick} data-remaining={game.remaining} data-cleared={game.cleared}
    data-speed={step ? 1 : speed} data-paused={paused} data-lesson-step={step ?? 0}
    data-lightning={game.stats.thunder} data-beams={game.stats.beams} data-core-beams={game.stats.coreBeams}
    data-kills={game.stats.kills} data-beads={game.beads} data-hp={game.hp} data-links={game.links.filter(l => l.kind === 'grow' || l.kind === 'ring').length}
    data-pending={game.pending?.key ?? ''} data-ring={game.ring.length} data-picked={game.picked}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); back() }}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!event.repeat) back()
      }
    }}
    onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
    <div className="wfl-live" inert={paused}>
      <FormationBoard game={game} step={step} solved={solved} paused={paused}
        changed={refresh} solve={() => solve(true)} start={start} />
      <Head game={game} step={step} speed={speed} leave={leaveLesson} pause={() => push('pause')}
        menu={() => push('menu')} toggle={() => setSpeed(value => value === 1 ? 2 : 1)} />
      {step && <Lesson game={game} step={step} solved={solved} start={start} finish={leaveLesson}
        next={() => { if (step < 4) { setDrill(practice((step + 1) as LessonStep)); solve(false) } }} />}
    </div>
    {layer && <FormationJournal layer={layer} game={game} book={result?.book ?? run.book} result={result}
      go={push} read={read} back={back} again={again} close={onClose}
      replay={() => { setDrill(practice(1)); solve(false) }} />}
    {story && <FormationStory id={story} close={() => read(undefined)} />}
  </dialog>, document.body)
}

export default memo(LivingFormation)
