import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { isHidden, maxShelf } from '../../../engine/marketDao/session'
import { displacedSeat, type Lesson } from '../../../engine/marketDao/lesson'
import type { Action, Beat, Good, Score, Session } from '../../../engine/marketDao/types'
import type { PowerMode } from '../../../utils/powerProfile'
import { AntiqueGauge, AntiqueObject, AntiqueRise, AntiqueSeal } from './AntiqueArt'
import { sound } from './inkSound'
import { useDirectTouch } from './useDirectTouch'
import { AppraisalSheet } from './AppraisalSheet'

const watches = ['一更 · 子初', '二更 · 子正', '三更 · 丑初', '四更 · 丑正', '五更 · 寅初']
const kinds = ['玉器', '青铜', '古瓷', '丹符', '异宝']
const condition = { 素坯: '', 包浆古韵: '古', 点翠贴金: '金', 裂纹赝品: '赝', 血契异珍: '契' }
const seats = [0, 1, 2, 3, 4]

export function valueOf(n: number) {
  if (n >= 100000000) return Number((n / 100000000).toFixed(2)) + '亿'
  const [units, fraction] = n.toString().split('.')
  return units.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (fraction ? '.' + fraction : '')
}
export function goodLabel(g: Good) {
  return [g.name, g.era + g.kind, g.finish, g.finish === '裂纹赝品' ? '货底为零' : '本价' + g.value].join('，')
}

interface Playback {
  beat?: Beat
  sequence: number
  power: PowerMode
  fast: boolean
}
interface TableProps extends Playback {
  run: Session
  lesson: Lesson | null
  blocked: boolean
  selected: string[]
  select: (ids: string[]) => void
  send: (a: Action) => void
  preview: Score
  info: () => void
  exit: () => void
  again: () => void
  faster: () => void
}

function Tag({ beat, sequence, fast, power }: Playback) {
  if (!beat) return null
  return <AntiqueRise key={sequence} beat={beat} fast={fast} power={power} />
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

function Seats({ run, blocked, lesson, send, ...fx }: TableProps) {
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
      // A swipe immediately followed by a tap need not synthesize a click.
      // Only the primary contact releases this stroke; keyboard clicks stay native.
      const touch = e.pointerType === 'touch' || e.pointerType === 'pen'
      suppressClick.current = t.moved || touch
      if (t.moved) move(from, over)
      else if (touch && !locked) inspect(from)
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
  return <>
    <div className="ad-seats">
      {drag && drag.over >= 0 && <span className="ad-guide-seat" aria-hidden style={{ left: (drag.over * 20 + 1) + '%' }} />}
      {seats.map(i => {
        const r = run.relics[i]
        if (!r) return <div className="ad-vacant" aria-hidden key={i}><i>空</i></div>
        const sounding = fx.beat?.kind === 'relic' && fx.beat.index === i
        return <button key={r.id} data-relic={i} data-relic-id={r.id} data-rarity={r.rarity} className="ad-relic"
          data-lit={sounding} data-over={drag?.over === i} data-held={drag?.from === i}
          style={seatPosition(i)}
          disabled={locked} aria-label={r.name + '，' + r.text + '第' + (i + 1) + '席，左右移位'}
          onKeyDown={e => arrow(e, i)} onPointerDown={start} onPointerMove={e => point(e, i)}
          onPointerUp={e => point(e, i, true)} onPointerCancel={cancel} onLostPointerCapture={cancel}
          onClick={e => { if (!suppressClick.current || e.detail === 0) inspect(i); suppressClick.current = false }}>
          <span className="ad-seal"><AntiqueSeal key={sounding ? fx.sequence : 0} relic={r} /></span>
          <b>{r.name}</b>
          {sounding && <Tag {...fx} />}
        </button>
      })}
    </div>
    {tool && show !== null && <AppraisalSheet title={tool.name} close={() => inspect(null)}>
      <div className="ad-inspect"><div><AntiqueSeal relic={tool} /></div>
        <strong>{tool.school} · 第{show + 1}席</strong><p>{tool.text}</p>
        <p>左边的先响。按住秘器，拖去想坐的那一席。</p>
        <div className="ad-row">
          <button disabled={show === 0} onClick={() => move(show, show - 1)}>向左移</button>
          <button disabled={show + 1 === run.relics.length} onClick={() => move(show, show + 1)}>向右移</button>
        </div>
      </div>
    </AppraisalSheet>}
  </>
}

function Goods({ run, selected, select, blocked, lesson, ...fx }: TableProps) {
  const tap = useDirectTouch()
  const [ordered, setOrdered] = useState(false)
  const covered = run.hand.filter(g => isHidden(run, g))
  const hand = ordered ? [...covered, ...run.hand.filter(g => !isHidden(run, g))
    .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))] : run.hand
  const max = maxShelf(run)
  function pick(g: Good) {
    if (blocked) return
    const next = selected.includes(g.id) ? selected.filter(id => id !== g.id) : [...selected, g.id]
    if (next.length > max) return
    sound('place', next.length)
    select(next)
  }
  return <>
    <div className="ad-shelf">
      {seats.map(i => {
        const g = run.hand.find(t => t.id === selected[i])
        if (!g) return <div key={i} className="ad-empty" aria-hidden>{i >= max ? '封' : ''}</div>
        const lit = fx.beat?.kind === 'good' && fx.beat.index === i
        const masked = isHidden(run, g) && !(fx.beat && fx.beat.kind !== 'pattern' && (fx.beat.kind !== 'good' || fx.beat.index >= i))
        return <button type="button" className="ad-lot" data-shelf={i} data-lit={lit} disabled={blocked || !!lesson}
          key={g.id} aria-label={'撤下' + (masked ? '蒙尘奇货' : goodLabel(g))} {...tap(() => pick(g))}>
          <span className="ad-object"><AntiqueObject good={g} hidden={masked} /></span>
          <span>{masked ? '蒙尘' : g.name}</span>
          {lit && <Tag {...fx} />}
        </button>
      })}
    </div>
    <div className="ad-hand">
      {hand.map(g => {
        const picked = selected.includes(g.id)
        const hidden = isHidden(run, g)
        return <button key={g.id} className="ad-good" data-good={g.id} aria-pressed={picked}
          aria-label={hidden ? '蒙尘奇货' : goodLabel(g)} data-kind={hidden ? '' : g.kind}
          disabled={blocked || (!!lesson && (lesson.step !== 1 || !lesson.pair.includes(g.id))) ||
            (!picked && selected.length >= max)}
          {...tap(() => pick(g))}>
          <span className="ad-object"><AntiqueObject good={g} hidden={hidden} compact /></span>
          <b>{hidden ? '蒙尘' : g.name}</b>
          <small>{hidden ? '未见真容' : g.era + ' · ' + g.kind}</small>
          {!hidden && condition[g.finish] && <em data-mark={condition[g.finish]}>{condition[g.finish]}</em>}
          {picked && <i>{selected.indexOf(g.id) + 1}</i>}
        </button>
      })}
    </div>
    <footer className="ad-dock">
      <button {...tap(() => { setOrdered(!ordered); sound('switch', 0) })} disabled={blocked || !!lesson}
        aria-pressed={ordered}>{ordered ? '原样摆回' : '按类理货'}</button>
      <button data-hammer className="ad-hammer" {...tap(() => fx.send({ type: 'hammer', ids: selected }))}
        disabled={blocked || !selected.length || !!lesson && lesson.step !== 2}>
        <span>落槌估价</span><small>余 {run.hammers} 槌</small>
      </button>
      <button disabled={blocked || !run.swaps || !!lesson} {...tap(() => fx.send({ type: 'swap', ids: selected }))}>
        换货重挑<small>{run.swaps ? selected.length ? '换 ' + Math.min(selected.length, run.stock.length - run.hand.length) + ' 件' : '尽换 ' + Math.min(run.hand.length, run.stock.length - run.hand.length) + ' 件' : '已换过'}</small>
      </button>
    </footer>
  </>
}

export function AppraisalTable(props: TableProps) {
  const tap = useDirectTouch()
  const { lesson, run, beat, preview, blocked, selected } = props
  const final = beat?.kind === 'total'
  const total = run.score + (final ? preview.total : 0)
  const masked = selected.some(id => run.hand.some(g => g.id === id && isHidden(run, g)))
  const beforeRelics = preview.beats.filter(t => t.kind === 'pattern' || t.kind === 'good').at(-1)
  const view = beat || beforeRelics
  const third = run.watch === 3 ? '大掌柜' : run.watch === 5 ? '名门夜拍' : '行话谱'
  return <div className="ad-play">
    <header className="ad-edge">
      <div className="ad-watch">
        <b>{watches[run.watch - 1]}</b>
        <button disabled={blocked || !!lesson} {...tap(props.info)}>{run.rules[0]?.name ?? third}{run.rules.length > 1 ? ' 等' : ''} 〉</button>
      </div>
      <div className="ad-meter">
        <p><span>压舱</span><strong>{valueOf(total)}</strong><span> / {valueOf(run.target)}</span></p>
        <AntiqueGauge score={total} target={run.target} burst={final && total >= run.target} />
      </div>
      <div className="ad-taps">
        <span>{run.silver} 两</span>
        <button {...tap(props.faster)} aria-label={props.fast ? '疾算 2×' : '常速'} disabled={!!lesson}>{props.fast ? '疾算 2×' : '常速'}</button>
        <button onClick={props.again} aria-label="重温演练" disabled={blocked || !!lesson}>演练</button>
        <button onClick={props.exit} aria-label="离开" disabled={blocked || !!lesson}>离开</button>
      </div>
    </header>
    <Seats {...props} />
    <section className="ad-abacus" data-final={final} data-resonating={beat?.kind === 'relic'} aria-live="polite">
      <span className="ad-pattern">{preview.beats.length ? preview.pattern : '博古架'}</span>
      <span className="ad-base"><small>货底</small><b>{view ? valueOf(view.base) : '—'}</b></span>
      <i>×</i>
      <span className="ad-eye" data-long={view && valueOf(view.eye).length > 7}><b>{view ? valueOf(view.eye) : '—'}</b><small>眼力</small></span>
      <span className="ad-note">{final ? '+' + valueOf(preview.total) : beat?.kind === 'rule' ? beat.label :
        masked && !beat ? '蒙尘待揭' : selected.length ?
          !beat && !lesson ? '估 ' + valueOf(preview.total) : '已上架 ' + selected.length + ' 件' : run.last ? '上槌 ' + valueOf(run.last.total) : '请君掌眼'}</span>
    </section>
    <Goods {...props} />
  </div>
}
