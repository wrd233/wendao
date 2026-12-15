import { useState } from 'react'
import { ArrowRightLeft, Droplets, Flame, Sprout, Trees, Waves } from 'lucide-react'
import { grid, inspectCave, previewMove, setWarm, type CaveBoard } from '../../../game/cave'
import type { CaveRecord, Order } from './actions'

export type PanelProps = { state: CaveRecord; locked: boolean; commit: (order: Order) => void }
type Move = Extract<Order, { kind: 'move' }>
const symbols = { spring: Waves, tree: Trees, field: Sprout, furnace: Flame } as const

function Flow({ board }: { board: CaveBoard }) {
  const { water } = inspectCave(board)
  const source = board.source
  const start = `M${source.x * 100 + 50},${source.y * 100 + 50}`
  const targets = board.pieces.filter(p =>
    (p.id === 'field' && water.field) || (p.id === 'furnace' && water.warm))
  return (
    <svg className="g13-flow" viewBox={`0 0 ${board.size * 100} ${board.size * 100}`} aria-hidden="true">
      {targets.map(p => {
        const x = p.x * 100 + 50, y = p.y * 100 + 50
        const path = start + ` H${x} V${y}`
        return <g key={p.id} fill="none">
          <path d={path} stroke="#78decf" strokeWidth="9" opacity=".18"/>
          <path d={path} stroke="#a5f7e4" strokeWidth="2" strokeDasharray="9 7" opacity=".9"/>
        </g>
      })}
    </svg>
  )
}

function cellTerrain(board: CaveBoard, x: number, y: number) {
  if (x === board.hearth.x && y === board.hearth.y) return '地火'
  if (x === board.slope.x && y === board.slope.y) return '药坡'
  return ''
}

export function Board({ state, locked, commit }: PanelProps) {
  const [selected, select] = useState('')
  const [draft, preview] = useState<Move | null>(null)
  const { board } = state
  const proposed = draft && previewMove(board, draft.id, draft.x, draft.y)
  const shown = proposed?.board ?? board
  const layout = grid(shown)
  const report = inspectCave(shown)
  const alternate = inspectCave(setWarm(shown, !shown.warm))
  const old = inspectCave(board)
  const { water } = report
  const selectedName = board.pieces.find(p => p.id === selected)?.label

  function choose(id: string, x: number, y: number, from = selected) {
    if (locked || draft || id === 'spring') return
    if (!from || id === from) { select(from ? '' : id); return }
    select(from)
    preview({ kind: 'move', id: from, x, y })
  }
  function cancel() { select(''); preview(null) }

  return <>
    <section className="g13-stage g13-arrange" aria-label="洞府布阵">
      <div className="g13-grid" style={{ gridTemplateColumns: `repeat(${board.size}, 1fr)` }}>
        <Flow board={shown}/>
        {Array.from({ length: board.size ** 2 }, (_, i) => {
          const x = i % board.size, y = Math.floor(i / board.size)
          const piece = layout.at(x, y)
          const id = piece?.id ?? ''
          const terrain = cellTerrain(shown, x, y)
          const Icon = symbols[id as keyof typeof symbols]
          const movable = !locked && !draft && !!id && id !== 'spring'
          const label = [`第${y + 1}行第${x + 1}列`, piece?.label ?? '空位', terrain].filter(Boolean).join('，')
          return (
            <button key={i} className="g13-tile" data-piece={id || undefined} aria-label={label} title={label}
              aria-pressed={id ? id === selected : undefined}
              disabled={!movable && (!selected || locked || !!draft || id === 'spring')}
              draggable={movable}
              onDragStart={e => {
                select(id)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('application/x-g13-piece', id)
              }}
              onDragOver={e => { if (!locked && id !== 'spring' && selected) e.preventDefault() }}
              onDrop={e => {
                e.preventDefault()
                const from = e.dataTransfer.getData('application/x-g13-piece')
                if (from && from === selected) choose(id, x, y, from)
              }}
              onClick={() => choose(id, x, y)}>
              {piece ? <span><Icon aria-hidden="true"/>{piece.label}</span> : terrain || <i/>}
            </button>
          )
        })}
      </div>
      <p className="g13-tip">
        <ArrowRightLeft size={16}/>
        {draft ? '预览中，尚未改动阵盘' : selectedName ? `已选${selectedName}，再点落位或原格取消` : '拖动或依次点两格，可移动、交换'}
      </p>
    </section>

    <section className="g13-panel g13-water" aria-label="灵泉分流与首丹预估">
      <div className="g13-eyebrow"><Droplets size={17}/>灵泉 · {report.fresh} 股</div>
      <h2>{draft ? `${selectedName}${proposed?.reason}预演` : '六股分水'}</h2>
      <div className="g13-streams">
        <span>稳修 <b>{water.steady}</b></span>
        <span>灵田 <b>{water.field}</b></span>
        <span>{water.warm ? '温炉' : water.stone ? '凝石' : '闲置'} <b>{water.warm || water.stone || water.unused}</b></span>
      </div>
      <div className="g13-total">
        <span>空仓首丹</span>
        <strong>{draft && <small>{old.firstPillSeconds} → </small>}{report.firstPillSeconds}</strong> 秒
      </div>
      <p className="g13-metrics">每株 {report.cropSeconds} 秒 · 文火 {report.furnaceSeconds} 秒 · 凝石 {report.stonePerHour} 石/时</p>
      {draft ? <>
        <p>药坡在四行二列，地火在三行四列。</p>
        <div className="g13-pair">
          <button data-action="move-cancel" onClick={cancel}>取消</button>
          <button data-action="move-confirm" className="g13-gold" disabled={locked || !proposed?.ok}
            onClick={() => commit(draft)}>确认{proposed?.reason}</button>
        </div>
      </> : <>
        <p>{shown.warm && !water.warm ? '温炉断接：丹炉须在地火上，且紧邻古木。'
          : shown.warm ? `转回凝石，每时多得 ${alternate.stonePerHour} 石，首丹需 ${alternate.firstPillSeconds} 秒。`
            : alternate.water.warm ? `转两股温炉，首丹可提前 ${report.firstPillSeconds - alternate.firstPillSeconds} 秒。`
              : '先让丹炉回到三行四列地火处，古木与它相邻。'}</p>
        <div className="g13-pair">
          {[false, true].map(warm =>
            <button key={String(warm)} data-action={warm ? 'warm' : 'stone'}
              aria-pressed={board.warm === warm} disabled={locked || board.warm === warm}
              className={board.warm === warm ? '' : 'g13-gold'}
              onClick={() => commit({ kind: 'water', warm })}>
              {board.warm === warm ? '已引' : '转入'}{warm ? '古木温炉' : '凝石浅槽'}
            </button>)}
        </div>
      </>}
    </section>
  </>
}
