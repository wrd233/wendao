import { describe, expect, it } from 'vitest'
import { decodeWorld, encodeWorld, ms, pieces, sequence } from '../contracts'
import { auditHistory, inspect, propose, provenance, reconcile, type Book } from '../assets'
import { consumeLot, createTreasury, TREASURE_OWNER } from '../treasures'
import { BRANCH_HOOK, COMMON_MOSS, createExploration, explore, inspectStock, type ExploreAction } from './index'

const start = createExploration(createTreasury().book)
function follow(...actions: ExploreAction[]) {
  return actions.reduce(({ state, book }, action) => explore(state, book, action), start)
}

describe('J3 · 临摹在试石，原碑只读', () => {
  it('一笔直泄，耗一份真苔；改刻与第一次水变都不能记活法', () => {
    const initial = JSON.stringify(start)
    let read = start
    const samples = []
    for (const step of ['copy', 'groove', 'water', 'water'] as const) {
      read = explore(read.state, read.book, step)
      const { inflow, outflow, retained, observations, learned, original } = read.state.stele
      expect(inflow).toBe(outflow + retained)
      expect(original).toBe('两深一浅')
      samples.push([inflow, outflow, retained, observations, learned])
    }
    expect(samples).toEqual([[4, 4, 0, 0, false], [4, 2, 2, 0, false], [3, 1, 2, 1, false], [5, 3, 2, 2, true]])
    expect(read.book.history.slice(start.book.history.length).map(m => [m.request.action.kind, m.request.subject,
      m.request.quantity])).toEqual([['consume', COMMON_MOSS, pieces(1n)]])
    expect(inspect(read.book, COMMON_MOSS, TREASURE_OWNER).free).toEqual(pieces(1n))
    expect(JSON.stringify(start)).toBe(initial)
  })

  it('断水破坏连续性，重读后从第一次算；另刻试石也重算', () => {
    const interrupted = follow('copy', 'groove', 'water', 'low-water')
    expect(interrupted.state.stele).toMatchObject({ inflow: 1, retained: 1, observations: 0, learned: false })
    const resumed = explore(JSON.parse(JSON.stringify(interrupted.state)), interrupted.book, 'water')
    expect(resumed.state.stele).toMatchObject({ learned: false, observations: 1 })
    expect(explore(resumed.state, resumed.book, 'water').state.stele.learned).toBe(true)
    const recut = follow('copy', 'groove', 'water', 'copy', 'groove', 'water')
    expect(recut.state.stele).toMatchObject({ mossSpent: 2, learned: false, observations: 1 })
    expect(() => explore(recut.state, recut.book, 'copy')).toThrow(/普通苔/)
  })

  it('不能直接读懂或凭空造苔，水变与临摹分开', () => {
    expect(() => follow('groove')).toThrow()
    expect(() => follow('water')).toThrow()
    expect(() => follow('copy', 'water')).toThrow()
    const empty = consumeLot(start.book, COMMON_MOSS, 2, '苔已另用')
    expect(() => explore(start.state, empty, 'copy')).toThrow(/普通苔/)
  })
})

function loanHook(book: Book) {
  const { world } = book
  const result = propose(book, {
    world: world.world, seen: world.version, rules: world.cursor.rules, actor: TREASURE_OWNER,
    subject: BRANCH_HOOK, quantity: pieces(1n), reason: '借给已在浅岸的故人',
    operation: 'op:G12-借枝钩', authority: { kind: 'direct', basis: '本人允许' },
    position: { at: ms(BigInt(world.cursor.completed!.at.value) + 1n), stage: 3,
      sequence: sequence(1n), event: 'event:G12-借枝钩' },
    action: { kind: 'loan', to: 'person:清玄', site: '浅岸' },
  }, { permitted: true })
  if (result.kind !== 'proposed') throw new Error('借出失败')
  return result.preview
}

describe('J3 · 旧世486与今世32，独立春季现场', () => {
  it('旧笔记只给安全岸线；未避冰就下钩，实损枝钩，不造莲', () => {
    expect(() => follow('hook')).toThrow()
    expect(() => follow('note', 'pick')).toThrow()
    expect(() => follow('note', 'dodge')).toThrow()
    const failure = follow('note', 'hook', 'pick')
    expect(failure.state.shore).toMatchObject({ iceObserved: true, phase: 'shelter', lotus: null, canDispatch: false })
    expect(failure.state.shore.lossAt).toEqual(failure.book.history.at(-1)!.request.position)
    expect(inspect(failure.book, BRANCH_HOOK, TREASURE_OWNER).exists).toBe(false)
    expect(inspectStock(failure.book).shore).toEqual({})
    expect(() => explore(failure.state, failure.book, 'hook')).toThrow(/枝钩/)
  })

  it('持有人改变即重验：旧主即使已经避冰也不得空手收取', () => {
    const ready = follow('note', 'hook', 'dodge')
    const away = loanHook(ready.book)
    expect(inspect(away, BRANCH_HOOK, TREASURE_OWNER)).toMatchObject({ owner: true, holder: false })
    expect(() => explore(ready.state, away, 'pick')).toThrow(/枝钩/)
    expect(inspectStock(away).shore).toEqual({})
  })

  it('莲为当季唯一单件，G02 往返和 G04 复账后不改前沿、首赏或派队权', () => {
    const ready = follow('note', 'hook', 'dodge')
    expect(ready.book).toBe(start.book)
    const taken = explore(ready.state, ready.book, 'pick')
    const { shore } = taken.state
    expect(shore).toMatchObject({ previous: 486, current: 32, firstPrizeClaimed: true, canDispatch: false,
      season: '景和元年春', phase: 'stems' })
    expect(shore.lotus).toMatch(/^item:/)
    const book = { world: decodeWorld(encodeWorld(taken.book.world)), history: JSON.parse(JSON.stringify(taken.book.history)) }
    expect(auditHistory(book.world, book.history).ok).toBe(true)
    expect(reconcile(book).ok).toBe(true)
    expect(provenance(book, shore.lotus!).chain).toHaveLength(1)
    expect(inspectStock(book)).toEqual({ prizes: {}, routes: {}, shore: { 寒莲: 1 } })
    expect(inspect(book, BRANCH_HOOK, TREASURE_OWNER).use).toBe(true)
    expect(explore(JSON.parse(JSON.stringify(taken.state)), book, 'pick').book).toBe(book)
    expect(() => createExploration(book)).toThrow()
    const spent = consumeLot(book, shore.lotus!, 1, '莲已入药')
    expect(explore(ready.state, spent, 'pick')).toMatchObject({ state: { shore: { phase: 'stems' } }, book: spent })
    expect(inspectStock(spent).shore).toEqual({})
  })
})
