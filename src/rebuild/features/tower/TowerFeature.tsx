import { useEffect, useRef, useState } from 'react'
import { BATTLE_MOVES, inspectStock, towerFloor } from '../../../game/tower'
import { gearView, REPRESENTATIVES } from '../../../game/treasures'
import type { Session, View } from '../../runtime'
import { openTower, recoverTower, submitTower } from './archive'
import { Details } from './Details'
import { tabs, type Tab, type TowerIntent } from './journey'
import { Landscape } from './Landscape'
import {
  ExplorePanel, FrontierPanel, KitPanel, RoutePanel, type Choice, type PanelProps, type Sheet,
} from './Panels'
import './tower.css'

const panelByTab = { kit: KitPanel, frontier: FrontierPanel, route: RoutePanel, explore: ExplorePanel }
const icon = {
  kit: 'M3 18 16 5 21 3 19 8 6 21M4 13l7 7M2 22l4-4',
  frontier: 'M12 2v3M3 10q6 0 9-5 3 5 9 5H3ZM6 11v4m12-4v4M2 16q6 0 10-4 4 4 10 4H2ZM6 16v5m12-5v5M3 21h18',
  route: 'M2 19Q5 3 12 13T22 5M4 8a2 2 0 1 1 0-4 2 2 0 1 1 0 4M16 20h6M13 4h5',
  explore: 'M12 19C1 9 12 2 12 2S23 9 12 19ZM12 19Q2 18 2 8q4 0 6 2M12 19q10-1 10-11-4 0-6 2M5 21h14',
}

function publication(session: Session) {
  const view = session.query()
  if (!view) throw new Error(session.diagnostic ?? '未读到完整存档')
  const state = recoverTower(view.snapshot)
  return { session, view, state, readonly: session.mode !== 'writer', stock: inspectStock(state.gear.book) }
}

type Published = ReturnType<typeof publication>
function selected({ state }: Published) {
  const { form, style } = gearView(state.gear)
  return { form, style }
}

function pageHeading(tab: Tab, saved: Published, choice: Choice) {
  const { frontier, suppression, exploration } = saved.state
  const floor = towerFloor(Math.min(frontier.cleared + 1, 50))
  const { shore } = exploration
  const item = REPRESENTATIVES.find(piece => piece.form === choice.form)!
  const held = Object.values(suppression.sites).filter(s => s.allocation && !s.blocked)
  return {
    kit: [item.label, BATTLE_MOVES[choice.form][choice.style].name, '五形 · 十式'],
    frontier: [floor.region, frontier.cleared + ' 层', '当世已过'],
    route: ['镇妖采力', held.reduce((sum, site) => sum + site.allocation, 0) + ' 份', '每时至多十二'],
    explore: [shore.season, shore.phase === 'stems' ? '余茎' : '岸莲', '寒潭 · 浅岸'],
  }[tab]
}

function message(reason: string) {
  if (['lost-writer', 'not-writer', 'readonly'].includes(reason)) return '另一页已接管，本页未落笔。'
  if (['head-moved', 'stale', 'branch-changed', 'source-changed'].includes(reason)) return '卷中已有新事，请重读再定。'
  return '此次未落笔：' + reason
}

export function TowerFeature() {
  const [saved, publish] = useState<Published | null>(null)
  const [problem, setProblem] = useState('')
  const [tab, switchTab] = useState<Tab>('kit')
  const [choice, select] = useState<Choice>({ form: '御剑', style: '甲' })
  const [pills, choosePills] = useState<string[]>([])
  const [sheet, reveal] = useState<{ sheet: Sheet; opener: HTMLButtonElement } | null>(null)
  const [busy, working] = useState(false)
  const pending = useRef(false)
  const connected = useRef<Session | null>(null)
  useEffect(() => {
    let closed = false
    // Deferring one microtask avoids a second seed writer on StrictMode's
    // synchronous mount/cleanup cycle. A real remount still needs takeover.
    void Promise.resolve().then(async () => {
      if (closed) return
      const owner = await openTower()
      if (closed) { owner.close(); return }
      connected.current = owner
      const data = publication(owner)
      publish(data)
      switchTab(data.state.tab)
      select(selected(data))
    }).catch(error => { if (!closed) setProblem(String(error)) })
    return () => {
      closed = true
      connected.current?.close()
      connected.current = null
    }
  }, [])

  if (!saved) return <div className="tw-root tw-start" data-tower="" data-ready="false" role="status">
    <h1>问鼎长生录</h1><p>{problem ? '塔卷无法核验，未另起新档。' + problem : '正在核对塔卷与行囊。'}</p>
  </div>

  const { state, session, view, stock, readonly } = saved
  async function transact(observed: View, intent?: TowerIntent) {
    if (pending.current || session !== connected.current || (intent && readonly)) return
    pending.current = true
    working(true)
    setProblem('')
    try {
      let refusal = ''
      if (intent) {
        const result = await submitTower(session, observed, intent)
        if (result.kind === 'rejected') refusal = message(result.reason ?? '请核实当前条件')
      } else {
        await session.takeOver()
        if (session.mode !== 'writer') refusal = '接管未完成，本页仍只读。'
      }
      if (session !== connected.current) return
      const fresh = publication(session)
      publish(fresh)
      setProblem(refusal)
      if (fresh.readonly || !intent || intent[0] === 'equip') select(selected(fresh))
      if (fresh.readonly || !intent || (intent[0] === 'enter' && !refusal)) choosePills([])
    } catch (error) {
      if (session !== connected.current) return
      setProblem('未能确认落笔，请重开核验。' + String(error))
      if (!session.query()) publish(null)
      else publish(publication(session))
    } finally {
      pending.current = false
      if (session === connected.current) working(false)
    }
  }

  const { frontier: f, exploration: { stele, shore } } = state
  const { form, style, box } = gearView(state.gear)
  const [where, title, caption] = pageHeading(tab, saved, choice)
  const Panel = panelByTab[tab]
  const props: PanelProps = { state, stock, blocked: busy || readonly, choice, select, pills,
    send: op => { void transact(view, op) }, show: (sheet, opener) => reveal({ sheet, opener }) }
  const scales = stock.routes.旧鳞 ?? 0
  const marrow = stock.routes.寒髓 ?? 0
  return <div className="tw-root" data-tower="" data-ready="true" data-version={view.snapshot.world.version.value}
    data-readonly={readonly} data-busy={busy} data-tab={tab} data-form={form} data-style={style} data-box={box}
    data-choice={choice.form} data-pose={choice.style} data-cleared={f.cleared} data-status={f.status}
    data-credit={f.creditSeconds} data-scales={scales} data-marrow={marrow} data-lotus={stock.shore.寒莲 ?? 0}
    data-stack-scales={scales + (stock.prizes.旧鳞 ?? 0)} data-stack-marrow={marrow + (stock.prizes.寒髓 ?? 0)}
    data-observations={stele.observations} data-learned={stele.learned} data-shore={shore.phase}
    data-peak={shore.previous} data-life={shore.current}>
    <header className="tw-top">
      <div className="tw-brand"><b aria-hidden="true">塔</b><h1>问鼎长生录</h1><small>首座塔域 · 试行卷</small></div>
      {readonly ? <button className="tw-take" data-action="takeover" disabled={busy}
        onClick={() => void transact(view)}>只读 · 接管</button>
        : <small className="tw-seal" role="status">{busy ? '落笔中…' : '已存于此端'}</small>}
    </header>
    <nav aria-label="塔中三路与兵匣">{(Object.keys(tabs) as Tab[]).map(key =>
      <button key={key} data-action={'tab-' + key} aria-current={tab === key ? 'page' : undefined}
        onClick={() => { switchTab(key); setProblem('') }}>
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d={icon[key]} /></svg>
        {tabs[key]}</button>)}</nav>
    <main>
      <section className="tw-scene" aria-label="塔卷近景">
        <Landscape tab={tab} cleared={f.cleared} form={choice.form} cut={shore.phase === 'stems'} />
        <div className="tw-calligraphy">
          <small>{where}</small><strong>{title}</strong><span>{caption}</span>
        </div>
      </section>
      <section className="tw-folio" aria-label={tabs[tab]} data-local-scroll="" key={tab}>
        <Panel {...props} />
      </section>
    </main>
    <footer aria-live="polite">
      {problem ? <span role="alert">{problem}</span> : <>
        <span>在身 · {form} {style}式 {BATTLE_MOVES[form][style].name}</span>
        <span>{readonly ? '旁观中 · 接管后可落笔' : '测试卷 · 不随实时时钟推进'}</span>
      </>}
    </footer>
    {sheet && <Details {...props} {...sheet} close={() => reveal(null)} choosePills={choosePills} />}
  </div>
}
