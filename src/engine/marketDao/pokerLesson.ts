import { relics } from '../../data/marketDao/artifacts.ts'
import { sortCards } from '../../data/marketDao/poker.ts'
import { appraise } from './pokerScore.ts'
import { act, newSession } from './pokerSession.ts'
import type { Action, Session, Suit } from './pokerTypes.ts'

export { displacedSeat } from './lesson.ts'

export interface Lesson {
  step: 1 | 2 | 3 | 4
  pair: string[]
  straight: string[]
  odd: string
  suit: Suit
  table: Session
  before: number
  improved: boolean
  gilded: boolean
}

/** Entirely private sandbox. It cannot read an archive, see the world or
 * settle a reward. The later mirror demonstration reuses the original five. */
export function openLesson(): Lesson {
  const run = newSession(8119, 1)
  const suit = '赤丹'
  const pair = ['2', '3', '4', '5', '9']
  const odd = '19'
  const straight = [...pair.slice(0, 4), odd]
  const ids = [...pair, odd, '37', '52']
  const hand = sortCards(run.stock.filter(c => ids.includes(c.id)), run.sort)
  const table: Session = {
    ...run, hand, reserve: run.stock.filter(c => !ids.includes(c.id)).map(c => c.id),
    relics: ['triple', 'mirror'].map(id => ({ ...relics.find(r => r.id === id)! })),
  }
  const before = appraise(table, pair).total
  return {
    step: 1, pair, straight, odd, suit, table: { ...table, target: before },
    before, improved: false, gilded: false,
  }
}

export function tryLesson(lesson: Lesson, action: Action): Lesson {
  const { step, table, pair } = lesson
  if (step === 2 && action.type === 'hammer' && action.ids.length === pair.length &&
      pair.every(id => action.ids.includes(id))) {
    const result = act(table, action)
    return result.last ? { ...lesson, step: 3, table: { ...table, last: result.last } } : lesson
  }
  if (step === 3 && action.type === 'move' && !lesson.improved) {
    const next = act(table, action)
    const after = appraise(next, pair)
    if (after.total > lesson.before) return { ...lesson, table: { ...next, last: after }, improved: true }
  }
  if (step === 4 && lesson.improved && !lesson.gilded && action.type === 'cast' &&
      action.ids.length === 1 && action.ids[0] === lesson.odd && action.suit === lesson.suit) {
    const next = act(table, action)
    const last = appraise(next, lesson.straight)
    if (next !== table && last.pattern === '同花顺') return { ...lesson, table: { ...next, last }, gilded: true }
  }
  return lesson
}
