import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { ms } from '../../game/contracts'
import { qing } from '../../game/relationships'
import { openEvening, type Evening } from '../app'
import { PageGate, canWrite, phase, type Approval, type Reading, type Request } from './demo'
import { Action, Waypoints, first, type Frame, type Page } from './controls'
import { fieldStops, iceMarks, nameOf, nextDelay, rematch, seconds } from './evening'
import { Chapter } from './Chapters'
import { Scenery } from './Scenery'
import { Sheet, type Paper } from './Sheet'
import './ink.css'

type Trail = { frame: Frame; focus: string; top: number }
const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason)

async function download(desk: Evening) {
  const data = await desk.exportRaw()
  const link = document.createElement('a')
  link.download = 'lujin-r2-diagnostic.json'
  link.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/json' }))
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function EveningView({ desk, reading }: { desk: Evening; reading: Reading }) {
  const { view, game, mode, pending, uncertain, diagnostic } = reading
  const { production, combat: { mark, reports }, gift, targets } = game
  const world = view.snapshot.world
  const [frame, setFrame] = useState(() => first('home'))
  const [paper, setPaper] = useState<Paper | null>(null)
  const [playing, setPlaying] = useState(false)
  const [still, setStill] = useState(false)
  const [error, setError] = useState('')
  const [gate] = useState(() => new PageGate())
  const history = useRef<Trail[]>([])
  const local = useRef<HTMLElement>(null)
  const landing = useRef<{ focus: string; top: number } | null>({ focus: '', top: 0 })
  const origin = useRef('')
  const report = mark.style === '迟归' ? rematch : reports.original
  const { page } = frame
  const alert = diagnostic ? '只读诊断：' + diagnostic : uncertain ? '尚未核实上笔结果，请按原号重试。' : error

  function focusAction(id: string) {
    return local.current?.closest('.lujin')?.querySelector<HTMLElement>('[data-action="' + id + '"]')
  }

  useLayoutEffect(() => {
    const scroller = local.current
    if (!scroller || paper) return
    const heading = scroller.querySelector('h1')
    if (!heading) return
    document.title = heading.textContent + ' · 芦津一夜 R2'
    if (!landing.current) return
    const { focus, top } = landing.current
    landing.current = null
    scroller.scrollTop = top
    const element = focus ? focusAction(focus) : null
    const target = element && !element.matches(':disabled') ? element : heading
    target.focus({ preventScroll: true })
    if (scroller.contains(target)) {
      const view = scroller.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      if (box.top < view.top || box.bottom > view.bottom) target.scrollIntoView({ block: 'nearest' })
    }
  })

  function leave() {
    if (paper?.kind === 'preview') desk.cancel(paper.preview)
    gate.leave()
    setPlaying(false)
    setPaper(null)
    setError('')
  }

  function go(next: Page, source: string, replace = false) {
    leave()
    if (next === page) return
    if (replace && history.current.at(-1)?.frame.page === next) history.current.pop()
    if (!replace) {
      history.current = [...history.current.slice(-39), { frame, top: local.current?.scrollTop ?? 0, focus: source }]
    }
    landing.current = { focus: '', top: 0 }
    setFrame(first(next))
  }

  function back() {
    const previous = history.current.pop()
    if (!previous) return
    leave()
    landing.current = previous
    setFrame(previous.frame)
  }

  function dismiss() {
    leave()
    landing.current = { focus: origin.current, top: local.current?.scrollTop ?? 0 }
  }

  function show(id: string, next: Paper) {
    setPlaying(false)
    setError('')
    origin.current = id
    setPaper(next)
  }

  async function submit(action: Request, seen: Approval = view, after?: () => void) {
    setError('')
    try {
      const result = await gate.submit(desk, action, seen)
      if (result === 'busy' || result === 'detached') return
      if (result === 'accepted') return after?.()
      setPlaying(false)
      const latest = desk.current()
      const reason = result === 'stale' ? '存档已变，请重读后再试。' :
        latest.mode === 'observer' ? '已失去写权，本页仅可旁观。' : latest.message || '请重读当前存档。'
      setError('落笔未生效：' + reason)
      if (!paper) local.current?.scrollTo({ top: 0 })
    } catch (error) {
      setPlaying(false)
      setError('未能核实本次落笔：' + message(error))
    }
  }

  function seek(step: number, autoplay = false, start = '') {
    if (!autoplay) setPlaying(false)
    const style = start ? '迟归' : mark.style
    const count = style === '迟归' ? rematch.events.length : reports.original.events.length
    if (step < 1 || step > count || !canWrite(reading)) return
    void submit({ kind: 'combat', mark: { style, step } }, view, () => {
      if (step === count) go(style === '迟归' ? 'win' : 'fight', 'finish', true)
      else if (start) go('play', start)
    })
  }

  useEffect(() => {
    if (!playing || page !== 'play' || paper || pending) return
    const delay = nextDelay(report, mark.step)
    if (delay === null || !canWrite(reading)) return setPlaying(false)
    // Only pace the reader. Hit order and contact values come from the 120 Hz
    // report; every displayed step is an acknowledged bookmark, even on pause.
    const handle = window.setTimeout(() => seek(mark.step + 1, true), delay)
    return () => window.clearTimeout(handle)
  }, [playing, page, mark.step, mark.style, paper, pending, mode, view.pointer])

  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])

  function act(id: string) {
    if (id.startsWith('nav-')) return go(id.slice(4) as Page, id)
    if (id.startsWith('ice-')) return setFrame({ ...frame, trace: Number(id.slice(4)) })
    if (id.startsWith('advance-')) {
      const at = fieldStops(production.at, targets.next).find(t => 'advance-' + seconds(t) === id)
      if (at) void submit({ kind: 'production', action: '推进', at })
      return
    }
    switch (id) {
      case 'back': return back()
      case 'close': case 'cancel': return dismiss()
      case 'settings': case 'receipt': case 'source': case 'report': case 'original': case 'hold':
        return show(id, { kind: id })
      case 'still': return setStill(!still)
      case 'reset': return show(id, { kind: id, seen: view })
      case 'confirm-reset':
        if (paper?.kind === 'reset') void submit({ kind: 'reset' }, paper.seen)
        return
      case 'takeover': case 'refresh': case 'retry': return void submit({ kind: id })
      case 'export': return void download(desk).catch(e => setError('导出失败：' + message(e)))
      case 'cave': case 'book': case 'mirror': case 'fight': case 'home': return go(id, id)
      case 'seed': return void submit({ kind: 'production', action: '确认播种续炉', at: ms(0n) })
      case 'cancel-400': return void submit({ kind: 'production', action: '撤续炉', at: ms(400000n) })
      case 'resume': return void submit({ kind: 'production', action: '许续炉', at: ms(BigInt(production.at.value) + 1n) })
      case 'loan': case 'return': case 'give': return void submit({ kind: 'gift', action: id })
      case 'gift': case 'carry': return setFrame({ ...frame, inheritance: id })
      case 'preview':
        try {
          const preview = desk.preview(frame.inheritance)
          if (preview) show(id, { kind: 'preview', preview, seen: view })
          else setError('当前无法预览，请重读物篇。')
        } catch (reason) { setError('未交割：' + message(reason)) }
        return
      case 'confirm':
        if (paper?.kind === 'preview') {
          void submit({ kind: 'confirm', preview: paper.preview }, paper.seen, () => {
            history.current = []
            go('book', id, true)
          })
        }
        return
      case 'late': case 'early':
        landing.current = { focus: id === 'late' ? 'battle' : 'late', top: local.current?.scrollTop ?? 0 }
        return setFrame({ ...frame, late: id === 'late' })
      case 'battle': case 'replay': return seek(1, false, id)
      case 'continue': return go('play', id)
      case 'result': return go('win', id)
      case 'next': return seek(mark.step + 1)
      case 'toggle': return setPlaying(!playing)
      case 'finish': return seek(report.events.length)
    }
  }

  return <div className={'lujin' + (still ? ' lj-still' : '')}
    data-page={page} data-phase={phase(reading, error)} data-mode={mode}
    data-pointer={view.pointer} data-branch={view.branch} data-epoch={view.epoch}
    data-version={world.version.value} data-world={world.world} data-receipts={world.receipts.length}
    data-receipt={world.receipts.at(-1)?.command.operation ?? ''}
    data-owner={nameOf(gift.owner)} data-holder={nameOf(gift.holder)} data-stones={gift.stones}
    data-at={seconds(production.at)} data-remaining={production.remaining ? seconds(production.remaining) : ''}
    data-growing={production.state.growing} data-pills={production.pills} data-grass={production.herbs}
    data-in-process={production.inProcess} data-won={!!reports.late} data-hit={mark.step} data-playing={playing}
    onClick={event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]')
      if (!button?.dataset.action || button.disabled || event.detail > 1) return
      act(button.dataset.action)
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !paper) { event.preventDefault(); back() }
      if ((event.key === 'Enter' || event.key === ' ') && event.repeat) event.preventDefault()
      const id = (event.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action
      if (id?.startsWith('ice-') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault()
        const count = iceMarks(reports.original).length
        const adjacent = 'ice-' + (frame.trace + (event.key === 'ArrowLeft' ? count - 1 : 1)) % count
        act(adjacent)
        focusAction(adjacent)?.focus()
      }
    }}>
    <Scenery frame={frame} secondLife={!!gift.settlement} inSheath={gift.holder === qing}
      current={page === 'play' ? report.events[mark.step - 1] : undefined} />
    <section className="lj-paper" aria-label="芦津一夜">
      <div className="lj-rail">
        <span>成熟版 · 芦津一夜<span>（R2 实玩世界）</span></span>
        {history.current.length > 0 && <Action name="back">‹ 返回</Action>}
      </div>
      <main className="paper-scroll" data-local-scroll="" ref={local}>
        <article key={page}>
          {alert && <p role="alert" className="lj-alert">{alert}</p>}
          {uncertain && <Action name="retry" className="lj-fold" disabled={pending}>原号重试</Action>}
          <Chapter frame={frame} reading={reading} playing={playing} seek={seek} />
          <span className="lj-reader" role="status">{pending ? '落笔中' : reading.message}</span>
        </article>
      </main>
      <footer className="lj-rail">
        {mode === 'observer' ? <Action name="takeover" disabled={pending}>旁观 · 接管</Action> :
          <span>{mode === 'readonly' ? '只读' : pending ? '落笔中' : '本页执笔'} · 第 {world.version.value} 版</span>}
        <Action name="reset" disabled={!canWrite(reading)} aria-label="隔离重置新档"><span>隔离</span>重置<span>新档</span></Action>
      </footer>
    </section>
    <Waypoints page={page} />
    {paper && <Sheet paper={paper} reading={reading} still={still} error={alert} dismiss={dismiss} />}
  </div>
}

function Reader({ desk }: { desk: Evening }) {
  const state = useSyncExternalStore(desk.subscribe, desk.current)
  const [failure, setFailure] = useState('')
  if (!state.view || !state.game) {
    return <main className="lj-failure">
      <h1>芦津一夜 · 只读诊断</h1>
      <p role="alert">{failure || state.diagnostic || state.message}。未用新档覆盖。</p>
      <button onClick={() => location.reload()}>重读</button>
      <button onClick={() => void download(desk).catch(e => setFailure('导出失败：' + message(e)))}>导出诊断包</button>
    </main>
  }
  return <EveningView key={state.view.branch} desk={desk} reading={{ ...state, game: state.game, view: state.view }} />
}

const root = createRoot(document.getElementById('root')!)
root.render(<p role="status" className="lj-failure">展开芦津卷…</p>)
void openEvening().then(desk => {
  root.render(<Reader desk={desk} />)
  // G05 retains the writer generation after a crash. Never give another tab
  // custody merely because this page became hidden.
  window.addEventListener('pagehide', event => { if (!event.persisted) desk.close() })
}).catch(reason => root.render(<main className="lj-failure">
  <h1>芦津卷未能打开</h1><p role="alert">{message(reason)}。请检查本机存储权限，未另建内存档。</p>
  <button onClick={() => location.reload()}>重读</button>
</main>))
