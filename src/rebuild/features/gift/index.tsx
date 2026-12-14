import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { qing, source, type Intent } from '../../../game/relationships'
import type { Preview, Session, View } from '../../runtime'
import { inspectGift, openGift, previewGift, previewReset, submitGift, type GiftPreview } from './adapter'
import { MoonGate } from './MoonGate'
import './gift.css'

type Sheet = { kind: 'history' } | { kind: 'reset'; offer: Preview } | { kind: 'sign'; offer: GiftPreview }
type Detail = ReturnType<typeof inspectGift>
const name = (person: Detail['owner']) => person === qing ? '清玄' : '沈砚'

function Button({ id, run, children, disabled, main }: {
  id: string; run: () => void; children: ReactNode; disabled?: boolean; main?: boolean
}) {
  return <button type="button" className={main ? 'hc-primary' : undefined}
    data-action={'gift-' + id} data-gift={id} disabled={disabled} onClick={run}>{children}</button>
}

function PaperDialog({ title, close, busy, children, footer }: {
  title: string; close: () => void; busy: boolean; children: ReactNode; footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const previous = document.activeElement
    el.showModal()
    const target = el.querySelector<HTMLButtonElement>('[data-gift="cancel"]')
      ?? el.querySelector<HTMLButtonElement>('[data-gift="close"]')
    target?.focus()
    return () => {
      el.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={ref} aria-labelledby="hc-dialog-title" className="hc-dialog"
    onClick={event => { if (event.target === event.currentTarget && !busy) close() }}
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <div className="hc-leaf hc-paper">
      <header><h2 id="hc-dialog-title">{title}</h2>
        <Button id="close" run={close} disabled={busy}>关闭</Button>
      </header>
      <div className="hc-body" data-local-scroll="">{children}</div>
      {footer && <footer>
        <Button id="cancel" run={close} disabled={busy}>取消</Button>
        {footer}
      </footer>}
    </div>
  </dialog>
}

function History({ info, view }: { info: Detail; view: View }) {
  const { history, settlement } = info
  const labels: Record<string, string> = {
    receive: '领青竹剑，题名「候潮」', loan: '借清玄试剑', return: '清玄依约归还', gift: '赠与清玄',
  }
  return <>
    <p className="hc-kicker">实物一柄 · {info.subject}</p>
    <p>剑归{name(info.owner)}，现存{info.site}。空鞘和图录都不是真剑。</p>
    <ol className="hc-chain">
      {history.knowledge.map(f => <li key={f.event} data-event={f.event}>入图录 · 仅知其形，不增实物</li>)}
      {history.chain.map(({ fact, leg, movement }) => <li key={fact.event} data-event={fact.event}>
        <b>{labels[movement.request.action.kind]}</b>
        <span>{leg.before?.site ?? source} → {leg.after?.site}</span>
      </li>)}
      {settlement && <li>
        <b>落笔回执 · 第二世 · {settlement.choice === 'gift' ? '随身携石' : '随身携剑'}</b>
        <span>旧财 {settlement.before} 石，携入 {settlement.carried} 石，{settlement.medicineHouse} 石归药庐。</span>
        <span>初资 {settlement.allowance} 石，合计 {settlement.stones} 石。</span>
      </li>}
    </ol>
    <details className="hc-proof">
      <summary>核对原始凭据 · {view.snapshot.world.receipts.length} 笔</summary>
      {view.snapshot.world.receipts.map(({ command, result }, i) => <p key={command.operation}>
        {i + 1} · {command.operation}<br />
        {result.status === 'accepted' ? result.facts.map(f => f.event).join('、') : '未受理'}
      </p>)}
    </details>
  </>
}

function Terms({ offer }: { offer: GiftPreview }) {
  const next = offer.after!
  const account = next.settlement!
  return <div data-gift-preview={account.choice} data-next-stones={next.stones} data-next-owner={name(next.owner)}>
    <p className="hc-kicker">此身到此为止 · 未落笔</p>
    <p>{account.choice === 'gift' ? '清玄收下原剑。往后你仍能查剑历，但不能再赠或强收。' :
      '原剑随你转世，清玄带走空鞘。剑占了唯一的行囊格，旧财不能随身。'}</p>
    <dl className="hc-facts">
      <div><dt>候潮归属</dt><dd>{name(offer.before.owner)} → {name(next.owner)}</dd></div>
      <div><dt>私财 {account.before} 石</dt><dd>携 {account.carried} · 药庐 {account.medicineHouse}</dd></div>
      <div><dt>新身初资</dt><dd>{account.allowance} 石</dd></div>
      <div><dt>新身合计</dt><dd>{account.stones} 石</dd></div>
    </dl>
    <p className="hc-cost">气与当世塔层重来。旧法、来路仍在。现在可取消，落笔后此卷不能改选。</p>
  </div>
}

export function GiftFeature() {
  const [session, setSession] = useState<Session | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState(false)
  const [retry, setRetry] = useState<GiftPreview | null>(null)
  const info = useMemo(() => view && inspectGift(view.snapshot), [view])

  useEffect(() => {
    let stopped = false
    let current: Session | null = null
    openGift().then(active => {
      if (stopped) return active.close()
      current = active
      setSession(active)
      setView(active.query())
      setProblem(!!active.diagnostic)
    }).catch(() => { if (!stopped) setProblem(true) })
    return () => { stopped = true; current?.close() }
  }, [])

  if (!view || !session || !info) return <p className="hc-loading" role="status">{problem
    ? '剑录无法核验，未覆盖原卷。请检查浏览器存储权限后刷新。' : '正在重读候潮剑历…'}</p>

  const settled = info.settlement
  const given = settled?.choice === 'gift'
  const observer = session.mode !== 'writer'
  const disabled = observer || busy || problem
  const { snapshot, branch, pointer } = view

  function cancel() {
    if (lock.current) return
    if (sheet?.kind === 'reset') session!.cancel(sheet.offer)
    setSheet(null)
  }

  async function perform(task: (active: Session) => Promise<void>, pending?: GiftPreview) {
    if (lock.current || !session) return
    lock.current = true
    setBusy(true)
    setMessage('')
    setRetry(null)
    try { await task(session) }
    catch {
      await session.refresh().catch(() => null)
      const read = session.query()
      const posted = pending && read?.snapshot.world.receipts.find(r => r.command.operation === pending.command.operation)
      if (posted?.result.status === 'accepted') setMessage('已从剑录核实，这一笔已落定。')
      else {
        setMessage('本次未能核实，请重读剑录后再试。')
        if (pending && !posted && read?.branch === pending.observedBranch) setRetry(pending)
      }
      setSheet(null)
    } finally {
      setView(session.query())
      setProblem(!!session.diagnostic)
      lock.current = false
      setBusy(false)
    }
  }

  function sign(offer: GiftPreview) {
    void perform(async active => {
      const result = await submitGift(active, offer)
      if (result.kind === 'rejected') setMessage('原卷或物权已变，未按旧约落笔。请按现况重新选择。')
      else if (result.kind === 'replay') setMessage('这笔已有回执，未重复执行。')
      setSheet(null)
    }, offer)
  }

  function choose(intent: Intent) {
    if (disabled || lock.current) return
    const offer = previewGift(view!, intent)
    if (!offer.after) { setMessage('候潮当前不能交割。'); return }
    if (intent === 'loan' || intent === 'return') sign(offer)
    else setSheet({ kind: 'sign', offer })
  }

  function reset() {
    void perform(async active => setSheet({ kind: 'reset', offer: await previewReset(active) }))
  }

  const status = info.borrowed ? '借予清玄 · 可用不可赠' : given ? '清玄所有 · 旧主已失权'
    : settled ? '原剑随身 · 此卷已定' : '沈砚所有 · 可用可赠'
  return <section className="hc-page" data-gift-page="" data-owner={name(info.owner)} data-holder={name(info.holder)}
    data-stones={info.stones} data-branch={branch} data-pointer={pointer} data-mode={session.mode}
    data-version={snapshot.world.version.value} data-receipts={snapshot.world.receipts.length}
    data-choice={settled?.choice ?? 'none'} data-status={busy ? 'busy' : sheet?.kind ?? 'ready'}>
    <div className="hc-land">
      <MoonGate borrowed={info.borrowed} />
      <div className="hc-calligraphy"><strong>候潮</strong><span>青竹</span></div>
      <div className="hc-verse"><span>芦津渡 · {settled ? '第二世' : '第一世'}</span>
        <p>{given ? '潮声依旧，旧剑已在故人腰间。' : settled ? '舟过旧渡，候潮仍在身侧。' :
          info.borrowed ? '白结为记，一渡潮来便还。' : '以竹为剑，题曰候潮。'}</p></div>
    </div>
    <div className="hc-desk hc-paper" data-local-scroll="">
      <article>
        <header><span className="hc-kicker">长生录 · 物篇</span>
          <Button id="reset" run={reset} disabled={disabled}>重置本卷</Button>
        </header>
        <h1>{given ? '剑归清玄' : settled ? '携剑归来' : info.borrowed ? '借剑一渡' : '故人携鞘来'}</h1>
        <p>{given ? '他扶了扶腰间的剑，向你让开半步。你记得旧日回锋，却不能再赠这柄剑，也不能强收。' :
          settled ? '船工清玄带走了空鞘。你只带一柄旧剑过来，药庐收下了旧日私财。' :
          info.borrowed ? '清玄把白结系在剑柄。借来的一剑能用，不能转赠。等他还剑，再照因果镜。' :
          '船工清玄把亲手做的空鞘放在船头，想换一堂剑课。你可以先把候潮借他试一回。'}</p>
        <dl className="hc-facts">
          <div><dt>剑主 / 持有</dt><dd>{name(info.owner)} / {name(info.holder)}</dd></div>
          <div><dt>{settled ? '新身' : '私财'}</dt><dd>{info.stones} 石</dd></div>
        </dl>
        <div className="hc-links"><Button id="history" run={() => setSheet({ kind: 'history' })} disabled={busy}>
          查剑历{settled ? '与回执' : ''}</Button>
          {!settled && (info.borrowed
            ? <Button id="return" run={() => choose('return')} main disabled={disabled || !info.canReturn}>清玄归还</Button>
            : <Button id="loan" run={() => choose('loan')} disabled={disabled || !info.canLend}>借给清玄</Button>)}
        </div>
        {settled ? <section className="hc-outcome" aria-live="polite">
          <b>{given ? '赠剑清玄' : '携剑转世'} · 已落笔</b>
          <p>初资 {settled.allowance} 石 ＋ 携入 {settled.carried} 石。余 {settled.medicineHouse} 石归药庐。</p>
        </section> : <section className="hc-mirror">
          <h2>因果镜 <small>行囊一格 · 先预览，再落笔</small></h2>
          <div className="hc-actions">
            <Button id="gift" main run={() => choose('gift')} disabled={disabled || !info.canChoose}>赠剑清玄</Button>
            <Button id="carry" run={() => choose('carry')} disabled={disabled || !info.canChoose}>携剑转世</Button>
          </div>
        </section>}
        <div className="hc-state" role="status">
          <span>{problem ? '存储异常，请检查后刷新。' : busy ? '正在核验…' :
            observer ? '当前只读，接管后原页停笔。' : message || status}</span>
          {observer && !problem && <Button id="takeover" run={() => void perform(async active => {
            await active.takeOver()
          })} disabled={busy}>接管剑录</Button>}
          {retry && !observer && !problem && <Button id="retry" run={() => sign(retry)} disabled={busy}>重试原笔</Button>}
        </div>
      </article>
    </div>
    {sheet?.kind === 'history' && <PaperDialog title="候潮剑历" close={cancel} busy={busy}>
      <History info={info} view={view} />
    </PaperDialog>}
    {sheet?.kind === 'sign' && <PaperDialog title="因果镜 · 预览" close={cancel} busy={busy}
      footer={<Button id="confirm" run={() => sign(sheet.offer)} main disabled={disabled}>
        {busy ? '落笔中…' : sheet.offer.intent === 'gift' ? '确认赠剑' : '确认携剑'}
      </Button>}>
      <Terms offer={sheet.offer} />
    </PaperDialog>}
    {sheet?.kind === 'reset' && <PaperDialog title="重置本卷？" close={cancel} busy={busy}
      footer={<Button id="confirm-reset" main disabled={disabled} run={() => void perform(async active => {
        await active.restore(sheet.offer)
        setSheet(null)
      })}>确认重置</Button>}>
      <p>从领剑时另起一卷。当前进度不再沿用，原卷保留。本次仅重置候潮，不改动同敌再战。</p>
    </PaperDialog>}
  </section>
}
