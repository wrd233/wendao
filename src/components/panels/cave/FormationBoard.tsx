import {
  memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type PointerEvent as ReactPointerEvent,
} from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { LESSONS, type LessonStep } from '../../../data/caveDao/story'
import {
  chooseOffer, movePiece, pieceAt, previewMove, reroll, REROLL_COST, SEALS,
  type FormationState, type Offer, type Piece, type Preview,
} from '../../../engine/caveDao'
import { FormationCanvas } from './FormationCanvas'
import {
  cellCorners, cellPoint, formationLayout, hitCell, type FormationLayout, type Point,
} from './formationProjection'
import {
  cellStyle, ELEMENT_NAMES, followsLesson, landing, loupePosition, nameAt, nextCell, reaction, shortName,
} from './formationHands'

interface Props {
  game: FormationState
  step: LessonStep | null
  solved: boolean
  paused: boolean
  start: () => void
  changed: () => void
  solve: () => void
}
interface Press {
  pointer: number
  start: Point
  grip: number
  from: number | null
  offer?: number
  trial: FormationState
  moved: boolean
}
interface Aim {
  from: number | null
  to: number | null
  preview: Preview | null
  piece?: Piece
  dragging: boolean
}

function coordinates(event: ReactPointerEvent, target: HTMLElement): Point {
  const rect = target.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function Inscription({ offer }: { offer: Offer }) {
  return <>
    <span className="wfl-coin" aria-hidden="true">
      {offer.kind === 'upgrade' ? '升' : offer.kind === 'seal' ? '印' : ELEMENT_NAMES[offer.element]}
    </span>
    <b>{offer.name}</b>
    <small>{offer.description}</small>
  </>
}

function Spotlight({ layout, step, solved, carrying }: {
  layout: FormationLayout; step: LessonStep; solved: boolean; carrying: boolean
}) {
  const mask = useId()
  const { from, to, cells } = LESSONS[step]
  const a = cellPoint(layout, from), b = cellPoint(layout, to)
  const dx = b.x - a.x, dy = b.y - a.y
  const arc = Math.min(layout.cellWidth * .55, 42)
  const cx = (a.x + b.x) / 2 + (step === 2 ? -arc : arc)
  const cy = (a.y + b.y) / 2 - (step === 4 ? arc : 0)
  const ring = (cell: number, inset: number) =>
    cellCorners(layout, cell, 1, inset).map(p => p.x + ',' + p.y).join(' ')
  // Cut a window into the scrim instead of drawing a duplicate control.
  return <svg className="wfl-light" viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true">
    <defs>
      <mask id={mask}>
        <rect width="100%" height="100%" fill="white" />
        {cells.map(i => <polygon key={i} points={ring(i, -.12)} fill="black" />)}
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="#020f18" mask={`url(#${mask})`} opacity={solved ? .32 : .6} />
    {!solved && !carrying && from >= 0 && <>
      <polygon points={ring(from, .025)} fill="none" stroke="#fcdd85" strokeWidth="1.6" />
      <polygon points={ring(to, .025)} fill="#f6c65712" stroke="#ffdf86" strokeWidth="2.5" />
      <path d={`M${a.x} ${a.y}Q${cx} ${cy} ${b.x} ${b.y}`}
        className="wfl-trace" stroke="#ffe298" strokeLinecap="round" strokeWidth="2" strokeDasharray="5 7" fill="none" />
      <path d="M0 -6L5 0 0 6 -5 0Z" transform={`translate(${b.x} ${b.y})`}
        fill="#fff3bb" stroke="#a4773d" />
    </>}
    {(solved || from < 0) && cells.filter(cell => !solved || step === 4 || cell !== from).map(cell =>
      <polygon key={cell} points={ring(cell, .03)} fill="none" stroke="#edcd7a" opacity=".75" />)}
    {dx === 0 && dy !== 0 && !solved && !carrying && <text x={a.x + (step === 2 ? -1 : 1) * (layout.cellWidth * .6 + 10)}
      y={a.y + 4} textAnchor={step === 2 ? 'end' : 'start'} fill="#ffe8aa">从此处</text>}
  </svg>
}

// A second, tiny view of the actual proposed layout sits in the sky. The
// finger may cover a whole tile on a phone, particularly the back half of a
// four-cell wonder. The seal still shows its footprint and the live links.
const LandingSeal = memo(function LandingSeal({ game, target, size, preview }: {
  game: FormationState; target: number; size: number; preview: Preview | null
}) {
  const plan = preview?.valid ? preview : game
  const n = game.size
  const x = (i: number) => i % n
  const y = (i: number) => Math.floor(i / n)
  const mid = (i: number) => (plan.pieces.find(p => p.cell === i)?.size ?? 1) / 2
  return <svg className="wfl-loupe" viewBox={'0 0 ' + n + ' ' + n}>
    {Array.from({ length: n * n }, (_, i) =>
      <circle key={i} cx={x(i) + .5} cy={y(i) + .5} r=".095" fill="#82afa686" />)}
    {plan.links.map(({ from, to, kind }) =>
      <line key={from + '-' + to} x1={x(from) + mid(from)} y1={y(from) + mid(from)}
        x2={x(to) + mid(to)} y2={y(to) + mid(to)}
        stroke={kind === 'clash' ? '#ff8e7c' : kind === 'grow' ? '#60ffbf' : '#ffe49a'}
        strokeWidth={from === target || to === target ? .24 : .12} />)}
    {plan.pieces.map(p =>
      <circle key={p.id} cx={x(p.cell) + p.size / 2} cy={y(p.cell) + p.size / 2}
        r={p.size * .25} fill="#f9ebc2" />)}
    <rect x={x(target) + .08} y={y(target) + .08} width={size - .16} height={size - .16}
      fill="currentColor" fillOpacity=".45" stroke="currentColor" strokeWidth=".18" />
  </svg>
})

/** Pointer and keyboard share the same local landing transaction. The real
 * draft is not taken until release: dragging a slip out and back costs nothing. */
export function FormationBoard({ game, step, solved, paused, start, changed, solve }: Props) {
  const field = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const press = useRef<Press | null>(null)
  const [layout, sizeTo] = useState(() => formationLayout(window.innerWidth, window.innerHeight, game.size))
  const [selected, select] = useState<number | null>(null)
  const [aim, setAim] = useState<Aim>()
  const [notice, tell] = useState('')
  const [cursor, focus] = useState(0)
  const arranging = game.phase === 'arrange'
  const picking = arranging && !game.picked
  const tiles = useMemo(() => Array.from({ length: game.size ** 2 }, (_, i) => ({
    piece: pieceAt(game, i), style: cellStyle(layout, i),
  })), [game.size, game.pieces, layout])
  useEffect(() => {
    if (!notice) return
    const fade = setTimeout(() => tell(''), 1750)
    return () => clearTimeout(fade)
  }, [notice])
  const guided = step && LESSONS[step]
  const allowed = arranging && !paused && (!step || (!solved && step !== 3))
  const source = aim?.from ?? selected
  const target = aim?.to ?? null
  const preview = aim?.preview ?? null
  const held = aim?.piece ?? (source === -1 ? game.pending : source !== null ? pieceAt(game, source) : undefined)
  const proposed = target !== null && preview ? reaction(game, preview, target) : ''
  const caption = preview?.valid === false && proposed.length > 12
    ? held?.size === 2 ? '需四格连成一方' : '另择空位或同阶合一'
    : proposed
  const examined = target === null ? undefined : pieceAt(game, target)
  const study = held ?? examined

  useLayoutEffect(() => {
    const node = field.current!
    const measure = () => {
      const { width, height } = node.getBoundingClientRect()
      if (width && height) sizeTo(formationLayout(width, height, game.size))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [game.size])

  function cancel() {
    press.current = null
    setAim(undefined)
  }
  useLayoutEffect(() => {
    function abort() { cancel(); select(null); tell('') }
    function escape(e: globalThis.KeyboardEvent) {
      if (e.key !== 'Escape' || !press.current) return
      e.preventDefault()
      e.stopPropagation()
      abort()
    }
    abort()
    focus(step && LESSONS[step].from >= 0 ? LESSONS[step].from : 0)
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', abort)
    document.addEventListener('visibilitychange', abort)
    return () => {
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('blur', abort)
      document.removeEventListener('visibilitychange', abort)
    }
  }, [game, game.phase, step, paused, solved])

  function inspect(trial: FormationState, from: number | null, to: number | null, dragging: boolean) {
    setAim(current => {
      if (current?.from === from && current.to === to && current.dragging === dragging) return current
      const piece = from === null ? undefined : from < 0 ? trial.pending ?? undefined : pieceAt(trial, from)
      const preview = to === null || from === null || from === to ? null
        : previewMove(trial, from, to)
      if (preview && to !== null && from !== null && !followsLesson(step, from, to)) {
        return { from, to, piece, dragging, preview: { ...preview, valid: false, action: 'blocked', hint: '试试金框里的一格' } }
      }
      return { from, to, piece, preview, dragging }
    })
  }

  function take(index: number) {
    if (!allowed || step || game.picked) return
    const offer = game.offers[index]
    if (!offer || !chooseOffer(game, index)) return
    select(game.pending ? -1 : null)
    setAim(undefined)
    tell(game.pending ? '' : '已得' + offer.name + ' · ' + offer.description)
    inkSynth.play({ kind: 'seal' })
    changed()
  }

  function drop(from: number, to: number, slip?: Press) {
    if (!allowed || from === to) return
    if (!followsLesson(step, from, to)) {
      tell('照着金框试一试。')
      return
    }
    const plan = previewMove(slip?.trial ?? game, from, to)
    if (!plan.valid) {
      tell(plan.hint || '此处放不下')
      return
    }
    const feedback = reaction(game, plan, to)
    if (slip?.offer !== undefined && !chooseOffer(game, slip.offer)) return
    const gained = plan.ring.length > game.ring.length
    if (movePiece(game, from, to)) {
      select(null)
      setAim(undefined)
      tell(feedback)
      if (gained) inkSynth.play({ kind: 'confluence' })
      else inkSynth.playChime(plan.action === 'merge' ? 4 : 2)
      if (step) solve()
      changed()
    }
  }

  function tap(index: number) {
    if (!allowed) return
    const piece = pieceAt(game, index)
    const anchor = piece?.cell ?? index
    setAim(undefined)
    tell('')
    if (selected === anchor) select(null)
    else if (selected !== null) drop(selected, index)
    else if (piece && (!guided || anchor === guided.from || (step === 4 && anchor === guided.to))) {
      select(anchor)
      inkSynth.playChime(0)
    } else if (guided) tell('先点金框里的阵器。')
    else if (game.pending) drop(-1, index)
  }

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (!allowed || !event.isPrimary || press.current) {
      if (press.current && event.pointerId !== press.current.pointer) cancel()
      return
    }
    if (event.button !== 0) return
    const target = event.target as Element
    const card = target.closest<HTMLElement>('[data-choice]')
    const pending = target.closest('[data-pending-piece]')
    if (!card && !pending && !target.closest('[data-board]')) return
    const point = coordinates(event, event.currentTarget)
    const grip = card || pending ? -1 : hitCell(layout, point)
    if (grip === null) { select(null); cancel(); tell(''); return }
    const offer = card ? Number(card.dataset.choice) : undefined
    const trial = card ? structuredClone(game) : game
    if (offer !== undefined && (!trial.offers[offer] || !chooseOffer(trial, offer))) return
    const piece = grip < 0 ? trial.pending : pieceAt(trial, grip)
    const from = grip < 0 ? (piece ? -1 : null) : piece?.cell ?? (selected === -1 ? -1 : null)
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { pointer: event.pointerId, start: point, grip, from, offer, trial, moved: false }
    setAim(undefined)
    tell('')
  }

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    if (!allowed) return
    const point = coordinates(event, event.currentTarget)
    const p = press.current
    if (!p) {
      if (event.pointerType !== 'touch') {
        if ((event.target as Element).closest('[data-board]')) inspect(game, selected, hitCell(layout, point), false)
        else setAim(undefined)
      }
      return
    }
    if (p.pointer !== event.pointerId || p.from === null) return
    if (!p.moved && Math.hypot(point.x - p.start.x, point.y - p.start.y) < 6) return
    p.moved = true
    const cell = landing(layout, point, p.grip, p.from)
    inspect(p.trial, p.from, cell, true)
    // A separate clearance band leaves even the far edge of a 2×2 visible.
    if (label.current) {
      const { x, y } = loupePosition(layout, point)
      label.current.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`
    }
  }

  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const p = press.current
    if (p?.pointer !== event.pointerId) return
    cancel()
    if (!allowed) return
    const point = coordinates(event, event.currentTarget)
    const at = hitCell(layout, point)
    if (p.moved && p.from !== null) {
      const to = landing(layout, point, p.grip, p.from)
      if (to !== null && to !== p.from) drop(p.from, to, p)
      return
    }
    if (p.offer !== undefined) {
      if (Math.hypot(point.x - p.start.x, point.y - p.start.y) < 14) take(p.offer)
    } else if (p.grip < 0) select(selected === -1 ? null : -1)
    else if (at === p.grip) tap(at)
  }

  function walk(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'Escape' && selected !== null) {
      event.stopPropagation()
      event.preventDefault()
      cancel(); select(null); tell('')
      return
    }
    const next = nextCell(index, event.key, game.size)
    if (next === index) return
    event.preventDefault()
    focus(next)
    inspect(game, selected, next, false)
    field.current?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus({ preventScroll: true })
  }

  const starter = !step && game.wave === 1 && !game.ring.length && pieceAt(game, game.size * 2)?.element === 'metal' &&
    !pieceAt(game, game.size + 1)
  const tip = proposed || notice || (study ? shortName(study) + ' · ' + study.description
    : starter ? '把左边的金剑移入缺口，接成大周天'
    : game.ring.length ? '大周天已成 · 三息半落一道青雷'
    : game.picked ? '拖动换位 · 同器同星可合一' : '三选一 · 阵器可直接拖入阵盘')
  const sealNames = game.seals.map(k => SEALS.find(s => s.key === k)?.name).filter(Boolean)
  const markers = guided?.cells ?? (starter && !aim?.dragging ? [game.size * 2, game.size + 1] : undefined)
  return <div ref={field} className="wfl-arena" data-moving={!!aim?.dragging} data-preview={preview?.action}
    data-preview-ring={preview?.ring.length ?? 0}
    data-preview-links={preview?.links.filter(l => l.kind === 'grow' || l.kind === 'ring').length ?? 0}
    onPointerDown={down} onPointerMove={move} onPointerUp={up}
    onPointerLeave={() => { if (!press.current) setAim(undefined) }}
    onPointerCancel={cancel} onLostPointerCapture={event => {
      if (event.target === event.currentTarget && event.pointerId === press.current?.pointer) cancel()
    }} onContextMenu={event => event.preventDefault()}>
    <div className="wfl-field" data-board="" role="group"
      aria-label={arranging ? '五方阵盘，方向键逐格选定，轻点两处即可移阵' : '五方活阵迎潮'}>
      <FormationCanvas state={{ ...game }} paused={paused} preview={preview} selected={source}
        hover={target} heldSpan={held?.size} guideCells={arranging ? markers : undefined} />
      {allowed && tiles.map(({ piece, style }, i) =>
        <button type="button" key={i} className="wfl-cell" data-cell={i} data-piece={piece?.key ?? ''}
          data-element={piece?.element} data-anchor={piece?.cell} data-star={piece?.star} data-charge={piece?.charge}
          data-span={piece?.size} data-guided={!!markers?.includes(i)}
          tabIndex={i === cursor ? 0 : -1} style={style}
          aria-label={nameAt(i, game.size) + ' · ' + (piece ? shortName(piece) : '空位')}
          aria-pressed={!!piece && piece.cell === selected}
          onKeyDown={e => walk(e, i)} onClick={e => { if (!e.detail) tap(i) }} />
      )}
      {step && arranging && <Spotlight layout={layout} step={step} solved={solved} carrying={!!aim?.dragging} />}
    </div>
    <div className="wfl-finger" ref={label} hidden={!aim?.dragging} data-invalid={preview?.valid === false}
      data-element={held?.element} aria-hidden="true">
      {aim?.dragging && target !== null && held &&
        <LandingSeal game={game} target={target} size={held.size} preview={preview} />}
      <div>
        <b>{held && shortName(held)}</b>
        {target !== null && held?.star === 1 && <small>{nameAt(target, game.size)}</small>}
        <span>{caption || (target === null ? '拖入阵盘' : '松手放回')}</span>
      </div>
    </div>
    {!step && (arranging || (game.phase === 'battle' && game.remaining > 290)) &&
      <footer className="wfl-draft" key={game.wave} data-retiring={!arranging} inert={!arranging}>
      <div className="wfl-reading" data-invalid={preview?.valid === false} role="status">
        {aim?.dragging && preview?.valid ? <span className="wfl-legend">
          <i>相生</i><i>相克</i><i>周天与纳光</i>
        </span> : tip}
      </div>
      <div className="wfl-hand" data-folded={!picking} inert={!picking}>
        {game.offers.map((offer, index) => <button type="button" key={offer.key + index}
          data-choice={picking ? index : undefined} data-kind={offer.kind} data-id={offer.key} data-element={offer.element}
          className="wfl-slip" onClick={e => { if (!e.detail) take(index) }}>
          <Inscription offer={offer} />
        </button>)}
      </div>
      <div className="wfl-call">
        {!game.picked && <button type="button" data-action="redraw" className="wfl-recast"
          disabled={game.rerolled || game.beads < REROLL_COST} onClick={() => {
            if (reroll(game)) {
              cancel(); select(null); tell('另得三简 · 此潮已重抽')
              inkSynth.play({ kind: 'page' }); changed()
            }
          }}>{game.rerolled ? '已重抽' : '重抽 · ' + REROLL_COST + '珠'}</button>}
        {game.pending && <button type="button" className="wfl-pending" data-pending-piece={game.pending.key}
          data-element={game.pending.element} aria-pressed={selected === -1}
          onClick={e => { if (!e.detail) select(selected === -1 ? null : -1) }}>
          <span>{game.pending.name}</span><small>拖入或点空位</small>
        </button>}
        <button type="button" className="wfl-primary" data-action={arranging ? "start" : undefined} onClick={start}>
          启阵迎潮
        </button>
        {!!sealNames.length && <span className="wfl-seal-count" title={sealNames.join('、')}>灵印 · {sealNames.length}</span>}
      </div>
    </footer>}
    {step && !solved && notice && <div className="wfl-admonition" role="status">{notice}</div>}
  </div>
}
