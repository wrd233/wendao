import { describe, expect, it } from 'vitest'
import { advancePopulation, householdBooks, initialPopulation, populationCount, returnResident,
  spendResident, splitResident, type PopulationMonth } from './population'

const balanced = { supply: 'balanced' } as const
const shortage = { supply: 'short' } as const
const extra = { supply: 'surplus' } as const
const seed = { place: '北岸', households: 101, housing: 140,
  ages: [{ age: 18, count: 50 }, { age: 33, count: 50 }],
  pool: { coins: 300, usage: 120, workMinutes: 2_000, orders: ['送药', '返航'], duties: ['看船', '巡岸'] } }
const neighbour = { place: '梁州镇', households: 10, housing: 35, ages: [{ age: 43, count: 20 }] }
const two = initialPopulation([seed, neighbour])
const famine = { local: { 北岸: shortage, 梁州镇: extra } }

describe('P1 · ordinary cohorts and their named shares', () => {
  it('bookkeeping is per hundred households, not per hundred residents', () => {
    expect(householdBooks(seed.households)).toEqual({ hundreds: 1, remainder: 1 })
    expect(populationCount(two.towns[0])).toBe(100)
    expect(householdBooks(100_000)).toEqual({ hundreds: 1_000, remainder: 0 })
  })
  it('a 75th birthday retires unextended people; other cohorts advance, including the protected elder', () => {
    const before = initialPopulation([{ ...seed, ages: [
      { age: 74, count: 5 }, { age: 74, count: 1, extension: 1 }, { age: 30, count: 49 },
    ] }])
    const conditions = { local: { 北岸: extra } }
    expect(advancePopulation(before, 11, conditions).towns[0].ages).toEqual(before.towns[0].ages)
    const first = advancePopulation(before, 12, conditions)
    expect(first.towns[0]).toMatchObject({ deaths: 5, births: 1, birthCredit: 0,
      ages: [{ age: 0, count: 1 }, { age: 31, count: 49 }, { age: 75, count: 1, extension: 1 }] })
    const next = advancePopulation(first, 24, conditions)
    expect(next.towns[0]).toMatchObject({ deaths: 6, births: 1, birthCredit: 49 })
    expect(advancePopulation(next, 36, conditions).towns[0]).toMatchObject({ births: 2, birthCredit: 48 })
  })
  it('does not create new households or unlimited babies without spare food and housing', () => {
    const state = initialPopulation([{ ...seed, housing: 101 }])
    expect(advancePopulation(state, 12, { local: { 北岸: balanced } }).towns[0].births).toBe(0)
    const room = advancePopulation(state, 36, { local: { 北岸: extra } })
    expect(room.towns[0].births).toBe(1)
    expect(populationCount(room.towns[0])).toBe(101)
  })
  it('after two consecutive lean years a tenth move to a real neighbour; no loss of funds or work', () => {
    const before = advancePopulation(two, 23, famine)
    expect(before.towns.map(populationCount)).toEqual([100, 20])
    const after = advancePopulation(before, 24, famine)
    expect(after.towns.map(populationCount)).toEqual([90, 30])
    expect(after.towns[0]).toMatchObject({ departed: 10, pendingMove: 0,
      ages: [{ age: 20, count: 45 }, { age: 35, count: 45 }] })
    expect(after.towns[1]).toMatchObject({ received: 10, pool: { coins: 30, usage: 12, workMinutes: 200 } })
    expect(after.towns[0].pool).toMatchObject({ coins: 270, usage: 108, workMinutes: 1800 })
    expect(after.towns[0].pool.orders).toEqual(['送药', '返航'])
    expect(advancePopulation(after, 25, famine).towns[0].departed).toBe(10)
    expect(advancePopulation(two, 24, famine)).toEqual(after)
    expect(advancePopulation(after, 24, famine)).toBe(after)
    expect(() => advancePopulation(after, 23, famine)).toThrow(/reversed/)
  })
  it('cannot depopulate a village when the neighbour is inaccessible, short of food or full', () => {
    const closed: PopulationMonth = { ...famine, closed: [['北岸', '梁州镇']] }
    const stranded = advancePopulation(two, 24, closed)
    expect(stranded.towns[0]).toMatchObject({ pendingMove: 10, departed: 0 })
    expect(advancePopulation(stranded, 25, famine).towns[0].departed).toBe(10)
    const noFood = { local: { 北岸: shortage, 梁州镇: balanced } }
    expect(advancePopulation(two, 30, noFood).towns.map(populationCount)).toEqual([100, 20])
    const full = initialPopulation([seed, { ...neighbour, housing: 20 }])
    expect(advancePopulation(full, 24, famine).towns[0].departed).toBe(0)
    const far = initialPopulation([seed, { ...neighbour, place: '越州镇' }])
    expect(advancePopulation(far, 24, { local: { 北岸: shortage, 越州镇: extra } }).towns[0].departed).toBe(0)
  })
  it('a recovered month resets the qualifying shortage and clears outstanding migration', () => {
    const temporary = advancePopulation(two, 23, famine)
    const safe = advancePopulation(temporary, 24, { local: { 北岸: balanced, 梁州镇: balanced } })
    expect(advancePopulation(safe, 47, famine).towns[0]).toMatchObject({ departed: 0, shortMonths: 23 })
  })
  it('limits teaching to real willingness, capacity and three seats per quarter; practice does not invent a recipe', () => {
    const classes = { local: { 北岸: { ...balanced, teach: { willing: 5, capacity: 2, minutesEach: 200 },
      delivered: 3, used: 2, studying: true } } }
    const start = initialPopulation([seed])
    const quarter = advancePopulation(start, 3, classes)
    expect(quarter.towns[0]).toMatchObject({ students: 3, workDone: 5400, teachingMinutes: 600, clues: 0 })
    const year = advancePopulation(quarter, 12, classes)
    expect(year.towns[0]).toMatchObject({ students: 12, workDone: 21600, clues: 1, surplusQuarters: 4 })
    expect(advancePopulation(year, 15, classes).towns[0].clues).toBe(1)
    const noStudy = { local: { 北岸: { ...classes.local.北岸, studying: false } } }
    expect(advancePopulation(start, 24, noStudy).towns[0].clues).toBe(0)
  })
  it('subtracts the ferryman once and returns only the unspent share', () => {
    const share = { coins: 40, usage: 3, workMinutes: 50, orders: ['送药'], duties: ['看船'] }
    const split = splitResident(two, '北岸', { id: '舟子', age: 33, share })
    expect(split.towns[0].ages[1].count).toBe(49)
    expect(populationCount(split.towns[0])).toBe(100)
    expect(split.towns[0].pool).toEqual({ coins: 260, usage: 117, workMinutes: 1950,
      orders: ['返航'], duties: ['巡岸'] })
    expect(() => splitResident(split, '北岸', { id: '舟子', age: 33, share })).toThrow(/identity/)
    expect(() => splitResident(split, '北岸', { id: '船主', age: 33, share })).toThrow(/obligation/)
    const spent = spendResident(split, '北岸', '舟子', { ...share, coins: 15, usage: 1, duties: [] })
    const returned = returnResident(spent, '北岸', '舟子')
    expect(returned.towns[0].ages).toEqual(two.towns[0].ages)
    expect(returned.towns[0].pool).toEqual({ coins: 285, usage: 119, workMinutes: 1950,
      orders: ['返航'], duties: ['巡岸', '看船'] })
    expect(() => returnResident(returned, '北岸', '舟子')).toThrow(/not present/)
  })
  it('does not resurrect a named resident at the annual boundary', () => {
    const state = initialPopulation([{ ...seed, ages: [{ age: 74, count: 2 }] }])
    const person = { id: '老船主', age: 74, share: seed.pool }
    const split = splitResident(state, '北岸', person)
    const dead = advancePopulation(split, 12, { local: { 北岸: balanced } })
    expect(populationCount(dead.towns[0])).toBe(0)
    expect(dead.towns[0].deaths).toBe(2)
    expect(dead.towns[0].deceased[0].id).toBe('老船主')
    expect(() => splitResident(dead, '北岸', person)).toThrow(/identity/)
  })
  it('100,000 residents settle by age band and split-month replay has no drift', () => {
    const people = initialPopulation([{ ...seed, housing: 110_000, ages: [
      { age: 25, count: 50_000 }, { age: 30, count: 50_000 },
    ] }])
    const food = { local: { 北岸: extra } }
    const whole = advancePopulation(people, 120, food)
    const partial = [9, 12, 45, 76, 101, 120].reduce((s, m) => advancePopulation(s, m, food), people)
    expect(partial).toEqual(whole)
    expect(populationCount(whole.towns[0])).toBe(110_000)
    expect(whole.towns[0].ages.length).toBe(7)
  })
})
