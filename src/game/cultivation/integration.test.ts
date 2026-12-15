// Independently checks the public G11 cultivation boundary in realistic calls;
// no special constructors, saved fixtures, or bypass of the six paid nodes.
import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../assets'
import { readWorld } from '../contracts'
import { newGrowth, train, openMeridian, SMALL_CIRCUIT, growthView } from './index'

describe('G11 public cultivation boundary', () => {
  it('opens a G02-readable, G04-reconcilable world with 75 stones and B1 start', () => {
    const state = newGrowth()
    expect([state.r, state.s, state.qi, state.mind]).toEqual([0, 0, 20, 10])
    expect(growthView(state).stoneCount).toBe(75)
    expect(readWorld(state.book.world).world).toBe(state.book.world.world)
    expect(auditHistory(state.book.world, state.book.history).ok).toBe(true)
    expect(reconcile(state.book).ok).toBe(true)
    const ten = train(state, 10_000)
    expect([ten.qi, ten.mind]).toEqual([35, 13])
    expect([state.qi, state.mind]).toEqual([20, 10])
  })

  it('retains sub-unit qi and mind across arbitrary millisecond splits', () => {
    const state = newGrowth()
    const single = train(state, 10_003)
    const split = [1, 17, 982, 3333, 4000, 1670].reduce(train, state)
    expect([split.r, split.s, split.qi, split.mind, split.qiCarry, split.mindCarry])
      .toEqual([single.r, single.s, single.qi, single.mind, single.qiCarry, single.mindCarry])
    expect(growthView(split).stoneCount).toEqual(growthView(single).stoneCount)
  })

  it('cannot open a dependent node first; pays six actual nodes before reaching the first big gate', () => {
    const seeded = train(newGrowth(), 146_667)
    expect(() => openMeridian(seeded, '涌泉')).toThrow()
    const connected = SMALL_CIRCUIT.reduce(openMeridian, seeded)
    expect(connected.opened).toEqual(expect.arrayContaining([...SMALL_CIRCUIT]))
    const before = train(connected, 799_999)
    const reached = train(connected, 800_000)
    expect([reached.r, reached.s]).toEqual([1, 2])
    expect(growthView(before).atGate).toBe(false)
    expect(growthView(reached).atGate).toBe(true)
    expect(reached.elapsedMs).toBe(946_667)
  })
})
