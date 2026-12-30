import { replayV3 } from './pokerV3Archive.ts'
import { crafts, patterns, sortCards, suits } from '../../data/marketDao/poker.ts'
import { maxSpiritMoves, replay as oldReplay, type Page, type SpiritEntry, type SpiritNight } from './archive.ts'
import { continueNight } from './pokerLegacy.ts'
import { act, newSession } from './pokerSession.ts'
import type { Action, Session } from './pokerTypes.ts'

const row = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const index = (v: unknown, n: number) => Number.isInteger(v) && Number(v) >= 0 && Number(v) < n
const slot = (v: unknown, n: number) => v === undefined || index(v, n)
const name = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 32
const ids = (v: unknown, min: number, max: number) => Array.isArray(v) && v.length >= min && v.length <= max &&
  new Set(v).size === v.length && v.every(name)
const order = (v: unknown) => v === 'rank' || v === 'suit'

// No snapshots, computed score, growth counter, or surprise property can be
// persisted in lieu of an intention. Each command is revalidated by act too.
function validEntry(item: unknown): item is SpiritEntry {
  if (!row(item)) return false
  const only = (...keys: string[]) => Object.keys(item).every(k => k === 'type' || keys.includes(k))
  switch (item.type) {
    case 'order': return only('ids', 'by') && ids(item.ids, 1, 5) && order(item.by)
    case 'hammer': return only('ids') && ids(item.ids, 1, 5)
    case 'swap': return only('ids') && ids(item.ids, 0, 5)
    case 'box': return only('open', 'replace') && typeof item.open === 'boolean' && slot(item.replace, 5)
    case 'buy': case 'buySpell':
      return only('id', 'replace') && name(item.id) && slot(item.replace, item.type === 'buy' ? 5 : 2)
    case 'cast': return only('slot', 'ids', 'suit', 'choice') && index(item.slot, 2) && ids(item.ids, 0, 3) &&
      (item.suit === undefined || suits.some(s => s === item.suit)) &&
      (item.choice === undefined || item.choice === '鎏金' || item.choice === '血契红印')
    case 'craft': return only('id', 'craft') && name(item.id) && crafts.some(c => c === item.craft)
    case 'raise': return only('pattern') && patterns.some(p => p === item.pattern)
    case 'next': return only()
    default: return false
  }
}

export function replay(p: Page): Session | null {
  const n = p.night
  if (!n) return null
  if (n.edition === 'spirit_v3') return replayV3(p, n)
  if (!n.edition) return continueNight(oldReplay(p)!)
  const seed = (p.owner.seed + Math.imul(p.nights - 1, 0x9e3779b9)) >>> 0
  const prior = n.prior
  let run = prior ? continueNight(oldReplay({ ...p, night: {
    school: prior.school, moves: prior.moves, unlocked: n.unlocked, difficulty: n.difficulty, reward: n.reward,
  } })!) : newSession(seed, n.difficulty, n.unlocked, n.school)
  if (prior && n.school !== run.route) throw new Error('旧约不合。')
  for (const entry of n.moves) {
    if (!validEntry(entry) || run.phase === 'won' || run.phase === 'lost') throw new Error('旧招未明。')
    if (entry.type === 'order') {
      const seats = new Map(run.relics.map(r => [r.id, r]))
      if (!entry.by || entry.ids.length !== seats.size || entry.ids.some(id => !seats.has(id))) throw new Error('席上秘器不合。')
      run = { ...run, relics: entry.ids.map(id => seats.get(id)!), sort: entry.by, hand: sortCards(run.hand, entry.by) }
    } else {
      const next = act(run, entry)
      if (next === run) throw new Error('此夜旧迹有误。')
      run = next
    }
  }
  return run
}

export function play(p: Page, run: Session, action: Action) {
  const n = p.night
  if (!n || n.edition === 'spirit_v3' || !action) return
  const layout = action.type === 'move' || action.type === 'sort'
  if (!layout && !validEntry(action)) return
  const next = act(run, action)
  if (next === run) return
  const night: SpiritNight = n.edition ? n : {
    edition: 'spirit', difficulty: n.difficulty, school: run.route, unlocked: n.unlocked,
    moves: [], reward: n.reward, prior: { moves: n.moves, school: n.school },
  }
  // Sort and seat changes commute, so one bounded layout replaces an arbitrary
  // series of rearrangements without changing the next rightmost sacrifice.
  const last = night.moves.at(-1)
  if (layout && last?.type === 'order') night.moves.pop()
  if (night.moves.length >= maxSpiritMoves) return
  if (layout) night.moves.push({ type: 'order', ids: next.relics.map(r => r.id), by: next.sort })
  else night.moves.push(action)
  p.night = night
  return next
}
