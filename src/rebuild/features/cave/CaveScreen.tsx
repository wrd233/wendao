import { useState } from 'react'
import { Coins, Flame, Leaf, Moon, Orbit, RefreshCw, ScrollText, Store, Waves } from 'lucide-react'
import { inspectCave } from '../../../game/cave'
import { caveOf, caveWorld } from './adapter'
import { useHome } from './useHome'
import { Board } from './Board'
import { Kiln, Market } from './Workshops'
import './cave.css'

const pages = [
  { id: 'board', title: '洞府阵盘', Icon: Waves },
  { id: 'kiln', title: '百艺丹炉', Icon: Flame },
  { id: 'market', title: '三地市坊', Icon: Store },
] as const
type Page = typeof pages[number]['id']

export function CaveScreen() {
  const { publication, pending, notice, error, run, retry } = useHome()
  const [page, setPage] = useState<Page>('board')
  if (error || !publication) return (
    <div data-g13="" className="g13-open">
      <h1>山中岁月</h1>
      {error ? <>
        <p role="alert">山居记录暂不可用，原档未替换。{error}</p>
        <button className="g13-gold" onClick={retry}>重新读取</button>
      </> : <p role="status">正在核对山居账册…</p>}
    </div>
  )
  const { mode, view } = publication
  const { snapshot } = view
  const state = caveOf(snapshot)
  const { stock } = state
  const writer = mode === 'writer'
  const props = { state, locked: pending || !writer, commit: run }
  return (
    <main data-g13="" data-world={caveWorld} data-page={page} data-mode={mode} data-pending={pending}
      data-version={snapshot.world.version.value} data-receipts={snapshot.world.receipts.length}
      data-pointer={view.pointer} data-branch={view.branch} data-epoch={view.epoch}
      data-first={inspectCave(state.board).firstPillSeconds} data-grade={state.lastBrew?.grade ?? ''}
      data-pills={stock.pills} data-stones={stock.stones} data-shipping={state.shipment?.status ?? ''}
      data-shock={Boolean(state.shock)}>
      <header className="g13-top">
        <h1><span className="g13-seal">山居</span>山中岁月</h1>
        <div className="g13-stock" aria-label="可用物资">
          <span><Leaf/>草 <b>{stock.grass}</b></span>
          <span><Moon/>识 <b>{stock.focus}</b></span>
          <span><Orbit/>丹 <b>{stock.pills}</b></span>
          <span><Coins/>石 <b>{stock.stones}</b></span>
        </div>
        <div className="g13-access">
          {writer ? <small>已存 · 卷 {snapshot.world.version.value}</small>
            : <button data-action="takeover" className="g13-gold" disabled={pending} onClick={() => run('takeover')}>接管此卷</button>}
          <button aria-label="重读山居账册" title="重读山居账册" data-action="refresh" onClick={() => run('refresh')} disabled={pending}>
            <RefreshCw size={18}/>
          </button>
        </div>
      </header>
      <nav aria-label="山居去处">
        {pages.map(({ id, title, Icon }) =>
          <button data-action={id} key={id} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
            <Icon size={19}/>{title}
          </button>)}
      </nav>
      <div className="g13-scroll" data-local-scroll="" key={page}>
        <div className="g13-layout">
          {page === 'board' ? <Board {...props} key={view.pointer + ':' + view.epoch}/>
            : page === 'kiln' ? <Kiln {...props}/> : <Market {...props}/>}
        </div>
      </div>
      <footer role="status" aria-live="polite">
        <ScrollText size={18}/>
        <span>{pending ? '正在落笔…' : notice || (!writer ? '只读观卷。接管后方可更改，原页签将失去写权。' : state.note)}</span>
      </footer>
    </main>
  )
}
