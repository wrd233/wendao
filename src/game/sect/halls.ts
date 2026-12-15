import { DISCIPLE_TRAITS, SPIRIT_ROOTS, SPIRIT_VEINS } from '../../data/sect'
import { name, natural } from './check'

const HOUR = 3_600_000
const RATE_SCALE = 100n ** 8n
const PER_HOUR = BigInt(HOUR) * RATE_SCALE

export type Hall = 'mine' | 'garden' | 'expedition' | 'guard'
export interface Shift {
  from: number
  to: number
  people: number
  authorized: boolean
  station: boolean
  artisan?: { root: keyof typeof SPIRIT_ROOTS; trait: string; rank: number }
}

export interface Trip {
  id: string; from: number; routeMs: number; reachable: boolean; stock: number; cargo: number
}
export interface TeamLedger {
  hall: Hall
  allPublic: boolean
  gross: number
  privatePaid: number
  publicPaid: number
  tenths: number
  carry: string
  through: number
  stock: number
  faith: number
  journey: Trip | null
  delivered: readonly string[]
}

export function beginTeam(hall: Hall, options: { allPublic?: boolean; stock?: number; faith?: number } = {}): TeamLedger {
  return { hall, allPublic: options.allPublic ?? false, gross: 0, privatePaid: 0, publicPaid: 0,
    tenths: 0, carry: '0', through: 0, stock: natural(options.stock ?? 0, '可采矿'),
    faith: natural(options.faith ?? 0, '旧香火'), journey: null, delivered: [] }
}

/** Unpaid tenths remain a claim on the pool, not an additional item. */
export function awardTeam(team: TeamLedger, amount: number): TeamLedger {
  const total = natural(amount, '交付')
  const entitlement = BigInt(natural(team.tenths, '份额余数')) + BigInt(total) * (team.allPublic ? 0n : 3n)
  if (team.tenths > 9 || team.gross !== team.privatePaid + team.publicPaid) throw new Error('工约账不平')
  const personal = Number(entitlement / 10n)
  return {
    ...team, gross: natural(team.gross + total, '总产'), privatePaid: team.privatePaid + personal,
    publicPaid: team.publicPaid + (total - personal), tenths: Number(entitlement % 10n),
  }
}

function length(shift: Pick<Shift, 'from' | 'to'>) {
  return natural(natural(shift.to, '止刻') - natural(shift.from, '起刻'), '工时', 1)
}

export function checkAssignments(shifts: readonly (Pick<Shift, 'from' | 'to'> & { person: string; hall: Hall })[]) {
  const occupied = new Map<string, number>()
  for (const shift of [...shifts].sort((a, b) => a.from - b.from)) {
    length(shift)
    if ((occupied.get(name(shift.person)) ?? 0) > shift.from) throw new Error('同一人同一时段不能领两份工')
    occupied.set(shift.person, shift.to)
  }
}

// Match the original job-only root and trait effects. The fixed denominator
// accommodates rank 7, root and trait without rounding across shift boundaries.
function effort(hall: Hall, shift: Shift): bigint {
  const people = natural(shift.people, '实到人数')
  const { artisan } = shift
  if (!artisan) return BigInt(people) * RATE_SCALE
  if (people !== 1 || natural(artisan.rank, '职阶', 1) > 7 ||
    !Object.hasOwn(DISCIPLE_TRAITS, artisan.trait) || !Object.hasOwn(SPIRIT_ROOTS, artisan.root)) {
    throw new Error('具名工进须本人到场，有据可查')
  }
  const root = SPIRIT_ROOTS[artisan.root].job === hall ? 117n : 100n
  const trait = BigInt(Math.round((DISCIPLE_TRAITS[artisan.trait].output[hall] ?? 1) * 100))
  return 138n ** BigInt(artisan.rank - 1) * 100n ** BigInt(7 - artisan.rank) * root * trait
}

export function mineOrTrain(team: TeamLedger, shift: Shift): TeamLedger {
  const elapsed = length(shift)
  if (shift.from < team.through || (team.hall !== 'mine' && team.hall !== 'guard')) throw new Error('工时已结或堂口不符')
  const next = { ...team, through: shift.to }
  if (!shift.authorized || !shift.station) return next
  const mining = team.hall === 'mine'
  const limit = mining ? team.stock : Math.max(0, 36_000 - team.faith)
  const work = BigInt(elapsed) * effort(team.hall, shift) * (mining ? 6n : 12n) + BigInt(team.carry)
  const hit = work / PER_HOUR >= BigInt(limit)
  const amount = hit ? limit : Number(work / PER_HOUR)
  return awardTeam({ ...next, carry: hit ? '0' : String(work % PER_HOUR),
    stock: mining ? team.stock - amount : team.stock, faith: mining ? team.faith : team.faith + amount }, amount)
}

export function cultivateBeds(shift: Shift, beds: number, pressure: { trained: boolean; mind: number; cost: number }) {
  const elapsed = length(shift)
  const served = shift.station && shift.authorized
    ? Math.min(natural(beds, '在田畦数'), natural(shift.people * 2, '照料上限')) : 0
  const charged = natural(pressure.cost, '代压实耗', 1)
  const mind = natural(pressure.mind, '本人神识')
  const pressed = served > 0 && pressure.trained && mind >= charged
  return { beds: served, pressed, mind: pressed ? mind - charged : mind,
    // K3 consumes effective time and actual beds, not fictitious herb output.
    work: served ? String(BigInt(elapsed) * effort('garden', shift)) : '0', scale: String(RATE_SCALE) }
}

export function departForGoods(team: TeamLedger, trip: Trip): TeamLedger {
  if (team.hall !== 'expedition' || team.journey || !trip.reachable || team.delivered.includes(name(trip.id)) ||
    natural(trip.from, '出发') < team.through || natural(trip.cargo, '实货') > natural(trip.stock, '可采')) {
    throw new Error('无实际货源、去路或已交付')
  }
  natural(trip.from + natural(trip.routeMs, '往返路时', 1), '抵达')
  return { ...team, journey: { ...trip }, through: trip.from }
}

export function finishTrip(team: TeamLedger, at: number): TeamLedger {
  const trip = team.journey
  if (!trip || natural(at, '结算时点') < trip.from + trip.routeMs) return team
  return awardTeam({ ...team, journey: null, through: trip.from + trip.routeMs,
    delivered: [...team.delivered, trip.id] }, trip.cargo)
}

export function hallExample() {
  const shift = { from: 0, to: HOUR, people: 1, authorized: true, station: true }
  const mine = mineOrTrain(beginTeam('mine', { stock: 20 }), shift)
  const beds = cultivateBeds(shift, 3, { trained: false, mind: 0, cost: 2 }).beds
  const guard = mineOrTrain(beginTeam('guard'), shift)
  const started = departForGoods(beginTeam('expedition'), { id: '渡口', from: 0, routeMs: 600000, reachable: true,
    stock: 10, cargo: 10 })
  const { privatePaid, publicPaid, tenths } = finishTrip(started, 600000)
  return { mining: mine.gross, training: guard.gross, beds, privatePaid, publicPaid, tenths }
}

/** Frozen rates are per minute. Convert once to integer millionths per hour;
 * even 断潮古渡's 220/60 then has an exact integral hourly amount. */
export function hourlyVeins() {
  return SPIRIT_VEINS.map(v => ({ id: v.id, name: v.name,
    stonesMicro: Math.round(v.stonesRate * 60_000_000), faithMicro: Math.round(v.faithRate * 60_000_000) }))
}
export interface Control { id: string; controller: string; from: number; to: number; intact: boolean }
export function veinLedger(segments: readonly Control[]) {
  const rates = new Map(hourlyVeins().map(v => [v.id, v]))
  const settled = new Map<string, number>()
  const totals = new Map<string, { id: string; controller: string; ms: bigint }>()
  for (const s of [...segments].sort((a, b) => a.from - b.from)) {
    const elapsed = length(s)
    if (!rates.has(s.id) || s.from < (settled.get(s.id) ?? 0)) throw new Error('未知灵脉或同脉重复收取')
    settled.set(s.id, s.to)
    if (!s.intact) continue
    const key = JSON.stringify([s.id, name(s.controller)])
    totals.set(key, { id: s.id, controller: s.controller, ms: (totals.get(key)?.ms ?? 0n) + BigInt(elapsed) })
  }
  return Array.from(totals.values(), x => {
    const r = rates.get(x.id)!
    const stones = BigInt(r.stonesMicro) * x.ms
    const faith = BigInt(r.faithMicro) * x.ms
    const hour = BigInt(HOUR)
    return { id: x.id, controller: x.controller, stonesMicro: String(stones / hour), faithMicro: String(faith / hour),
      stoneCarry: String(stones % hour), faithCarry: String(faith % hour), denominator: HOUR }
  })
}
export function veinExample() {
  const [a, b] = veinLedger([
    { id: 'jade_spring', controller: '东峰', from: 0, to: HOUR / 2, intact: true },
    { id: 'jade_spring', controller: '西峰', from: HOUR / 2, to: HOUR, intact: true },
  ])
  return { first: Number(a.stonesMicro) / 1e6, second: Number(b.stonesMicro) / 1e6 }
}
