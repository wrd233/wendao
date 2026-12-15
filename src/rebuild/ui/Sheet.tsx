import { useLayoutEffect, useRef, useState } from 'react'
import type { FrostReport } from '../../game/combat'
import type { GiftPreview } from '../app'
import { Action, Acts, Line, places } from './controls'
import type { Grand } from '../app/grand'
import { contacts, heldSpell, hitLabel, nameOf, paths, receiptLabel, seconds } from './evening'
import { canWrite, matches, type Approval, type Reading } from './demo'

const titles = {
  directory: '行至 · 山路图', settings: '卷印 · 设置', rollback: '回退到导入前', reset: '隔离重置新档', receipt: '长生录 · 账本',
  source: '一剑从何来', hold: '留招对照', report: '迟归 · 逐击战报', original: '照水 · 逐击战报',
}

export type Paper =
  | { kind: Exclude<keyof typeof titles, 'reset' | 'rollback'> }
  | { kind: 'rollback'; seen: Approval; lost: readonly string[] }
  | { kind: 'reset'; seen: Approval }
  | { kind: 'preview'; seen: Approval; preview: GiftPreview }

function Details({ preview }: { preview: GiftPreview }) {
  const { before, after } = preview
  const settlement = after?.settlement
  if (after && preview.action === 'give') return <>
    <p>现在将候潮赠给清玄。此为当世赠与，不开新世，不划转灵石。</p>
    <Line label="真剑 · 原主 → 新主" value={nameOf(before.owner) + ' → ' + nameOf(after.owner)} />
    <p className="lj-cost">确认即失去所有权，不能强收。也可先取消，回到物篇。</p>
  </>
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

type Extra = { grand?: Grand; notice?: string; working?: boolean }

function Settings({ reading, still, grand, notice, working }: { reading: Reading; still: boolean } & Extra) {
  const { view, mode } = reading
  const world = view.snapshot.world
  const locked = !canWrite(reading) || working
  return <>
    <Line label="此卷" value={mode === 'writer' ? '本页执笔' : mode === 'observer' ? '旁观 · 接管后可写' : '只读'} />
    <Line label="版本 · 回执" value={world.version.value + ' · ' + world.receipts.length + ' 笔'} />
    {grand && <Action name="theme" disabled={locked} className="lj-fold" aria-pressed={grand.theme === 'paper'}>
      {grand.theme === 'ink' ? '切换昼间宣纸' : '切换暗黑墨玉'}
      <span>{grand.theme === 'ink' ? '墨玉' : '宣纸'}</span>
    </Action>}
    <Action name="still" className="lj-fold" aria-pressed={still}>{still ? '已选静景' : '启用静景'}<span aria-hidden="true">◈</span></Action>
    <p className="lj-quiet">本机共用一卷。接管后旧页只能旁观。系统要求减动时始终静景。</p>
    {grand && <>
      <h3>卷印 · 试玩调测</h3>
      <p className="lj-quiet">受控推进（用于试玩与验收）。按归来同一时序，只续已许之事；新劫与兵解停下来等你。</p>
      <div className="r10-adjust">
        <Action name="advance-600" disabled={locked}>+10 分钟</Action>
        <Action name="advance-7200" disabled={locked}>+2 小时</Action>
        <Action name="advance-28800" disabled={locked}>+8 小时</Action>
        <Action name="advance-next" disabled={locked}>下一临界点</Action>
      </div>
      <p role="status" className="lj-ack">已过 {grand.time / 1000} 秒。{grand.summary}</p>
      {grand.migration && <>
        <h3>旧卷 · V{grand.migration.version}</h3>
        <p>道果 {grand.migration.fruitBefore} → {grand.migration.fruitAfter}；仙源 {grand.migration.sourceBefore} → {grand.migration.sourceAfter}。</p>
        <Acts>
          <Action name="original" disabled={working || reading.pending}>校验并导出原件</Action>
          <Action name="rollback" disabled={locked}>预览回退</Action>
        </Acts>
        {notice && <p className="lj-ack" data-value="verified" role="status">{notice}</p>}
      </>}
    </>}
    <h3>存档与诊断</h3>
    <Acts>
      <Action name="reset" disabled={locked}>另开新卷</Action>
      <Action name="refresh" disabled={reading.pending}>重读当前档</Action>
      <Action name="export" disabled={reading.pending}>导出诊断包</Action>
    </Acts>
    <p className="lj-quiet">诊断包含本机各分支存档，不是可直接导入的旧卷。请私下保存。</p>
    <p className="lj-edition">{world.world}<br />分支 {view.branch}<br />指针 {view.pointer}<br />写权代次 {view.epoch}<br />校验 {view.checksum}</p>
    {view.forkedFrom && <p className="lj-edition">前档保留在 {view.forkedFrom}</p>}
    {reading.message && <p role="status" className="lj-ack">{reading.message}</p>}
  </>
}

function Ledger({ reading }: { reading: Reading }) {
  const { production, gift } = reading.game
  const receipts = reading.view.snapshot.world.receipts
  return <>
    <Line label="山居药库" value={'青灵草 ' + production.herbs + ' · 聚气丹 ' + production.pills} />
    {!reading.absentSword && <Line label={'候潮 · ' + nameOf(gift.owner)} value={'沈砚 ' + gift.stones + ' 石'} />}
    {reading.purse && <p className="lj-quiet">{reading.purse}</p>}
    <p className="lj-edition">本版校验 · {reading.view.checksum}</p>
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

type Props = Extra & { paper: Paper; reading: Reading; still: boolean; error: string; dismiss: () => void }

export function Sheet({ paper, reading, still, error, dismiss, grand, notice, working }: Props) {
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
  }, [initial, paper.kind])

  return <dialog ref={modal} className="lj-sheet" aria-labelledby="lj-title"
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => {
      if (event.target !== event.currentTarget || event.detail > 1) return
      const b = event.currentTarget.getBoundingClientRect()
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dismiss()
    }}>
    <header>
      <div><small>问鼎长生录</small><h2 id="lj-title">{title}</h2></div>
      <Action name="close" aria-label="关闭" className="lj-close">×</Action>
    </header>
    <div className="sheet-scroll" data-local-scroll="" tabIndex={0} role="region" aria-label="详情正文">
      {stale && !pending && <p role="alert" className="lj-alert">持笔人或存档已变，旧预览失效。请合卷后重读。</p>}
      {error && <p role="alert" className="lj-alert">{error}</p>}
      {paper.kind === 'settings' && <Settings reading={reading} still={still} grand={grand} notice={notice} working={working} />}
      {paper.kind === 'directory' && <div className="r10-adjust">
        {places(grand?.start === 'lujin').map(([id, label]) => <Action key={id} name={'jump-' + id}>{label}</Action>)}
      </div>}
      {paper.kind === 'rollback' && <>
        <p>另开一条分支，回到导入之前。原件和本卷都保留，不把迁后进度写回经典版。</p>
        <p className="lj-cost">下面的落笔不带到新分支：</p>
        <ol>{paper.lost.map((s, i) => <li key={i}>{s}</li>)}</ol>
        {!paper.lost.length && <p>除本次试迁外，没有其他落笔。</p>}
      </>}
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
      <Action name={paper.kind === 'reset' ? 'confirm-reset' : paper.kind === 'rollback' ? 'confirm-rollback' : 'confirm'} primary className="lj-seal"
        disabled={!canWrite(reading) || stale || (paper.kind === 'preview' && !paper.preview.after)}>
        {paper.kind === 'reset' ? '确认开新档' : paper.kind === 'rollback' ? '确认回退' :
            paper.preview.action === 'carry' ? '确认携剑' : '确认赠剑'}
      </Action>
    </Acts>}
  </dialog>
}
