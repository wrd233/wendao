import { describe, expect, it, vi } from 'vitest'
import { ARENA_LIMIT, arenaResult, createArena, exportReplay, stepArena } from '../arena/engine'
import { Session } from '../runtime/session'
import type { Repository, Slot } from '../storage'
import { GrandDesk, grandDomain, grandWorld, initialGrand, type ArenaAction, type ArenaChallenge } from './grand'

// G05's Session, plan, receipt review and readback are real. Substitute only
// the repository in Node. The page verifier covers isolated Chromium IDB.
function slotStore() {
  let slot: Slot
  const invalid = () => { throw Error('not part of this single-branch exercise') }
  const repo: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, next, owner, review, active }) {
      if (!active()) throw Error('lost-writer')
      if (base) {
        expect(base).toEqual(slot)
        review?.(structuredClone(slot.frame.snapshot))
      }
      slot = structuredClone({ frame: next, head: {
        format: 'G05/1', owner, epoch: '1', branch: next.branch, world: next.snapshot.world.world,
        pointer: next.pointer, checksum: next.checksum,
      } })
    },
    at: invalid, raw: invalid, original: invalid, transfer: invalid, close() {},
  }
  return repo
}

function play(challenge: ArenaChallenge): ArenaAction {
  const battle = stepArena(createArena(challenge.config), ARENA_LIMIT)
  return { kind: 'arena', challenge, packet: { replay: exportReplay(battle), result: arenaResult(battle) } }
}

describe('G20 · 单卷战斗授权与提交边界', () => {
  it('未战、撤场、冒用副本与过期不送单；同场连点只发一次，送完整来源及分支', async () => {
    const port = await new Session(grandWorld, slotStore(), grandDomain).start(initialGrand('fresh', Date.now()))
    const issued = vi.spyOn(port, 'submit')
    const desk = new GrandDesk(port)
    try {
      const opening = desk.current().view!
      const cancelled = play(desk.challenge('tower'))
      desk.cancelArena(cancelled.challenge)
      expect(await desk.run(cancelled)).toBe(false)
      const stale = play(desk.challenge('tower'))
      expect(await desk.run(structuredClone(stale))).toBe(false)
      expect(issued).not.toHaveBeenCalled()
      expect(desk.current().view).toEqual(opening)
      expect(await desk.run({ kind: 'theme', theme: 'paper' })).toBe(true)
      const current = desk.current().view!
      issued.mockClear()
      expect(await desk.run(stale)).toBe(false)
      expect(issued).not.toHaveBeenCalled()
      expect(desk.current().view).toEqual(current)
      const fresh = play(desk.challenge('tower'))
      expect(await Promise.all([desk.run(fresh), desk.run(fresh)])).toEqual([true, false])
      expect(await desk.run(fresh)).toBe(false)
      expect(issued).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ operation: fresh.challenge.id }), current.snapshot.sources, current.branch)
      const done = desk.current()
      expect(done.view?.previous).toBe(current.pointer)
      expect(done.view?.irreversible).toBe(current.pointer)
      expect(done.game?.arena).toMatchObject({ cleared: 1, merit: 1, last: { id: fresh.challenge.id } })
    } finally { desk.close() }
  }, 20_000)

  it('写入已成、回执丢失：按原号原分支复核，不重结首功', async () => {
    let missed = false
    const repo = slotStore()
    const port = await new Session(grandWorld, repo, grandDomain, {
      fault(point) {
        if (!missed && point === 'after-commit') { missed = true; throw Error('lost reply') }
      },
    }).start(initialGrand('lujin', Date.now()))
    const submit = vi.spyOn(port, 'submit')
    const desk = new GrandDesk(port)
    try {
      const run = play(desk.challenge('tower'))
      expect(await desk.run(run)).toBe(false)
      expect(desk.current().uncertain).toBe(true)
      expect(() => desk.challenge('tower')).toThrow()
      const published = await repo.load()
      expect(published.frame.snapshot.claims['G20:first:1']).toBe(run.challenge.id)
      expect(await desk.run({ kind: 'retry' })).toBe(true)
      expect(submit.mock.calls).toHaveLength(2)
      expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0])
      expect(await repo.load()).toEqual(published)
      expect(desk.current().uncertain).toBe(false)
      expect(desk.current().game?.arena).toMatchObject({ merit: 1, last: { id: run.challenge.id, verified: true } })
    } finally { desk.close() }
  }, 20_000)
})
