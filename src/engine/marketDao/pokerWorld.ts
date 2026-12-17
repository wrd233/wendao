import { schools } from '../../data/marketDao/poker'
import type { GameState } from '../../types/game'
import { isReply, type MarketAct, type MarketChoice, type Page } from './archive'
import { play, replay } from './pokerArchive'
import { schoolOf } from './pokerScore'
import type { Action, Difficulty, School, Session } from './pokerTypes'
import { marketPort } from './worldPort'
import { access, describeBook, settlement, type MarketBook as OldBook } from './worldRules'

export { marketKey, marketTitles, type MarketAct, type MarketChoice } from './archive'
export type MarketAction = Action | { type: 'start'; difficulty: Difficulty; school?: School } |
  { type: 'leave' } | { type: 'choose'; act: MarketAct; choice: MarketChoice }
export interface MarketBook extends Omit<OldBook, 'run'> {
  run: Session | null
  legacy: boolean
}

function describe(s: GameState, p: Page, run: Session | null, error = ''): MarketBook {
  const legacy = !!p.night && (!p.night.edition || !!p.night.prior)
  return { ...describeBook(s, p, null, error), run, legacy }
}

function progress(s: GameState, p: Page, action: MarketAction) {
  const run = replay(p)
  if (action.type === 'start') {
    const { levels, unlocked } = access(s, p.wins)
    if ((run && run.phase !== 'won' && run.phase !== 'lost') || !levels.includes(action.difficulty) ||
        (action.school !== undefined && !schools.includes(action.school))) return null
    p.nights++
    p.night = { edition: 'spirit', difficulty: action.difficulty, school: action.school, unlocked, moves: [],
      reward: { stones: 0, marks: 0, curios: [], capped: false, uncertain: false } }
    return { run: replay(p) }
  }
  if (action.type === 'choose') {
    const { act, choice } = action
    if (!isReply(act, choice) || p.wins < act || p.choices[act]) return null
    p.choices[act] = choice
    return { run }
  }
  if (!p.night || !run) return null
  if (action.type === 'leave') {
    p.night = null
    return { run: null }
  }
  if (run.phase === 'lost' || run.phase === 'won') return null
  const next = play(p, run, action)
  if (!next) return null
  return { run: next, gift: settlement(s, p, run.treasures, next, schoolOf(next)) }
}

export const { readMarketBook, writeMarketBook } = marketPort(replay, describe, progress)
