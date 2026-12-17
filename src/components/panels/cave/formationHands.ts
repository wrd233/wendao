import type { FormationState, Piece, Preview, Element } from '../../../engine/caveDao/types'
import { LESSONS, type LessonStep } from '../../../data/caveDao/story'
import { cellCorners, hitCell, type FormationLayout, type Point } from './formationProjection'

export const ELEMENT_NAMES: Record<Element, string> = {
  water: '水', wood: '木', fire: '火', earth: '土', metal: '金', none: '玄',
}
export const ORDINALS = '〇一二三四五六七八九十'

/** Keep the grabbed quadrant under the finger. A hand covering the right edge
 * of a 2×2 shrine must never wrap its anchor onto the preceding row. */
export function landing(layout: FormationLayout, point: Point, grip: number, anchor: number) {
  const at = hitCell(layout, point)
  if (at === null || anchor < 0 || grip === anchor) return at
  const n = layout.size
  const col = at % n - (grip % n - anchor % n)
  const row = Math.floor(at / n) - (Math.floor(grip / n) - Math.floor(anchor / n))
  return col < 0 || row < 0 || col >= n || row >= n ? null : row * n + col
}

// The loupe follows horizontal motion in the band of open sky, never the
// obscured tile. Its lower edge clears the *entire* back rank even when a
// wonder is lifted by its nearest corner. No DOM layout read per pointer.
export function loupePosition(layout: FormationLayout, point: Point) {
  const half = Math.min(130, layout.width / 2)
  const x = Math.max(half, Math.min(layout.width - half, point.x))
  const y = Math.max(54, cellCorners(layout, 0)[0].y - (layout.height > 710 ? 21 : 7))
  return { x, y }
}

/** The keyboard button is clipped to the same projected tile used by touch. */
export function cellStyle(layout: FormationLayout, index: number) {
  const corners = cellCorners(layout, index)
  const xs = corners.map(p => p.x), ys = corners.map(p => p.y)
  const left = Math.min(...xs), top = Math.min(...ys)
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top
  const clipPath = 'polygon(' + corners.map(p => (p.x - left) + 'px ' + (p.y - top) + 'px').join(',') + ')'
  return { left, top, width, height, clipPath }
}

export function followsLesson(step: LessonStep | null, from: number, to: number) {
  if (!step) return true
  const lesson = LESSONS[step]
  return (lesson.from === from && lesson.to === to) ||
    (step === 4 && lesson.to === from && lesson.from === to)
}

export function nextCell(index: number, key: string, size: number) {
  if (key === 'ArrowLeft' && index % size > 0) return index - 1
  if (key === 'ArrowRight' && index % size < size - 1) return index + 1
  if (key === 'ArrowUp' && index >= size) return index - size
  if (key === 'ArrowDown' && index < size * (size - 1)) return index + size
  return index
}

export function nameAt(index: number, size: number) {
  return ORDINALS[Math.floor(index / size) + 1] + '行' + ORDINALS[index % size + 1] + '列'
}

export function shortName(piece: Piece) {
  return piece.name + (piece.star > 1 ? ' · ' + ORDINALS[piece.star] + '星' : '')
}

const actionTitle = { place: '落位', move: '移阵', swap: '换位', merge: '升星', blocked: '放不下' }
const evolution: Record<Element, string> = {
  wood: '青藤分枝', fire: '焚林火海', earth: '熔岩地裂', metal: '破甲剑雨', water: '回潮水箭', none: '洞天折光',
}

export function reaction(game: FormationState, next: Preview, to: number) {
  if (!next.valid) return next.hint || '此处放不下'
  const changed = next.links.filter(l => !game.links.some(old =>
    l.from === old.from && l.to === old.to && l.kind === old.kind))
  const linked = changed.find(l => l.kind === 'grow' && l.to === to) ??
    changed.find(l => l.kind === 'grow')
  const target = linked && next.pieces.find(p => p.cell === linked.to)
  const joined = next.pieces.find(p => p.cell === to)
  // Two overlapping circuits share members. Losing one arm need not break
  // the thunder effect, and adding an arm should not announce it twice.
  const hint = !game.ring.length && next.ring.length ? '大周天引青雷'
    : game.ring.length && !next.ring.length ? '周天将断'
    : next.action === 'merge' && joined ? '合为' + ORDINALS[joined.star] + '星'
    : next.ring.length > game.ring.length ? '周天添一脉'
    : next.ring.length < game.ring.length ? '周天仍在'
    : changed.some(l => l.kind === 'charge') ? (joined?.role === 'wonder' ? '奇观纳气' : '聚灵纳气')
    : target ? evolution[target.element]
    : changed.some(l => l.kind === 'clash') ? '相克'
    : ''
  return actionTitle[next.action] + (hint ? ' · ' + hint : '')
}
