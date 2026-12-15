import { expect, it } from 'vitest'
import { initialCave, nextBoundary, piece, relocationQuote, roomClock, type Boundary } from './index'

it('K4 只计实物占格；升代须同代真核或三次独立承受供断，折价不替代资格', () => {
  const board = initialCave()
  board.pieces.push(piece('two', '长廊', 2, 0, '剑', '金', { width: 2, second: '土' }))
  expect(relocationQuote(board, ['two', 'tree'], true)).toEqual({ cells: 3, stones: 60, branches: 6, workSeconds: 360 })
  expect(() => relocationQuote(board, ['tree', 'tree'], false)).toThrow('重复')
  const core: Boundary = { id: '主', generation: 1, channels: ['辅'], absorbed: [] }
  const child: Boundary = { id: '辅', generation: 1, channels: [], absorbed: [] }
  expect(nextBoundary(core, child)).toMatchObject({ stones: 360, ore: 16, workSeconds: 1200,
    next: { absorbed: ['辅'], channels: [], generation: 2 } })
  expect(nextBoundary(core, child, true)).toMatchObject({ stones: 270, ore: 12, workSeconds: 900 })
  expect(() => nextBoundary(core, { ...child, channels: ['主'] }, true)).toThrow('实嵌')
  const ok = { seconds: 60, stored: true }
  expect(() => nextBoundary(core, { independent: true, outages: [ok, ok, { ...ok, seconds: 59 }] })).toThrow('供断')
  expect(nextBoundary(core, { independent: true, outages: [ok, ok, ok] }).next.generation).toBe(2)
})

it('K4 连续供燃不足退原速，限寿安全退出；半速不返燃料且保留半毫秒', () => {
  const input = { rate: '倍速' as const, cells: 2, elapsedMs: 4_200_000,
    freeStreams: 2, fuelTicks: 24 * 300_000, consent: true, remainingLifeMs: 1_000_000 }
  expect(roomClock(input)).toMatchObject({
    fast: 3_600_000, normal: 600_000, fellBack: true, fuelTicks: 0, workHalfMs: 15_600_000,
    exited: true, occupantHalfMs: 2_000_000,
  })
  expect(roomClock({ ...input, freeStreams: 1 }).fast).toBe(0)
  expect(roomClock({ ...input, rate: '半速', elapsedMs: 1 })).toMatchObject({ workHalfMs: 1, fuelTicks: input.fuelTicks })
  expect(() => roomClock({ ...input, consent: false })).toThrow('同意')
})
