import { lazy, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { ms } from '../../game/contracts'
import { qing } from '../../game/relationships'
import { arenaStatus, openGrand, type Grand, type GrandAction } from '../app/grand'
import { nextBoundary } from '../app/clock'
import { fieldView } from '../app/clockField'
import { personalView } from '../app/personal'
import { hash } from '../storage'
import type { View } from '../runtime'
import { PageGate, canWrite, phase, purseNote, type Approval, type Reading } from './demo'
import { Action, Acts, Heading, Waypoints, first, mainRoads, places, type Frame, type Page } from './controls'
import { fieldStops, iceMarks, nameOf, nextDelay, rematch, seconds } from './evening'
import { Chapter } from './Chapters'
import { Scenery } from './Scenery'
import { Sheet, type Paper } from './Sheet'
import { Opening, downloadBytes } from './Opening'
import { Summit, destination, inscription, plainNews } from './Summit'
import { DomainPersonal } from './DomainPersonal'
import { DomainCave, DomainMarket, DomainSect, DomainTower } from './DomainActivities'
import { DomainWorld } from './DomainWorld'
import type { Desk, SceneProps, SeenWorld } from './sceneTypes'
import { BattleCurtain, FrostGate, practice, type ArenaRoutes, type Engagement } from './BattleCurtain'
import { Unfold } from './Unfold'
import '../theme/tokens.css'
import './ink.css'
import './grand.css'
import './crossroads.css'

const G20Gear = lazy(() => import('./G20Gear').then(m => ({ default: m.G20Gear })))

type Trail = { frame: Frame; focus: string; top: number }
const message = (e: unknown) => e instanceof Error ? e.message : String(e)
const download = async (desk: Desk) => downloadBytes(await desk.exportRaw(), '问鼎长生录-诊断.json')

function priorScene(branch: string, game: Grand): Page {
  const at = window.history.state
  if (at?.branch === branch && (at.scene === 'gear' || at.scene === 'market')) return at.scene
  const entry = at?.branch === branch && places(game.start === 'lujin').find(([id]) => id === at.scene)
  return entry ? entry[0] : 'home'
}

function ChapterView({ scene, reading, frame, playing, seek, arena }: {
  arena: ArenaRoutes
  scene: SceneProps; reading: Reading; frame: Frame; playing: boolean; seek: (step: number) => void
}) {
  const { game, go } = scene
  const { page } = frame
  const native = () => {
    switch (page) {
      case 'cultivation': case 'heaven': case 'rebirth': return <DomainPersonal scene={page} {...scene} />
      case 'tower': return <DomainTower {...scene} {...arena} />
      case 'gear': return <>
        <Heading mark="五十四器 · 九套名契 · 十八功法" title="物篇 · 器法" />
        <Unfold title="千器图鉴" back={() => go('book')}><G20Gear {...scene} /></Unfold>
      </>
      case 'market': return <DomainMarket {...scene} />
      case 'sect': return <DomainSect {...scene} />
      case 'cave': return <DomainCave {...scene} />
      case 'world': case 'chronicle': return <DomainWorld page={page} {...scene} />
      case 'mirror':
        if (game.start !== 'lujin') return <DomainPersonal scene="rebirth" {...scene} />
    }
    return null
  }
  if (page === 'home') return <Summit game={game} go={go} />
  const panel = native()
  if (panel) return <>
    <div data-native-scene="">{panel}</div>
    {page === 'chronicle' && <Acts>
      <Action name="receipt">查本卷账本</Action>
      <Action name="import-old" disabled={!scene.canWrite}>试迁 V20 / V21 旧卷</Action>
    </Acts>}
  </>
  if (page === 'mirror' && game.personal.self.growth.r < 5 && !game.evening.gift.settlement) {
    return <>
      <Heading mark="镜中 · 旧约" title="重返元婴" />
      <p>尚未重返元婴。候潮与封存的旧约仍可在物篇查证。</p>
      <Acts><Action name="book" primary>查物篇</Action></Acts>
    </>
  }
  // Until the player reaches the pass, keep the old fight and its
  // immediate actions ahead of the locked challenge on a small screen.
  const frost = page === 'fight' && <FrostGate game={game} canWrite={scene.canWrite} enter={arena.enter} />
  const inReach = frost && arenaStatus(game).cleared >= 49
  return <>
    {inReach && frost}
    <Chapter frame={frame} reading={reading} playing={playing} seek={seek} />
    {!inReach && frost}
    {page === 'win' && game.start === 'lujin' && <Action name="nav-field" className="lj-fold">回芦津炉田 ›</Action>}
    {page === 'book' && game.start === 'lujin' && <Action name="nav-fight" className="lj-fold">重看寒潭旧战 ›</Action>}
    {page === 'mirror' && <Action name="rebirth" className="lj-fold">查看天命与熟路 ›</Action>}
    {page === 'book' && <Action name="archive" className="lj-fold">查看历世长生录 ›</Action>}
  </>
}

function MountainView({ desk, state, game, view, restart }: {
  desk: Desk; state: SeenWorld; game: Grand; view: View; restart: (importing?: boolean) => void
}) {
  const { mode, pending, uncertain, diagnostic } = state
  const { production, combat: { mark, reports }, gift, targets } = game.evening
  const person = personalView(game)
  const field = fieldView(game)
  const g = game.personal.self.growth
  const lujin = game.start === 'lujin'
  const reading: Reading = { ...state, view, game: game.evening, purse: purseNote(person),
    absentSword: game.start === 'legacy', personalGift: !lujin }
  const writable = canWrite(state)
  const world = view.snapshot.world
  const [frame, setFrame] = useState(() => first(priorScene(view.branch, game)))
  const [paper, setPaper] = useState<Paper | null>(null)
  const [battle, setBattle] = useState<Engagement | null>(null)
  const battleOrigin = useRef('')
  const progress = arenaStatus(game)
  const [playing, setPlaying] = useState(false)
  const [still, setStill] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const [gate] = useState(() => new PageGate<GrandAction>())
  const history = useRef<Trail[]>([])
  const local = useRef<HTMLElement>(null)
  const landing = useRef<{ focus: string; top: number } | null>({ focus: '', top: 0 })
  const origin = useRef('')
  const ticket = useRef(0)
  const report = mark.style === '迟归' ? rematch : reports.original
  const { page } = frame
  const alert = diagnostic ? '只读诊断：' + diagnostic : uncertain ? '尚未核实上笔结果，请按原号重试。' : error

  function focusAction(id: string) {
    return local.current?.closest('.lujin')?.querySelector<HTMLElement>('[data-action="' + CSS.escape(id) + '"]')
  }

  useLayoutEffect(() => {
    const scroller = local.current
    if (!scroller || paper || battle) return
    const heading = scroller.querySelector('h1')
    if (!heading) return
    document.title = heading.textContent + ' · 问鼎长生录'
    if (!landing.current) return
    const { focus, top } = landing.current
    landing.current = null
    scroller.scrollTop = top
    const element = focus ? focusAction(focus) : null
    const target = element && !element.matches(':disabled') ? element : heading
    target.focus({ preventScroll: true })
    if (scroller.contains(target)) {
      const box = target.getBoundingClientRect()
      const bounds = scroller.getBoundingClientRect()
      if (box.top < bounds.top || box.bottom > bounds.bottom) target.scrollIntoView({ block: 'nearest' })
    }
  })

  useEffect(() => {
    // A page-local bookmark cannot modify the world. Never restore a pending
    // signature or a one-shot battle result from navigation history.
    window.history.replaceState({ branch: view.branch, scene: page === 'play' || page === 'win' ? 'fight' : page }, '')
  }, [page, view.branch])

  function leave() {
    if (paper?.kind === 'preview') desk.cancel(paper.preview)
    if (paper?.kind === 'rollback') desk.cancelRollback()
    ticket.current++
    gate.leave()
    setPlaying(false)
    setPaper(null)
    setError('')
    setNotice('')
    setWorking(false)
  }

  function go(next: Page, source = '', replace = false) {
    leave()
    if (next === page) {
      landing.current = { focus: source, top: 0 }
      local.current?.scrollTo({ top: 0 })
      return
    }
    if (replace && history.current.at(-1)?.frame.page === next) history.current.pop()
    if (!replace) {
      const focus = source || (document.activeElement instanceof HTMLElement ? document.activeElement.dataset.action : '')
      history.current = [...history.current.slice(-39), { frame, top: local.current?.scrollTop ?? 0, focus: focus ?? '' }]
    }
    landing.current = { focus: '', top: 0 }
    setFrame(first(next))
  }

  function back() {
    const previous = history.current.pop()
    if (!previous) return go('home', '', true)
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

  async function submit(action: GrandAction, seen: Approval = view, after?: () => void) {
    setError('')
    try {
      const result = await gate.submit(desk, action, seen)
      if (result === 'busy' || result === 'detached') return false
      if (result === 'accepted') { after?.(); return true }
      setPlaying(false)
      const latest = desk.current()
      const reason = result === 'stale' ? '存档已变，请重读后再试。' :
        latest.mode === 'observer' ? '已失去写权，本页仅可旁观。' : latest.message || '请重读当前存档。'
      setError('落笔未生效：' + reason)
    } catch (error) {
      setPlaying(false)
      setError('未能核实本次落笔：' + message(error))
    }
    if (!paper) local.current?.scrollTo({ top: 0 })
    return false
  }

  const arena: ArenaRoutes = {
    enter(purpose) {
      if (battle || paper || !writable) return
      setError('')
      try {
        const challenge = desk.challenge(purpose)
        setBattle({ mode: 'real', challenge, seen: { pointer: view.pointer, epoch: view.epoch, branch: view.branch } })
      } catch (reason) {
        setError(message(reason))
        local.current?.scrollTo({ top: 0 })
      }
    },
    onTrial(floor, form, stance) {
      if (!battle && !paper) setBattle(practice(floor, form, stance))
    },
  }

  function leaveArena(sent: boolean) {
    if (battle?.mode === 'real' && !sent) desk.cancelArena(battle.challenge)
    landing.current = { focus: battleOrigin.current, top: local.current?.scrollTop ?? 0 }
    setBattle(null)
  }

  function seek(step: number, autoplay = false, start = '') {
    if (!autoplay) setPlaying(false)
    const style = start ? '迟归' : mark.style
    const count = style === '迟归' ? rematch.events.length : reports.original.events.length
    if (step < 1 || step > count || !writable) return
    void submit({ kind: 'combat', mark: { style, step } }, view, () => {
      if (step === count) go(style === '迟归' ? 'win' : 'fight', 'finish', true)
      else if (start) go('play', start)
    })
  }

  useEffect(() => {
    if (!playing || page !== 'play' || paper || pending) return
    const delay = nextDelay(report, mark.step)
    if (delay === null || !writable) return setPlaying(false)
    const handle = window.setTimeout(() => seek(mark.step + 1, true), delay)
    return () => window.clearTimeout(handle)
  }, [playing, page, mark.step, mark.style, paper, pending, mode, view.pointer])

  useEffect(() => {
    // A foreground switch must neither stale the battle witness nor sign
    // a single command during a trial. The next real action settles elapsed
    // wall time at the same authority as every other scene.
    if (battle) return
    const update = () => {
      if (document.hidden) { setPlaying(false); return }
      const at = Date.now()
      const current = desk.current()
      if (canWrite(current) && current.game && at !== current.game.wall) {
        void desk.run({ kind: 'resume', wall: at }).catch(e => setError(message(e)))
      }
    }
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [desk, battle])

  async function original(rollback: boolean) {
    if (working || pending) return
    const ticketNumber = ++ticket.current
    setWorking(true)
    setError('')
    try {
      if (rollback) {
        const preview = await desk.previewRollback()
        if (ticketNumber !== ticket.current) return
        show(origin.current, { kind: 'rollback', seen: view, lost: preview.lost })
      } else {
        const data = await desk.original()
        const digest = await hash(data)
        if (ticketNumber !== ticket.current) return
        setNotice('原件校验通过 · ' + data.length + ' 字节 · SHA-256 ' + digest)
        downloadBytes(data, '原卷-' + digest.slice(0, 12) + '.json')
      }
    } catch (e) {
      if (ticketNumber === ticket.current) setError(message(e))
    } finally { if (ticketNumber === ticket.current) setWorking(false) }
  }

  function act(id: string) {
    if (id === 'book-gear' || id === 'book-market') return go(id === 'book-gear' ? 'gear' : 'market', id)
    if (id.startsWith('nav-') || id.startsWith('jump-') || id.startsWith('within-')) {
      const target = places(lujin).find(([key]) => id.endsWith('-' + key))
      if (target) go(target[0], id.startsWith('jump-') ? 'directory' : id)
      return
    }
    if (id.startsWith('ice-')) return setFrame({ ...frame, trace: Number(id.slice(4)) })
    if (id.startsWith('advance-')) {
      if (paper?.kind === 'settings') {
        const amount = id === 'advance-next' ? nextBoundary(game) : Number(id.slice(8)) * 1000
        if (id === 'advance-next' || [600_000, 7_200_000, 28_800_000].includes(amount)) {
          void submit({ kind: 'advance', ms: amount })
        }
      } else if (page === 'field') {
        const at = fieldStops(production.at, targets.next).find(t => 'advance-' + seconds(t) === id)
        if (at) void submit({ kind: 'production', action: '推进', at })
      }
      return
    }
    switch (id) {
      case 'back': return back()
      case 'close': case 'cancel': return dismiss()
      case 'settings': case 'receipt': case 'source': case 'report': case 'hold': case 'directory':
        return show(id, { kind: id })
      case 'original-report': return show(id, { kind: 'original' })
      case 'still': return setStill(!still)
      case 'theme': return void submit({ kind: 'theme', theme: game.theme === 'ink' ? 'paper' : 'ink' })
      case 'reset': case 'confirm-reset': return restart()
      case 'import-old': if (writable) restart(true); return
      case 'original': case 'rollback': return void original(id === 'rollback')
      case 'confirm-rollback':
        if (paper?.kind === 'rollback') void submit({ kind: 'rollback' }, paper.seen)
        return
      case 'takeover': case 'refresh': case 'retry': return void submit({ kind: id })
      case 'export': return void download(desk).catch(e => setError('导出失败：' + message(e)))
      case 'cave': case 'field': case 'book': case 'mirror': case 'fight': case 'home': case 'tower': case 'world': case 'rebirth':
        return go(id, id)
      case 'summit': return go('home', id)
      case 'archive': return go('chronicle', id)
      case 'hall': return go('sect', id)
      case 'seed': return void submit({ kind: 'production', action: '确认播种续炉', at: ms(0n) })
      case 'cancel-400': return void submit({ kind: 'production', action: '撤续炉', at: ms(400000n) })
      case 'resume': return void submit({ kind: 'production', action: '许续炉', at: ms(BigInt(production.at.value) + 1n) })
      case 'loan': case 'return': case 'give': return void submit({ kind: 'gift', action: id })
      case 'gift': case 'carry': return setFrame({ ...frame, inheritance: id })
      case 'preview': case 'gift-now':
        try {
          const preview = desk.preview(id === 'gift-now' ? 'give' : frame.inheritance)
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

  return <>
    <div className={'lujin' + (still ? ' lj-still' : '')} inert={!!battle}
    data-cleared={progress.cleared} data-merit={progress.merit} data-arena-id={progress.last?.id ?? ''}
    data-arena-status={progress.last?.status ?? ''}
    onClickCapture={event => {
      const source = (event.target as Element).closest<HTMLButtonElement>('button[data-action]')
      if (source) battleOrigin.current = source.dataset.action ?? ''
    }}
    data-page={page} data-scene={page} data-start={game.start} data-theme={game.theme} data-busy={pending || working}
    data-phase={phase(reading, error)} data-mode={mode} data-pointer={view.pointer} data-branch={view.branch} data-epoch={view.epoch}
    data-version={world.version.value} data-world={world.world} data-receipts={world.receipts.length}
    data-owner={game.migration ? '' : nameOf(gift.owner)} data-holder={game.migration ? '' : nameOf(gift.holder)}
    data-stones={person.stones} data-qi={person.qi} data-mind={person.mind} data-realm={g.r} data-life={person.life}
    data-at={seconds(production.at)} data-time={game.time} data-remaining={field.remainingMs === null ? '' : field.remainingMs / 1000}
    data-growing={field.growing} data-pills={field.pills} data-grass={field.herbs}
    data-in-process={field.inProcess} data-won={!!reports.late} data-hit={mark.step} data-playing={playing}
    onClick={event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]')
      if (!button?.dataset.action || button.disabled || event.detail > 1 || button.closest('[data-native-scene]')) return
      act(button.dataset.action)
    }}
    onKeyDown={event => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && !paper && !event.repeat &&
        !(event.target as Element).closest('input,select,textarea,[contenteditable=true]')) {
        const road = mainRoads[Number(event.code.replace(/^Digit/, '')) - 1]
        if (road) { event.preventDefault(); return go(road, 'nav-' + road) }
      }
      if (event.key === 'Escape' && !paper && !event.defaultPrevented) { event.preventDefault(); back() }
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
    <Scenery frame={frame} secondLife={person.life > 1} inSheath={gift.holder === qing}
      identity={'沈砚 · ' + person.realm} life={inscription(game)} rank={g.r} holes={g.opened.length}
      tower={progress.cleared} destination={destination(game)}
      legacy={!!game.migration} upper={g.r === 11} current={page === 'play' ? report.events[mark.step - 1] : undefined} />
    <section className="lj-paper" aria-label="问鼎长生录">
      <div className="lj-rail">
        <span>{page === 'home' ? '仙山' : person.realm} · {game.migration ? '旧卷' : lujin ? '芦津初夜' : '山中岁月'}</span>
        {(history.current.length > 0 || page !== 'home') && <Action name="back">‹ 返回</Action>}
      </div>
      <main className="paper-scroll" data-local-scroll="" ref={local}>
        <article key={page}>
          {alert && <p role="alert" className="lj-alert">{plainNews(alert)}</p>}
          {uncertain && <Action name="retry" className="lj-fold" disabled={pending}>原号重试</Action>}
          {game.summary && game.latest === game.summary && (page === 'home' || game.summary.startsWith('归山简报')) &&
          <p className="r10-return" data-value="homecoming" role="status">
            {plainNews(game.summary)}
          </p>}
          <Waypoints page={page} lujin={lujin} area="chapter" />
          <ChapterView arena={arena} scene={{ game, run: submit, canWrite: writable, go }} reading={reading} frame={frame} playing={playing} seek={seek} />
          <span className="lj-reader" role="status">{pending ? '落笔中' : state.message && plainNews(state.message)}</span>
        </article>
      </main>
      <footer className="lj-rail">
        {mode === 'observer' ? <Action name="takeover" disabled={pending}>旁观 · 接管</Action> :
          <span>{mode === 'readonly' ? '只读' : pending ? '落笔中' : '本页执笔'} · 第 {world.version.value} 版</span>}
        <Action name="seal" className="r10-stamp" onClick={() => show('seal', { kind: 'settings' })}>存档</Action>
      </footer>
    </section>
    <Waypoints page={page} lujin={lujin} area="main" />
    {paper && <Sheet paper={paper} reading={reading} grand={game} still={still} error={alert}
      dismiss={dismiss} notice={notice} working={working} />}
    </div>
    {battle && <BattleCurtain game={game} battle={battle} still={still} error={alert} leave={leaveArena}
      settle={(challenge, packet, seen) => submit({ kind: 'arena', challenge, packet }, seen)} />}
  </>
}

function Reader({ desk }: { desk: Desk }) {
  const state = useSyncExternalStore(desk.subscribe, desk.current)
  const [failure, setFailure] = useState('')
  const [renew, setRenew] = useState<{ branch: string; importing: boolean } | null>(null)
  const { view, game } = state
  if (state.diagnostic && state.diagnostic !== 'not-found' && (!view || !game)) {
    return <main className="lj-failure">
      <h1>问鼎长生录 · 只读诊断</h1>
      <p role="alert">{failure || state.diagnostic || state.message}。未用新档覆盖。</p>
      <button onClick={() => location.reload()}>重读</button>
      <button onClick={() => void download(desk).catch(e => setFailure('导出失败：' + message(e)))}>导出诊断包</button>
    </main>
  }
  if (!view || !game || renew?.branch === view.branch) return <Opening key={view?.branch} desk={desk} state={state}
    importing={renew?.importing} back={view && game ? () => setRenew(null) : undefined} />
  return <MountainView key={view.branch} desk={desk} state={state} game={game} view={view}
    restart={(importing = false) => setRenew({ branch: view.branch, importing })} />
}

const root = createRoot(document.getElementById('root')!)
const lifetime = new AbortController()
import.meta.hot?.dispose(() => {
  lifetime.abort()
  root.unmount()
})
root.render(<p role="status" className="lj-failure">正展山河卷…</p>)
void openGrand().then(desk => {
  if (lifetime.signal.aborted) return desk.close()
  lifetime.signal.addEventListener('abort', () => desk.close(), { once: true })
  root.render(<Reader desk={desk} />)
  window.addEventListener('pagehide', event => { if (!event.persisted) lifetime.abort() }, { signal: lifetime.signal })
}).catch(reason => !lifetime.signal.aborted && root.render(<main className="lj-failure">
  <h1>山河卷未能打开</h1><p role="alert">{message(reason)}。请检查本机存储权限，未另建内存档。</p>
  <button onClick={() => location.reload()}>重读</button>
</main>))
