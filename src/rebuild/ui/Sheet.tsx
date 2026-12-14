import { useLayoutEffect, useRef, useState } from 'react'
import { Action, Acts, Line, quantity } from './controls'
import { decisions, waterPlan, type Decision } from './evening'
import { scenarios, type Reading } from './demo'

export type Paper = 'settings' | 'reset' | 'receipt' | 'preview'

function Details({ choice, signed }: { choice: Decision; signed: boolean }) {
  const [expanded, expand] = useState(signed)
  const record = decisions[choice]
  if (choice === 'water') return <>
    <p>{waterPlan.source}</p>
    <Line label="首丹" value="580 → 520 秒" />
    <p className="lj-cost">代价：{waterPlan.cost}。</p>
    <Action name="expand" className="lj-fold" aria-expanded={expanded} onClick={() => expand(!expanded)}>
      {expanded ? '收起三炉' : '展开三炉'}<span aria-hidden="true">{expanded ? '−' : '＋'}</span>
    </Action>
    {expanded && <div className="lj-forecast">
      <p>{waterPlan.note}</p>
      {waterPlan.batches.map((second, i) => <Line key={second} label={['第一炉', '第二炉', '第三炉'][i]} value={quantity(second) + ' 秒'} />)}
    </div>}
    <p className="lj-quiet">{signed ? record.note : '未确认不改水路。演示只记安排，不随现实时间产出。'}</p>
  </>
  if (choice === 'restore') return <p>{signed ? record.note : '两股水从炉边送回凝石，首丹从 520 秒改回 580 秒。此为新安排，不抹去上次回执。'}</p>
  const path = decisions[choice]
  return <>
    <p>{path.note}</p>
    <Line label={signed ? '候潮归属' : '候潮原主 → 新主'} value={signed ? path.owner : '沈砚 → ' + path.owner} />
    <Line label="新身盘缠" value={path.stones + ' 石'} />
    <p className="lj-quiet">{path.balance}。原身修为与塔层重来，旧炉归药庐，所悟仍在。</p>
    <p className="lj-cost">{signed ? '此为芦津演示回执，不发真实奖励。' : '确认后进入第二世，返回不能撤销。尚未交割，真剑仍归沈砚。'}</p>
  </>
}

function Settings({ reading, still }: { reading: Reading; still: boolean }) {
  return <>
    <p>先查炉中余药，去寒潭试一回迟归，或循空鞘去看候潮。按 Esc 可一层层返回。</p>
    <p className="lj-quiet">{reading.storage === 'session'
      ? '只记本页签已签回执和试胜。刷新回仙山或新身，不恢复未签预览。'
      : '页签存储不可用。进度只留内存，刷新从开篇重来。'}</p>
    <Action name="still" className="lj-fold" aria-pressed={still}>{still ? '已选静景' : '启用静景'}<span aria-hidden="true">◈</span></Action>
    <p className="lj-quiet">系统要求减动时始终静景。以下仅模拟下一次应答，不改案卷。</p>
    <div className="lj-options">
      {Object.entries(scenarios).map(([id, label]) =>
        <Action key={id} name={'scenario-' + id} aria-pressed={reading.scenario === id}>{label}</Action>)}
    </div>
    <p className="lj-quiet">版本 {reading.model.version} · 重读 {reading.reads} · 提交 {reading.requests} · 回执 {reading.model.receipts.length} · 真赏 0</p>
  </>
}

type Props = { paper: Paper; reading: Reading; still: boolean; dismiss: () => void }

export function Sheet({ paper, reading, still, dismiss }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const { phase, preview, model } = reading
  const last = model.receipts.at(-1)
  const busy = phase === 'submitting' || phase === 'loading'
  const confirmable = paper === 'preview' && preview
  const title = paper === 'settings' ? '演示设置' : paper === 'reset' ? '重读芦津卷' :
    paper === 'receipt' ? '交割回执' : preview ? decisions[preview.choice].title : '芦津演示'
  const initial = paper === 'reset' || (confirmable && !busy) ? 'cancel' : 'close'

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.querySelector<HTMLElement>('[data-action="' + initial + '"]')?.focus({ preventScroll: true })
    dialog.querySelector('.sheet-scroll')!.scrollTop = 0
  }, [initial, phase])

  return <dialog ref={modal} className="lj-sheet" aria-labelledby="lj-title"
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => {
      if (event.target !== event.currentTarget || (busy && event.detail > 1)) return
      const b = event.currentTarget.getBoundingClientRect()
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dismiss()
    }}>
    <header>
      <div><small>芦津演示</small><h2 id="lj-title">{title}</h2></div>
      <Action name="close" aria-label="关闭" className="lj-close">×</Action>
    </header>
    <div className="sheet-scroll" data-local-scroll="" tabIndex={0} role="region" aria-label="详情正文">
      {paper === 'settings' && <Settings reading={reading} still={still} />}
      {paper === 'reset' && <p>只重置本页签的芦津演示。已签回执、试胜和未完应答都会清去，不碰其他记录。</p>}
      {paper === 'receipt' && last && <>
        <p className="lj-ack">{last.id} · {decisions[last.choice].imprint}</p>
        <Details choice={last.choice} signed />
      </>}
      {confirmable && <>
        {phase === 'rejected' && <p role="alert" className="lj-alert">演示拒绝了这次请求。安排和持有未变，可原样重试。</p>}
        {phase === 'stale' && <p role="alert" className="lj-alert">预览已过时。请先重读，再核对并确认。</p>}
        <Details choice={preview.choice} signed={false} />
        {phase === 'submitting' && <p role="status" className="lj-edition">提交中 · 关闭不撤回</p>}
        {phase === 'loading' && <p role="status" className="lj-edition">正在重读最新一页…</p>}
        {phase === 'preview' && <p className="lj-edition">待确认 · 第 {preview.version} 版</p>}
      </>}
    </div>
    {paper === 'reset' && <Acts><Action name="cancel">取消</Action><Action name="confirm-reset" primary className="lj-seal">重置演示</Action></Acts>}
    {confirmable && <Acts>
      <Action name="cancel" disabled={busy}>取消</Action>
      {busy ? <Action name="pending" primary disabled>{phase === 'loading' ? '重读中' : '提交中'}</Action> :
        phase === 'rejected' ? <Action name="retry" primary>重试</Action> :
        phase === 'stale' ? <Action name="reread" primary>重读</Action> :
          <Action name="confirm" primary className={preview.choice === 'water' ? '' : 'lj-seal'}>{decisions[preview.choice].action}</Action>}
    </Acts>}
  </dialog>
}
