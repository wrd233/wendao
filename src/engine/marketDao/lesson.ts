import { act, newSession } from './session.ts'
import { appraise } from './score.ts'
import type { Action, Session } from './types.ts'

export interface Lesson {
  step: 1 | 2 | 3 | 4
  pair: string[]
  table: Session
  before: number
  improved: boolean
  gilded: boolean
}

/** No archive, player snapshot or reward receiver is accepted by this module. */
export function openLesson(): Lesson {
  const night = newSession(8118, 1)
  const pair = ['jade-1', 'jade-2']
  const chosen = pair.map(id => night.stock.find(g => g.id === id)!)
  const hand = [...chosen, ...night.hand.filter(g => !pair.includes(g.id))].slice(0, night.hand.length)
  const table: Session = {
    ...night, silver: 20, hand,
    reserve: night.stock.filter(g => !hand.some(item => item.id === g.id)).map(g => g.id),
  }
  const before = appraise(table, pair).total
  return { step: 1, pair, before, table: { ...table, target: before }, improved: false, gilded: false }
}

export function tryLesson(lesson: Lesson, action: Action): Lesson {
  const { step, table, pair } = lesson
  if (step === 2 && action.type === 'hammer' && action.ids.length === 2 && pair.every(id => action.ids.includes(id))) {
    // Preserve both objects to replay the SAME shelf under a different order.
    const result = act(table, action)
    return result.last ? { ...lesson, step: 3, table: { ...table, last: result.last } } : lesson
  }
  if (step === 3 && action.type === 'move' && !lesson.improved) {
    const next = act(table, action)
    if (appraise(next, pair).total > lesson.before) return { ...lesson, table: next, improved: true }
  }
  if (step === 4 && action.type === 'craft' && action.id === pair[0] && action.craft === '点翠贴金' && !lesson.gilded) {
    const next = act({ ...table, phase: 'shop' }, action)
    if (next.stock.find(g => g.id === action.id)?.finish === '点翠贴金') {
      const hand = table.hand.map(g => next.stock.find(t => t.id === g.id) ?? g)
      return { ...lesson, table: { ...next, hand, phase: 'play' }, gilded: true }
    }
  }
  return lesson
}

export function displacedSeat(start: number, end: number, centers: number[], y: number, top: number, bottom: number) {
  if (Math.abs(end - start) < 7 || !centers.length || y < top - 28 || y > bottom + 28 ||
      end < centers[0] - 72 || end > centers[centers.length - 1] + 72) return -1
  return centers.reduce((near, x, i) => Math.abs(end - x) < Math.abs(end - centers[near]) ? i : near, 0)
}
