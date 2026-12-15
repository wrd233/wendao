import { grid, initialCave, piece, type CaveBoard, type CavePiece, type Element } from './grid'
import { integer } from './work'

export const formationNames = ['水木生息', '两仪剑', '三昧真火', '四象聚灵', '逆行聚煞', '五行大周天', '天枢九宫'] as const
export type FormationName = typeof formationNames[number]
export type Shape = { name: FormationName; hub: string; members: string[]; need: number }

const generate: Element[] = ['水', '木', '火', '土', '金']
const counter: Element[] = ['水', '火', '金', '木', '土']
const elements = (p: CavePiece) => p.all ? generate : p.second ? [p.element, p.second] : [p.element]

function relation(a: CavePiece, b: CavePiece, order: Element[]) {
  return elements(a).some(element => element !== '无' &&
    elements(b).includes(order[(order.indexOf(element) + 1) % order.length]))
}

function cycle(board: CaveBoard, at: ReturnType<typeof grid>['at'], order: Element[]) {
  // A closed orthogonal walk on the checkerboard is even. Five phases
  // therefore require at least ten different cells. No self adjacency.
  const n = board.size
  const path: number[] = []
  const seen = new Set<number>()
  const occupied = board.pieces.reduce((total, p) => total + p.width * p.height, 0)
  const limit = Math.floor(occupied / 10) * 10
  const visit = (x: number, y: number, previous?: CavePiece): boolean => {
    const cell = at(x, y)
    if (!cell || previous === cell) return false
    const index = y * n + x
    if (seen.has(index)) return path.length % 10 === 0 && index === path[0]
    if (path.length >= limit) return false
    if (cell.role !== '核' && !elements(cell).includes(order[path.length % 5])) return false
    seen.add(index)
    path.push(index)
    if (visit(x + 1, y, cell) || visit(x, y + 1, cell) || visit(x - 1, y, cell) || visit(x, y - 1, cell)) return true
    seen.delete(index)
    path.pop()
    return false
  }
  if (limit) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (visit(x, y)) return path.map(i => at(i % n, Math.floor(i / n))!)
  }
  return []
}

function required(name: FormationName) {
  return name === '五行大周天' || name === '天枢九宫' ? 2 : 1
}

export function readShapes(board: CaveBoard) {
  const { at, neighbours } = grid(board)
  const [growth, overcoming] = board.reversed ? [counter, generate] : [generate, counter]
  const shapes: Shape[] = []
  const add = (name: FormationName, hub: CavePiece, members: CavePiece[]) => {
    shapes.push({ name, hub: hub.id, members: [...new Set(members.map(p => p.id))], need: required(name) })
  }
  const last = board.size - 1
  const corners = [at(0, 0), at(last, 0), at(0, last), at(last, last)].filter(p => p !== undefined)
  if (corners.length === 4 && (new Set(corners.flatMap(elements).filter(e => e !== '无')).size >= 3 ||
    corners.every(p => p.level >= 7))) add('四象聚灵', corners[0], corners)
  const ring = cycle(board, at, growth)
  if (ring.length) add('五行大周天', ring[0], ring)
  const contacts = board.pieces.map(p => {
    const near = neighbours(p)
    const wood = near.filter(q => elements(q).includes('木'))
    const swords = near.filter(q => q.role === '剑')
    const water = elements(p).includes('水')
    const feeders = near.filter(q => (q.role === '核') !== (p.role === '核') || relation(q, p, growth))
    const counters = near.filter(q => (q.role === '幡' && p.role !== '核') ||
      (!q.all && !p.all && relation(q, p, overcoming)))
    if (water && wood.length >= 2) add('水木生息', p, [p, ...wood])
    if ((water || p.role === '雷阁') && swords.length >= 2) add('两仪剑', p, [p, ...swords])
    if (p.role === '炉' && wood.length >= 2) add('三昧真火', p, [p, ...wood])
    if (p.role === '幡' || counters.length >= 2) add('逆行聚煞', p, [p, ...counters])
    if (p.second || p.all || p.role === '光环' || p.role === '核') {
      for (let y = p.y; y < p.y + p.height; y++) for (let x = p.x; x < p.x + p.width; x++) {
        const square = Array.from({ length: 9 }, (_, i) => at(x + i % 3 - 1, y + Math.floor(i / 3) - 1))
          .filter(q => q !== undefined)
        if (square.length === 9 && !shapes.some(s => s.name === '天枢九宫' && s.hub === p.id)) {
          add('天枢九宫', p, square)
        }
      }
    }
    return { p, near, feeders, counters }
  })
  return { contacts, shapes }
}

// Reproducible, editable example layouts. No precomputed active flag or
// yield: removing a member, rerouting its hub or moving a corner is real.
export function formationBoard(name: string, water: number): CaveBoard {
  const board = initialCave()
  const pattern = formationNames.find(n => n === name)
  if (!pattern) throw Error('未知阵谱')
  board.source = { x: 0, y: 0, spring: null, supply: integer(water, '中枢来水', 0, 6) }
  board.pieces = []
  const add = (x: number, y: number, element: Element, role: CavePiece['role'] = '普通') =>
    board.pieces.push(piece('p' + board.pieces.length, role, x, y, role, element))
  switch (pattern) {
    case '水木生息':
    case '三昧真火':
      if (pattern === '水木生息') add(2, 2, '水', '泉')
      else add(2, 2, '火', '炉')
      add(1, 2, '木', '田')
      add(3, 2, '木', '田')
      break
    case '两仪剑':
      add(2, 2, '水', '泉')
      add(2, 1, '金', '剑')
      add(2, 3, '金', '剑')
      break
    case '四象聚灵':
      add(0, 0, '水')
      add(4, 0, '木')
      add(0, 4, '火')
      add(4, 4, '水')
      break
    case '逆行聚煞':
      add(2, 2, '土')
      add(2, 1, '木')
      add(2, 3, '木')
      break
    case '五行大周天':
      for (let i = 0; i < 10; i++) add(i < 5 ? i : 9 - i, i < 5 ? 1 : 2, generate[i % 5])
      break
    case '天枢九宫':
      add(2, 2, '土', '光环')
      for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) if (x !== 2 || y !== 2) add(x, y, '木')
  }
  board.routes = [{ use: 'formation', target: 'p0', name: pattern, count: required(pattern), priority: 0 }]
  return board
}
