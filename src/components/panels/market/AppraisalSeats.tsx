import { useRef, useState, type PointerEvent } from 'react'
import { displacedSeat } from '../../../engine/marketDao/pokerLesson'
import { relicBadge } from '../../../engine/marketDao/pokerScore'
import { seatLimit, type V3Session } from '../../../engine/marketDao/pokerV3Types'
import { tagsOf } from '../../../engine/marketDao/pokerV3Shop'
import type { Action, Beat } from '../../../engine/marketDao/pokerTypes'
import { AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'

export function AppraisalSeats({ run, blocked, send, beat }: {
  run: V3Session; blocked: boolean; send: (a: Action) => void; beat?: Beat
}) {
  const [seat, inspect] = useState(-1)
  const drag = useRef<{ id: number; start: number; centers: number[]; top: number; bottom: number } | null>(null)
  const suppress = useRef(false)
  const [over, hover] = useState(-1)
  const max = seatLimit(run)
  const tool = run.relics[seat]
  function move(from: number, to: number) {
    if (blocked || to < 0 || to >= run.relics.length || from === to) return
    inspect(-1)
    send({ type: 'move', from, to })
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (blocked || !e.isPrimary || e.button !== 0) return
    const bar = e.currentTarget.parentElement!
    const { top, bottom } = bar.getBoundingClientRect()
    const centers = Array.from(bar.querySelectorAll('[data-relic]'), node => {
      const rect = node.getBoundingClientRect()
      return rect.left + rect.width / 2
    })
    suppress.current = false
    drag.current = { id: e.pointerId, start: e.clientX, centers, top, bottom }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function dragTo(e: PointerEvent<HTMLButtonElement>, from: number, release = false) {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const to = displacedSeat(d.start, e.clientX, d.centers, e.clientY, d.top, d.bottom)
    suppress.current ||= Math.abs(d.start - e.clientX) >= 7
    if (release) {
      drag.current = null
      hover(-1)
      move(from, to)
    } else hover(to)
  }
  return <div className="ad-seats v3-seats" data-local-scroll style={{ gridTemplateColumns: 'repeat(' + Math.max(1, max) + ', minmax(64px,1fr))' }}>
    {!max && <p>本关禁用秘器</p>}
    {Array.from({ length: max }, (_, i) => {
      const r = run.relics[i]
      if (!r) return <div className="ad-vacant" key={i}><i>空</i></div>
      const badge = run.muted === i ? '本手禁用' : r.fragile === 0 ? '失效' : r.fragile ? '余' + r.fragile + '市' :
        r.rental ? '租3两' : r.bound ? '绑死' : relicBadge(run, i) || (r.growth ? '×' + (1 + r.growth / 100) : '')
      return <button className="ad-relic" key={i} data-relic={i} data-rarity={r.rarity} data-relic-id={r.id}
        data-lit={beat?.kind === 'relic' && (beat.index === i || beat.echo === i)}
        disabled={blocked} data-over={over === i}
        onPointerDown={start} onPointerMove={e => dragTo(e, i)} onPointerUp={e => dragTo(e, i, true)}
        onLostPointerCapture={() => { drag.current = null; hover(-1) }}
        onClick={e => { if (!suppress.current || !e.detail) inspect(i) }} aria-label={r.name + '，' + tagsOf(r) + '，' + r.text}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            move(i, i + (e.key === 'ArrowLeft' ? -1 : 1))
          }
        }}>
        <span className="ad-seal"><AntiqueSeal relic={r} /></span>
        <b>{r.name}</b><span data-growth={badge}>{badge}</span>
      </button>
    })}
    {tool && <AppraisalSheet title={tool.name} close={() => inspect(-1)}>
      <div className="ad-inspect"><div><AntiqueSeal relic={tool} /></div>
        <strong>第{seat + 1}席 · {tool.school}　{tagsOf(tool)}</strong>
        <p>{tool.text}</p><p>按住拖动或用方向键换位，秘器从左往右生效。{relicBadge(run, seat)}</p>
        <div className="ad-row">
          <button disabled={!seat} onClick={() => move(seat, seat - 1)}>向左移</button>
          <button disabled={seat === run.relics.length - 1} onClick={() => move(seat, seat + 1)}>向右移</button>
        </div>
      </div>
    </AppraisalSheet>}
  </div>
}
