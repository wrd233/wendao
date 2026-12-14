import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { EveningAdapter, ReadingDesk, scenarioFrom, scenarios, tabStorage, type Scenario } from './demo'
import { Action, Waypoints, first, type Frame, type Page } from './controls'
import { trial } from './evening'
import { Chapter } from './Chapters'
import { Scenery } from './Scenery'
import { Sheet, type Paper } from './Sheet'
import './ink.css'

type Trail = { frame: Frame; focus: string; top: number }

function Evening({ desk }: { desk: ReadingDesk }) {
  const reading = useSyncExternalStore(desk.listen, desk.snapshot)
  const { phase, model, preview, detached } = reading
  const [frame, setFrame] = useState(() => first(model.fate ? 'new' : 'home'))
  const [slip, setSlip] = useState<Exclude<Paper, 'preview'> | null>(null)
  const [playing, setPlaying] = useState(false)
  const [still, setStill] = useState(false)
  const history = useRef<Trail[]>([])
  const local = useRef<HTMLElement>(null)
  const landing = useRef<{ focus: string; top: number } | null>({ focus: '', top: 0 })
  const origin = useRef('')
  const paper = preview ? 'preview' : slip
  const opened = model.fate && frame.page !== 'book' ? 'new' : frame.page
  const current = opened === frame.page ? frame : first(opened)

  function focusAction(id: string) {
    return local.current?.closest('.lujin')?.querySelector<HTMLElement>('[data-action="' + id + '"]')
  }

  useLayoutEffect(() => {
    const scroller = local.current
    if (!scroller || phase === 'loading' || paper) return
    const heading = scroller.querySelector('h1')
    if (!heading) return
    document.title = heading.textContent + ' · 芦津演示'
    if (!landing.current) return
    const { focus, top } = landing.current
    landing.current = null
    scroller.scrollTop = top
    const element = focus && focusAction(focus)
    ;(element || heading).focus({ preventScroll: true })
    if (element && scroller.contains(element)) {
      const view = scroller.getBoundingClientRect()
      const box = element.getBoundingClientRect()
      if (box.top < view.top || box.bottom > view.bottom) element.scrollIntoView({ block: 'nearest' })
    }
  })

  function remember() {
    return { frame: current, top: local.current?.scrollTop ?? 0, focus: document.activeElement?.getAttribute('data-action') ?? '' }
  }

  function go(page: Page, source: string, replace = false) {
    setPlaying(false)
    desk.leave()
    const born = desk.snapshot().model.fate
    if (born && !model.fate) history.current = []
    const next = born && page !== 'book' ? 'new' : page
    if (next === opened) return
    if (replace && history.current.at(-1)?.frame.page === next) history.current.pop()
    if (!replace && !(born && !model.fate)) {
      history.current = [...history.current.slice(-39), { ...remember(), focus: source }]
    }
    landing.current = { focus: '', top: 0 }
    setFrame(first(next))
  }

  function back() {
    const previous = history.current.pop()
    if (!previous) return
    setPlaying(false)
    desk.leave()
    landing.current = previous
    setFrame(previous.frame)
  }

  function dismiss() {
    if (preview) desk.leave()
    setSlip(null)
    landing.current = { focus: origin.current, top: local.current?.scrollTop ?? 0 }
  }

  function seek(index: number, autoplay = false) {
    if (!autoplay) setPlaying(false)
    if (index >= trial.length - 1) {
      desk.finishTrial()
      go('win', 'finish', true)
    } else {
      setFrame({ ...frame, hit: index })
    }
  }

  useEffect(() => {
    if (!playing || opened !== 'play' || paper) return
    const index = frame.hit
    const gap = trial[index + 1].second - trial[index].second
    const handle = window.setTimeout(() => seek(index + 1, true), Math.round(1000 * gap))
    return () => window.clearTimeout(handle)
  }, [playing, opened, frame.hit, paper])

  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])

  async function sign() {
    const accepted = await desk.confirm()
    if (!accepted) return
    setPlaying(false)
    if (accepted.choice === 'gift' || accepted.choice === 'carry') {
      history.current = []
      landing.current = { focus: '', top: 0 }
      setFrame(first('new'))
    } else {
      landing.current = { focus: accepted.choice === 'water' ? 'receipt' : 'water', top: 0 }
      setFrame({ ...frame })
    }
  }

  function act(id: string) {
    if (id.startsWith('nav-')) return go(id.slice(4) as Page, id)
    if (id.startsWith('ice-')) return setFrame({ ...frame, trace: Number(id.slice(4)) })
    if (id.startsWith('scenario-')) {
      const scenario = id.slice(9) as Scenario
      dismiss()
      void desk.arm(scenario)
      return
    }
    switch (id) {
      case 'back': return back()
      case 'close': case 'cancel': return dismiss()
      case 'settings': case 'reset': case 'receipt':
        setPlaying(false)
        origin.current = id
        return setSlip(id)
      case 'still': return setStill(!still)
      case 'confirm-reset':
        history.current = []
        setSlip(null)
        setPlaying(false)
        landing.current = { focus: '', top: 0 }
        setFrame(first('home'))
        return desk.reset()
      case 'grass': return go('cause', id)
      case 'cave': case 'book': case 'mirror': case 'fight': case 'traces': case 'kit':
      case 'friend': case 'home': return go(id, id)
      case 'gift': case 'carry': return setFrame({ ...frame, inheritance: id })
      case 'water': case 'restore': case 'preview':
        origin.current = id
        desk.open(id === 'preview' ? frame.inheritance : id)
        return
      case 'confirm': case 'retry': return void sign()
      case 'reread': return void desk.read()
      case 'late': case 'early':
        landing.current = { focus: id === 'late' ? 'battle' : 'late', top: local.current?.scrollTop ?? 0 }
        return setFrame({ ...frame, late: id === 'late' })
      case 'battle': case 'replay': return go('play', id)
      case 'defeat': return go('fight', id)
      case 'result': return go('win', id)
      case 'next': return seek(frame.hit + 1)
      case 'toggle': return setPlaying(!playing)
      case 'finish': return seek(trial.length - 1)
    }
  }

  return <div className={'lujin' + (still ? ' lj-still' : '')}
    data-page={opened} data-phase={phase} data-storage={reading.storage}
    data-requests={reading.requests} data-reads={reading.reads} data-version={model.version}
    data-water={model.arranged ? 'furnace' : 'standard'} data-arranged={model.arranged}
    data-owner={model.owner} data-stones={model.stones} data-won={model.won} data-rewards={model.rewards}
    data-receipts={model.receipts.length} data-receipt={model.receipts.at(-1)?.id ?? ''}
    data-hit={current.hit} data-playing={playing} data-scenario={reading.scenario}
    onClick={event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]')
      if (button?.dataset.action && !button.disabled) act(button.dataset.action)
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !paper) { event.preventDefault(); back() }
      if (event.key === 'Enter' && event.repeat) event.preventDefault()
      const id = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action
      if (id?.startsWith('ice-') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault()
        const adjacent = 'ice-' + (frame.trace + (event.key === 'ArrowLeft' ? 4 : 1)) % 5
        act(adjacent)
        focusAction(adjacent)?.focus()
      }
    }}>
    <Scenery frame={current} />
    <section className="lj-paper" aria-label="芦津卷">
      <div className="lj-rail">
        <span>芦津演示</span>
        {history.current.length > 0 && <Action name="back"><span aria-hidden="true">‹ </span>返回</Action>}
      </div>
      <main className="paper-scroll" data-local-scroll="" ref={local}>
        <article key={opened}>
          {phase === 'loading' && !preview ? <p role="status">正在展开芦津卷…</p> : <>
            {detached && <Action name="reread" className="lj-alert">操作已发出，关闭不撤回。重读结果 ›</Action>}
            {reading.scenario !== 'normal' && <p className="lj-edition">下次应答 · {scenarios[reading.scenario]}</p>}
            <Chapter frame={current} model={model} playing={playing} seek={seek} />
          </>}
        </article>
      </main>
      <footer className="lj-rail">
        <span>{reading.storage === 'memory' ? '仅限内存 · 刷新重来' : '独立演示 · 不发真赏'}</span>
        <Action name="reset" aria-label="重置演示">重置<span>演示</span></Action>
      </footer>
    </section>
    <Waypoints page={opened} archived={!!model.fate} />
    {paper && <Sheet paper={paper} reading={reading} still={still} dismiss={dismiss} />}
  </div>
}

const desk = new ReadingDesk(new EveningAdapter(tabStorage()), scenarioFrom(location.search))
createRoot(document.getElementById('root')!).render(<Evening desk={desk} />)
void desk.read()
