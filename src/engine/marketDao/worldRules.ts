import { GOLDEN_CORE_REALM_INDEX, realmStonePrice } from '../../data/realms'
import { CODEX_MAP } from '../../data/codex'
import { CURIO_MAP } from '../../data/curios'
import { relics, schools } from '../../data/marketDao/catalog'
import type { GameState } from '../../types/game'
import { acts, isReply, play, prizes, replay, type Gift, type MarketAct, type MarketChoice, type MarketChoices, type Page } from './archive'
import { schoolOf } from './score'
import type { Action, Difficulty, School, Session } from './types'

export type MarketAction = Action | { type: 'start'; difficulty: Difficulty; school?: School } |
  { type: 'leave' } | { type: 'choose'; act: MarketAct; choice: MarketChoice }

export interface MarketBook {
  owner: string
  error: string
  run: Session | null
  levels: Difficulty[]
  unlocked: string[]
  legends: { id: string; name: string; hint: string; open: boolean }[]
  rank: number
  title: string
  marks: number
  next: number | null
  wins: number
  best: number
  school: Page['school']
  collected: string[]
  reward: { stones: number; marks: number; curio: string; note: string } | null
  acts: MarketAct[]
  choices: MarketChoices
}

const titles = ['挑灯客', '拂尘手', '识玉人', '掌眼师', '夜市东家', '九州巨贾', '财通天道']
const thresholds = [0, 2, 5, 9, 14, 20, 27]
const legends = relics.filter(r => r.legendary)

// The seven ranks are memories of these nights. They never confer the four
// cultivation tiers nor their permanent powers or unlock requirements.
export function access(s: GameState, wins: number) {
  const tier = s.daoTiers.market_tycoon ?? 0
  const levels: Difficulty[] = [1]
  if (s.realmIndex >= 3 || tier >= 2 || wins >= 1) levels.push(2)
  if (s.realmIndex >= 7 || tier >= 4 || wins >= 3) levels.push(3)
  const count = new Set(s.discoveredCodex.filter(id => Object.hasOwn(CODEX_MAP, id))).size
  const friends = ['herbalist', 'taoist', 'swordsman', 'smith'].filter(id => {
    const favor = s.bazaar.gathering?.favor?.[id] ?? 0
    return Number.isSafeInteger(favor) && favor >= 2
  }).length
  const verified = s.daoClues.some(c => c?.dao === 'market_tycoon' && c.verified === true)
  const needs: Record<string, [boolean, string]> = {
    scroll: [count >= 20, '万象仙录收满二十件'],
    host: [friends > 0, '雅集一位故人青眼满二'],
    lantern: [verified, '验真一只蒙尘奇匣'],
    tide: [tier >= 1, '本世踏入商道一阶'],
  }
  const list = legends.map(({ id, name }) => ({ id, name, open: needs[id][0], hint: needs[id][1] }))
  return { levels, legends: list, unlocked: list.filter(r => r.open).map(r => r.id) }
}

function receipt(page: Page) {
  const gift = page.night?.reward
  if (!gift || !(gift.stones || gift.marks || gift.capped || gift.uncertain)) return null
  const { stones, marks, capped, uncertain } = gift
  const curio = gift.curios.map(id => CURIO_MAP[id].name).join('、')
  const note = (stones || marks ? '今夜共得：' : '') + [stones && '灵石 ' + stones, marks && '商印 ' + marks, curio,
    capped && (gift.stones ? '重礼不再送' : '此礼已领'), uncertain && '上回渡礼未明，请看行囊，勿重领'].filter(Boolean).join(' · ')
  return { stones, marks, curio, note }
}

export function describeBook(s: GameState, p: Page, run: Session | null, error = ''): MarketBook {
  const { marks, wins, best, school, collected, choices } = p
  const rank = thresholds.filter(n => marks >= n).length
  return { owner: JSON.stringify(p.owner), error, run, ...access(s, wins), rank, title: titles[rank - 1],
    next: thresholds[rank] ?? null, marks, wins, best, school, collected, reward: receipt(p),
    acts: acts.filter(a => wins >= a), choices }
}

function earn(s: GameState, p: Page, run: Pick<Session, 'difficulty'>, won: boolean): Gift | undefined {
  const { difficulty } = run
  const reward = p.night!.reward
  const marks = Math.min(27 - p.marks, won ? difficulty + 1 : 1)
  p.marks += marks
  reward.marks += marks
  // No wall clock to reset. Four envelopes per realm/venue, independent of
  // the size of a hammer or the number of games played. No duplicate items.
  const purse = p.paid[s.realmIndex * 3 + difficulty - 1] ??= { wins: 0, box: false }
  if (won ? purse.wins >= 3 : purse.box) {
    reward.capped = true
    return
  }
  if (won) purse.wins++
  else purse.box = true
  // One win plus the box must fit the existing 10,000-stone receipt.
  const rate = s.realmIndex < GOLDEN_CORE_REALM_INDEX ? difficulty + 2 : (difficulty + 1) / 2
  const stones = won ? Math.min(4500, Math.floor(realmStonePrice(s.realmIndex) * rate / 100))
    : (s.realmIndex + 1) * (3 + difficulty)
  // An early visit to a harder venue must not bypass the bronze key's realm.
  const limit = s.realmIndex >= 5 ? 3 : s.realmIndex >= 4 ? 2 : 1
  const curio = prizes.slice(0, Math.min(limit, difficulty + Number(won))).find(id => !s.ownedCurios.includes(id)) ?? null
  return { stones, curio }
}

// Only on a freshly decoded private page. Never diff a visual hand or accept a
// score, streak, seed, reward, unlock or choice outcome from the screen.
export function progress(s: GameState, p: Page, action: MarketAction): { run: Session | null; gift?: Gift } | null {
  const run = replay(p)
  if (action.type === 'start') {
    const { levels, unlocked } = access(s, p.wins)
    if ((run && run.phase !== 'won' && run.phase !== 'lost') || !levels.includes(action.difficulty) ||
        (action.school !== undefined && !schools.includes(action.school))) return null
    p.nights++
    p.night = { difficulty: action.difficulty, school: action.school, unlocked, moves: [],
      reward: { stones: 0, marks: 0, curios: [], capped: false, uncertain: false } }
    return { run: replay(p) }
  }
  if (action.type === 'choose') {
    const { act, choice } = action
    if (!isReply(act, choice) || p.wins < act || p.choices[act]) return null
    p.choices[act] = choice
    return { run }
  }
  if (!p.night || p.night.edition || !run) return null
  if (action.type === 'leave') {
    p.night = null
    return { run: null }
  }
  if (run.phase === 'lost' || run.phase === 'won') return null
  const next = play(p.night, run, action)
  if (!next) return null
  return { run: next, gift: settlement(s, p, run.treasures, next, schoolOf(next)) }
}

interface Finish {
  difficulty: Difficulty
  phase: Session['phase']
  treasures: number
  best: number
  relics: { id: string; legendary?: boolean }[]
}

/** Both editions share one ledger. There is no second purse for a new ruleset. */
export function settlement(s: GameState, p: Page, treasures: number, next: Finish, school: NonNullable<Page['school']>) {
  if (next.phase === 'won') {
    p.wins++
    if (next.best > p.best) {
      p.best = next.best
      p.school = school
    }
    for (const r of next.relics) if (r.legendary && !p.collected.includes(r.id)) p.collected.push(r.id)
    return earn(s, p, next, true)
  }
  if (next.treasures > treasures) return earn(s, p, next, false)
}
