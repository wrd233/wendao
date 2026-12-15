import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BookOpen, Compass, FileClock, MapPin, ShieldCheck } from 'lucide-react'
import type { Session } from '../../runtime'
import { Chronicle } from './Chronicle'
import { Expedition } from './Expedition'
import { openTravel, readTravel, submitTravel, type Intent } from './travel'
import './world.css'

// Do not load the read-only classic decoder on a map-only visit.
const Migration = lazy(async () => ({ default: (await import('./Migration')).Migration }))

const volumes = [
  { id: 'map', label: '九州行军', icon: Compass },
  { id: 'book', label: '长生录', icon: BookOpen },
  { id: 'migration', label: '旧档试迁', icon: FileClock },
] as const
type Volume = typeof volumes[number]['id']
type WorldProps = { initialVolume?: Volume; onVolume?: (next: Volume) => void }

function publication(session: Session) {
  const view = session.query()
  if (!view) throw Error(session.diagnostic ?? '此处无可核验的旧卷。')
  return { view, state: readTravel(view.snapshot), observer: session.mode !== 'writer' }
}

function refusal(message: string) {
  if (['lost-writer', 'not-writer', 'readonly'].includes(message)) return '写权已转到另一页，此次未落笔。'
  if (['head-moved', 'stale', 'source-changed', 'branch-changed'].includes(message)) return '所见旧卷已变化，请重读后再试。'
  return '未落笔 · ' + message
}

export function WorldFeature({ initialVolume = 'map', onVolume }: WorldProps) {
  const [volume, select] = useState<Volume>(initialVolume)
  const [saved, setSaved] = useState<ReturnType<typeof publication> | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const pending = useRef(false)
  const connection = useRef<Session | null>(null)
  useEffect(() => {
    let alive = true
    void Promise.resolve().then(async () => {
      if (!alive) return
      const owner = await openTravel()
      if (!alive) { owner.close(); return }
      connection.current = owner
      setSaved(publication(owner))
    }).catch(e => { if (alive) setProblem(String(e)) })
    return () => {
      alive = false
      connection.current?.close()
      connection.current = null
    }
  }, [])

  // A damaged travel ledger must never be replaced with a fresh one. The
  // independent migration reader remains available for read-only diagnosis.
  async function write(intent?: Intent) {
    const session = connection.current
    if (pending.current || !session || !saved || (intent && saved.observer)) return
    pending.current = true
    setBusy(true); setProblem('')
    try {
      if (intent) {
        const result = await submitTravel(session, saved.view, intent)
        if (result.kind === 'rejected') {
          await session.refresh()
          setProblem(refusal(result.reason ?? '待核对'))
        }
      } else await session.takeOver()
      if (connection.current === session) setSaved(publication(session))
    } catch (e) {
      if (connection.current !== session) return
      setProblem(refusal(e instanceof Error ? e.message : String(e)))
      if (session.query()) setSaved(publication(session))
      else setSaved(null)
    } finally {
      pending.current = false
      if (connection.current === session) setBusy(false)
    }
  }

  const trial = volume === 'migration'
  const locked = busy || importing
  const state = saved?.state
  const location = state?.trip ? state.at ? '候船 · ' + state.at : '行往 · ' + state.trip.to : state?.at ?? '未读'
  const props = saved && { state: saved.state, locked: locked || saved.observer, send: (i: Intent) => void write(i) }
  return <div className="wd-root" data-world="" data-ready={!!saved} data-busy={locked} data-volume={volume}
    data-writer={saved ? !saved.observer : false} data-version={saved?.view.snapshot.world.version.value}
    data-pointer={saved?.view.pointer}>
    <header className="wd-top">
      <div className="wd-logo"><b aria-hidden="true">山河</b><h1>九州行记</h1></div>
      <span data-value="location"><MapPin size={15}/>{location}</span>
      {trial ? <small><ShieldCheck size={16}/>独立试迁</small> : saved?.observer
        ? <button data-action="take" aria-disabled={busy} onClick={() => void write()}>接管行卷</button>
        : <small role="status">{busy ? '落笔中…' : saved ? '已存 · 卷 ' + saved.view.snapshot.world.version.value : '核验中'}</small>}
    </header>
    <nav className="wd-tabs" aria-label="行记三卷">
      {volumes.map(({ id, label, icon: Icon }) => <button key={id} data-action={'tab-' + id}
        aria-current={volume === id ? 'page' : undefined}
        aria-disabled={locked} onClick={() => {
          if (locked || volume === id) return
          select(id)
          if (saved) setProblem('')
          onVolume?.(id)
        }}><Icon size={17}/>{label}</button>)}
    </nav>
    <main className="wd-content" key={volume}>
      {trial ? <Suspense fallback={<p role="status" className="wd-problem">翻开试迁卷……</p>}>
        <Migration onBusy={setImporting}/>
      </Suspense> : !props ? <p role="status" className="wd-problem">
        {problem ? '行卷无法核验，未另建新档。' + problem : '正在重读本地行卷……'}
      </p> : volume === 'map' ? <Expedition {...props}/> : <Chronicle {...props}/>}
    </main>
    <footer className="wd-foot" aria-live="polite">
      {!trial && problem ? <span role="alert" className="wd-warning">{problem}</span>
        : trial ? '隔离试迁 · 原件只在此端，不覆盖经典版'
        : saved?.observer ? '行卷旁观中 · 仅在需要落笔时接管'
        : volume === 'book' ? '景和旧卷 · 当时未闻，便不写入当年所知'
        : '山河试卷 · 一身一处，时辰随行动推进'}
    </footer>
  </div>
}
