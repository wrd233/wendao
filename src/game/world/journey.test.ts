import { describe, expect, it } from 'vitest'
import { SPIRIT_VEINS } from '../../data/sect'
import { scheduleBoats } from '../economy'
import { WORLD_PLACES, WORLD_ROADS, PROVINCES, worldPlace, worldSpeed } from './map'
import { advanceJourney, interruptJourney, journeyWithBoat, planJourney, redirectJourney, startJourney, turnBack,
  type JourneyGate } from './journey'
import { actionArrival, receivedMessages, sendMessage, type MessengerInput } from './messenger'

const gate: JourneyGate = { ends: ['芦津', '幽冥渡'], known: true, sameRealm: true,
  connected: true, allowed: [true, true], open: true, payAt: '芦津' }
const request = { from: '芦津', to: '幽冥渡', startMs: 0, gates: [gate], stores: { 芦津: 1 } }

describe('U3 · fixed atlas', () => {
  it('does not grant a second site for a vein, a school or an opposing gate', () => {
    expect(PROVINCES.map(p => p.id).join('')).toBe('雍冀幽梁中青荆扬越')
    expect(PROVINCES.map(p => p.row * 3 + p.col)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(new Set(WORLD_PLACES.map(p => p.id)).size).toBe(55)
    expect(WORLD_PLACES.flatMap(p => p.vein ?? []).sort()).toEqual(SPIRIT_VEINS.map(v => v.id).sort())
    expect(WORLD_PLACES.filter(p => p.school)).toHaveLength(8)
    expect(WORLD_PLACES.filter(p => p.enemy)).toHaveLength(7)
    expect(['幽冥渡', '寒烟渡', '断潮渡'].map(id => worldPlace(id).vein))
      .toEqual(['nether_crossroads', 'misty_ford', 'broken_tide'])
    expect(WORLD_ROADS).toHaveLength(7 + 8 * 6 + 12 + 2)
    for (const p of PROVINCES) {
      const local = WORLD_PLACES.filter(site => site.province === p.id)
      expect(local).toHaveLength(p.id === '中' ? 7 : 6)
      if (p.id !== '中') expect(local.map(site => site.kind))
        .toEqual(['关', '聚落', '可居山', '遗迹', '作业地', '特色地'])
    }
  })
  it('uses the same 55 sites in both directions even with all ferries closed', () => {
    const blocked = [['芦津', '断潮渡'], ['幽冥渡', '寒烟渡']] as const
    for (const p of WORLD_PLACES) for (const [from, to] of [['仙山', p.id], [p.id, '仙山']]) {
      const trip = planJourney({ from, to, blocked, startMs: 0, season: '夏' })
      expect(trip.to).toBe(to)
      expect(trip.legs.every(s => s.kind === 'land')).toBe(true)
    }
  })
})

describe('P2 · one embodied traveller', () => {
  it('uses actual edges, not grid diagonals or sums rounded in seconds', () => {
    const plan = (to: string) => planJourney({ from: '仙山', to, startMs: 0 })
    expect(plan('荒泉').durationMs).toBe(45_000)
    expect(plan('塔门').durationMs).toBe(90_000)
    expect(planJourney({ from: '芦津', to: '北岸', startMs: 1 }).durationMs).toBe(90_000)
    expect(plan('药坡').legs.map(l => l.to)).toEqual(['旧观', '药坡'])
    expect(Array.from({ length: 12 }, (_, r) => worldSpeed(r))).toEqual([1, 1, 2, 2, 2, 4, 4, 4, 8, 8, 12, 12])
    for (const [r, expected] of [[0, 600_000], [2, 300_000], [5, 150_000], [8, 75_000], [10, 50_000]]) {
      expect(planJourney({ from: '芦津', to: '梁关', startMs: 0, speed: worldSpeed(r) }).durationMs).toBe(expected)
    }
    expect(planJourney({ from: '荒泉', to: '芦津', startMs: 3, speed: 8 }).arrivalMs).toBe(16_878)
  })
  it('checks season on entering each path and selects a legal permanent detour', () => {
    const to = (destination: string, startMs: number) =>
      planJourney({ from: '芦津', to: destination, startMs }).durationMs
    expect(to('雍关', 0)).toBe(300_000)
    expect(to('雍关', 10_800_000)).toBe(1_200_000)
    expect(to('越关', 21_600_000)).toBe(300_000)
    expect(to('越关', 32_400_000)).toBe(1_200_000)
    const crossing = planJourney({ from: '仙山', to: '雍关', startMs: 10_799_999 })
    expect(crossing.legs.some(l => l.kind === 'path')).toBe(false)
  })
  it('ties go to safer known roads and then original site order; closed roads fail closed', () => {
    const normal = { from: '芦津', to: '幽冥渡', startMs: 0 }
    expect(planJourney(normal).legs[0].to).toBe('冀关')
    const choice = { from: '冀关', to: '梁关', startMs: 0, season: '夏' as const }
    expect(planJourney(choice).legs[0].to).toBe('雍关')
    expect(planJourney({ ...choice, unsafe: [['雍关', '冀关']] }).legs[0].to).toBe('芦津')
    expect(() => planJourney({ ...normal, to: '荒泉', blocked: [['荒泉', '仙山']] })).toThrow(/no open/)
    expect(() => planJourney({ ...normal, to: '未知' })).toThrow(/unknown/)
    expect(() => planJourney({ ...normal, startMs: Number.MAX_SAFE_INTEGER })).toThrow()
  })
  it('the passenger schedule observes a strict cutoff, cancellations and actual cargo seats', () => {
    const crossing = { from: '芦津', to: '断潮渡', startMs: 100_000 }
    const trip = planJourney(crossing)
    expect(trip.legs[0]).toMatchObject({ kind: 'water', waitMs: 800_000, edgeMs: 600_000, arrivalMs: 1_500_000 })
    expect(planJourney({ ...crossing, startMs: 900_000 }).legs[0].waitMs).toBe(900_000)
    expect(planJourney({ ...crossing, cancelledSailings: [900_000] }).legs.every(l => l.kind === 'land')).toBe(true)
    expect(planJourney({ ...crossing, speed: 12 }).legs.map(l => l.kind)).toEqual(['land', 'land', 'land'])
    const fast = planJourney({ ...crossing, startMs: 899_999, speed: 12, blocked: [
      ['芦津', '梁关'], ['芦津', '寒烟渡'], ['芦津', '冀关'], ['芦津', '雍关'],
    ] })
    expect(fast.durationMs).toBe(600_001)
    const ship = scheduleBoats([{ id: '1', owner: '甲', good: '草', quantity: 10, ready: 100 }], '过江')[0]
    const seat = journeyWithBoat('芦津', '断潮渡', 100_000, ship)
    expect(seat.arrivalMs).toBe(2_700_000)
    expect(seat).not.toHaveProperty('loads')
    expect(() => journeyWithBoat('芦津', '断潮渡', 900_000, ship)).toThrow()
  })
  it('does not spend real storage in preview; entering the second leg spends exactly once', () => {
    const state = { at: '仙山', nowMs: 0, stores: request.stores }
    expect(planJourney(request).durationMs).toBe(10_000)
    const leaving = startJourney(state, request)
    expect(leaving.stores?.芦津).toBe(1)
    const through = advanceJourney(leaving, 90_000)
    expect(through).toMatchObject({ at: null, stores: { 芦津: 0 } })
    expect(advanceJourney(through, 90_000)).toBe(through)
    const arrived = advanceJourney(through, 100_000)
    expect(arrived).toEqual(advanceJourney(leaving, 100_000))
    expect(arrived.at).toBe('幽冥渡')
    expect(startJourney(arrived, { to: '芦津', gates: [gate] }).trip?.durationMs).toBe(1_200_000)
    expect(state.stores.芦津).toBe(1)
  })
  it('no path through unaffordable, unlinked, foreign or one-sided gates; a shared end cannot pay twice', () => {
    for (const change of [{ known: false }, { sameRealm: false }, { connected: false }, { open: false },
      { allowed: [false, true] as const }, { allowed: [true, false] as const }]) {
      expect(planJourney({ ...request, gates: [{ ...gate, ...change }] }).durationMs).toBe(1_200_000)
    }
    const input = { ...request, from: '仙山', gates: [gate, { ...gate, ends: ['仙山', '芦津'] as const }] }
    expect(planJourney(input).durationMs).toBe(100_000)
    expect(planJourney({ ...input, stores: { 芦津: 2 } }).durationMs).toBe(20_000)
  })
  it('a closed gate returns to a supplied, nearest safe end of that gate only', () => {
    const enter = startJourney({ at: '芦津', nowMs: 0, stores: request.stores }, request)
    const retreat = (at: number) => interruptJourney(advanceJourney(enter, at), ['芦津', '幽冥渡'])
    expect(retreat(4_999).at).toBe('芦津')
    expect(retreat(5_001).at).toBe('幽冥渡')
    expect(retreat(5_001).stores?.芦津).toBe(0)
    expect(() => interruptJourney(enter, ['断潮渡'])).toThrow(/safe end/)
  })
  it('never places the body at both ends; the remaining physical distance survives changes and reversals', () => {
    const body = startJourney({ at: '仙山', nowMs: 0 }, { to: '芦津' })
    const midway = advanceJourney(body, 35_001)
    expect(midway.at).toBeNull()
    expect(() => startJourney(midway, { to: '药坡' })).toThrow(/travelling/)
    const next = redirectJourney(midway, { to: '北岸' })
    expect(next.trip?.arrivalMs).toBe(180_000)
    const reverse = turnBack(midway)
    expect(reverse.trip?.arrivalMs).toBe(70_002)
    expect(advanceJourney(reverse, 70_002).at).toBe('仙山')
    expect(turnBack(advanceJourney(reverse, 40_000)).trip?.arrivalMs).toBe(99_998)
    expect(() => advanceJourney(midway, 1)).toThrow(/reverse/)
  })
  it('can change the plan on the quay, not disembark in midstream', () => {
    const waiting = startJourney({ at: '芦津', nowMs: 20_000 }, { to: '断潮渡' })
    expect(waiting.at).toBe('芦津')
    expect(interruptJourney(waiting, ['芦津', '断潮渡']).at).toBe('芦津')
    expect(() => interruptJourney(waiting, ['断潮渡'])).toThrow(/safe end/)
    expect(advanceJourney(waiting, 899_999).at).toBe('芦津')
    expect(advanceJourney(waiting, 900_000).at).toBeNull()
    expect(() => turnBack(advanceJourney(waiting, 900_000))).toThrow(/safe/)
    expect(() => startJourney(waiting, { to: '仙山' })).toThrow()
    expect(redirectJourney(waiting, { to: '仙山' }).trip?.arrivalMs).toBe(110_000)
    expect(turnBack(waiting).at).toBe('芦津')
    expect(() => turnBack(advanceJourney(waiting, 950_000))).toThrow(/safe/)
  })
})

describe('P2 · one hop, one recipient, unchanged prior evidence', () => {
  const input: MessengerInput = { eventId: '潮', sender: '沈砚', recipient: '清玄', from: '仙山',
    to: '芦津', sentMs: 1, text: '水涨', channel: 'public', witness: true }
  const first = sendMessage([], input)
  it('does not reveal a letter before the post arrives; duplicate delivery is a no-op', () => {
    expect(sendMessage(first, input)).toBe(first)
    expect(receivedMessages(first, '清玄', 120_000)).toHaveLength(0)
    expect(receivedMessages(first, '清玄', 120_001)[0]).toMatchObject({ mark: '闻', source: '沈砚' })
    expect(receivedMessages(first, '他人', 120_001)).toHaveLength(0)
  })
  it('requires a real witness or a prior delivery; an ally may retell once for their own reason', () => {
    const command: MessengerInput = { ...input, channel: 'ally', sender: '清玄', recipient: '师父',
      from: '芦津', to: '梁关', witness: false, willing: true, reason: '救舟', sentMs: 120_001 }
    expect(() => sendMessage(first, { ...command, sentMs: 120_000 })).toThrow(/received/)
    expect(() => sendMessage(first, { ...command, willing: false })).toThrow(/permission/)
    const next = sendMessage(first, command)
    expect(next[1]).toMatchObject({ arrivalMs: 720_001, source: '沈砚' })
    expect(() => sendMessage(next, { ...command, recipient: '别家' })).toThrow(/one recipient/)
    expect(() => sendMessage(first, { ...input, eventId: '私', channel: 'private' })).toThrow(/permission/)
  })
  it('a later rebuttal stays parallel; a used talisman cannot teleport a second message', () => {
    const counter = { ...input, eventId: '实测', refutes: '潮', text: '实测未涨', sentMs: 130_000, sigil: 'S' }
    const both = sendMessage(first, counter)
    expect(receivedMessages(both, '清玄', 130_000).map(l => l.text)).toEqual(['水涨', '实测未涨'])
    expect(() => sendMessage(both, { ...counter, eventId: '再报' })).toThrow(/sigil/)
    expect(() => sendMessage(first, { ...counter, sentMs: 100_000 })).toThrow(/original/)
  })
  it('separates a local visit from remote reading and work with an actual executor', () => {
    const q = { from: '仙山', to: '梁关', nowMs: 20 }
    expect(actionArrival({ ...q, kind: 'read-known' })).toBe(20)
    expect(actionArrival({ ...q, kind: 'visit', linked: true })).toBeNull()
    expect(actionArrival({ ...q, kind: 'manage' })).toBeNull()
    expect(actionArrival({ ...q, kind: 'manage', executor: true })).toBe(720_020)
    expect(actionArrival({ ...q, kind: 'manage', executor: true, linked: true })).toBe(20)
  })
})
