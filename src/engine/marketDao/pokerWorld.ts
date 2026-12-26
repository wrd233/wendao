import { v3Relics } from '../../data/marketDao/artifacts'
import { openDecks, type DeckId } from '../../data/marketDao/decks'
import { schools } from '../../data/marketDao/poker'
import type { GameState } from '../../types/game'
import { isReply, type MarketAct, type MarketChoice, type Page } from './archive'
import { play, replay } from './pokerArchive'
import { schoolOf } from './pokerScore'
import type { Action, Difficulty, School, Session } from './pokerTypes'
import { digest, logLimit, seedOf, validSetup, type V3Night } from './pokerV3Archive'
import { actV3 } from './pokerV3Session'
import { isV3, type V3Action, type V3Setup } from './pokerV3Types'
import { emptyConquests, recordWin, stakeOf, type Conquests } from './worldBridge'
import { marketPort } from './worldPort'
import { access, describeBook, settlement, type MarketBook as OldBook } from './worldRules'

export { marketKey, marketTitles, type MarketAct, type MarketChoice } from './archive'
export type MarketAction = V3Action | { type: 'start'; difficulty: Difficulty; school?: School } |
  ({ type: 'start' } & Partial<V3Setup>) | { type: 'leave' } | { type: 'choose'; act: MarketAct; choice: MarketChoice }
export interface MarketBook extends Omit<OldBook, 'run'> {
  run: Session | null
  legacy: boolean
  conquests: Conquests
  decks: DeckId[]
}

function available(s: GameState, p: Page) {
  const c = p.conquests ?? emptyConquests()
  const decks = openDecks(c.wins, s.daoTiers.market_tycoon ?? 0, c.stamps.map(stakeOf), c.trials.length)
  const needs: Record<string, [boolean, string]> = {
    tower: [s.bestTowerWave >= 10, '打过锁妖塔第10层'],
    mountain: [(s.daoTiers.cave_world ?? 0) > 0, '阵道升到1重'],
    star: [s.realmIndex >= 6, '修到化神'],
    abyss: [s.ascensionCount > 0, '完成1次飞升'],
  }
  const legends = v3Relics.filter(r => needs[r.id]).map(({ id, name }) => ({ id, name, open: needs[id][0], hint: needs[id][1] }))
  return { decks, legends }
}

function describe(s: GameState, p: Page, run: Session | null, error = ''): MarketBook {
  const legacy = !!p.night && (!p.night.edition || p.night.edition === 'spirit' && !!p.night.prior)
  const old = describeBook(s, p, null, error)
  const { decks, legends } = available(s, p)
  return { ...old, run, legacy, decks, conquests: structuredClone(p.conquests ?? emptyConquests()),
    legends: [...old.legends, ...legends] }
}

function progress(s: GameState, p: Page, action: MarketAction) {
  const run = replay(p)
  if (action.type === 'start') {
    if (run && run.phase !== 'won' && run.phase !== 'lost') return null
    const { levels, unlocked } = access(s, p.wins)
    const reward = { stones: 0, marks: 0, curios: [], capped: false, uncertain: false }
    if (action.school !== undefined && !schools.includes(action.school)) return null
    p.nights++
    if ('difficulty' in action) {
      // Explicit historical difficulty is reserved for old clients and replay fixtures.
      if (!levels.includes(action.difficulty) || Object.keys(action).some(k => !['type', 'difficulty', 'school'].includes(k))) return null
      p.night = { edition: 'spirit', difficulty: action.difficulty, school: action.school, unlocked, moves: [], reward }
    } else {
      const { decks, legends } = available(s, p)
      const { deck = 'lantern', stake = action.challenge === 20 ? 8 : 1, school, challenge } = action
      if (!validSetup({ deck, stake, school, challenge }) || !decks.includes(deck) ||
        Object.keys(action).some(k => !['type', 'deck', 'stake', 'school', 'challenge'].includes(k))) return null
      const n: V3Night = { edition: 'spirit_v3', deck, stake, school, challenge, reward, moves: [], digest: 0,
        unlocked: [...unlocked, ...legends.filter(l => l.open).map(l => l.id)] }
      n.digest = digest(seedOf(p), n)
      p.night = n
    }
    return { run: replay({ ...p, revision: p.revision + 1 }) }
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
    return { run: null, sync: isV3(run) && !!p.conquests }
  }
  if (isV3(run) && p.night.edition === 'spirit_v3') {
    const n = p.night
    const next = actV3(run, action)
    if (next === run || n.moves.length >= logLimit) return null
    n.moves.push(action)
    n.digest = digest(run.seed, n)
    const win = next.phase === 'won'
    if (win) {
      p.wins++
      p.marks = Math.min(27, p.marks + 2)
      if (next.best > p.best) {
        p.best = Math.min(next.best, Number.MAX_SAFE_INTEGER)
        p.school = schoolOf(next)
      }
    }
    const endlessBoss = next.ante > 8 && next.market === 2 && action.type === 'hammer' &&
      (next.phase === 'box' || next.phase === 'shop')
    const sync = win || endlessBoss || next.ante > 8 && next.ante !== run.ante
    if (sync || next.ante > 8 && next.best > run.best) recordWin(p, next, s.ownedCurios)
    return { run: next, sync }
  }
  if (run.phase === 'lost' || run.phase === 'won') return null
  const next = play(p, run, action as Action)
  if (!next) return null
  return { run: next, gift: settlement(s, p, run.treasures, next, schoolOf(next)) }
}

export const { readMarketBook, writeMarketBook } = marketPort(replay, describe, progress)
