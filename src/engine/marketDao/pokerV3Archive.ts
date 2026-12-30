import { CURIOS } from '../../data/curios.ts'
import { v3Relics } from '../../data/marketDao/artifacts.ts'
import { decks } from '../../data/marketDao/decks.ts'
import { schools } from '../../data/marketDao/poker.ts'
import { stakes } from '../../data/marketDao/stakes.ts'
import { stamp, type Night, type Page } from './archive.ts'
import { actV3, newV3Session } from './pokerV3Session.ts'
import type { V3Action, V3Session, V3Setup } from './pokerV3Types.ts'
import type { Conquests } from './worldBridge.ts'

export interface V3Night extends V3Setup {
  edition: 'spirit_v3'
  unlocked: string[]
  moves: (V3Action | { type: 'order'; ids: string[] })[]
  reward: Night['reward']
  digest: number
}
const within = (n: number, low: number, high: number) => Number.isInteger(n) && n >= low && n <= high
const setOf = (list: number[], low: number, high: number) => Array.isArray(list) && new Set(list).size === list.length &&
  list.every(n => within(n, low, high))

export function validConquests(p: Record<string, unknown>) {
  if (p.conquests === undefined) return p.conquestCheck === undefined
  const c = p.conquests as Conquests
  return !!c && stamp(JSON.stringify(c)) === p.conquestCheck && setOf(c.stamps, 0, 63) && setOf(c.trials, 1, 20) &&
    within(c.wins, c.stamps.length + c.trials.length, Number(p.wins)) && c.wins > 0 &&
    (c.endless === 0 || (c.stamps.length > 0 && within(c.endless, 9, 999))) && Number.isFinite(c.best) && c.best > 0 &&
    (c.clearedEndless === 0 || within(c.clearedEndless, 9, c.endless)) &&
    !!c.boxes && !Array.isArray(c.boxes) && typeof c.boxes === 'object' && Object.entries(c.boxes).every(([key, id]) =>
      /^poker_(ch_(3|8|14|20)|endless_(10|12|15))$/.test(key) && CURIOS.some(item => item.id === id))
}

export function validSetup(n: V3Setup) {
  return decks.some(d => d.id === n.deck) && stakes.some(t => t.id === n.stake) &&
    (n.school === undefined || schools.includes(n.school)) && (n.challenge === undefined ||
      within(n.challenge, 1, 20) && n.deck === 'lantern' && n.stake === (n.challenge === 20 ? 8 : 1))
}

export const logLimit = 8192
export function validV3Night(value: Record<string, unknown>) {
  const n = value as unknown as V3Night
  return Object.keys(n).every(k => ['edition', 'deck', 'stake', 'school', 'challenge', 'unlocked', 'moves', 'reward', 'digest'].includes(k)) &&
    !n.reward.stones && !n.reward.marks && !n.reward.curios.length && !n.reward.capped && !n.reward.uncertain &&
    validSetup(n) && Array.isArray(n.unlocked) && new Set(n.unlocked).size === n.unlocked.length &&
    n.unlocked.every(id => v3Relics.some(r => r.id === id && r.legendary)) &&
    Array.isArray(n.moves) && n.moves.length <= logLimit && within(n.digest, 0, 0xffffffff)
}

export function digest(seed: number, n: V3Night) {
  return stamp(JSON.stringify([seed, n.deck, n.stake, n.school, n.challenge, n.unlocked, n.moves]))
}
export const seedOf = (p: Page) => (p.owner.seed + Math.imul(p.nights - 1, 0x9e3779b9)) >>> 0

export function replayV3(p: Page, n: V3Night): V3Session {
  const seed = seedOf(p)
  if (digest(seed, n) !== n.digest || n.moves.length >= p.revision) throw Error('灵牌记录不完整')
  let run = newV3Session(seed, n, n.unlocked)
  for (const action of n.moves) {
    if (action.type === 'order') throw Error('灵牌动作无效')
    const next = actV3(run, action)
    if (next === run) throw Error('灵牌动作无效')
    run = next
  }
  if (run.phase === 'won' || run.ante > 8 || run.watch === 24 && run.phase === 'shop') {
    const c = p.conquests
    const slot = decks.findIndex(d => d.id === n.deck) * 8 + n.stake - 1
    if (!c || !(n.challenge ? c.trials.includes(n.challenge) : c.stamps.includes(slot)) ||
      (run.ante > 8 && c.endless < run.ante) || c.best < run.best) throw Error('缺少通关记录')
  }
  return run
}
