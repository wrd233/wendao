import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { FROST_HZ, simulateFrost, type FrostEvent, type FrostReport } from '../../../game/combat'
import { Pool } from './Pool'
import type { CombatReports } from './archive'
import { advance, iceTraces, original, recover, type CombatBookmark } from './trial'
import './frost.css'

export interface CombatFeatureProps {
  bookmark?: CombatBookmark | null
  reports?: CombatReports
  onBookmark?: (bookmark: CombatBookmark) => Promise<void>
  active?: boolean
  readOnly?: boolean
}

const moves = { 去: '出剑', 回: '回剑', 神: '神通', 来: '来势' }
const contacts = { 常: '常势', 冰: '撞冰', 露: '穿隙', 护: '护持', 中: '受击' }
const returns = (frame: FrostReport) => frame.events.filter(e => e.move === '回')
const opening = returns(original)[0]
const delayed = returns(recover({ style: '迟归', step: 2 }))[0]
const lastEight = original.events.findIndex(e => e.tick >= original.tick - 8 * FROST_HZ) + 1
const timings = [33, 34]

function describe(frame: FrostReport) {
  const hit = frame.events.at(-1)
  const late = frame.options.style === '迟归'
  if (frame.outcome === '败') return {
    title: '剑止冰前',
    detail: returns(frame).length + ' 回收剑，' + iceTraces.length + ' 回撞冰。妖尊还余 ' + frame.foeHp + '，沈砚先一步倒下。',
  }
  if (frame.outcome === '胜') return {
    title: '剑穿白隙',
    detail: '只改收势，' + returns(frame).filter(e => e.contact === '露').length + ' 回趁隙。沈砚余血 ' + frame.selfHp + '，试影不领真赏。',
  }
  if (!hit) return late
    ? { title: '晚七拍，再收剑', detail: '首回剑从 ' + opening.seconds + ' 秒移到 ' + delayed.seconds + ' 秒。此局只改收势，攻体与敌情不变。' }
    : { title: '照水，从头再看', detail: '中央固守，神通满即出。看回剑落下时，玄冰是收是散。' }
  return {
    title: moves[hit.move] + ' · ' + contacts[hit.contact] + ' ' + hit.amount,
    detail: hit.contact === '露' ? '冰甲刚散，露白半秒。这一击透入原威力的 132%。'
      : hit.contact === '冰' ? '冰甲已合，这一击只透入原威力的 24%。'
        : hit.move === '来' ? '沈砚留守潭心，接下妖尊一击。'
          : '冰甲未合，剑势如数落下。',
  }
}

function Passage({ frame }: { frame: FrostReport }) {
  const { title, detail } = describe(frame)
  return <div className="fr-passage" aria-live="polite" aria-atomic="true">
    <div>
      <span>{frame.options.style === '照水' ? '原局' : '试影'} · {frame.options.style}</span>
      <span>{frame.seconds.toFixed(1)} 秒　{frame.outcome}</span>
    </div>
    <h2>{title}</h2>
    <p>{detail}</p>
  </div>
}

function RecordRow({ event, index }: { event: FrostEvent; index: number }) {
  return <li>
    <b>{index + 1} · {event.seconds.toFixed(1)} 秒</b>
    <span>{moves[event.move]}{contacts[event.contact]}　{event.amount}</span>
    <small>王余 {event.foeHp}　身余 {event.selfHp}　削定 {event.poise}</small>
    {event.ward > 0 && <small>护余 {event.ward}</small>}
    {event.weakUntil !== null && <small>空门至 {event.weakUntil} 秒</small>}
  </li>
}

function FirstReturn() {
  return <div className="fr-pair" aria-label="同敌首回剑对照">
    <div>照水首回 · {opening.seconds} 秒 <b>{contacts[opening.contact]} {opening.amount}</b></div>
    <div>迟归首回 · {delayed.seconds} 秒 <b>{contacts[delayed.contact]} {delayed.amount}</b></div>
  </div>
}

// Other fixed-input experiments are for comparison only, not the saved playhead.
function SpellComparison() {
  const [holdBeat, setHoldBeat] = useState(timings[0])
  const comparison = simulateFrost({ holdBeat })
  const cast = comparison.events.find(e => e.move === '神')!
  return <div className="fr-experiment">
    <p>仍用照水，单留神通。冰甲将散时，选一拍试放，不改当前书签。</p>
    <div className="fr-hold">
      {timings.map(t => <button type="button" key={t} aria-pressed={holdBeat === t}
        data-action={'combat-hold-' + t} onClick={() => setHoldBeat(t)}>
        {t / 10} 秒 · {t === 33 ? '将散' : '已散'}
      </button>)}
    </div>
    <p aria-live="polite" data-trial-hold={holdBeat}>神通{contacts[cast.contact]} {cast.amount}，{comparison.seconds} 秒{comparison.outcome}。王余 {comparison.foeHp}，身余 {comparison.selfHp}。</p>
  </div>
}

const titles = { details: '逐击战报', conditions: '同敌条件与神通留拍', history: '交手录' }
type Sheet = { name: keyof typeof titles; trigger: HTMLButtonElement }

function Detail({ sheet, close, children }: { sheet: Sheet; close: () => void; children: ReactNode }) {
  const element = useRef<HTMLDialogElement>(null)
  const title = useId()
  useLayoutEffect(() => {
    const modal = element.current!
    modal.showModal()
    return () => {
      modal.close()
      sheet.trigger.focus({ preventScroll: true })
    }
  }, [sheet])
  return <dialog ref={element} aria-labelledby={title} className="fr-dialog"
    onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="fr-card">
      <header>
        <h2 id={title}>{titles[sheet.name]}</h2>
        <button type="button" data-action="combat-close" onClick={close}>合卷</button>
      </header>
      <div className="fr-body" data-local-scroll="" tabIndex={0}>{children}</div>
    </div>
  </dialog>
}

function Log({ report }: { report: FrostReport }) {
  return <ol className="fr-log">{report.events.map((event, index) =>
    <RecordRow key={index} event={event} index={index} />)}</ol>
}

function History({ reports }: { reports: CombatReports }) {
  const [trial, setTrial] = useState(!!reports.late)
  const report = trial && reports.late ? reports.late : reports.original
  return <>
    <div className="fr-hold">
      <button type="button" data-action="combat-record-original" aria-pressed={report === reports.original}
        onClick={() => setTrial(false)}>照水 · 原局</button>
      {reports.late && <button type="button" data-action="combat-record-late" aria-pressed={report === reports.late}
        onClick={() => setTrial(true)}>迟归 · 试胜</button>}
    </div>
    <div data-archive-report={report.options.style}>
      <p>游龙御剑 · {report.options.style}　{report.seconds} 秒{report.outcome} · {report.events.length} 击</p>
      <p>王余 {report.foeHp}　身余 {report.selfHp}。试影不领真赏。</p>
      <Log report={report} />
    </div>
  </>
}

export function CombatFeature({ bookmark, reports, onBookmark, active = true, readOnly = false }: CombatFeatureProps) {
  const [frame, setFrame] = useState(() => recover(bookmark))
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [localTrial, setLocalTrial] = useState<FrostReport | null>(() => frame.outcome === '胜' ? frame : null)
  const history = reports ?? { original, late: localTrial }
  const locked = useRef(false)
  const epoch = useRef(0)
  const paper = useRef<HTMLDivElement>(null)

  // An external restore/takeover supersedes an in-flight save from the previous session.
  useEffect(() => {
    epoch.current++
    setPlaying(false)
    setError('')
    setFrame(recover(bookmark))
  }, [bookmark])
  useEffect(() => {
    if (!active || readOnly) setPlaying(false)
    if (!active) setSheet(null)
  }, [active, readOnly])
  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])

  const commit = useCallback(async (next: FrostReport, auto = false) => {
    if (locked.current || readOnly || !active) return
    if (!auto) setPlaying(false)
    if (next.options.style === frame.options.style && next.events.length === frame.events.length) return
    const token = epoch.current
    locked.current = true
    setBusy(true)
    setError('')
    try {
      await onBookmark?.({ style: next.options.style, step: next.events.length })
      if (epoch.current !== token) return
      setFrame(next)
      if (!reports && next.outcome === '胜') setLocalTrial(next)
      if (next.outcome !== '进行中') setPlaying(false)
      if (paper.current) paper.current.scrollTop = 0
    } catch {
      if (epoch.current === token) {
        setError('书签未写入，仍停在原处。请检查写入权后重试。')
        setPlaying(false)
      }
    } finally {
      locked.current = false
      setBusy(false)
    }
  }, [active, frame, onBookmark, readOnly, reports])

  const ended = frame.outcome !== '进行中'
  const late = frame.options.style === '迟归'
  const disabled = busy || readOnly || !active
  const last = frame.events.at(-1)
  useEffect(() => {
    if (!playing || disabled || ended) return
    const next = advance(frame, 'next')
    // This timer only schedules presentation. Even same-tick contacts can be read separately.
    const gap = Math.max(400, (next.tick - frame.tick) * 1000 / FROST_HZ)
    const timer = window.setTimeout(() => void commit(next, true), gap)
    return () => window.clearTimeout(timer)
  }, [playing, disabled, ended, frame, commit])

  function show(name: Sheet['name'], event: MouseEvent<HTMLButtonElement>) {
    setPlaying(false)
    setSheet({ name, trigger: event.currentTarget })
  }

  function close() { setSheet(null) }

  function togglePlayback() {
    if (ended && !playing) void commit(recover({ style: frame.options.style, step: 0 }), true)
    setPlaying(v => !v)
  }

  return <section className="fr-trial" data-testid="combat" aria-label="同敌再战"
    data-trial-win={!!history.late} data-style={frame.options.style} data-event-count={frame.events.length} data-outcome={frame.outcome}
    data-rewards={frame.rewards.length} data-foe-hp={frame.foeHp} data-self-hp={frame.selfHp}
    data-seconds={frame.seconds} data-last-amount={last?.amount ?? 0} data-busy={busy} data-playing={playing}>
    <Pool frame={frame} />
    <div className="fr-paper">
      <div className="fr-scroll" data-local-scroll="" ref={paper}>
        <Passage frame={frame} />
        <div className="fr-traces">
          <div>原局冰痕 <small>点选回到那一击 · 秒</small></div>
          <div className="fr-times">
            {iceTraces.map(({ seconds, step }, i) => <button type="button" key={step} disabled={disabled}
              data-action={'combat-trace-' + i} aria-label={'回看原局 ' + seconds + ' 秒的冰痕'}
              aria-pressed={!late && step === frame.events.length}
              onClick={() => void commit(recover({ style: '照水', step }))}>{seconds}</button>)}
          </div>
        </div>
        <FirstReturn />
        <div className="fr-index">
          <button type="button" data-action="combat-details" aria-haspopup="dialog"
            onClick={e => show('details', e)}>逐击 · {frame.events.length}</button>
          <button type="button" data-action="combat-conditions" aria-haspopup="dialog"
            onClick={e => show('conditions', e)}>神通留拍</button>
          <button type="button" data-action="combat-history" aria-haspopup="dialog"
            onClick={e => show('history', e)}>{history.late ? '交手录 · 试胜' : '交手录'}</button>
        </div>
      </div>
      <div className="fr-actions" aria-busy={busy}>
        {error && <p role="alert">{error}</p>}
        <div className="fr-steps">
          <button type="button" data-action="combat-reset" disabled={disabled || !last}
            onClick={() => void commit(recover({ style: frame.options.style, step: 0 }))}>重看</button>
          <button type="button" data-action="combat-play" aria-pressed={playing} disabled={disabled && !playing}
            onClick={togglePlayback}>{playing ? '暂停' : ended ? '回放' : '播放'}</button>
          <button type="button" data-action="combat-next" disabled={disabled || ended} className={!ended ? 'fr-main' : ''}
            onClick={() => void commit(advance(frame, 'next'))}>下一击</button>
          <button type="button" data-action="combat-fast" disabled={disabled || ended}
            onClick={() => void commit(advance(frame, 'fast'))}>快进</button>
        </div>
        <button type="button" data-action={late ? 'combat-original' : 'combat-late'} className={ended ? 'fr-main' : ''}
          disabled={disabled} onClick={() => void commit(late ? original : recover({ style: '迟归', step: 0 }))}>
          {late ? '回到照水原局' : '改用迟归 · 同敌再战'}
        </button>
        <small>试影不领真赏，不动真物</small>
      </div>
    </div>
    {sheet && <Detail sheet={sheet} close={close}>
      {sheet.name === 'details' ? <>
        <p>游龙御剑 · {frame.options.style}　已见 {frame.events.length} 击</p>
        <button type="button" data-action="combat-last" disabled={disabled} onClick={() => {
          close()
          void commit(recover({ style: '照水', step: lastEight }))
        }}>观原局最后八秒</button>
        <Log report={frame} />
      </> : sheet.name === 'history' ? <History reports={history} /> : <>
        <p>玄冥妖尊，冰甲合时承伤 24%，散后半秒承伤 132%。两局均守潭心，攻、体、神通各 {frame.options.attack}。无药、无护、无援，不用战技与化解。</p>
        <SpellComparison />
      </>}
    </Detail>}
  </section>
}
