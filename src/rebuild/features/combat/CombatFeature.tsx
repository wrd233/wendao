import { useCallback, useEffect, useRef, useState } from 'react'
import { FROST_HZ, simulateFrost, type FrostEvent, type FrostReport } from '../../../game/combat'
import { Pool } from './Pool'
import { advance, iceTraces, original, recover, type CombatBookmark } from './trial'
import './frost.css'

export interface CombatFeatureProps {
  bookmark?: CombatBookmark | null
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
const timings = [33, 34].map(holdBeat => {
  const run = simulateFrost({ holdBeat })
  return { holdBeat, cast: run.events.find(e => e.move === '神')!, seconds: run.seconds, outcome: run.outcome }
})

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
  const [comparison, setComparison] = useState(timings[0])
  const { cast } = comparison
  return <div className="fr-experiment">
    <p>仍用照水，单留神通。冰甲将散时，选一拍试放，不改当前书签。</p>
    <div className="fr-hold">
      {timings.map(t => <button key={t.holdBeat} aria-pressed={comparison === t}
        data-action={'combat-hold-' + t.holdBeat} onClick={() => setComparison(t)}>
        {t.cast.seconds} 秒 · {t.cast.contact === '冰' ? '将散' : '已散'}
      </button>)}
    </div>
    <p aria-live="polite">神通{contacts[cast.contact]} {cast.amount}，{comparison.seconds} 秒{comparison.outcome}。</p>
  </div>
}

export function CombatFeature({ bookmark, onBookmark, active = true, readOnly = false }: CombatFeatureProps) {
  const [frame, setFrame] = useState(() => recover(bookmark))
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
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
  }, [active, frame, onBookmark, readOnly])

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

  function pauseOnOpen(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (event.currentTarget.open) setPlaying(false)
  }

  function togglePlayback() {
    if (ended && !playing) void commit(recover({ style: frame.options.style, step: 0 }), true)
    setPlaying(v => !v)
  }

  return <section className="fr-trial" data-testid="combat" aria-label="同敌再战"
    data-style={frame.options.style} data-event-count={frame.events.length} data-outcome={frame.outcome}
    data-rewards={frame.rewards.length} data-foe-hp={frame.foeHp} data-self-hp={frame.selfHp}
    data-seconds={frame.seconds} data-last-amount={last?.amount ?? 0} data-busy={busy} data-playing={playing}>
    <Pool frame={frame} />
    <div className="fr-paper">
      <div className="fr-scroll" ref={paper}>
        <Passage frame={frame} />
        <div className="fr-traces">
          <div>原局冰痕 <small>点选回到那一击 · 秒</small></div>
          <div className="fr-times">
            {iceTraces.map(({ seconds, step }, i) => <button key={step} disabled={disabled}
              data-action={'combat-trace-' + i} aria-label={'回看原局 ' + seconds + ' 秒的冰痕'}
              aria-pressed={!late && step === frame.events.length}
              onClick={() => void commit(recover({ style: '照水', step }))}>{seconds}</button>)}
          </div>
        </div>
        <FirstReturn />
        <details onToggle={pauseOnOpen}>
          <summary data-action="combat-details">逐击战报 · 已见 {frame.events.length} 击</summary>
          <button data-action="combat-last" disabled={disabled}
            onClick={() => void commit(recover({ style: '照水', step: lastEight }))}>观原局最后八秒</button>
          <ol className="fr-log">{frame.events.map((event, index) =>
            <RecordRow key={index} event={event} index={index} />)}</ol>
        </details>
        <details onToggle={pauseOnOpen}>
          <summary data-action="combat-conditions">同敌条件与神通留拍</summary>
          <p>攻、体、神通各 {frame.options.attack}，原局与试影均守潭心。无药、无护、无援，不用战技与化解。每六秒冰甲收合两次，露白各半秒。</p>
          <SpellComparison />
        </details>
      </div>
      <div className="fr-actions" aria-busy={busy}>
        {error && <p role="alert">{error}</p>}
        <div className="fr-steps">
          <button data-action="combat-reset" disabled={disabled || !last}
            onClick={() => void commit(recover({ style: frame.options.style, step: 0 }))}>重看</button>
          <button data-action="combat-play" aria-pressed={playing} disabled={disabled && !playing}
            onClick={togglePlayback}>{playing ? '暂停' : ended ? '回放' : '播放'}</button>
          <button data-action="combat-next" disabled={disabled || ended} className={!ended ? 'fr-main' : ''}
            onClick={() => void commit(advance(frame, 'next'))}>下一击</button>
          <button data-action="combat-fast" disabled={disabled || ended}
            onClick={() => void commit(advance(frame, 'fast'))}>快进</button>
        </div>
        <button data-action={late ? 'combat-original' : 'combat-late'} className={ended ? 'fr-main' : ''}
          disabled={disabled} onClick={() => void commit(late ? original : recover({ style: '迟归', step: 0 }))}>
          {late ? '回到照水原局' : '改用迟归 · 同敌再战'}
        </button>
        <small>试影不领真赏，不动真物</small>
      </div>
    </div>
  </section>
}
