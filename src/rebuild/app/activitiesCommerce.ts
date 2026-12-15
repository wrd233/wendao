import type { BatchId, OperationId, PersonId, Remainder, Subject } from '../../game/contracts'
import { pieces } from '../../game/contracts'
import {
  brew, firingRecipe, idle, initialCave, inspectCave, payBrew, previewMove, setWarm, work, type Brew, type CaveBoard,
} from '../../game/cave'
import {
  consignPills, initialPillMarket, scheduleBoats, simulateShock, voyageStatus, type PillMarket, type Town, type Voyage,
} from '../../game/economy'
import { growthView, spendMind, type Growth } from '../../game/cultivation'
import { ensure } from '../storage'
import { ActivityBook, count, lots, pharmacy, stones, wallet } from './activitiesBook'
import { witness, type Sect } from './activitiesSect'

export const towns = ['南岸', '北岸', '西山'] as const
const buyer = (town: Town): PersonId => `person:${town}医馆`
const carrier = 'person:芦津行船'
const broker = 'person:寄售行'
const store = (town: Town) => town === '南岸' ? pharmacy : town

type Shipment = {
  batch: Subject; destination: Town; voyage: Voyage; status: ReturnType<typeof voyageStatus>
}
type Batch = { plan: Brew; grade: ReturnType<typeof brew>['grade']; heat: number; output: number; focus: number }
type Manual = Batch & { input: BatchId; owner: PersonId; duration: number; carry: Remainder; source: OperationId }
export type Commerce = {
  board: CaveBoard
  stoneOrder: boolean
  markets: Record<Town, PillMarket>
  sale: { town: Town; gross: number; net: number; commission: number } | null
  shipment: Shipment | null
  manual: Manual | null
  brew: Batch | null
  deviation: boolean
  overlap: boolean
  shock: { withPolicy: string; without: string; reserved: number } | null
}

export function newCommerce(): Commerce {
  return {
    board: initialCave(), stoneOrder: false, manual: null, brew: null, deviation: false, overlap: false,
    markets: { 南岸: initialPillMarket('南岸'), 北岸: initialPillMarket('北岸'), 西山: initialPillMarket('西山') },
    sale: null, shipment: null, shock: null,
  }
}

export function fundClinics(ledger: ActivityBook) {
  for (const town of towns) {
    const cash = initialPillMarket(town).bids.reduce((sum, b) => sum + b.cash, 0)
    ledger.receive(buyer(town), `batch:r10-医馆-${town}`, wallet, stones, cash, town + '首轮收丹现款')
  }
}

export function localPills(g: Growth, town: Town) {
  return count(g.book, g.actor, '聚气丹', store(town))
}

export function furnaceSpeed(board: CaveBoard) {
  const furnace = inspectCave(board).rates.find(r => r.id === 'furnace')
  ensure(furnace, '丹炉未置')
  return furnace.speed
}

export function manualLeft(a: Commerce) {
  return a.manual ? work(a.manual.carry, a.manual.duration, furnaceSpeed(a.board)).next() : null
}

function fireManual(ledger: ActivityBook, g: Growth, plan: Brew, op: OperationId) {
  const ingredients = lots(ledger.book, g.actor, '青灵草', pharmacy).filter(l => l.material.nature === '普通')
  const grass = ingredients.reduce((n, l) => n + l.free, 0)
  const { result } = payBrew({ materials: { 青草: grass }, focus: growthView(g).availableMind }, plan)
  const { grade, heat, focus, output, workSeconds } = result
  const growth = focus ? spendMind(g, focus) : g
  // Same multi-lot exchange as G07. Retire exactly the usable units, then
  // create a non-spendable G04 work lot for this single, named firing.
  const input: BatchId = `batch:r10-手炉:${op}`
  let need = result.grass
  const refs: string[] = []
  for (const lot of ingredients) {
    if (!need) break
    const n = Math.min(lot.free, need)
    ledger.move(g.actor, lot.id, n, { kind: 'consume', demand: input + ':' + lot.id }, '亲炼并束')
    refs.push(lot.id + '×' + n)
    need -= n
  }
  ensure(!need && ingredients.length, '青灵草尚未备齐')
  ledger.receive(g.actor, input, pharmacy, ingredients[0].material, result.grass, '实料合束：' + refs.join('、'))
  const recipe = firingRecipe(ledger.book, input, g.actor, pharmacy, plan)
  ledger.move(g.actor, input, result.grass, { kind: 'feed', recipe, site: '山居丹台', demand: input }, '亲定火候，实投两草')
  const manual: Manual = { plan, grade, heat, focus, output, source: op, input, owner: g.actor,
    duration: workSeconds * 1000, carry: idle }
  return { manual, growth }
}

function sendBoat(ledger: ActivityBook, a: Commerce, time: number, destination: '北岸' | '西山'): Shipment {
  ensure(!a.shipment || a.shipment.status === '到岸', '上一批货尚在途中')
  const lot = lots(ledger.book, ledger.actor, '聚气丹', pharmacy)[0]
  ensure(lot, '南岸无可交运的聚气丹')
  const route = destination === '北岸' ? '过江' : '远海'
  const voyage = scheduleBoats([{ id: lot.id, owner: ledger.actor, good: '丹', quantity: 1,
    ready: Math.floor(time / 1000) }], route)[0]
  ledger.pay(ledger.actor, carrier, voyage.fee, '实付' + destination + '水脚')
  const split = lot.total > 1 ? ledger.child() : null
  ledger.move(ledger.actor, lot.id, 1, { kind: 'ship', route, carrier, to: ledger.actor,
    destination, terms: '到岸留驿，不代售', demand: '远行:' + ledger.book.world.version.value,
    ...(split ? { split } : {}) }, '交船一丹，封存至到岸')
  return { destination, batch: split?.subject ?? lot.id, voyage, status: voyageStatus(voyage, Math.floor(time / 1000)) }
}

function sell(ledger: ActivityBook, markets: Commerce['markets'], town: Town) {
  const lot = lots(ledger.book, ledger.actor, '聚气丹', store(town))[0]
  ensure(lot, town + '无可寄售的聚气丹')
  const { market, sold, gross, commission, net } = consignPills(markets[town], 1)
  ensure(sold === 1, '本轮需求已尽，未托售也未收佣')
  ledger.move(ledger.actor, lot.id, null, { kind: 'consign', floor: pieces(0n) }, '本次只售一枚')
  const consent = ledger.book.history.at(-1)!.request.operation
  ledger.move(ledger.actor, lot.id, 1, { kind: 'pay', to: buyer(town), site: town,
    ...(lot.total > 1 ? { split: ledger.child() } : {}) }, '医馆验收实丹')
  ledger.move(ledger.actor, lot.id, null, { kind: 'withdraw', consent }, '一枚售毕，余批不续托')
  ledger.pay(buyer(town), ledger.actor, net, '医馆结清净款')
  ledger.pay(buyer(town), broker, commission, '另付托卖佣金')
  return { markets: { ...markets, [town]: market }, sale: { town, gross, commission, net } }
}

export function commerceAction(before: Commerce & { sect: Sect; note: string }, g: Growth, action: string,
  op: OperationId, time: number, canFire: boolean) {
  ensure(g.r >= 2 && g.r < 11, '筑基后方可亲入洞府')
  const ledger = new ActivityBook(g)
  let growth = g
  const a = { ...before }
  const [verb, arg, x, y] = action.split(':')
  if (action === 'water:warm' || action === 'water:stone') {
    const warm = arg === 'warm'
    ensure(a.board.warm !== warm || a.stoneOrder !== !warm, '已是这份分水令')
    a.board = setWarm(a.board, warm)
    a.stoneOrder = !warm
    const after = inspectCave(a.board), start = inspectCave(before.board)
    a.note = warm && !after.water.warm ? '古木没有接上地火，水路尚断。' :
      `两股改入${warm ? '温炉' : '凝石'}，空仓首丹 ${after.firstPillSeconds} 秒。`
    a.sect = witness(a.sect, g, '阵', op, warm ? '古木温炉' : '聚水凝石', warm ? '凝石' : '温炉',
      start.firstPillSeconds + '秒', after.firstPillSeconds + '秒')
  } else if (verb === 'move' && ['field', 'furnace', 'tree'].includes(arg) &&
    action === ['move', arg, Number(x), Number(y)].join(':')) {
    const p = previewMove(a.board, arg, Number(x), Number(y))
    ensure(p.ok && p.board !== a.board && (p.board.source.x !== +x || p.board.source.y !== +y), '不可移动至泉眼或原处')
    const old = inspectCave(a.board), after = inspectCave(p.board)
    a.board = p.board
    a.note = `${p.reason}完成，空仓首丹 ${after.firstPillSeconds} 秒。`
    a.sect = witness(a.sect, g, '脉', op, p.reason, '维持原位', old.firstPillSeconds + '秒', after.firstPillSeconds + '秒')
  } else if (verb === 'brew' && (arg === '文' || arg === '武' || arg === '魔') &&
    (x === '无' || /^(?:[678][0-9]|90)$/.test(x)) && action === ['brew', arg, x].join(':')) {
    ensure(canFire && !a.manual, '请先停续炉，并等在制一炉完成')
    const plan: Brew = { fire: arg, pill: '聚气', known: a.deviation && a.overlap, ...(x === '无' ? {} : { press: +x }) }
    const fired = fireManual(ledger, growth, plan, op)
    growth = fired.growth
    a.manual = fired.manual
    a.note = `${arg}火已投两草，专炉余 ${Math.ceil(manualLeft(a)! / 1000)} 秒。`
  } else if (action === 'ship:北岸' || action === 'ship:西山') {
    a.shipment = sendBoat(ledger, a, time, action === 'ship:北岸' ? '北岸' : '西山')
    const { voyage } = a.shipment
    a.note = `一丹往${arg}，已付水脚 ${voyage.fee} 石，留驿不代售。`
    a.sect = witness(a.sect, g, '星', op, arg, '留在南岸', '货齐于' + Math.floor(time / 1000),
      '班次启于' + voyage.depart + '，到岸于' + voyage.arrive)
  } else if (verb === 'sell') {
    const town = towns.find(v => action === 'sell:' + v)
    ensure(town, '无此市坊')
    const result = sell(ledger, a.markets, town)
    a.markets = result.markets
    a.sale = result.sale
    const { gross, net, commission } = a.sale
    a.note = `${town}售丹 ${gross} 石，扣佣 ${commission}，净入囊 ${net} 石。`
    a.sect = witness(a.sect, g, '商', op, '寄售', '留丹', gross + '石开价', net + '石实收')
  } else if (action === 'shock') {
    ensure(!a.shock, '已经核过这组供需')
    const input = { sink: 25, mint: 720, quota: 32, hours: 12000 }
    const before = simulateShock({ ...input, policy: 0 })
    const after = simulateShock({ ...input, policy: 16 })
    a.shock = { withPolicy: String(after.satisfaction), without: String(before.satisfaction), reserved: after.reserved }
    a.note = '西山保供对照已入册。只作推演，不动本档钱货。'
  } else throw Error('不认识这笔洞府安排')
  return { a, growth: { ...growth, book: ledger.book } }
}

export function settleCommerce<T extends Commerce & { sect: Sect; note: string }>(before: T, g: Growth, time: number,
  elapsedMs: number) {
  if (!before.manual && (!before.shipment || before.shipment.status === '到岸')) return { a: before, growth: g }
  const ledger = new ActivityBook(g)
  const a = { ...before }
  const delivery = a.shipment
  if (delivery && delivery.status !== '到岸') {
    const status = voyageStatus(delivery.voyage, Math.floor((time + elapsedMs) / 1000))
    if (status === '到岸') {
      ledger.move(carrier, delivery.batch, 1, { kind: 'arrive' }, '本班到岸，留驿一丹')
      a.note = delivery.destination + '到岸，原件入驿。'
    }
    a.shipment = { ...delivery, status }
  }
  if (a.manual) {
    const { plan, owner, duration, carry, source, input, grade, output, focus, heat } = a.manual
    const job = work(carry, duration, furnaceSpeed(a.board))
    if (elapsedMs < job.next()) a.manual = { ...a.manual, carry: job.elapse(elapsedMs).remainder }
    else {
      ledger.move(owner, input, 2, { kind: 'finish', site: pharmacy, product: ledger.child() }, '亲炉火足，按投料时的火候结算')
      a.brew = { plan, grade, output, focus, heat }
      a.manual = null
      const result = brew(plan)
      a.deviation ||= result.rawError > 0
      a.overlap ||= result.center && !result.rawError
      a.note = `${plan.fire}火已毕，${output ? grade + '品聚气丹' : '焦丹'}入原主药库。`
      if (owner === g.actor) a.sect = witness(a.sect, g, '丹', source, plan.fire + '火' + (plan.press ?? '不压'),
        '放任炉温', '靶温' + result.target, '实温' + heat + '，' + grade + '品')
    }
  }
  return { a, growth: { ...g, book: ledger.book } }
}
