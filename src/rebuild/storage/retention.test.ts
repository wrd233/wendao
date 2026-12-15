import { describe, expect, it } from 'vitest'
import { planRetention } from './retention'

type Edges = Parameters<typeof planRetention>[2]
type Window = Parameters<typeof planRetention>[0]

const start = (): Window => ({ recent: [], pinned: [] })
function step(n: number, parent?: Edges, links: Partial<Edges> = {}): Edges {
  return {
    pointer: 'p' + n, previous: parent?.pointer ?? null, irreversible: parent?.irreversible ?? null,
    originalPointer: parent?.originalPointer ?? null, forkedFrom: parent?.forkedFrom ?? null, ...links,
  }
}

describe('G19 retention graph', () => {
  it('expires ordinary undo history instead of tracing previous all the way back to genesis', () => {
    let state = start()
    let parent: Edges | undefined
    for (let n = 0; n <= 2_000; n++) {
      const frame = step(n, parent)
      const plan = planRetention(state, parent, frame, 8)
      state = plan.updated
      parent = frame
    }
    expect(state).toEqual({
      recent: ['p2000', 'p1999', 'p1998', 'p1997', 'p1996', 'p1995', 'p1994', 'p1993', 'p1992'],
      pinned: [],
    })
  })

  it('re-seals a pinned cold frame even when only previous promotes it', () => {
    const prior = step(8)
    const next = step(9, prior, { previous: 'p1' })
    const promoted = planRetention({ recent: ['p8', 'p7', 'p6'], pinned: [] }, prior, next, 2,
      new Set(['p6', 'p7', 'p8', 'p9']))
    expect(promoted.updated.pinned).toEqual(['p1'])
    const evict = planRetention(promoted.updated, next, step(10, next), 2)
    expect(evict.hot.has('p1')).toBe(false)
    expect(evict.pins.has('p1')).toBe(true)
  })

  it('moves only durable milestones and their immediate backups to cold storage', () => {
    const cold = new Set<string>()
    let active = new Set<string>()
    let state = start()
    let parent: Edges | undefined
    const publish = (n: number, changes?: Partial<Edges>) => {
      const next = step(n, parent, changes)
      const { hot, pins, updated } = planRetention(state, parent, next, 2)
      for (const pointer of active) if (!hot.has(pointer) && pins.has(pointer)) cold.add(pointer)
      for (const pointer of hot) cold.delete(pointer)
      active = hot
      state = updated
      parent = next
    }
    publish(0)
    publish(1, { previous: null, originalPointer: 'p1', forkedFrom: 'p0' })
    publish(2)
    publish(3)
    publish(4, { irreversible: 'p3' })
    publish(5)
    publish(6)
    publish(7, { irreversible: 'p6' })
    for (let n = 8; n <= 24; n++) publish(n)
    expect(active).toEqual(new Set(['p24', 'p23', 'p22', 'p6', 'p1', 'p0']))
    expect(cold).toEqual(new Set(['p2', 'p3', 'p5']))
    // The restored target refers to a much older irreversible anchor.
    // Publication order and the restored branch's undo link are distinct.
    publish(25, { previous: 'p6', irreversible: 'p3', forkedFrom: 'p24' })
    expect(state.recent).toEqual(['p25', 'p24', 'p23'])
    expect(active).toEqual(new Set(['p25', 'p24', 'p23', 'p6', 'p3', 'p1']))
    expect(cold).toEqual(new Set(['p2', 'p5', 'p0']))
    for (let n = 26; n <= 32; n++) publish(n)
    expect(active).toEqual(new Set(['p32', 'p31', 'p30', 'p24', 'p3', 'p1']))
    expect(cold).toEqual(new Set(['p2', 'p5', 'p0', 'p6', 'p23']))
  })
})
