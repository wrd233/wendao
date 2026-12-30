import { describe, expect, it, vi } from 'vitest'
import { appraise } from './score'
import { displacedSeat, openLesson, tryLesson, type Lesson } from './lesson'
import type { Action, Session } from './types'
import { newSession } from './session'

describe('演练只在眼前这一张案上发生', () => {
  it('成双→真实槌拍→钟移到笔后→玉器贴金，真货匣与旧档一字不动', () => {
    const real: Session = newSession(18, 3, ['scroll'], '浑水摸鱼')
    const old = structuredClone(real)
    const setItem = vi.fn()
    const removeItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem, removeItem })
    try {
      const initial = openLesson()
      const before = appraise(initial.table, initial.pair)
      expect(before).toMatchObject({ pattern: '成双成对', base: 152, eye: 8, total: 1216 })
      const ready: Lesson = { ...initial, step: 2 }
      const struck = tryLesson(ready, { type: 'hammer', ids: ready.pair })
      expect(struck.step).toBe(3)
      expect(struck.table.last).toEqual(before)
      expect(before.beats.map(b => b.kind)).toEqual(['pattern', 'good', 'good', 'relic', 'relic', 'total'])
      const improved = tryLesson(struck, { type: 'move', from: 0, to: 1 })
      expect(improved.improved).toBe(true)
      expect(appraise(improved.table, improved.pair)).toMatchObject({ base: 152, eye: 12, total: 1824 })
      const gold = tryLesson({ ...improved, step: 4 }, { type: 'craft', id: improved.pair[0], craft: '点翠贴金' })
      expect(gold.gilded).toBe(true)
      expect(appraise(gold.table, gold.pair)).toMatchObject({ base: 152, eye: 14, total: 2128 })
      expect(setItem).not.toHaveBeenCalled()
      expect(removeItem).not.toHaveBeenCalled()
      expect(real).toEqual(old)
      expect(openLesson()).toEqual(initial)
    } finally { vi.unstubAllGlobals() }
  })

  it('越步、漏选、重复落槌、偷开暗匣都不动案', () => {
    const original = openLesson()
    const actions: Action[] = [
      { type: 'box', open: true }, { type: 'buy', id: 'first' }, { type: 'next' },
      { type: 'craft', id: 'jade-1', craft: '熔毁去杂' }, { type: 'move', from: 1, to: 0 },
    ]
    for (const a of actions) expect(tryLesson(original, a)).toBe(original)
    const ready: Lesson = { ...original, step: 2 }
    expect(tryLesson(ready, { type: 'hammer', ids: ['jade-1'] })).toBe(ready)
    const struck = tryLesson(ready, { type: 'hammer', ids: original.pair })
    expect(tryLesson(struck, { type: 'hammer', ids: original.pair })).toBe(struck)
    expect(tryLesson(struck, { type: 'move', from: 0, to: 4 })).toBe(struck)
  })

  it('只投到实有席位：轻触、竖向误拖、松手飞出案沿均不能换位', () => {
    const drop = (x: number, y: number) => displacedSeat(50, x, [50, 130, 210], y, 85, 175)
    expect(drop(55, 102)).toBe(-1)
    expect(drop(131, 95)).toBe(1)
    expect(drop(209, 136)).toBe(2)
    expect(drop(120, 250)).toBe(-1)
    expect(drop(-70, 125)).toBe(-1)
    expect(drop(310, 125)).toBe(-1)
  })
})
