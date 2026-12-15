import { integer } from './work'

export type Element = '水' | '木' | '火' | '土' | '金' | '无'
export type Role = '泉' | '田' | '炉' | '古木' | '剑' | '雷阁' | '幡' | '光环' | '核' | '堤' | '锻' | '聚煞' | '普通'
export type Cell = { x: number; y: number }
export type CavePiece = Cell & {
  id: string; label: string; role: Role; element: Element
  width: number; height: number; level: number
  second?: Element; all?: boolean
}
export type Route = {
  use: 'steady' | 'field' | 'warm' | 'stone' | 'formation'
  target: string; priority: number; count: number
  name?: string
}
export type CaveBoard = {
  size: 5 | 6; pieces: CavePiece[]; warm: boolean; routes: Route[]
  source: Cell & { spring: string | null; supply: number }
  slope: Cell; hearth: Cell; reserved: number; stored: number
  reversed: boolean; reverseMedal: boolean
  redirects: { from: string; to: string }[]
}

export function piece(id: string, label: string, x: number, y: number, role: Role, element: Element,
  shape: Partial<Pick<CavePiece, 'width' | 'height' | 'level' | 'second' | 'all'>> = {}): CavePiece {
  return { id, label, x, y, role, element, width: 1, height: 1, level: 1, ...shape }
}

export function initialCave(): CaveBoard {
  return {
    size: 5, warm: false, reversed: false, reverseMedal: false, reserved: 0, stored: 0, redirects: [],
    source: { spring: 'spring', x: 0, y: 2, supply: 6 }, slope: { x: 1, y: 3 }, hearth: { x: 3, y: 2 },
    pieces: [
      piece('spring', '灵泉', 0, 2, '泉', '水'), piece('field', '灵田', 1, 3, '田', '木'),
      piece('furnace', '丹炉', 3, 2, '炉', '火'), piece('tree', '古木', 4, 2, '古木', '木'),
    ],
    routes: [
      { use: 'steady', target: 'self', count: 2, priority: 0 },
      { use: 'field', target: 'field', count: 2, priority: 1 },
      { use: 'stone', target: 'basin', count: 2, priority: 2 },
    ],
  }
}

export function covers(p: CavePiece, cell: Cell) {
  return cell.x >= p.x && cell.y >= p.y && cell.x < p.x + p.width && cell.y < p.y + p.height
}

// Every occupied cell points to the sole anchor. Neighbours are deduplicated
// by identity, even when two buildings touch along multiple edges.
export function grid(board: CaveBoard) {
  const n = integer(board.size, '边长', 5, 6)
  const cells = new Map<number, CavePiece>()
  const ids = new Set<string>()
  for (const p of board.pieces) {
    if (!p.id || ids.has(p.id)) throw Error('重复或空建筑号')
    ids.add(p.id)
    integer(p.level, '等级', 1)
    integer(p.width, '足迹宽', 1, n)
    integer(p.height, '足迹高', 1, n)
    integer(p.x, '横坐标', 0, n - p.width)
    integer(p.y, '纵坐标', 0, n - p.height)
    for (let y = p.y; y < p.y + p.height; y++) for (let x = p.x; x < p.x + p.width; x++) {
      const index = y * n + x
      if (cells.has(index)) throw Error('建筑足迹重叠')
      cells.set(index, p)
    }
  }
  const at = (x: number, y: number) => x >= 0 && x < n && y >= 0 && y < n ? cells.get(y * n + x) : undefined
  function neighbours(p: CavePiece) {
    const result = new Set<CavePiece>()
    const add = (x: number, y: number) => {
      const q = at(x, y)
      if (q && q !== p) result.add(q)
    }
    for (let x = p.x; x < p.x + p.width; x++) {
      add(x, p.y - 1)
      add(x, p.y + p.height)
    }
    for (let y = p.y; y < p.y + p.height; y++) {
      add(p.x - 1, y)
      add(p.x + p.width, y)
    }
    return [...result]
  }
  return { at, neighbours }
}

// Discarding a preview is cancellation. A reverse preview uses current
// identities and coordinates; it does not wind back any production clock.
export function previewMove(board: CaveBoard, id: string, x: number, y: number) {
  try {
    const layout = grid(board)
    integer(x, '横坐标', 0, board.size - 1)
    integer(y, '纵坐标', 0, board.size - 1)
    const moving = board.pieces.find(p => p.id === id)
    if (!moving) throw Error('缺少待移建筑')
    const other = layout.at(x, y)
    if (moving === other) return { ok: true, reason: '原位', board }
    const pieces = board.pieces.map(p => {
      if (p === moving) return { ...p, x: other?.x ?? x, y: other?.y ?? y }
      if (p === other) return { ...p, x: moving.x, y: moving.y }
      return p
    })
    const next = { ...board, pieces }
    grid(next)
    return { ok: true, reason: other ? '换位' : '移动', board: next }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : '不可落位', board }
  }
}

export function expand(board: CaveBoard) {
  grid(board)
  const added = 36 - board.size ** 2
  return { board: { ...board, size: 6 as const }, cost: { 石: added * 30, 枝: added * 2 } }
}

export function setWarm(board: CaveBoard, warm: boolean): CaveBoard {
  return { ...board, warm, routes: board.routes.map(route => {
    if (!['stone', 'warm'].includes(route.use)) return route
    return warm ? { ...route, use: 'warm', target: 'furnace' } : { ...route, use: 'stone', target: 'basin' }
  }) }
}

export type BuildRecord = { paid: Record<string, number>; refunded: boolean }

export function demolish(record: BuildRecord) {
  // Only amounts that actually left inventory belong to this component.
  const refund = Object.fromEntries(Object.entries(record.paid).map(([kind, paid]) =>
    [kind, record.refunded ? 0 : Number(BigInt(integer(paid, kind)) * 2n / 5n)]))
  return { refund, record: { ...record, refunded: true } }
}
