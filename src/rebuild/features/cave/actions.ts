import type { Subject, WorldId } from '../../../game/contracts'
import type { Book } from '../../../game/assets'
import {
  brew, idle, payBrew, initialCave, inspectCave, previewMove, setWarm, work, type CaveBoard,
} from '../../../game/cave'
import {
  consignPills, initialPillMarket, scheduleBoats, simulateShock, voyageStatus, type Town,
} from '../../../game/economy'
import { Ledger, master, stockOf, supply } from './ledger'

export type Fire = '文' | '武' | '魔'
export type Order =
  | { kind: 'move'; id: string; x: number; y: number }
  | { kind: 'water'; warm: boolean }
  | { kind: 'brew'; fire: Fire; press: number | null }
  | { kind: 'sell'; town: Town }
  | { kind: 'ship' | 'advance-boat' | 'shock' }

export const towns = ['南岸', '北岸', '西山'] as const
type Voyage = ReturnType<typeof scheduleBoats>[number]
type Shipment = { subject: Subject; voyage: Voyage; status: ReturnType<typeof voyageStatus> }
type Sale = {
  subject: Subject; town: Town; sold: number; remaining: number; gross: number; commission: number; net: number
}
export interface CaveRecord {
  format: 'G13/1'
  board: CaveBoard
  training: { deviationSeen: boolean; overlapLearned: boolean }
  book: Book
  now: number
  stock: ReturnType<typeof stockOf>
  lastBrew: (ReturnType<typeof forecastBrew> & { subject: Subject }) | null
  markets: Record<Town, ReturnType<typeof initialPillMarket>>
  lastSale: Sale | null
  shipment: Shipment | null
  shock: ReturnType<typeof shockTest> | null
  note: string
}

export function begin(world: WorldId): CaveRecord {
  const markets = {
    南岸: initialPillMarket('南岸'), 北岸: initialPillMarket('北岸'), 西山: initialPillMarket('西山'),
  }
  const budget = (town: Town) => markets[town].bids.reduce((sum, bid) => sum + bid.cash, 0)
  const book = supply(world, { 南岸: budget('南岸'), 北岸: budget('北岸'), 西山: budget('西山') })
  return {
    format: 'G13/1', board: initialCave(), book, now: 0, stock: stockOf(book, 120),
    training: { deviationSeen: true, overlapLearned: true },
    markets, lastBrew: null, lastSale: null, shipment: null, shock: null,
    note: '南岸草已备，北岸、西山各存一枚聚气丹。',
  }
}

// The action text is the complete player intent, not a serialized result.
// Rebuilding the narrow tuple also rejects extra keys, non-integers and
// malformed controls on replay. Permissions and stock are checked separately.
export function orderText(order: Order) {
  switch (order.kind) {
    case 'move': return `移:${order.id}:${order.x}:${order.y}`
    case 'water': return order.warm ? '温炉' : '凝石'
    case 'brew': return `炉:${order.fire}:${order.press ?? '无'}`
    case 'sell': return '寄售:' + order.town
    case 'ship': return '过江'
    case 'advance-boat': return '行船'
    case 'shock': return '西山先约对照'
  }
}

function parseOrder(text: string): Order {
  if (text === '温炉' || text === '凝石') return { kind: 'water', warm: text === '温炉' }
  if (text === '过江') return { kind: 'ship' }
  if (text === '行船') return { kind: 'advance-boat' }
  if (text === '西山先约对照') return { kind: 'shock' }
  const [kind, arg, a, b] = text.split(':')
  if (kind === '移' && ['field', 'furnace', 'tree'].includes(arg)) {
    return { kind: 'move', id: arg, x: Number(a), y: Number(b) }
  }
  if (kind === '炉' && (arg === '文' || arg === '武' || arg === '魔')) {
    const press = a === '无' ? null : Number(a)
    if (press === null || (Number.isInteger(press) && press >= 60 && press <= 90)) {
      return { kind: 'brew', fire: arg, press }
    }
  }
  if (kind === '寄售' && (arg === '南岸' || arg === '北岸' || arg === '西山')) return { kind: 'sell', town: arg }
  throw Error('未知山居安排')
}

export function forecastBrew({ board, training }: Pick<CaveRecord, 'board' | 'training'>, fire: Fire, press: number | null) {
  // This save starts with the ordinary prescription and overlap already learned.
  // Heating from the old tree affects work speed, never the stove temperature.
  const plan = {
    fire, recipe: '常方', known: training.deviationSeen && training.overlapLearned,
    ...(press === null ? {} : { press }),
  } as const
  const { grade, heat, target, focus, output, grass, workSeconds } = brew(plan)
  const rate = inspectCave(board).rates.find(r => r.id === 'furnace')
  if (!rate) throw Error('没有丹炉')
  const duration = work(idle, workSeconds * 1000, rate.speed).next()
  return { plan, fire, press, grade, heat, target, focus, grass, output, workSeconds, duration }
}

function shockTest() {
  const input = { sink: 25, mint: 720, quota: 32, hours: 12000 }
  const before = simulateShock({ ...input, policy: 0 })
  const after = simulateShock({ ...input, policy: 16 })
  // G05 sidecars admit only exact integers. Keep counts and the formatted
  // percentages from the simulation, not binary fractional JSON numbers.
  return {
    ...input, protected: String(after.satisfaction), unprotected: String(before.satisfaction),
    basketsPerHour: String(after.basketsPerHour), served: after.served, reserved: after.reserved,
  }
}

export function nextVoyage(now: number) {
  return scheduleBoats([{
    id: '南岸丹:' + now, owner: master, good: '丹', quantity: 1, ready: Math.floor(now / 1000),
  }], '过江')[0]
}

export function act(state: CaveRecord, text: string): CaveRecord {
  const order = parseOrder(text)
  if (orderText(order) !== text) throw Error('安排参数不完整')
  const next = { ...state }
  const ledger = new Ledger(state.book, state.now)
  let focus = state.stock.focus

  // Long work is resolved as one proposal, but a pre-existing voyage still
  // settles on its own boundary, before any same-time newly finished pill.
  function elapse(until: number) {
    if (!Number.isSafeInteger(until) || until <= ledger.now) throw Error('无效工时')
    const shipment = next.shipment
    if (shipment && shipment.status !== '到岸') {
      const status = voyageStatus(shipment.voyage, Math.floor(until / 1000))
      if (status === '到岸') {
        ledger.now = shipment.voyage.arrive * 1000
        ledger.arrive(shipment.subject)
      }
      next.shipment = { ...shipment, status }
    }
    ledger.now = until
  }

  switch (order.kind) {
    case 'move': {
      const result = previewMove(state.board, order.id, order.x, order.y)
      if (!result.ok || result.board === state.board) throw Error(result.reason)
      if (state.board.source.x === order.x && state.board.source.y === order.y) throw Error('泉眼不可移动')
      const p = result.board.pieces.find(piece => piece.id === order.id)!
      next.board = result.board
      next.note = `${p.label}已${result.reason}至第 ${p.y + 1} 行、第 ${p.x + 1} 列。`
      break
    }
    case 'water': {
      if (state.board.warm === order.warm) throw Error('水路未变')
      next.board = setWarm(state.board, order.warm)
      const report = inspectCave(next.board)
      next.note = order.warm && !report.water.warm ? '温炉断接。丹炉须在地火上，旁邻古木。'
        : `两股转入${text}，空仓首丹需 ${report.firstPillSeconds} 秒。`
      break
    }
    case 'brew': {
      const result = forecastBrew(state, order.fire, order.press)
      const paid = payBrew({ materials: { 青草: state.stock.grass }, focus }, result.plan)
      const batch = ledger.startBrew(result.grass, result.plan)
      elapse(state.now + result.duration)
      const subject = ledger.finishBrew(batch, result.grass)
      focus = paid.focus + paid.dueFocus
      next.lastBrew = { ...result, subject }
      next.note = result.output
        ? `${result.fire}火出炉，${result.grade}品聚气丹 × ${result.output} 存入南岸。`
        : '炉温过偏，焦丹已收存，原料不返。'
      break
    }
    case 'sell': {
      const { town } = order
      const { market, sold, net, gross, commission, remaining } = consignPills(state.markets[town], 1)
      const subject = ledger.sell(town, sold, net, commission)
      next.markets = { ...state.markets, [town]: market }
      next.lastSale = { town, subject, sold, net, gross, commission, remaining }
      next.note = sold ? `${town}售丹一枚，${gross} 石扣佣 ${commission}，实收 ${net} 石。` : `${town}暂不收，留驿一枚。`
      break
    }
    case 'ship': {
      if (state.shipment && state.shipment.status !== '到岸') throw Error('已有一批在运')
      const voyage = nextVoyage(state.now)
      const subject = ledger.ship(voyage.fee)
      next.shipment = { subject, voyage, status: voyageStatus(voyage, Math.floor(state.now / 1000)) }
      next.note = `一枚丹已交船主，付 ${voyage.fee} 石。到岸不自动出售。`
      break
    }
    case 'advance-boat': {
      const shipment = state.shipment
      if (!shipment || shipment.status === '到岸') throw Error('没有待行船班')
      elapse((shipment.status === '待发' ? shipment.voyage.depart : shipment.voyage.arrive) * 1000)
      next.note = next.shipment?.status === '到岸' ? '船到北岸，丹已入当地驿仓。' : '渡船离岸，丹仍在途。'
      break
    }
    case 'shock':
      if (state.shock) throw Error('本局已有对照')
      next.shock = shockTest()
      next.note = '西山先约对照已收录。推演不动本局钱货。'
      break
  }
  return { ...next, book: ledger.book, now: ledger.now, stock: stockOf(ledger.book, focus) }
}
