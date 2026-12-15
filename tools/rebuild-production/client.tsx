import { createRoot } from 'react-dom/client'
import { useMemo, useRef, useState } from 'react'
import { ms, type Command } from '../../src/game/contracts'
import {
  initial, order, production, productionWorld, readProduction, type Intent,
} from '../../src/game/production'
import { create, open, type Session, type View } from '../../src/rebuild/runtime'
import { Furnace } from './furnace'
import './style.css'

declare const __G07_ONLY__: boolean
const root = createRoot(document.getElementById('root')!)

function seconds(value: string) {
  const whole = BigInt(value) / 1000n
  const fraction = String(BigInt(value) % 1000n).padStart(3, '0').replace(/0+$/, '')
  return String(whole) + (fraction ? '.' + fraction : '')
}

function floorSeconds(value: string) { return BigInt(value) / 1000n }

function readTarget(input: string) {
  if (!/^\d{1,12}(?:\.\d{1,3})?$/.test(input)) throw Error('请填入非负秒数，最多三位小数。')
  const [s, fraction = ''] = input.split('.')
  return ms(BigInt(s) * 1000n + BigInt(fraction.padEnd(3, '0')))
}

async function connect() {
  const existing = await open(productionWorld, production)
  if (existing.diagnostic !== 'not-found') return existing
  existing.close()
  try { return await create(initial(), production) }
  catch (e) {
    if (e instanceof Error && e.message === 'already-exists') return open(productionWorld, production)
    throw e
  }
}

function Workspace({ session, first }: { session: Session; first: View }) {
  const [view, update] = useState(first)
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState(String(floorSeconds(first.snapshot.world.cursor.completed?.at.value ?? '0') + 200n))
  const [message, setMessage] = useState(first.snapshot.world.receipts.length ? '已从本地档案重读' : '未落笔，不开工')
  const [status, setStatus] = useState('open')
  const latch = useRef(false)
  const ledger = useRef<HTMLDialogElement>(null)
  const { snapshot } = view
  const { world } = snapshot
  const data = useMemo(() => readProduction(snapshot), [snapshot])
  const { herbs, pills, inProcess, remaining, at, state } = data
  const writer = session.mode === 'writer'
  const settled = state.growing
  const interim = !!remaining
  const pct = Number(remaining?.value ?? 0) / 1800
  const stage = !settled ? '药坡待种' : interim ? '炉中温养' : !state.automatic ? '续令已撤'
    : Number(pills) > 0 && herbs === '0' ? '聚气丹已入库' : '待草入炉'
  const detail = !settled ? '两株开一炉，温养一百八十秒。'
    : interim ? '余 ' + seconds(remaining.value) + ' 秒 · 两株已封入炉中'
    : state.automatic ? '再收 ' + String(2n - BigInt(herbs)) + ' 株即可续炉' : '药田继续采收，未开炉次暂停'
  const last = world.receipts.at(-1)
  const submit = async (command: Command) => {
    const result = await session.submit(command, snapshot.sources, view.branch)
    setStatus(result.kind)
    if (result.kind === 'rejected') throw Error(result.reason ?? '请求未被接受')
    setMessage(result.kind === 'replay' ? '已查到原回执，不重复结算' : '变更已落档')
  }

  async function run(action: Intent | '接管' | '重试' | '重读') {
    if (latch.current) return
    latch.current = true
    setBusy(true)
    try {
      if (action === '接管') {
        await session.takeOver()
        setMessage(session.mode === 'writer' ? '已接管本地档案' : '接管未成功，请先重读')
      } else if (action === '重读') {
        await session.refresh()
        setMessage('已重读本地档案')
      } else if (action === '重试' && last) {
        await submit(last.command)
      } else if (action !== '重试') {
        const end = action === '确认播种续炉' ? ms(0n) : readTarget(target)
        if (settled && BigInt(end.value) <= BigInt(at.value)) throw Error('目标须晚于已经结算的时刻。')
        await submit(order(snapshot, action, end))
        if (action !== '确认播种续炉') setTarget(String(floorSeconds(end.value) + 200n))
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '未能确认，请先重读')
    } finally {
      const latest = session.query()
      if (latest) update(latest)
      setBusy(false)
      latch.current = false
    }
  }

  const readonly = !writer || busy
  return <main data-testid="world" data-ready={!busy} data-mode={session.mode} data-status={status}
    data-time-ms={at.value} data-herbs={herbs} data-in-process={inProcess} data-pills={pills}
    data-remaining-ms={remaining?.value ?? ''} data-version={world.version.value}
    data-receipts={world.receipts.length} data-branch={view.branch} data-pointer={view.pointer}
    data-checksum={view.checksum}>
    <header><span className="seal">丹</span><strong>山居手记</strong><span className="divider">/</span>
      <span>洞府丹台</span><button className="ledger" onClick={() => ledger.current?.showModal()}>查阅炉账</button></header>
    <div className="landscape">
      <section className="scene" aria-label="炉台">
        <h1>第一炉聚气丹</h1>
        <p className="contract">药坡一畦　·　两股水　·　一座炉</p>
        <Furnace burning={interim} complete={pills !== '0'} />
        <div className="scene-note">{settled ? state.automatic ? '自收 · 续炉' : '自收 · 停炉' : '未立约'}</div>
      </section>
      <section className="paper">
        <div className="timestamp"><span>山居历时</span><strong>{seconds(at.value)} <small>秒</small></strong></div>
        <div className="status" aria-live="polite"><h2>{stage}</h2><p>{detail}</p></div>
        <div className="meter"><i style={{ width: (interim ? Math.max(0, 100 - pct) : 0) + '%' }} /></div>
        <dl>{[['青灵草', herbs, '株'], ['炉内在制', inProcess, '株'], ['聚气丹', pills, '枚']].map(([key, n, unit]) =>
          <div key={key}><dt>{key}</dt><dd>{n}<span>{unit}</span></dd></div>)}</dl>
        <div className="action">
          {!writer ? <>
            <p>当前只读。接管后，其他页签不能再写入。</p>
            <button className="primary" data-testid="takeover" disabled={busy || !!session.diagnostic}
              onClick={() => void run('接管')}>接管并继续</button>
          </> : !settled ? <>
            <p>每 200 秒收一株青灵草。凑齐两株即开炉，成丹归你。此处由你指定推进时刻。</p>
            <button className="primary" data-testid="start" disabled={readonly}
              onClick={() => void run('确认播种续炉')}>确认播种续炉</button>
          </> : <>
            <label htmlFor="target">推进至 <span>自播种起，输入目标秒数</span></label>
            <form onSubmit={e => { e.preventDefault(); void run('推进') }}>
              <input id="target" data-testid="target" inputMode="decimal" value={target}
                onChange={e => setTarget(e.target.value)} disabled={readonly} />
              <button className="primary" data-testid="advance" disabled={readonly}>推进至此</button>
            </form>
            <button className="secondary" data-testid="revoke" disabled={readonly}
              onClick={() => void run(state.automatic ? '撤续炉' : '许续炉')}>
              {state.automatic ? '到该时刻撤续炉' : '到该时刻许续炉'}</button>
          </>}
        </div>
        <footer><span role="status">{message}</span><span>卷 {world.version.value}</span></footer>
      </section>
    </div>
    <dialog ref={ledger} aria-labelledby="ledger">
      <div className="heading"><h2 id="ledger">炉账</h2>
        <button autoFocus onClick={() => ledger.current?.close()}>关闭</button></div>
      <div className="details" data-local-scroll>
        <p>本人所有 · 实采 {state.harvested} 株 · 入库 {pills} 枚</p>
        {!state.journal.firings.length && <p>尚无炉次。待两株实料齐备，才会转入炉中。</p>}
        {state.journal.firings.map((f, i) => <article key={f.batch}>
          <h3>第 {i + 1} 炉　{f.finished ? '入库' : '在制'}</h3>
          <p>{f.parents.map(id => id.slice(6)).join('、')} → {f.batch.slice(6)} → {f.product.slice(6)}</p>
          <p>{f.finished ? '入库于' : '将于'}第 {seconds(f.due.value)} 秒{f.finished ? '' : '成丹'}</p>
        </article>)}
        <h3>落笔次序 · {world.receipts.length} 笔</h3>
        {world.receipts.slice().reverse().map(({ command, result }) => <article key={command.operation}>
          <p>{seconds(command.input.at.value)} 秒　{command.input.action}　{result.status === 'accepted' ? '已落档' : '未执行'}</p>
          <code>{command.operation}</code>
          {result.facts.filter(f => f.kind === 'control').map(f => <p key={f.event}>
            {seconds(f.at.value)} 秒 · {f.action}　{f.effect}
          </p>)}
        </article>)}
      </div>
      <div className="checks">
        <button data-testid="refresh" disabled={busy} onClick={() => void run('重读')}>重读本地档</button>
        {last && <button data-testid="retry" disabled={readonly} onClick={() => void run('重试')}>复核上笔回执</button>}
      </div>
    </dialog>
  </main>
}

async function launch() {
  if (typeof __G07_ONLY__ === 'undefined') throw Error('请从独立山居入口打开。')
  const session = await connect()
  const view = session.query()
  if (!view) throw Error('档案只读：' + session.diagnostic)
  addEventListener('pagehide', () => session.close(), { once: true })
  root.render(<Workspace session={session} first={view} />)
}
launch().catch(error => root.render(<p role="alert">{String(error)}。未覆盖旧档，请保留原始资料。</p>))
