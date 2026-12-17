import { ELEMENT_META } from '../../data/buildings.ts'
import { DEVICE, REACTIONS } from '../../data/caveDao/catalog.ts'
import type { Board, FormationState, Link, Piece, Preview } from './types.ts'

type Tiles = Pick<Board, 'size' | 'pieces'>

export function makePiece(key: string, id: number, cell: number, star = 1): Piece {
  const d = DEVICE[key]
  return { ...d, id, cell, star, charge: 0, cooldown: 0,
    capacity: d.role === 'core' || d.role === 'wonder' ? d.period : 0 }
}

/** All hit testing, collisions, previews, archive validation and bot moves
 * reuse this exact row-major mask; a partial footprint is never accepted. */
export function footprint(size: number, cell: number, span: 1 | 2): number[] {
  if (!Number.isInteger(cell) || cell < 0 || cell >= size * size ||
      cell % size + span > size || Math.floor(cell / size) + span > size) return []
  return span === 1 ? [cell] : [cell, cell + 1, cell + size, cell + size + 1]
}

export function pieceAt(board: Tiles, cell: number) {
  return board.pieces.find(p => p.cell === cell || (p.size === 2 && footprint(board.size, p.cell, 2).includes(cell)))
}

export function isValidBoard(board: Tiles) {
  const covered = new Set<number>()
  const ids = new Set<number>()
  for (const p of board.pieces) {
    const cells = footprint(board.size, p.cell, p.size)
    if (!cells.length || ids.has(p.id) || cells.some(c => covered.has(c))) return false
    ids.add(p.id)
    cells.forEach(c => covered.add(c))
  }
  return true
}

export function touches(a: Piece, b: Piece, size: number) {
  const dx = a.cell % size - b.cell % size
  const dy = Math.floor(a.cell / size) - Math.floor(b.cell / size)
  return Math.max(0, dx - b.size + 1, -dx - a.size + 1)
    + Math.max(0, dy - b.size + 1, -dy - a.size + 1) === 1
}

/** A grow arc belongs to a cycle iff its target can reach its source.
 * There are at most 36 vertices. Orthogonal, single-cell elemental towers
 * make the graph bipartite; cyclic lengths are multiples of both 2 and 5.
 * A wonder absorbs energy at its perimeter but cannot close an invalid loop. */
export function topology({ pieces, size }: Tiles): Pick<Board, 'links' | 'ring'> {
  const links: Link[] = []
  const grow = new Map<number, number[]>()
  for (const a of pieces) {
    if (a.element === 'none') continue
    const meta = ELEMENT_META[a.element]
    for (const b of pieces) {
      if (a === b || !touches(a, b, size)) continue
      const from = a.cell
      const to = b.cell
      if (b.element === 'none') links.push({ from, to, kind: 'charge' })
      else if (b.element === meta.generates) {
        links.push({ from, to, kind: 'grow' })
        const edges = grow.get(from) ?? []
        edges.push(to)
        grow.set(from, edges)
      } else if (b.element === meta.counters) links.push({ from, to, kind: 'clash' })
    }
  }
  const ring = new Set<number>()
  for (const edge of links) {
    if (edge.kind !== 'grow') continue
    const visit = new Set([edge.to])
    for (const cell of visit) {
      if (cell === edge.from) {
        edge.kind = 'ring'
        ring.add(edge.from)
        ring.add(edge.to)
        break
      }
      grow.get(cell)?.forEach(c => visit.add(c))
    }
  }
  return { links, ring: [...ring] }
}

function describe(board: Board, cell: number, action: Preview['action']) {
  const at = pieceAt(board, cell)
  if (!at) return ''
  if (action === 'merge') return `合为${at.star}星${at.name}`
  if (board.ring.includes(at.cell)) return '五行大周天 · 九天青雷'
  const local = board.links.filter(l => l.from === at.cell || l.to === at.cell)
  const boosts = local.filter(l => l.kind === 'grow').flatMap(l => {
    const e = pieceAt(board, l.to)?.element
    return e && e !== 'none' ? [REACTIONS[e].detail] : []
  })
  if (boosts.length) return [...new Set(boosts)].join(' · ')
  if (local.some(l => l.kind === 'charge')) return '相邻纳光 · 贯穿群妖'
  if (local.some(l => l.kind === 'clash')) return '五行相克 · 出手稍缓'
  return action === 'swap' ? '两器换位' : '在此落子'
}

function canMerge(a: Piece, b: Piece) {
  return a.key === b.key && a.star === b.star && a.star < 3 && a.role !== 'core'
}

/** Pure transaction. A held corner of a large piece stays under the finger.
 * Holding a reserve is encoded by -1, distinct from every legal cell. */
export function previewMove(s: FormationState, from: number, to: number): Preview {
  const size = s.size
  const denied = (hint: string): Preview => ({
    pieces: s.pieces, links: s.links, ring: s.ring, size, valid: false, action: 'blocked', hint,
  })
  if (s.phase !== 'arrange') return denied('待一潮落定，再行调阵。')
  const source = from === -1 ? s.pending : pieceAt(s, from)
  if (!source || !footprint(size, to, 1).length) return denied('请落在青石阵台上。')
  const cell = from === -1 ? to : to - (from - source.cell)
  const mask = footprint(size, cell, source.size)
  if (!mask.includes(to)) return denied('阵器须完整落入盘中。')
  if (from !== -1 && cell === source.cell) return denied('阵器已在此处。')
  const others = s.pieces.filter(p => p !== source)
  const touched = others.filter(p => footprint(size, p.cell, p.size).some(c => mask.includes(c)))
  if (touched.length > 1) return denied('奇观需留出四格相连的空地。')
  const target = touched[0]
  const merge = target && canMerge(source, target) && target.cell === cell
  if (target && !merge && from === -1) return denied('另择一处空位，或合并同阶阵器。')
  const action = merge ? 'merge' : target ? 'swap' : from === -1 ? 'place' : 'move'
  const pieces = s.pieces.flatMap(p => {
    if (p === source) return merge ? [] : [{ ...p, cell }]
    if (p !== target) return [p]
    return [merge ? { ...p, star: p.star + 1 } : { ...p, cell: source.cell }]
  })
  if (from === -1 && !merge) pieces.push({ ...source, cell })
  if (!isValidBoard({ size, pieces })) return denied('两器错叠，换一处再试。')
  const board = { size, pieces, ...topology({ size, pieces }) }
  return { ...board, action, valid: true, hint: describe(board, cell, action) }
}

export function movePiece(s: FormationState, from: number, to: number): boolean {
  const preview = previewMove(s, from, to)
  if (!preview.valid) return false
  s.pieces = preview.pieces
  s.links = preview.links
  s.ring = preview.ring
  if (from === -1) s.pending = null
  // A same-star merge can consume the specific subject of an unchosen
  // upgrade. Keep that card actionable and its inscription truthful.
  if (!s.picked && preview.action === 'merge') {
    s.offers = s.offers.map(card => {
      if (card.kind !== 'upgrade') return card
      const eligible = s.pieces.filter(p => p.star < 3 && p.element !== 'none')
      const target = eligible.find(p => String(p.id) === card.key)
        ?? eligible.find(p => p.element === card.element) ?? eligible[0]
      if (!target) {
        const { key, name, description, element } = DEVICE.mist
        return { key, name, description, element, kind: 'piece' }
      }
      return { ...card, key: String(target.id), name: target.name + '升星', element: target.element,
        description: `以灵印淬炼此器，升至${target.star + 1}星。` }
    })
  }
  recordAction(s, { type: 'move', from, to })
  return true
}

export type Choice = { type: 'move'; from: number; to: number } | { type: 'pick'; index: number }
  | { type: 'reroll' } | { type: 'launch' }
export type Input = Choice & { wave: number; tick: number }
const muted = new WeakSet<FormationState>()
export function autoPick(s: FormationState, fn: () => void) {
  muted.add(s)
  try { fn() } finally { muted.delete(s) }
}
const records = new WeakMap<FormationState, Input[]>()
export function beginRecording(s: FormationState) { records.set(s, []) }
export function recordAction(s: FormationState, action: Choice) {
  if (!muted.has(s)) records.get(s)?.push({ ...action, tick: s.tick, wave: s.wave })
}
export function inputLog(s: FormationState) { return records.get(s) }
