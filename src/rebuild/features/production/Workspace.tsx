import { useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ms, type Millis } from '../../../game/contracts'
import { productionTargets, readProduction, type Intent } from '../../../game/production'
import { type ProductionDesk, seconds, targetTime } from './desk'
import { Furnace } from './Furnace'

export function Workspace({ desk }: { desk: ProductionDesk }) {
  const model = useSyncExternalStore(desk.subscribe, desk.current, desk.current)
  const { view, attempt, status, mode, diagnostic } = model
  const { snapshot } = view
  const { world } = snapshot
  const { herbs, pills, inProcess, remaining, at, state } = useMemo(() => readProduction(snapshot), [snapshot])
  const { next, firstPill } = useMemo(() => productionTargets(snapshot), [snapshot])
  const [target, setTarget] = useState(next ? seconds(next.value) : '200')
  const [inputError, setInputError] = useState('')
  const opener = useRef<HTMLButtonElement>(null)
  const ledger = useRef<HTMLDialogElement>(null)
  const inputId = useId()
  const titleId = useId()
  const busy = status === 'pending'
  const writer = mode === 'writer'
  const interim = !!remaining
  const firing = state.journal.firings.at(-1)
  const facts = useMemo(() => new Map(world.receipts.flatMap(r => r.result.facts).map(f => [f.event, f])), [world])
  const start = firing && facts.get(firing.start)?.at
  const duration = start && firing ? BigInt(firing.due.value) - BigInt(start.value) : 0n
  const percent = remaining && duration > 0n ? Number((duration - BigInt(remaining.value)) * 100n / duration) : 0
  const stage = !state.growing ? '药坡待种' : interim ? '炉中温养' : !state.automatic ? '续令已撤'
    : pills !== '0' && herbs === '0' ? '聚气丹已入库' : '待草入炉'
  const detail = !state.growing ? '两株开一炉，温养一百八十秒。'
    : remaining ? '余 ' + seconds(remaining.value) + ' 秒 · 两株已封入炉中'
    : state.automatic ? (BigInt(herbs) >= 2n ? '原料已足，等待开炉' : '再收 ' + String(2n - BigInt(herbs)) + ' 株即可续炉')
      : '药田继续采收，不再开新炉'
  const message = inputError || model.message

  async function submit(action: Intent, absolute?: Millis, relative = false) {
    if (busy || !writer) return
    setInputError('')
    try {
      const end = absolute ?? targetTime(target, relative ? at : undefined)
      if (action !== '确认播种续炉' && BigInt(end.value) <= BigInt(at.value)) throw Error('目标须晚于已结时刻。')
      await desk.run({ kind: 'order', action, at: end })
    } catch (error) {
      setInputError(error instanceof Error ? error.message : '请核对目标时刻。')
    }
  }

  function request(kind: 'retry' | 'review' | 'takeover' | 'read') {
    setInputError('')
    void desk.run({ kind })
  }

  return <section className="g07-production" aria-label="第一炉聚气丹" data-testid="world"
    data-ready={!busy} data-mode={mode} data-status={status} data-attempt={attempt?.command.operation ?? ''}
    data-time-ms={at.value} data-herbs={herbs} data-in-process={inProcess} data-pills={pills}
    data-remaining-ms={remaining?.value ?? ''} data-version={world.version.value}
    data-receipts={world.receipts.length} data-branch={view.branch} data-pointer={view.pointer}
    data-checksum={view.checksum}>
    <header><span className="seal" aria-hidden="true">丹</span><strong>山居手记</strong><span className="divider">/</span>
      <span>洞府丹台</span><button className="ledger" data-testid="ledger" ref={opener}
        onClick={() => ledger.current?.showModal()}>查阅炉账</button></header>
    <div className="landscape">
      <section className="scene" aria-label="炉台">
        <h1>第一炉聚气丹</h1>
        <p className="contract">药坡一畦　·　两股水　·　一座炉</p>
        <Furnace burning={interim} complete={pills !== '0'} />
        <div className="scene-note">{state.growing ? state.automatic ? '自收 · 续炉' : '自收 · 停炉' : '未立约'}</div>
      </section>
      <section className="paper" data-local-scroll aria-label="生产安排">
        <div className="timestamp"><span>山居历时 · 手动推进</span><strong>{seconds(at.value)} <small>秒</small></strong></div>
        <div className="status" aria-live="polite"><h2>{stage}</h2><p>{detail}</p></div>
        <div className="meter"><i style={{ width: percent + '%' }} /></div>
        <dl>{[['青灵草', herbs, '株'], ['炉内在制', inProcess, '株'], ['聚气丹', pills, '枚']].map(([key, n, unit]) =>
          <div key={key}><dt>{key}</dt><dd>{n}<span>{unit}</span></dd></div>)}</dl>
        <div className="action" aria-busy={busy}>
          {diagnostic ? <>
            <p role="alert" data-testid="diagnostic">档案只读：{diagnostic}。请保留原档。</p>
            <button disabled={busy} onClick={() => request('read')}>重读本地档</button>
          </> : !writer ? <>
            <p>当前只读。接管后，其他页签不能再写入。</p>
            <button className="primary" data-testid="takeover" disabled={busy}
              onClick={() => request('takeover')}>接管并继续</button>
          </> : status === 'uncertain' ? <>
            <p>这笔安排未获确认。重试沿用原操作号，不会重复扣料。</p>
            <div className="waypoints">
              <button className="primary" data-testid="retry-attempt" onClick={() => request('retry')}>按原号重试</button>
              <button data-testid="read-attempt" onClick={() => request('read')}>重读本地档</button>
            </div>
          </> : !state.growing ? <>
            <p>每 200 秒自收一株青灵草，满两株续炉，成丹归你。只按指定时长推进，离开不补算。</p>
            <button className="primary" data-testid="start" disabled={busy}
              onClick={() => void submit('确认播种续炉', ms(0n))}>确认生产安排</button>
          </> : <>
            <div className="waypoints">
              <button disabled={busy || !next} data-testid="next" onClick={() => next && void submit('推进', next)}>
                推进至下一步</button>
              <button disabled={busy || !firstPill} data-testid="first-pill" onClick={() => firstPill && void submit('推进', firstPill)}>
                {pills !== '0' ? '首丹已入库' : '推进至首丹'}</button>
            </div>
            <label htmlFor={inputId}>秒数 <span>{next ? '下一步在第 ' + seconds(next.value) + ' 秒' : '暂无下一步'}</span></label>
            <form onSubmit={e => { e.preventDefault(); void submit('推进') }}>
              <input id={inputId} data-testid="target" inputMode="decimal" value={target} disabled={busy}
                onChange={e => { setInputError(''); setTarget(e.target.value) }} />
              <button className="primary" data-testid="advance" disabled={busy}>推进至此</button>
              <button type="button" data-testid="stride" disabled={busy} onClick={() => void submit('推进', undefined, true)}>按步长推进</button>
            </form>
            <button className="secondary" data-testid="revoke" disabled={busy}
              onClick={() => void submit(state.automatic ? '撤续炉' : '许续炉')}>
              {state.automatic ? '到指定时刻撤续炉' : '到指定时刻许续炉'}</button>
          </>}
        </div>
        <footer><span role="status" data-testid="message">{message}</span><span>卷 {world.version.value}</span></footer>
      </section>
    </div>
    <dialog ref={ledger} aria-labelledby={titleId} data-testid="details" onClose={() => opener.current?.focus()}
      onCancel={e => { e.preventDefault(); ledger.current?.close() }}>
      <div className="heading"><h2 id={titleId}>炉账</h2>
        <button autoFocus data-testid="close" onClick={() => ledger.current?.close()}>关闭</button></div>
      <div className="details" data-local-scroll tabIndex={0}>
        <p>本人所有 · 实采 {state.harvested} 株 · 入库 {pills} 枚</p>
        <p data-testid="conservation">守恒：实采 {state.harvested} ＝ 库存 {herbs} ＋ 在制 {inProcess} ＋ 成丹耗草 {String(BigInt(pills) * 2n)}。</p>
        <p>药田自收归山居药库，投料后不可挪用。每炉两株，成丹入本人药库。</p>
        {!state.journal.firings.length && <p>尚无炉次。待两株实料齐备，才会转入炉中。</p>}
        {state.journal.firings.map((f, i) => {
          const opened = facts.get(f.start)
          const completed = f.finished && facts.get(f.finished)
          return <article key={f.batch}>
            <h3>第 {i + 1} 炉　{f.finished ? '入库' : '在制'}</h3>
            <p>{f.parents.map(id => id.slice(6)).join('、')} → {f.batch.slice(6)} → {f.product.slice(6)}</p>
            <p>来源：{f.parents.map(id => {
              const lot = state.journal.book.history.find(m => m.request.subject === id && m.request.action.kind === 'receive')
              return lot ? seconds(lot.request.position.at.value) + ' 秒采收' : '未载'
            }).join('、')}。</p>
            <p>{opened && seconds(opened.at.value) + ' 秒投入丹台。'}{completed
              ? seconds(completed.at.value) + ' 秒耗去两株，成丹一枚入本人药库。'
              : '预计第 ' + seconds(f.due.value) + ' 秒成丹。'}</p>
          </article>
        })}
        {attempt && <article data-testid="attempt">
          <h3>最近请求 · {model.message}</h3><code>{attempt.command.operation}</code>
          <p>所见版本 {attempt.command.seen.value} · 分支 {attempt.branch} · 核对 {Object.keys(attempt.sources).length} 项来源</p>
        </article>}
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
        <button data-testid="refresh" disabled={busy} onClick={() => request('read')}>重读本地档</button>
        {world.receipts.length > 0 && <button data-testid="retry" disabled={busy || !writer || status === 'uncertain'}
          onClick={() => request('review')}>复核上笔回执</button>}
      </div>
    </dialog>
  </section>
}
