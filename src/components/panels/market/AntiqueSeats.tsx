import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Action, Beat, Session } from '../../../engine/marketDao/pokerTypes'
import { displacedSeat, type Lesson } from '../../../engine/marketDao/pokerLesson'
import { relicBadge } from '../../../engine/marketDao/pokerScore'
import { treasureOrigin } from '../../../data/marketDao/legacyTreasures'
import type { PowerMode } from '../../../utils/powerProfile'
import { AntiqueRise, AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'

const seats = [0, 1, 2, 3, 4]

function Resonance({ from, to }: { from: number; to: number }) {
  const x = from * 100 + 50, end = to * 100 + 50
  const line = 'M' + x + ' 45 Q' + (x + end) / 2 + ' -6 ' + end + ' 45'
  return <svg className="ad-resonance" viewBox="0 0 500 100" preserveAspectRatio="none"
    aria-hidden="true" fill="none" data-from={from} data-to={to}>
    <path d={line} stroke="#56dabe" opacity=".44" strokeWidth="7" />
    <path d={line} stroke="#ffdc83" strokeWidth="2.8" />
    <path d={line} stroke="#e9ffeb" pathLength={100} className="ad-zing" strokeWidth="2" />
  </svg>
}

interface Stroke {
  id: number
  start: number
  startY: number
  centers: number[]
  top: number
  bottom: number
  moved: boolean
}

export function AntiqueSeats({ run, blocked, lesson, send, ...fx }: {
  run: Session; lesson: Lesson | null; blocked: boolean; send: (a: Action) => void
  power: PowerMode; fast: boolean; beat?: Beat; sequence: number
}) {
  const [show, inspect] = useState<number | null>(null)
  const stroke = useRef<Stroke | null>(null)
  const suppressClick = useRef(false)
  const [drag, setDrag] = useState<{ from: number; over: number; delta: number; pitch: number } | null>(null)
  const locked = blocked || !!lesson && (lesson.step !== 3 || lesson.improved)

  function move(from: number, to: number) {
    if (locked || from === to || to < 0 || to >= run.relics.length) return
    inspect(null)
    send({ type: 'move', from, to })
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (locked || !e.isPrimary || e.button !== 0 || stroke.current) return
    const bar = e.currentTarget.parentElement!
    const { top, bottom } = bar.getBoundingClientRect()
    const centers = Array.from(bar.querySelectorAll('[data-relic]'), node => {
      const { left, width } = node.getBoundingClientRect()
      return left + width / 2
    })
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = { id: e.pointerId, start: e.clientX, startY: e.clientY, top, bottom, centers, moved: false }
    suppressClick.current = false
  }
  function point(e: PointerEvent<HTMLButtonElement>, from: number, finish = false) {
    const t = stroke.current
    if (!t || e.pointerId !== t.id) return
    const delta = e.clientX - t.start
    if (Math.max(Math.abs(delta), Math.abs(e.clientY - t.startY)) >= 7) t.moved = true
    const over = displacedSeat(t.start, e.clientX, t.centers, e.clientY, t.top, t.bottom)
    if (finish) {
      stroke.current = null
      setDrag(null)
      // Only a drag commits on release. A tap opens the overlaid sheet on
      // its native click, never exposing the sheet to that same click.
      suppressClick.current = t.moved
      if (t.moved) move(from, over)
    } else if (t.moved) setDrag({ from, over, delta, pitch: t.centers.length > 1 ? t.centers[1] - t.centers[0] : 0 })
  }
  function cancel(e: PointerEvent<HTMLButtonElement>) {
    if (stroke.current?.id !== e.pointerId) return
    stroke.current = null
    suppressClick.current = true
    setDrag(null)
  }
  function arrow(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    move(index, index + (e.key === 'ArrowLeft' ? -1 : 1))
  }
  function seatPosition(i: number) {
    if (!drag) return
    const { from, over, delta, pitch } = drag
    if (i === from) {
      const lift = lesson || fx.power === 'still' ? '' : ' translateY(-7px) scale(1.08)'
      return { transform: 'translateX(' + delta + 'px)' + lift }
    }
    if (over < 0) return
    // Mirror the engine's splice, not a swap. Open the destination under the finger.
    if (i > from && i <= over) return { transform: 'translateX(-' + pitch + 'px)' }
    if (i < from && i >= over) return { transform: 'translateX(' + pitch + 'px)' }
  }
  const tool = show !== null ? run.relics[show] : undefined
  const strokeBeat = fx.beat?.kind === 'relic' ? fx.beat : undefined
  const copy = strokeBeat?.echo
  return <>
    <div className="ad-seats" aria-label="案头掌眼秘器">
      {strokeBeat && copy !== undefined && copy !== strokeBeat.index &&
        <Resonance key={fx.sequence} from={strokeBeat.index} to={copy} />}
      {drag && drag.over >= 0 && <span className="ad-guide-seat" aria-hidden style={{ left: (drag.over * 20 + 1) + '%' }} />}
      {seats.map(i => {
        const r = run.relics[i]
        if (!r) return <div className="ad-vacant" aria-hidden key={'vacant-' + i}><i>空</i></div>
        const sounding = strokeBeat?.index === i
        const badge = relicBadge(run, i)
        // Counting letters alone misses a copied six-character inscription:
        // “照·首牌再响二次” is wider than “照·+20底 +2眼”.
        const width = [...badge].reduce((n, c) => n + (/[0-9.+·× ]/.test(c) ? .58 : 1), 0)
        const ringing = sounding || copy === i
        return <button key={'relic-' + r.id} data-relic={i} data-relic-id={r.id} data-rarity={r.rarity} className="ad-relic"
          data-lit={ringing} data-echo={copy === i} data-over={drag?.over === i} data-held={drag?.from === i}
          style={seatPosition(i)}
          disabled={locked} aria-label={r.name + '，' + badge + '。' + r.text + '第' + (i + 1) + '席，左右移位'}
          onKeyDown={e => arrow(e, i)} onPointerDown={start} onPointerMove={e => point(e, i)}
          onPointerUp={e => point(e, i, true)} onPointerCancel={cancel} onLostPointerCapture={cancel}
          onClick={e => { if (!suppressClick.current || e.detail === 0) inspect(i); suppressClick.current = false }}>
          <span className="ad-seal"><AntiqueSeal key={ringing ? fx.sequence + 1 : 0} relic={r} /></span>
          <b>{r.name}</b>
          <span data-growth={badge} data-long={width >= 5.9} data-dense={width > 7.1} key={badge}>{badge}</span>
          {sounding && <AntiqueRise key={fx.sequence} beat={strokeBeat} fast={fx.fast} power={fx.power} />}
        </button>
      })}
    </div>
    {tool && show !== null && <AppraisalSheet title={tool.name} close={() => inspect(null)}>
      <div className="ad-inspect"><div><AntiqueSeal relic={tool} /></div>
        <strong>{tool.school} · 第{show + 1}席　{relicBadge(run, show)}</strong>
        {treasureOrigin(tool.art) && <small>{treasureOrigin(tool.art)}</small>}
        <p>{tool.text}</p>
        <p>从左向右依次鸣响。按住秘器，拖去想坐的那一席。</p>
        <div className="ad-row">
          <button disabled={show === 0} onClick={() => move(show, show - 1)}>向左移</button>
          <button disabled={show + 1 === run.relics.length} onClick={() => move(show, show + 1)}>向右移</button>
        </div>
      </div>
    </AppraisalSheet>}
  </>
}
