import { useLayoutEffect, useRef, useState } from 'react'
import type { FrostReport } from '../../game/combat'
import type { GiftPreview } from '../app'
import { Action, Acts, Line } from './controls'
import { contacts, heldSpell, hitLabel, nameOf, paths, receiptLabel, seconds } from './evening'
import { canWrite, matches, type Approval, type Reading } from './demo'

const titles = {
  settings: '卷印 · 存档与设置', reset: '隔离重置新档', receipt: '长生录 · 账本',
  source: '一剑从何来', hold: '留招对照', report: '迟归 · 逐击战报', original: '照水 · 逐击战报',
}

export type Paper =
  | { kind: Exclude<keyof typeof titles, 'reset'> }
  | { kind: 'reset'; seen: Approval }
  | { kind: 'preview'; seen: Approval; preview: GiftPreview }

function Details({ preview }: { preview: GiftPreview }) {
  const { before, after } = preview
  const settlement = after?.settlement
  if (!after || !settlement) return <p role="alert">当前物权不允许交割。请回物篇核对真剑。</p>
  return <>
    <p>{preview.action === 'gift' ? '候潮就此赠给清玄，旧主不能强收。' : '候潮随身封护，旧财留给药庐。'}</p>
    <Line label="真剑 · 原主 → 新主" value={nameOf(before.owner) + ' → ' + nameOf(after.owner)} />
    <Line label="私财 → 药庐" value={settlement.before + ' → ' + settlement.medicineHouse + ' 石'} />
    <Line label="随身 + 初资" value={settlement.carried + ' + ' + settlement.allowance + ' 石'} />
    <Line label="新身将得" value={settlement.stones + ' 石'} />
    <p className="lj-cost">尚未交割。确认后进入第二世，返回不能撤销。</p>
  </>
}

function Settings({ reading, still }: { reading: Reading; still: boolean }) {
  const { view, mode } = reading
  const world = view.snapshot.world
  return <>
    <p className="lj-mark">成熟版 · 芦津一夜（R2 实玩世界）</p>
    <p>本机共用一卷。刷新只重读，接管才可落笔；接管后，旧页只能旁观。按 Esc 逐层返回。</p>
    <Line label="本页" value={mode === 'writer' ? '执笔' : mode === 'observer' ? '旁观' : '只读'} />
    <Line label="版本 · 回执" value={world.version.value + ' · ' + world.receipts.length + ' 笔'} />
    <Action name="still" className="lj-fold" aria-pressed={still}>{still ? '已选静景' : '启用静景'}<span aria-hidden="true">◈</span></Action>
    <p className="lj-quiet">系统要求减动时始终静景。诊断包包含本机 R2 各分支的存档记录，不是可直接导入的存档。</p>
    <Acts><Action name="refresh" disabled={reading.pending}>重读当前档</Action><Action name="export">导出诊断包</Action></Acts>
    <p className="lj-edition">{world.world}<br />分支 {view.branch}<br />指针 {view.pointer}<br />写权代次 {view.epoch}</p>
    {view.forkedFrom && <p className="lj-edition">前档保留在 {view.forkedFrom}</p>}
    {reading.message && <p role="status" className="lj-ack">{reading.message}</p>}
  </>
}

function Ledger({ reading }: { reading: Reading }) {
  const { production, gift } = reading.game
  const receipts = reading.view.snapshot.world.receipts
  return <>
    <Line label="山居药库" value={'青灵草 ' + production.herbs + ' · 聚气丹 ' + production.pills} />
    <Line label={'候潮 · ' + nameOf(gift.owner)} value={'沈砚 ' + gift.stones + ' 石'} />
    {production.state.journal.firings.map(f => <p key={f.batch} className="lj-quiet">
      {f.parents.join('、')} → {f.batch} → {f.finished ? f.product : seconds(f.due) + ' 秒到期'}
    </p>)}
    <ol className="lj-journal">
      {[...receipts].reverse().map(entry => {
        const { command, result } = entry
        return <li key={command.operation}>
          <b>{receiptLabel(entry)}</b> · 第 {result.after.value} 版
          <small>{command.operation}</small>
          {result.status === 'rejected' ? <span className="lj-cost">拒绝 · {result.reason}，未生效</span> :
            result.facts.filter(f => f.action !== '记时').map(f =>
              <span key={f.event}>{f.where} · {f.action} · {f.effect}</span>)}
        </li>
      })}
    </ol>
  </>
}

function Source({ reading }: { reading: Reading }) {
  const { gift } = reading.game
  return <>
    <p>图录记形，空鞘可容剑。真剑只有一柄。</p>
    <Line label="实物" value={gift.subject} />
    <Line label="所在" value={gift.site} />
    <Line label="现主 / 实持" value={nameOf(gift.owner) + ' / ' + nameOf(gift.holder)} />
    <ol className="lj-journal">
      {gift.history.chain.map(({ fact, movement }) => <li key={fact.event}>
        <b>{movement.request.reason}</b> · {fact.where}
        <small>{fact.source}</small>
      </li>)}
      {gift.history.knowledge.map(f => <li key={f.event}>所知 · {f.condition}<small>{f.source}</small></li>)}
    </ol>
  </>
}

function Report({ report }: { report: FrostReport }) {
  return <>
    <p>{report.seconds} 秒{report.outcome} · 余血 {report.selfHp}。旧战试影，不发真赏。</p>
    <ol className="lj-journal">
      {report.events.map((hit, i) => <li key={i}>
        <b>{i + 1} · {hit.seconds} 秒　{hitLabel(hit)} {hit.amount}</b>
        <span>敌余 {hit.foeHp}　身余 {hit.selfHp}　削定 {hit.poise}</span>
      </li>)}
    </ol>
  </>
}

function Hold() {
  const [beat, setBeat] = useState<33 | 34>(33)
  const { report, cast } = heldSpell(beat)
  return <>
    <p>仍用照水，神通多留一拍，看冰甲是合是散。只作对照，不改旧战与试胜记录。</p>
    <div className="lj-options">{([33, 34] as const).map(b =>
      <Action key={b} name={'hold-' + b} aria-pressed={beat === b} onClick={() => setBeat(b)}>{b / 10} 秒放招</Action>)}</div>
    <div aria-live="polite">
      <Line label={'神通 · ' + contacts[cast.contact]} value={cast.amount} />
      <Line label={report.seconds + ' 秒' + report.outcome} value={'敌余 ' + report.foeHp + ' · 身余 ' + report.selfHp} />
    </div>
  </>
}

type Props = { paper: Paper; reading: Reading; still: boolean; error: string; dismiss: () => void }

export function Sheet({ paper, reading, still, error, dismiss }: Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const { pending, view, game } = reading
  const confirmable = 'seen' in paper
  const stale = confirmable && (!matches(paper.seen, view) || reading.mode !== 'writer')
  const title = paper.kind === 'preview' ? paths[paper.preview.action === 'carry' ? 'carry' : 'gift'] : titles[paper.kind]
  const initial = confirmable ? 'cancel' : 'close'

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-action="' + initial + '"]')?.focus({ preventScroll: true })
    dialog.querySelector('.sheet-scroll')!.scrollTop = 0
    return () => dialog.close()
  }, [initial])

  return <dialog ref={modal} className="lj-sheet" aria-labelledby="lj-title"
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => {
      if (event.target !== event.currentTarget || event.detail > 1) return
      const b = event.currentTarget.getBoundingClientRect()
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dismiss()
    }}>
    <header>
      <div><small>芦津一夜 · R2</small><h2 id="lj-title">{title}</h2></div>
      <Action name="close" aria-label="关闭" className="lj-close">×</Action>
    </header>
    <div className="sheet-scroll" data-local-scroll="" tabIndex={0} role="region" aria-label="详情正文">
      {stale && !pending && <p role="alert" className="lj-alert">持笔人或存档已变，旧预览失效。请合卷后重读。</p>}
      {error && <p role="alert" className="lj-alert">{error}</p>}
      {paper.kind === 'settings' && <Settings reading={reading} still={still} />}
      {paper.kind === 'reset' && <>
        <p>另开一卷，从落种前开始。此操作会切换同源各页的当前档，前档的回执、候潮归属和战报仍留在原分支。</p>
        <p className="lj-cost">本卷第 {view.snapshot.world.version.value} 版 · {view.snapshot.world.receipts.length} 笔回执。新卷不继承这些进度，不会从清玄手里收回旧剑。</p>
      </>}
      {paper.kind === 'receipt' && <Ledger reading={reading} />}
      {paper.kind === 'source' && <Source reading={reading} />}
      {paper.kind === 'preview' && <Details preview={paper.preview} />}
      {paper.kind === 'original' && <Report report={game.combat.reports.original} />}
      {paper.kind === 'report' && game.combat.reports.late && <Report report={game.combat.reports.late} />}
      {paper.kind === 'hold' && <Hold />}
      {pending && <p role="status" className="lj-edition">落笔中，关闭不撤回。</p>}
    </div>
    {confirmable && <Acts>
      <Action name="cancel" disabled={pending}>取消</Action>
      <Action name={paper.kind === 'reset' ? 'confirm-reset' : 'confirm'} primary className="lj-seal"
        disabled={!canWrite(reading) || stale || (paper.kind === 'preview' && !paper.preview.after)}>
        {paper.kind === 'reset' ? '确认开新档' : paper.preview.action === 'gift' ? '确认赠剑' : '确认携剑'}
      </Action>
    </Acts>}
  </dialog>
}
