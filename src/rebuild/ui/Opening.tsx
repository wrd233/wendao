import { useLayoutEffect, useRef, useState } from 'react'
import type { MigrationPreview } from '../../game/migration'
import { legacySample, migrationTime } from '../app/grandMigration'
import { Action, Acts, Heading, Line, first } from './controls'
import { Scenery } from './Scenery'
import type { Desk, SeenWorld } from './sceneTypes'

export function downloadBytes(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Only inspect the selected copy's last-written instant. G16 checks the header,
// duplicate keys, exact numbers and bytes. Failure never fabricates an account.
export function sourceBoundary(bytes: Uint8Array) {
  try {
    const stamp = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))?.lastSavedAt
    if (Number.isSafeInteger(stamp) && stamp >= 0) return stamp as number
  } catch { /* Keep invalid bytes for the diagnostic preview. */ }
  return migrationTime
}

export function Difference({ preview }: { preview: MigrationPreview }) {
  const r = preview.report
  return <>
    <Heading mark="试迁 · 差异预览" title={preview.ok && r ? 'V' + r.version + ' · 尚未落笔' : '此卷只读'} />
    {!preview.ok && <p role="alert" className="lj-alert">{preview.diagnostics.join('；')}</p>}
    {r && <>
      <div className="lj-register">
        <Line label="道果" value={<span data-value="fruit">{r.fruitBefore} → {r.fruitAfter}</span>} />
        <Line label="仙源" value={<span data-value="source">{r.sourceBefore} → {r.sourceAfter}</span>} />
        <Line label="凡塔" value={r.bestTowerWave + ' → ' + (r.tower ?? '不计')} />
        <Line label="深渊" value={r.abyssBestWave + ' → ' + r.abyss} />
      </div>
      <p>保留 {r.preserved} 个原键，核实退回 {r.refunds.length} 笔；封存待核 {r.conflicts.length} 项。</p>
      <details className="r10-compare">
        <summary>查看原卷与新账</summary>
        {r.summary.map(s => <p key={s}>{s}</p>)}
        {r.refunds.map(item => <Line key={item.id} label={item.name} value={'+' + item.amount + ' ' + item.currency} />)}
        {r.conflicts.map((s, i) => <p key={i} className="lj-cost">{s}</p>)}
        <p className="lj-edition">原件 SHA-256 · {preview.sha256}</p>
      </details>
    </>}
    <p className="lj-quiet">以末次保存为界，不补算旧时。确认后另开分支，原件可校验取回。取消不改变存档。</p>
  </>
}

const samples = [
  ['v21', 'V21 · 飞升回凡', '核对退回的道果与仙源'],
  ['v20', 'V20 · 旧器道印', '查看旧器、道印与本命槽'],
  ['summit', 'V21 · 大乘圆满', '另配二代空核、铭器归云，只供演练，非旧档补发'],
] as const

type Props = { desk: Desk; state: SeenWorld; back?: () => void; importing?: boolean }

export function Opening({ desk, state, back, importing = false }: Props) {
  const [transfer, setTransfer] = useState(importing)
  const [offer, setOffer] = useState<MigrationPreview | null>(null)
  const [summit, setSummit] = useState(false)
  const [message, setMessage] = useState('')
  const [working, setWorking] = useState(false)
  const lock = useRef(false)
  const stage = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const disabled = state.pending || working || (state.view !== null && state.mode !== 'writer')
  const { view, game } = state
  useLayoutEffect(() => {
    const el = stage.current!
    el.scrollTop = 0
    el.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [transfer, offer])
  useLayoutEffect(() => () => { if (offer) desk.cancelMigration(offer) }, [offer, desk])

  async function run(job: () => Promise<void>, taking = false) {
    if (lock.current || state.pending || (disabled && !taking)) return
    lock.current = true
    setWorking(true)
    setMessage('')
    try { await job() } catch (error) {
      setMessage(error instanceof Error ? error.message : '未能开卷，请重新试读。')
    } finally { lock.current = false; setWorking(false) }
  }

  function show(source: typeof samples[number][0] | File) {
    void run(async () => {
      const sample = typeof source === 'string'
      const bytes = sample ? legacySample(source) : new Uint8Array(await source.arrayBuffer())
      setSummit(source === 'summit')
      setOffer(await desk.previewMigration(bytes, sample ? migrationTime : sourceBoundary(bytes)))
    })
  }

  function leave() {
    if (working || state.pending) return
    if (transfer) {
      if (importing && back) return back()
      setOffer(null)
      setTransfer(false)
      setMessage('已取消试迁，原卷与存档均未变化。')
    } else back?.()
  }

  function enter(start: 'fresh' | 'lujin' | 'legacy') {
    void run(async () => {
      const ok = start === 'legacy'
        ? !!offer?.ok && await desk.run({ kind: 'legacy', preview: offer })
        : await desk.run({ kind: 'begin', start })
      if (!ok) setMessage(desk.current().message || '开卷未成功，未覆盖旧卷。')
    })
  }

  return <div className="lujin r10-opening" data-scene={transfer ? 'import' : 'opening'}
    data-busy={working || state.pending} data-theme={game?.theme ?? 'ink'} data-mode={state.mode}
    data-version={view?.snapshot.world.version.value ?? '0'} data-pointer={view?.pointer ?? ''}
    data-branch={view?.branch ?? ''} data-epoch={view?.epoch ?? ''} data-preview={offer?.sha256 ?? ''}
    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); leave() } }}>
    <Scenery frame={first('home')} secondLife={false} inSheath={false} opening />
    <section className="lj-paper">
      <div className="lj-rail">
        <span>{back ? '另开分支' : '卷首'} · {transfer ? '旧卷' : '开卷'}</span>
        {back && !transfer && <Action name="back" onClick={back} disabled={state.pending || working}>留在此卷</Action>}
      </div>
      <main className="paper-scroll" data-local-scroll="" ref={stage}>
        <article>
          {view && state.mode === 'observer' && <Action name="takeover" className="lj-fold"
            disabled={state.pending || working} onClick={() => void run(async () => {
              setOffer(null)
              if (!await desk.run({ kind: 'takeover' })) setMessage(desk.current().message || '接管未成功，请重读。')
            }, true)}>旁观 · 接管此卷</Action>}
          {transfer ? <>
            {offer ? <>
              <Difference preview={offer} />
              {summit && <p className="lj-cost">大乘试迁 · 合成档另配二代空核、铭器归云，仅供传承演练，非旧档补发。</p>}
            </> : <>
              <Heading mark="经典版 · V20 / V21" title="续写旧卷" />
              <p className="lj-lead">从合成样卷试读，或在本机选择一份独立副本。</p>
              <div className="r10-choices">
                {samples.map(([key, label, note]) =>
                  <Action key={key} name={'import-' + key} disabled={disabled} onClick={() => show(key)}>
                    <b>{label}</b><small>{note}</small>
                  </Action>)}
                <input hidden ref={input} type="file" data-action="file" accept=".json,.txt,application/json,text/plain"
                  onChange={e => {
                    const copy = e.currentTarget.files?.[0]
                    e.currentTarget.value = ''
                    if (copy) show(copy)
                  }} />
                <Action name="import-file" disabled={disabled} onClick={() => input.current?.click()}>选择本地 JSON 副本</Action>
              </div>
              <p className="lj-quiet">不会自动查找经典版存档，也不会向外发送所选文件。</p>
            </>}
            <Acts>
              <Action name="import-cancel" disabled={state.pending || working} onClick={leave}>取消试迁</Action>
              {offer?.ok && <Action name="import-confirm" primary disabled={disabled} onClick={() => enter('legacy')}>确认另开新卷</Action>}
              {offer && !offer.ok && <Action name="export-copy" onClick={() => downloadBytes(offer.originalBytes, '未迁原卷.json')}>取回原件</Action>}
            </Acts>
          </> : <>
            <Heading mark="仙山 · 万象归一" title={back ? '另启一卷' : '入山第一日'} />
            <p className="lj-lead">{back ? '选定后切换本机各页的当前档。前卷原样保留，进度不相加。'
              : '山中岁月，自一息起。'}</p>
            <div className="r10-choices">
              <Action name="new-life" primary disabled={disabled} onClick={() => enter('fresh')}>
                <b>全新初世</b><small>炼气 0.0 · 吐纳第一口灵气</small>
              </Action>
              <Action name="new-lujin" disabled={disabled} onClick={() => enter('lujin')}>
                <b>芦津初夜</b><small>元婴中期 · 炼一炉丹，赴一场旧约</small>
              </Action>
              <Action name="import" disabled={disabled} onClick={() => { setTransfer(true); setMessage('') }}>
                <b>导入经典版</b><small>V20 / V21 · 先看差异，再决定落笔</small>
              </Action>
            </div>
          </>}
          <p className="lj-quiet" role="status">{working || state.pending ? '核对卷册中…' : message ||
            (state.view && state.mode !== 'writer' ? '此卷已由另一页执笔，请重读后接管。' : '')}</p>
        </article>
      </main>
      <footer className="lj-rail"><span>仅存此端 · 不改经典版</span></footer>
    </section>
  </div>
}
