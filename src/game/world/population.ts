import { PROVINCES, WORLD_ROADS, joins, worldCount, worldPlace, type WorldPair } from './map'

// P1. No identities are invented for a cohort. If an individual has a separate
// entitlement, order or lifespan, split that share before acting on it.
export type AgeBand = Readonly<{ age: number; count: number; extension?: number }>
export type ResidentShare = Readonly<{
  coins: number; usage: number; workMinutes: number
  duties: readonly string[]; orders: readonly string[]
}>
export type NamedResident = Readonly<{ id: string; age: number; extension?: number; share: ResidentShare }>
export type PopulationSeed = Readonly<{
  place: string; households: number; housing: number; ages: readonly AgeBand[]
  pool?: ResidentShare
}>
export type PopulationTown = Readonly<{
  place: string; households: number; housing: number; ages: readonly AgeBand[]
  pool: ResidentShare
  named: readonly NamedResident[]; deceased: readonly NamedResident[]
  births: number; deaths: number; birthCredit: number
  shortMonths: number; pendingMove: number; departed: number; received: number
  workDone: number; teachingMinutes: number; students: number; quarterSeats: number
  medicineDelivered: number; medicineUsed: number; studyMonths: number
  surplusQuarters: number; clues: number
}>
export type Population = Readonly<{ months: number; towns: readonly PopulationTown[] }>
export type PopulationConditions = Readonly<{
  supply: 'short' | 'balanced' | 'surplus'
  teach?: Readonly<{ willing: number; capacity: number; minutesEach: number }>
  delivered?: number
  used?: number
  studying?: boolean
}>
export type PopulationMonth = Readonly<{
  local: Readonly<Record<string, PopulationConditions>>
  closed?: readonly WorldPair[] // Pairs of settlements without an open migration corridor.
  adultAge?: number
}>

const emptyPool: ResidentShare = { coins: 0, usage: 0, workMinutes: 0, orders: [], duties: [] }
const total = (ages: readonly AgeBand[]) => ages.reduce((n, b) => worldCount(n + b.count), 0)
export function populationCount(town: PopulationTown) {
  return worldCount(total(town.ages) + town.named.length)
}

// Demand runs per household, ageing per person. The final partial book never
// rounds a real household up to 100. Households come from the local register.
export function householdBooks(n: number) {
  return { hundreds: Math.floor(worldCount(n) / 100), remainder: n % 100 }
}

function checkIds(ids: readonly string[]) {
  if (ids.some(id => !id.trim()) || new Set(ids).size !== ids.length) throw Error('duplicate or empty id')
}
function checkShare(s: ResidentShare) {
  worldCount(s.coins)
  worldCount(s.usage)
  worldCount(s.workMinutes)
  checkIds(s.orders)
  checkIds(s.duties)
}
function bands(rows: readonly AgeBand[]): AgeBand[] {
  const groups = new Map<string, AgeBand>()
  for (const row of rows) {
    const age = worldCount(row.age), extension = worldCount(row.extension ?? 0)
    if (age >= worldCount(75 + extension)) throw RangeError('cohort past its lifespan')
    if (!worldCount(row.count)) continue
    const key = age + '/' + extension
    const count = worldCount((groups.get(key)?.count ?? 0) + row.count)
    groups.set(key, { age, count, ...(extension && { extension }) })
  }
  return [...groups.values()].sort((a, b) => a.age - b.age || (a.extension ?? 0) - (b.extension ?? 0))
}

export function initialPopulation(seeds: readonly PopulationSeed[]): Population {
  checkIds(seeds.map(s => s.place))
  checkIds(seeds.flatMap(s => s.pool?.orders ?? []))
  checkIds(seeds.flatMap(s => s.pool?.duties ?? []))
  const towns = seeds.map(s => {
    worldPlace(s.place)
    const pool = s.pool ?? emptyPool
    checkShare(pool)
    const ages = bands(s.ages)
    if (total(ages) > worldCount(s.housing)) throw RangeError('initial housing exceeded')
    return {
      place: s.place, households: worldCount(s.households), housing: s.housing, ages, pool,
      named: [], deceased: [], births: 0, deaths: 0, birthCredit: 0,
      shortMonths: 0, pendingMove: 0, departed: 0, received: 0,
      workDone: 0, teachingMinutes: 0, students: 0, quarterSeats: 0,
      medicineDelivered: 0, medicineUsed: 0, studyMonths: 0, surplusQuarters: 0, clues: 0,
    }
  })
  return { months: 0, towns }
}

function subtract(pool: ResidentShare, part: ResidentShare): ResidentShare {
  checkShare(part)
  function take(all: readonly string[], subset: readonly string[]) {
    if (subset.some(id => !all.includes(id))) throw Error('obligation not held')
    return all.filter(id => !subset.includes(id))
  }
  return { coins: worldCount(pool.coins - part.coins), usage: worldCount(pool.usage - part.usage),
    workMinutes: worldCount(pool.workMinutes - part.workMinutes),
    orders: take(pool.orders, part.orders), duties: take(pool.duties, part.duties) }
}
function add(pool: ResidentShare, part: ResidentShare): ResidentShare {
  const next = { coins: pool.coins + part.coins, usage: pool.usage + part.usage,
    workMinutes: pool.workMinutes + part.workMinutes,
    orders: [...pool.orders, ...part.orders], duties: [...pool.duties, ...part.duties] }
  checkShare(next)
  return next
}
function updateTown(state: Population, place: string, change: (town: PopulationTown) => PopulationTown): Population {
  if (!state.towns.some(town => town.place === place)) throw Error('unknown settlement')
  return { ...state, towns: state.towns.map(t => t.place === place ? change(t) : t) }
}

export function splitResident(state: Population, place: string, resident: NamedResident): Population {
  if (!resident.id.trim() || state.towns.some(t => [...t.named, ...t.deceased].some(r => r.id === resident.id))) {
    throw Error('duplicate or missing resident identity')
  }
  return updateTown(state, place, town => {
    const group = town.ages.find(b => b.age === resident.age && (b.extension ?? 0) === (resident.extension ?? 0))
    if (!group) throw Error('age cohort unavailable')
    const ages = bands(town.ages.map(b => b === group ? { ...b, count: b.count - 1 } : b))
    return { ...town, ages, named: [...town.named, resident], pool: subtract(town.pool, resident.share) }
  })
}

export function spendResident(state: Population, place: string, id: string, used: ResidentShare): Population {
  return updateTown(state, place, town => {
    if (!town.named.some(r => r.id === id)) throw Error('resident not present')
    const named = town.named.map(r => r.id === id ? { ...r, share: subtract(r.share, used) } : r)
    return { ...town, named }
  })
}

export function returnResident(state: Population, place: string, id: string): Population {
  return updateTown(state, place, town => {
    const person = town.named.find(r => r.id === id)
    if (!person) throw Error('resident not present')
    const ages = bands([...town.ages, { age: person.age, extension: person.extension, count: 1 }])
    return { ...town, ages, named: town.named.filter(r => r.id !== id), pool: add(town.pool, person.share) }
  })
}

function yearEnd(town: PopulationTown, surplus: boolean, adultAge: number): PopulationTown {
  const ages = town.ages.map(b => ({ ...b, age: b.age + 1 })).filter(b => b.age < 75 + (b.extension ?? 0))
  const people = town.named.map(r => ({ ...r, age: r.age + 1 }))
  const named = people.filter(r => r.age < 75 + (r.extension ?? 0))
  const deceased = [...town.deceased, ...people.filter(r => r.age >= 75 + (r.extension ?? 0))]
  const living = total(ages) + named.length
  const deaths = worldCount(town.deaths + (populationCount(town) - living))
  const adults = total(ages.filter(b => b.age >= adultAge)) + named.filter(r => r.age >= adultAge).length
  const eligible = surplus && living < town.housing
  const credit = worldCount(town.birthCredit + (eligible ? adults : 0))
  const born = Math.min(Math.floor(credit / 50), town.housing - living)
  return { ...town, named, deceased, deaths, birthCredit: credit % 50,
    ages: bands([...ages, { age: 0, count: born }]), births: worldCount(town.births + born) }
}

function monthEnd(town: PopulationTown, m: number, input: PopulationConditions, adultAge: number): PopulationTown {
  if (!input || !['short', 'balanced', 'surplus'].includes(input.supply)) throw Error('missing local supply')
  const quarterEnd = m % 3 === 0, quarterSeats = (m - 1) % 3 === 0 ? 0 : town.quarterSeats
  const teaching = input.teach
  if (teaching && !worldCount(teaching.minutesEach)) throw RangeError('teaching must take time')
  const seats = teaching ? Math.min(3 - quarterSeats, worldCount(teaching.willing), worldCount(teaching.capacity),
    Math.floor(town.pool.workMinutes / teaching.minutesEach), Math.max(0, total(town.ages) - quarterSeats)) : 0
  const study = seats * (teaching?.minutesEach ?? 0)
  const delivered = worldCount(town.medicineDelivered + worldCount(input.delivered ?? 0))
  const used = worldCount(town.medicineUsed + worldCount(input.used ?? 0))
  const studyMonths = town.studyMonths + Number(!!input.studying)
  const surplusQuarters = !quarterEnd ? town.surplusQuarters :
    delivered > used && studyMonths === 3 ? worldCount(town.surplusQuarters + 1) : 0
  const shortMonths = input.supply === 'short' ? worldCount(town.shortMonths + 1) : 0
  const next = {
    ...town, shortMonths, students: worldCount(town.students + seats), quarterSeats: quarterSeats + seats,
    workDone: worldCount(town.workDone + (town.pool.workMinutes - study)),
    teachingMinutes: worldCount(town.teachingMinutes + study),
    medicineDelivered: quarterEnd ? 0 : delivered, medicineUsed: quarterEnd ? 0 : used,
    studyMonths: quarterEnd ? 0 : studyMonths, surplusQuarters,
    clues: worldCount(town.clues + Number(quarterEnd && surplusQuarters === 4)),
  }
  const aged = m % 12 === 0 ? yearEnd(next, input.supply === 'surplus', adultAge) : next
  // Carry unmet requests, not imaginary departures. No new 10% every month.
  const pendingMove = !shortMonths ? 0 : shortMonths % 24 === 0
    ? Math.max(aged.pendingMove, Math.floor(total(aged.ages) / 10)) : aged.pendingMove
  return { ...aged, pendingMove: Math.min(pendingMove, total(aged.ages)) }
}

function neighbours(a: string, b: string) {
  const left = worldPlace(a).province, right = worldPlace(b).province
  if (left === right) return WORLD_ROADS.some(r => joins([r.from, r.to], a, b))
  const x = PROVINCES.find(p => p.id === left)!, y = PROVINCES.find(p => p.id === right)!
  return Math.abs(x.row - y.row) + Math.abs(x.col - y.col) === 1
}

// Apportion in stable cohort order by cumulative proportions. Moving 10% of
// a mixed region cannot systematically empty the youngest group first.
function transfer(origin: PopulationTown, target: PopulationTown, n: number): [PopulationTown, PopulationTown] {
  const size = total(origin.ages)
  const fraction = (value: number) => Number(BigInt(value) * BigInt(n) / BigInt(size))
  const arriving: AgeBand[] = []
  let seen = 0, moved = 0
  const remaining = origin.ages.map(row => {
    seen += row.count
    const count = fraction(seen) - moved
    moved += count
    if (count) arriving.push({ ...row, count })
    return { ...row, count: row.count - count }
  })
  // A town's outstanding promises stay there. Specific obligation holders
  // must have been split out, not copied into a migrating ordinary cohort.
  const share = { ...emptyPool, coins: fraction(origin.pool.coins), usage: fraction(origin.pool.usage),
    workMinutes: fraction(origin.pool.workMinutes) }
  return [
    { ...origin, ages: bands(remaining), pendingMove: origin.pendingMove - n,
      departed: worldCount(origin.departed + n), pool: subtract(origin.pool, share) },
    { ...target, ages: bands([...target.ages, ...arriving]),
      received: worldCount(target.received + n), pool: add(target.pool, share) },
  ]
}

// Absolute month boundary, C1. Pass different conditions by calling again at
// the next real change. Only nine local aggregates and their age rows are visited.
export function advancePopulation(state: Population, untilMonth: number, conditions: PopulationMonth): Population {
  if (worldCount(untilMonth) < worldCount(state.months)) throw RangeError('population time reversed')
  if (untilMonth === state.months) return state
  const adultAge = worldCount(conditions.adultAge ?? 18)
  let towns = state.towns
  for (let m = state.months + 1; m <= untilMonth; m++) {
    const next = towns.map(t => monthEnd(t, m, conditions.local[t.place], adultAge))
    for (let i = 0; i < next.length; i++) {
      for (let j = 0; j < next.length && next[i].pendingMove; j++) {
        const a = next[i], b = next[j]
        if (i === j || conditions.local[b.place].supply !== 'surplus' || !neighbours(a.place, b.place)
          || conditions.closed?.some(edge => joins(edge, a.place, b.place))) continue
        const moving = Math.min(a.pendingMove, b.housing - populationCount(b))
        if (moving > 0) [next[i], next[j]] = transfer(a, b, moving)
      }
    }
    towns = next
  }
  return { months: untilMonth, towns }
}
