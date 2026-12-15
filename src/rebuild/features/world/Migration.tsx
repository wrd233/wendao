import { useEffect, useRef, useState } from 'react'
import { Archive, BookCheck, ChevronRight, Fingerprint, Undo2, Upload } from 'lucide-react'
import {
  MIGRATION_TIME, cancelMigration, migrationFixture, openMigrationStore, previewMigration,
  type MigrationFixture, type MigrationPreview, type MigrationRecord, type MigrationReport, type MigrationStore,
} from '../../../game/migration'
import { hash } from '../../storage'
import { Scene } from './Scene'
import { Sheet } from './Sheet'

const choices: [MigrationFixture, string, string][] = [
  ['v21', 'V21 · 飞升回凡', '原卷留有上下界两树实购'],
  ['v20', 'V20 · 旧器与道印', '按旧键升卷，复验本命槽'],
  ['anomaly', '无纪元 · 旧峰 120', '核对不该出现的上界记录'],
  ['broken', '截断的旧卷', '辨认缺口，保留原字节'],
]
type Undo = Awaited<ReturnType<MigrationStore['previewRollback']>>
const short = (sha: string) => sha.slice(0, 12) + '…'
function exportBytes(bytes: Uint8Array, fingerprint: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '原卷-' + fingerprint.slice(0, 12) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// This isolated UI makes no assumption about a player's real wall clock.
// For a supplied file freeze at its own lastSavedAt; the domain revalidates
// header, byte checksum, duplicates and dates. Do not add offline time here.
function fileBoundary(bytes: Uint8Array) {
  try {
    const t = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))?.lastSavedAt
    if (Number.isSafeInteger(t) && t >= 0) return t
  } catch { /* pass damaged bytes to the diagnostic path unchanged */ }
  return MIGRATION_TIME
}

function Figures({ report: r }: { report: MigrationReport }) {
  return <dl className="wd-figures">
    <div><dt>道果</dt><dd data-value="fruit">{r.fruitBefore} → <b>{r.fruitAfter}</b></dd></div>
    <div><dt>仙源</dt><dd data-value="source">{r.sourceBefore} → <b>{r.sourceAfter}</b></dd></div>
    <div><dt>旧塔 → 凡塔</dt><dd data-value="tower">{r.bestTowerWave} → <b>{r.tower ?? '不计'}</b></dd></div>
    <div><dt>旧渊 → 深渊</dt><dd data-value="abyss">{r.abyssBestWave} → <b>{r.abyss}</b></dd></div>
  </dl>
}

function Breakdown({ r, digest, stamp }: { r: MigrationReport; digest: string; stamp: number }) {
  return <>
    <small>分界 · {stamp} 毫秒　/　保留 {r.preserved} 个原键</small>
    <h3>原币退回 · 仅据实购</h3>
    {r.retired.map(row => <div key={row.id} className="wd-stop">
      <span>{row.name}</span><strong>{row.purchased ? '+' + row.amount + ' ' + row.currency : '无实购，不退'} · 封售</strong>
    </div>)}
    <h3>修为与旧储</h3>
    <p>阶 {r.growth.r} · 段 {r.growth.s}，灵气 {r.growth.oldQi} → {r.growth.qi}。原用旧储：气 {r.growth.qiReserve}、识 {r.growth.mindReserve}。</p>
    <p>金丹品第 {r.growth.grade || '未成'}，{r.growth.maySelect ? '可选相一次，不重领品奖。' : '无新增选相。'}</p>
    <h3>旧道资格 · 不代立主修</h3>
    <p>{Object.values(r.dao.ranks).map(d => d.name + ' ' + d.current + ' 阶').join('、')}</p>
    <h3>原件核对</h3>
    {r.summary.map((line, i) => <p key={i}>{line}</p>)}
    {r.conflicts.map((line, i) => <p key={i} className="wd-warning">{line}</p>)}
    <small>原件 SHA-256</small><code>{digest}</code>
  </>
}

export function Migration({ onBusy }: { onBusy: (value: boolean) => void }) {
  const store = useRef<MigrationStore | null>(null)
  const pending = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<MigrationStore['mode']>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [current, setCurrent] = useState<MigrationRecord | null>(null)
  const [offer, setOffer] = useState<MigrationPreview | null>(null)
  const [source, setSource] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<HTMLElement | null>(null)
  const [undo, setUndo] = useState<{ opener: HTMLElement; preview: Undo } | null>(null)
  const [verified, setVerified] = useState<Uint8Array | null>(null)
  const [available, setAvailable] = useState(true)
  const paper = useRef<HTMLElement>(null)
  useEffect(() => {
    const owner = openMigrationStore('world:g16-migration')
    store.current = owner
    void Promise.resolve().then(async () => {
      if (store.current !== owner) return
      try {
        const saved = await owner.read()
        if (store.current !== owner) return
        setCurrent(saved)
        setMode(owner.mode)
        if (saved) setResult('已重读此端存卷。')
      } catch (e) {
        if (store.current === owner) {
          setAvailable(false)
          setError('存卷无法核验，仅可试读和导出：' + String(e))
        }
      } finally { if (store.current === owner) setReady(true) }
    })
    return () => { store.current = null; owner.close() }
  }, [])

  async function run(task: (db: MigrationStore) => Promise<void>) {
    const db = store.current
    if (!db || !ready || pending.current) return
    pending.current = true
    setBusy(true); onBusy(true); setResult(''); setError('')
    try {
      await task(db)
    } catch (e) {
      if (store.current !== db) return
      let message = e instanceof Error ? e.message : String(e)
      if (/lost-writer|not-writer|observer|branch-changed|stale/.test(message)) {
        message = '写权或分支已变，请重读并接管后再试。'
      }
      if (/no-rollback/.test(message)) message = '没有可核验的上一卷。'
      setError(message)
      setVerified(null)
      // Never infer the published balance from an interrupted response.
      try {
        const saved = await db.read()
        if (store.current === db) setCurrent(saved)
      } catch { setAvailable(false) }
    } finally {
      if (store.current === db) {
        setMode(db.mode)
        setBusy(false); onBusy(false); pending.current = false
      }
    }
  }

  function keepCurrent() {
    if (busy) return
    store.current?.cancelRollback()
    setUndo(null)
  }

  const observer = mode === 'observer' && available
  const take = <button data-action="migration-take" aria-disabled={busy || !ready}
    className={offer || !current ? 'wd-full' : undefined}
    onClick={() => void run(async db => {
      await db.takeOver()
      setCurrent(await db.read()); setVerified(null)
      if (offer) cancelMigration(offer)
      setOffer(null); setSource('')
      setResult('已重读本地分支，请重新选择要试迁的卷。')
    })}>{offer || !current ? '旁观中 · 接管后须重新预览' : '接管迁移卷'}</button>
  const r = offer ? offer.report : current?.report
  const active = offer ?? current
  const waiting = busy || !ready
  const readOnly = !available || mode === 'readonly'
  const shown = waiting ? '核验中' : offer ? offer.ok ? '尚未落笔' : '隔离供核' : current ? '已入新卷' : '尚无存卷'
  function preview(kind: MigrationFixture | File) {
    void run(async () => {
      const builtIn = typeof kind === 'string'
      const bytes = builtIn ? migrationFixture(kind) : new Uint8Array(await kind.arrayBuffer())
      const next = await previewMigration(bytes, builtIn ? MIGRATION_TIME : fileBoundary(bytes))
      if (offer) cancelMigration(offer)
      setOffer(next)
      setSource(builtIn ? kind : 'file')
      setVerified(null)
      paper.current?.scrollTo(0, 0)
    })
  }
  function cancel() {
    if (waiting) return
    if (offer) cancelMigration(offer)
    setOffer(null); setSource(''); setError('')
    setResult('已取消试迁，原卷与存卷均未变化。')
    paper.current?.scrollTo(0, 0)
  }
  function restore() {
    if (!offer?.ok || mode === 'observer' || readOnly) return
    void run(async db => {
      const saved = await db.restore(offer)
      const prior = current?.pointer === saved.pointer
      setCurrent(saved); setOffer(null); setSource(''); setVerified(null)
      setResult(prior ? '同一原件已入卷，未重复退币。' : '已另开分支，原件完整留存。')
      paper.current?.scrollTo(0, 0)
    })
  }
  function verify() {
    if (!current) return
    void run(async db => {
      const original = await db.original(current.pointer)
      if (await hash(original) !== current.sha256) throw Error('原件摘要不符，停止导出。')
      setVerified(original); setResult('原件校验通过 · ' + original.length + ' 字节')
    })
  }
  return <>
    <section className="wd-stage wd-sources" aria-label="选择合成旧卷">
      <Scene/>
      <div className="wd-picker" data-local-scroll="">
        <div className="wd-eyebrow"><span><Archive size={16}/>试迁台</span><span>仅在此端</span></div>
        <h2>旧卷继续写</h2>
        <div className="wd-cases">
          {choices.map(([kind, name, hint]) => <button key={kind} data-action={'case-' + kind}
            aria-pressed={source === kind} aria-disabled={waiting} onClick={() => preview(kind)}>
            <span>{name}<small>{hint}</small></span><ChevronRight size={16}/></button>)}
        </div>
        <input hidden type="file" accept=".json,.txt,application/json,text/plain" ref={input} data-action="file"
          onChange={e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) preview(file)
          }}/>
        <button className="wd-import" data-action="choose" aria-pressed={source === 'file'}
          aria-disabled={waiting} onClick={() => { if (!waiting) input.current?.click() }}>
          <Upload size={16}/>选择 JSON 副本</button>
      </div>
    </section>
    <section className="wd-paper wd-transfer" data-local-scroll="" ref={paper} aria-label="旧档换账"
      data-ready={ready} data-busy={busy} data-mode={mode ?? 'none'} data-pointer={current?.pointer ?? ''}
      data-branch={current?.branch ?? ''} data-original={current?.sha256 ?? ''} data-preview={offer?.fingerprint ?? ''}>
      <div className="wd-eyebrow"><span><BookCheck size={17}/>{offer ? '差异预览' : '迁移存卷'}</span>
        <span data-value="migrationStatus" role="status">{shown}</span></div>
      <h2>{offer && !offer.ok ? '只读，保留原件' : r ? 'V' + r.version + (offer ? ' · 试迁' : ' · 已保存') : '先选一份旧卷'}</h2>
      {offer && !offer.ok && <p role="alert" className="wd-warning" data-value="diagnostic">{offer.diagnostics.join('；')}</p>}
      {!active && <div className="wd-intro">
        <p>先读差额，再决定是否另开新卷。你可以试用合成旧卷，或选一份独立的测试副本。</p>
        <p>以原卷末次保存时刻为界，不额外结算离线时间。试读不落盘，不会读取经典版浏览器存档。</p>
        <p>遇到缺页或版本不明，保留原字节供导出，不会静默开新档。</p>
      </div>}
      {r && <>
        <Figures report={r}/>
        <p>保留 {r.preserved} 个原键 · 实购退回 {r.refunds.length} 笔 · 封存 {r.conflicts.length} 处</p>
        {!!r.refunds.length && <div className="wd-refunds" data-value="refunds">{r.refunds.map(row =>
          <span key={row.id}>{row.name} +{row.amount}{row.currency}</span>)}</div>}
        {r.conflicts.length > 0 && <p className="wd-warning">{r.conflicts[0]}</p>}
        {!!r.ascensionCount && <small>已有纪元，首次仙源不重发。老核不再折算。</small>}
      </>}
      {active && <div className="wd-digest">
        <span><Fingerprint size={16}/>{short(active.sha256)}</span>
        {r && <button data-action="details" aria-haspopup="dialog" onClick={e => setDetail(e.currentTarget)}>核对明细</button>}
      </div>}
      {offer && current && <small>现卷 V{current.report.version} 将留作前件，新旧两卷不合账。</small>}
      {observer && (offer || !current) && take}
      {offer && <div className="wd-row">
        <button data-action="cancel" aria-disabled={waiting} onClick={cancel}>取消试迁</button>
        {offer.ok && !readOnly ? <button className="wd-primary" data-action="confirm" disabled={mode === 'observer'}
          aria-disabled={waiting} onClick={restore}>确认另开新卷</button>
          : <button data-action="download" onClick={() => exportBytes(offer.originalBytes, offer.sha256)}>导出原件</button>}
      </div>}
      {!offer && current && <>
        <div className="wd-row">
          {observer ? take : !readOnly && <button data-action="rollback" aria-haspopup="dialog"
            aria-disabled={waiting} onClick={e => {
              const opener = e.currentTarget
              void run(async db => setUndo({ opener, preview: await db.previewRollback() }))
            }}><Undo2 size={16}/>回退预览</button>}
          {verified ? <button className="wd-primary" data-action="download"
            onClick={() => exportBytes(verified, current.sha256)}>导出已核原件</button>
            : <button className="wd-primary" data-action="verify" aria-disabled={waiting} onClick={verify}>校验原件</button>}
        </div>
      </>}
      {readOnly && <p className="wd-warning">存储不可写。只保留试读与原件导出。</p>}
      <p className={error ? 'wd-warning' : 'wd-result'} aria-live="polite" data-value="outcome">{error || result}</p>
    </section>
    {detail && active && r && <Sheet title="换账明细" opener={detail} close={() => setDetail(null)}>
      <Breakdown r={r} digest={active.sha256} stamp={active.boundaryMs}/>
    </Sheet>}
    {undo && <Sheet title="回退到上一卷" opener={undo.opener} close={keepCurrent}>
      <p>{undo.preview.target ? '将回到 V' + undo.preview.target.report.version + ' · ' + short(undo.preview.target.sha256)
        : '将回到导入之前，当前试迁结果从新分支离开。'}</p>
      <p>回退另开分支，不把迁后进度写回旧档。当前卷的原件仍可按指针校验。</p>
      <small>将离开的记录：{undo.preview.lost.join('、') || '无额外操作'}</small>
      <div className="wd-row">
        <button data-action="keep" onClick={keepCurrent}>留在此卷</button>
        <button data-action="rollback-confirm" className="wd-primary" aria-disabled={waiting}
          onClick={() => void run(async db => {
            try {
              const saved = await db.rollback()
              setCurrent(saved); setVerified(null); setResult('已回退并另开分支。')
              paper.current?.scrollTo(0, 0)
            } finally { setUndo(null) }
          })}>确认回退</button>
      </div>
    </Sheet>}
  </>
}
