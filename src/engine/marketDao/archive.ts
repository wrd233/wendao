import { validConquests, validV3Night, type V3Night } from './pokerV3Archive.ts'
import type { Conquests } from './worldBridge.ts'
import { patterns, relics, schools } from '../../data/marketDao/catalog.ts'
import { schools as spiritSchools } from '../../data/marketDao/poker.ts'
import type { Action as SpiritAction, Order, School as SpiritSchool } from './pokerTypes.ts'
import type { GameState } from '../../types/game.ts'
import { act, newSession } from './session.ts'
import type { Action, Difficulty, School, Session } from './types.ts'

export const marketKey = 'wendao:market-book:v1'
export const marketTitles = { 1: '一折 · 碗底字', 2: '二折 · 无声槌', 3: '三折 · 过河钱' }
const replies = { 1: ['sign', 'turn'], 2: ['say', 'wait'], 3: ['coin', 'ferry'] } as const
export type MarketAct = keyof typeof replies
export type MarketChoice = (typeof replies)[MarketAct][number]
export type MarketChoices = Partial<Record<MarketAct, MarketChoice>>
export const acts = [1, 2, 3] as const
export const isReply = (act: MarketAct, choice: unknown): choice is MarketChoice =>
  acts.includes(act) && replies[act].some(value => value === choice)

interface Owner { life: number; era: number; start: number; seed: number; replaced: number }
export type Prize = 'merchant_weights' | 'jade_calculator' | 'old_vault_key'
export const prizes: Prize[] = ['merchant_weights', 'jade_calculator', 'old_vault_key']
export interface Gift { stones: number; curio: Prize | null }
interface Earnings {
  stones: number
  curios: Prize[]
  marks: number
  capped: boolean
  uncertain: boolean
}
type Entry = Exclude<Action, { type: 'move' }> | { type: 'order'; ids: string[] }
export interface Night {
  edition?: undefined
  difficulty: Difficulty
  school?: School
  unlocked: string[]
  moves: Entry[]
  reward: Earnings
}
export type SpiritEntry = Exclude<SpiritAction, { type: 'move' | 'sort' }> | { type: 'order'; ids: string[]; by?: Order }
export interface SpiritNight {
  edition: 'spirit'
  difficulty: Difficulty
  school?: SpiritSchool
  unlocked: string[]
  moves: SpiritEntry[]
  reward: Earnings
  /** A V8-18A continuation retains old intentions, not an untrusted snapshot. */
  prior?: Pick<Night, 'school' | 'moves'>
}
export interface Page {
  version: 1
  owner: Owner
  revision: number
  nights: number
  wins: number
  marks: number
  best: number
  school: School | SpiritSchool | null
  collected: string[]
  choices: MarketChoices
  // Per realm and venue: three victory purses and one real box, never time-reset.
  paid: Record<number, { wins: number; box: boolean }>
  conquests?: Conquests
  conquestCheck?: number
  night: Night | SpiritNight | V3Night | null
  pending?: Gift & { imprint: number }
}

// Local damage/import detection only, not an authentication signature.
export function stamp(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export function identity(s: GameState, replaced: string | null): Owner {
  return {
    life: s.reincarnationCount + 1, era: s.ascensionCount, start: s.lives?.start ?? 1,
    seed: s.idleClock?.seed ?? s.lastSavedAt >>> 0, replaced: stamp(replaced ?? ''),
  }
}

const row = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const nat = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max
const positive = (v: unknown) => nat(v) && v > 0
const unique = (values: unknown, max: number): values is unknown[] =>
  Array.isArray(values) && values.length <= max && new Set(values).size === values.length
const knownPrize = (id: unknown) => prizes.some(p => p === id)
const legends = new Set(relics.filter(r => r.legendary).map(r => r.id))
const validLegends = (ids: unknown) => unique(ids, legends.size) && ids.every(id => typeof id === 'string' && legends.has(id))
const school = (value: unknown) => schools.some(name => name === value)
const maxMoves = 256
export const maxSpiritMoves = 512
const maxLength = 65536

export function matchesMain(owner: Owner, raw: string | null) {
  if (raw === null) return false
  const main: unknown = JSON.parse(raw)
  if (!row(main) || !nat(main.lastSavedAt) || !nat(main.reincarnationCount) || !nat(main.ascensionCount) ||
      main.schemaVersion !== 21 || (main.lives !== undefined && !row(main.lives)) ||
      (main.idleClock !== undefined && !row(main.idleClock))) return false
  return owner.life === main.reincarnationCount + 1 && owner.era === main.ascensionCount &&
    owner.start === (main.lives?.start ?? 1) && owner.seed === (main.idleClock?.seed ?? main.lastSavedAt >>> 0)
}

function validReward(v: unknown) {
  return row(v) && nat(v.stones, 10000) && nat(v.marks, 27) &&
    unique(v.curios, prizes.length) && v.curios.every(knownPrize) &&
    typeof v.capped === 'boolean' && typeof v.uncertain === 'boolean'
}

function validOldMoves(v: unknown) {
  return row(v) && (v.school === undefined || school(v.school)) && Array.isArray(v.moves) && v.moves.length <= maxMoves
}

function validNight(v: unknown) {
  if (row(v) && v.edition === 'spirit_v3') return validReward(v.reward) && validV3Night(v)
  if (!row(v) || !acts.some(d => d === v.difficulty) || !validLegends(v.unlocked) || !validReward(v.reward)) return false
  if (v.edition === undefined) return validOldMoves(v)
  return v.edition === 'spirit' && (v.school === undefined || spiritSchools.some(name => name === v.school)) &&
    Array.isArray(v.moves) && v.moves.length <= maxSpiritMoves && (v.prior === undefined || validOldMoves(v.prior))
}

function validPage(p: Record<string, unknown>): p is Record<string, unknown> & Page {
  const { owner, choices, pending } = p
  return validConquests(p) && p.version === 1 && row(owner) && positive(owner.life) && positive(owner.start) && nat(owner.era) &&
    nat(owner.seed, 0xffffffff) && nat(owner.replaced, 0xffffffff) && nat(p.revision) && nat(p.nights, p.revision) &&
    nat(p.wins, p.nights) && nat(p.marks, 27) && nat(p.best) && validLegends(p.collected) &&
    (p.wins ? (school(p.school) || spiritSchools.some(name => name === p.school)) && p.best > 0 : p.school === null && p.best === 0) &&
    row(choices) && Object.entries(choices).every(([k, v]) =>
      acts.some(a => String(a) === k && a <= Number(p.wins) && isReply(a, v))) &&
    row(p.paid) && Object.entries(p.paid).every(([k, v]) =>
      nat(+k, 35) && String(+k) === k && row(v) && nat(v.wins, 3) && typeof v.box === 'boolean') &&
    (p.night === null || (p.nights > 0 && validNight(p.night))) &&
    (pending === undefined || (row(p.night) && p.night.edition !== 'spirit_v3' && row(pending) && nat(pending.imprint, 0xffffffff) &&
      nat(pending.stones, 10000) && (pending.curio === null || knownPrize(pending.curio))))
}

export function blank(owner: Owner): Page {
  return { version: 1, owner, revision: 0, nights: 0, wins: 0, marks: 0, best: 0, school: null,
    collected: [], choices: {}, paid: {}, night: null }
}

export function sealPage(page: Page) {
  const content = JSON.stringify(page)
  if (content.length > (page.night?.edition === 'spirit_v3' ? 1048576 : maxLength)) throw new Error('商册太长，暂不添笔。')
  return JSON.stringify({ ...page, check: stamp(content) })
}

export function openPage(s: GameState, now: Owner, raw: string | null): Page {
  if (raw === null) return blank(now)
  if (raw.length > 1048576 + 32) throw new Error('商册过长。')
  const input: unknown = JSON.parse(raw)
  if (!row(input)) throw new Error('商册失页。')
  const { check, ...p } = input
  if (stamp(JSON.stringify(p)) !== check || !validPage(p) ||
      (p.night?.edition !== 'spirit_v3' && raw.length > maxLength + 32)) throw new Error('商册字迹漫漶。')
  const old = p.owner
  const same = old.life === now.life && old.start === now.start && old.era === now.era && old.seed === now.seed
  // A replacement is not a continuation. Importing the same life also
  // cannot replenish spent purses.
  if (old.replaced !== now.replaced) return { ...blank(now), paid: same ? p.paid : {} }
  if (same) return p
  const ascended = old.life === now.life && old.start === now.start && now.era === old.era + 1 &&
    s.reincarnationChronicle.some(h => h.lifeNumber === old.life && h.ending === 'ascension')
  const reborn = old.life < now.life && old.era <= now.era &&
    s.lives?.history.some(h => h.life === old.life && h.start === old.start)
  return ascended || reborn ? { ...p, owner: now, night: null, pending: undefined } : blank(now)
}

const ids = (v: unknown, swap: boolean) => unique(v, swap ? 8 : 5) &&
  (swap || v.length > 0) && v.every(id => typeof id === 'string' && id.length <= 32)
const slot = (n: unknown) => n === undefined || nat(n, 4)
function validEntry(item: unknown): item is Entry {
  if (!row(item)) return false
  switch (item.type) {
    case 'hammer': case 'swap': case 'order': return ids(item.ids, item.type === 'swap')
    case 'box': return typeof item.open === 'boolean' && slot(item.replace)
    case 'buy': return typeof item.id === 'string' && slot(item.replace)
    case 'craft': return typeof item.id === 'string' &&
      ['包浆做旧', '点翠贴金', '识伪化真', '熔毁去杂'].some(c => c === item.craft) &&
      (item.era === undefined || ['前朝', '上古', '宗门', '蛮荒'].some(e => e === item.era))
    case 'raise': return patterns.some(pattern => pattern === item.pattern)
    case 'next': return true
    default: return false
  }
}

// Persist only intentions. Restore from the seed and the exact pool of relics
// available at embarkation, never caller-supplied balances or awards.
export function replay(p: Page): Session | null {
  const n = p.night
  if (!n) return null
  if (n.edition) throw new Error('此夜已换灵牌。')
  const seed = (p.owner.seed + Math.imul(p.nights - 1, 0x9e3779b9)) >>> 0
  let run = newSession(seed, n.difficulty, [...n.unlocked], n.school)
  for (const move of n.moves) {
    if (!validEntry(move)) throw new Error('旧招未明。')
    if (move.type === 'order') {
      const seats = new Map(run.relics.map(r => [r.id, r]))
      if (move.ids.length !== seats.size || move.ids.some(id => !seats.has(id))) throw new Error('席上秘器不合。')
      run = { ...run, relics: move.ids.map(id => seats.get(id)!) }
    } else {
      const next = act(run, move)
      if (next === run) throw new Error('此夜旧迹有误。')
      run = next
    }
  }
  return run
}

export function play(night: Night, run: Session, action: Action) {
  if (action.type === 'move' ? !(nat(action.from, 4) && nat(action.to, 4)) : !validEntry(action)) return
  const next = act(run, action)
  if (next === run) return
  const moves = night.moves
  // Repeated drags between meaningful plays cost one bounded permutation.
  if (action.type === 'move') {
    if (moves.at(-1)?.type === 'order') moves.pop()
    moves.push({ type: 'order', ids: next.relics.map(r => r.id) })
  } else moves.push(action)
  if (moves.length > maxMoves) return
  return next
}
