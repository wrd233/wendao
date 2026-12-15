import { useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, CircleDot, Gem, Leaf, MoonStar, Wind } from 'lucide-react'
import { growthView } from '../../../game/cultivation'
import { journeyOf } from './adapter'
import { Button, duration, number } from './controls'
import { openedCount, phaseOf, realm, type Ward } from './journey'
import { Mountain } from './Mountain'
import { Breath, Crossing, FatePanel, Mirror, Points, RoadPanel, Storm } from './Panels'
import { Adjust, History, Turning } from './Sheets'
import { useCultivation } from './useCultivation'
import './cultivation.css'

type Bridge = ReturnType<typeof useCultivation>
type Current = NonNullable<Bridge['current']>
type Page = 'turning' | 'adjust' | 'history'
const titles = {
  breath: '吐纳', points: '小周天', storm: '初渡九雷', mirror: '问心镜关',
  aspect: '凝丹', rebirth: '入镜', fate: '择命', route: '熟路', restored: '复境',
}

function Scene({ binding: { view, mode }, bridge }: { binding: Current; bridge: Bridge }) {
  const { pending, notice } = bridge
  const { snapshot } = view
  const { world } = snapshot
  const { self, note, miss } = journeyOf(snapshot)
  const { growth, gates, fate, road } = self
  const [sheet, setSheet] = useState<{ kind: Page; seen: typeof view } | null>(null)
  const [ward, setWard] = useState<Ward>('self')
  const [aspectAt, setAspect] = useState<string | null>(null)
  const details = useRef<HTMLDivElement>(null)
  const priorPhase = useRef('')
  const current = phaseOf(self)
  const phase = current === 'mirror' && aspectAt === view.pointer ? 'aspect' : current
  const holes = openedCount(growth)
  const stones = growthView(growth).stoneCount
  const draws = world.cursor.random.streams.reduce((sum, stream) => sum + BigInt(stream.triggered.value), 0n)
  const status = pending ? 'pending' : mode === 'writer' ? 'ready' : mode === 'observer' ? 'observer' : 'blocked'
  const activeSheet = sheet?.seen.pointer === view.pointer ? sheet : null
  const open = (kind: Page) => setSheet({ kind, seen: view })
  const close = () => { if (!pending) setSheet(null) }

  useLayoutEffect(() => {
    if (details.current && priorPhase.current && priorPhase.current !== phase) {
      details.current.scrollTop = 0
      details.current.focus({ preventScroll: true })
    }
    priorPhase.current = phase
  }, [phase])

  const send = (action: string) => {
    if (mode !== 'writer' || pending) return
    void bridge.commit(action, activeSheet?.seen ?? view).then(() => setSheet(null))
  }
  const shared = { self, send, close, busy: pending }
  return <main data-g11="" data-status={status} data-mode={mode} data-phase={phase}
    data-rank={growth.r} data-stage={growth.s} data-qi={growth.qi} data-mind={growth.mind} data-stone={stones}
    data-opened={holes} data-aspect={gates.aspect ?? ''} data-life={self.life} data-fruit={self.fruit}
    data-seats={fate?.seats.map(s => s.fate).join('，') ?? ''} data-chosen={fate?.chosen ?? ''} data-road={road?.status ?? ''}
    data-version={world.version.value} data-claims={Object.keys(snapshot.claims).length} data-draws={draws.toString()}
    data-epoch={view.epoch} data-pointer={view.pointer} data-branch={view.branch} data-checksum={view.checksum}
    data-irreversible={view.irreversible ?? ''} data-elapsed={growth.elapsedMs} data-road-ms={road?.elapsedMs ?? 0}
    data-recovered-ms={road?.recoveredAtMs ?? ''} data-rerolls={fate?.rerolls ?? 0}>
    <header className="g11-top">
      <div className="g11-brand"><span aria-hidden="true">问道</span><b>一息一世</b><small>独立试玩</small></div>
      <Button action="history" disabled={pending} onClick={() => open('history')}><BookOpen size={18}/>行迹</Button>
    </header>
    <div className="g11-world">
      <section className="g11-scene" aria-label="山居修行">
        <Mountain rank={growth.r} holes={holes} thunder={phase === 'storm'} returner={self.life > 1}/>
        <div className="g11-caption">
          <span>{self.life === 1 ? '初入仙途' : '再入红尘'}　/　沈砚 · 第{self.life === 1 ? '一' : '二'}世</span>
          <h1>{realm(growth)}</h1>
        </div>
      </section>
      <section className="g11-page" aria-label="此身">
        <dl className="g11-stat">
          <div><dt><Wind/>灵气</dt><dd>{number(growth.qi)}</dd></div>
          <div><dt><MoonStar/>神识</dt><dd>{number(growth.mind)}</dd></div>
          <div><dt><Gem/>灵石</dt><dd>{number(stones)}</dd></div>
          <div><dt><Leaf/>道果</dt><dd>{number(self.fruit)}</dd></div>
        </dl>
        {mode !== 'writer' && <div className="g11-observer">
          <span>{mode === 'observer' ? '已恢复上次落笔，当前只读。' : '存档已转为只读。'}</span>
          <Button action="refresh" disabled={pending} onClick={bridge.refresh}>重读</Button>
          {mode === 'observer' && <Button action="takeover" main disabled={pending} onClick={bridge.takeOver}>接管</Button>}
        </div>}
        {notice && <p role="alert" className="g11-message">{notice}</p>}
        <div ref={details} data-local-scroll="" className="g11-content" tabIndex={-1}
          aria-label={titles[phase]} aria-busy={pending}>
          <div className="g11-content-inner">
            <div className="g11-eyebrow"><span>{titles[phase]}</span><i/>{gates.aspect && <span>{gates.aspect}相</span>}</div>
            {miss && phase !== 'aspect' && <p className="g11-miss" role="status" data-miss="">上回失在：{note}</p>}
            <fieldset disabled={pending || mode !== 'writer'} className="g11-task">
              {phase === 'breath' && <Breath {...shared}/>}
              {phase === 'points' && <Points {...shared}/>}
              {phase === 'storm' && <Storm {...shared} ward={ward} changeWard={setWard}/>}
              {(phase === 'mirror' || phase === 'aspect') && <Mirror {...shared}
                picking={phase === 'aspect'} pick={value => setAspect(value ? view.pointer : null)}/>}
              {phase === 'rebirth' && <Crossing growth={growth} open={() => open('turning')}/>}
              {phase === 'fate' && <FatePanel {...shared} adjust={() => open('adjust')}/>}
              {(phase === 'route' || phase === 'restored') && <RoadPanel {...shared} history={() => open('history')}/>}
            </fieldset>
            {!miss && phase !== 'aspect' && <p className="g11-note" role="status">{note}</p>}
          </div>
        </div>
        <footer className="g11-state">
          <span><CircleDot size={14}/>{pending ? '落笔中…' : mode === 'writer' ? '已落笔' : '只读'}</span>
          <span>{road ? '新身 ' : '修行 '}{duration(road?.elapsedMs ?? growth.elapsedMs)}</span>
        </footer>
      </section>
    </div>
    {activeSheet?.kind === 'turning' && <Turning {...shared}/>}
    {activeSheet?.kind === 'adjust' && <Adjust {...shared}/>}
    {activeSheet?.kind === 'history' && <History {...shared} view={view}/>}
  </main>
}

/** Self-contained demo. No router, store, browser profile or legacy save required. */
export function CultivationFeature() {
  const bridge = useCultivation()
  if (bridge.failure || !bridge.current) return <main data-g11="" data-status={bridge.failure ? 'error' : 'loading'}>
    <section className="g11-opening" role="status">
      {bridge.failure ? <>
        <h1>未能展开此卷</h1>
        <p>原档不会被覆盖。请检查浏览器是否允许本地存储，再重试。</p>
        <small>{bridge.failure}</small><Button action="retry" onClick={bridge.retry}>重新读卷</Button>
      </> : <p>山中起雾，正在展卷…</p>}
    </section>
  </main>
  return <Scene binding={bridge.current} bridge={bridge}/>
}
