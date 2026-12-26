import { hidden, isV3 } from './pokerV3Types.ts'
import { repeatCount, v3Effect } from './pokerV3Score.ts'
import { baseValues, cardValue, schools } from '../../data/marketDao/poker.ts'
import { factor, growMoon, voices } from './pokerEffects.ts'
import { rankHand } from './pokerRank.ts'
import type { Beat, Card, School, Score, Session } from './pokerTypes.ts'

export { relicBadge } from './pokerEffects.ts'
export { rankHand } from './pokerRank.ts'

export const maxShelf = (s: Session) => isV3(s) && s.challenge === 12 ? 2 : s.rules.some(r => r.id === 'narrow') ? 4 : 5
export const isHidden = (s: Session, g: Card) => hidden(s, g.id)

export function schoolOf(s: Session): School {
  const counts = schools.map(school => s.relics.filter(r => r.id !== 'mirror' && r.school === school).length)
  const most = Math.max(...counts)
  return s.route && counts[schools.indexOf(s.route)] === most ? s.route : schools[counts.indexOf(most)]
}

const LIMIT = Number.MAX_SAFE_INTEGER
const UNIT = 10_000

export const safeAdd = (a: number, b: number) => a >= LIMIT - b ? LIMIT : a + b

// Eye is settled to four decimal places at every chime. Never multiply two
// oversized numbers and try to recover the lost integer bits afterwards.
function multiply(ticks: number, percent: number) {
  if (!percent) return 0
  if (ticks <= Math.floor(LIMIT / percent)) return Math.round(ticks * percent / 100)
  const whole = Math.floor(ticks / 100)
  if (whole > Math.floor(LIMIT / percent)) return LIMIT
  return safeAdd(whole * percent, Math.round((ticks % 100) * percent / 100))
}

function totalOf(base: number, ticks: number) {
  if (ticks === 0 || base === 0) return 0
  if (base <= Math.floor(LIMIT / ticks)) return Math.floor(base * ticks / UNIT)
  const exact = BigInt(base) * BigInt(ticks) / BigInt(UNIT)
  return exact >= BigInt(LIMIT) ? LIMIT : Number(exact)
}

/** The same physical gilt card cracks at most once. Sorting, previews and
 * repeated notes consume no randomness and never alter a future draw. */
function cracks(s: Session, id: string) {
  let key = s.seed ^ Math.imul(s.watch, 0x9e3779b9) ^ Math.imul(s.hits + 1, 0x85ebca6b)
  for (let i = 0; i < id.length; i++) key = Math.imul(key ^ id.charCodeAt(i), 16777619)
  key = Math.imul(key ^ (key >>> 16), 0x7feb352d)
  return ((key ^ (key >>> 15)) >>> 0) % 5 === 0
}

function span(cards: Card[]) {
  const ranks = cards.map(c => c.rank).sort((a, b) => a - b)
  if (ranks[0] === 1 && ranks[1] > 3) return 14 - ranks[1]
  return ranks[ranks.length - 1] - ranks[0]
}

function empty(): Score {
  return { pattern: '散牌', base: 0, eye: 0, total: 0, beats: [], scoring: [], eaten: [], shattered: [], bonus: 0 }
}

/** The UI, committed reducer, saved intentions and policy search all call this
 * same pure evaluator. Passing false only suppresses construction of the timeline. */
export function appraise(s: Session, ids: string[], timeline = true): Score {
  if (!ids.length || ids.length > maxShelf(s) || new Set(ids).size !== ids.length) return empty()
  const shelf: Card[] = []
  for (const id of ids) {
    const card = s.hand.find(c => c.id === id)
    if (!card) return empty()
    shelf.push(card)
  }
  const modern = isV3(s) ? s : undefined
  if (modern?.forced && !ids.includes(modern.forced)) return empty()
  const active = voices(s)
  const count = (id: string) => active.reduce((n, r) => n + Number(r.id === id), 0)
  const rule = (id: string) => s.rules.some(r => r.id === id)
  const { pattern, scoring: members } = rankHand(shelf, {
    rainbow: !!count('rainbow'), twin: !!count('twin'), compass: !!count('compass'), dice: !!count('dice'),
  })
  if (modern && rule('unique') && modern.used.includes(pattern)) return empty()
  const scoring = count('black') ? shelf : members
  const held = s.hand.filter(c => !ids.includes(c.id))
  const devour = s.hits === 0 ? Math.min(Number(!!count('moon')), Math.max(0, s.stock.length - 12), held.length) : 0
  const eaten = held.splice(held.length - devour, devour).reverse()
  const relics = growMoon(s.relics, eaten)
  const [price, gaze] = baseValues[pattern]
  const level = s.levels[pattern] ?? 0
  let base = price + 25 * level
  let ticks = (gaze + 2 * level) * UNIT
  if (modern?.deck === 'allin') ticks = multiply(ticks, 220)
  if (modern) ticks += modern.tribute * UNIT
  const add = (inc: number) => { base = safeAdd(base, inc) }
  const gazeUp = (inc: number) => { ticks = modern ? ticks + inc * UNIT : safeAdd(ticks, inc * UNIT) }
  const times = (percent: number) => { ticks = modern ? Math.min(1e304, Math.round(ticks * percent / 100)) : multiply(ticks, percent) }
  const beats: Beat[] = []
  const record = (kind: Beat['kind'], index: number, label: string, echo?: number) => {
    if (timeline) beats.push({ kind, index, label, base, eye: ticks / UNIT, ...(echo === undefined ? {} : { echo }) })
  }
  record('pattern', 0, pattern)

  const shattered: string[] = []
  const bird = count('bird'), phoenix = count('phoenix'), axe = count('axe')
  for (const c of scoring) {
    const i = shelf.indexOf(c)
    const blocked = (rule('first') && i === 0) || (rule('court') && c.rank >= 11) ||
      (rule('red') && c.suit === '赤丹') || (rule('odd') && c.rank % 2 === 0)
    const repeats = 1 + (modern ? repeatCount(modern, count, c, c === scoring[0], pattern) : 0) + Number(c.seal === '血契红印' && !rule('redseal')) +
      (c === scoring[0] ? 2 * phoenix : 0) + (c.rank >= 11 ? bird : 0) + (c.rank === 13 ? 2 * axe : 0)
    const crack = c.finish === '鎏金' && s.stock.length - devour - shattered.length > (modern?.challenge === 1 ? 0 : 12) && cracks(s, c.id)
    if (crack) shattered.push(c.id)
    for (let j = 0; j < repeats; j++) {
      if (!blocked) add(cardValue(c))
      if (modern) {
        gazeUp(count('star') * 8 + (c.rank === 12 ? count('empress') * 6 : 0))
        if (c.rank === 1) add(count('ace') * 60)
        if (c.rank >= 2 && c.rank <= 5) add(count('dust') * 35)
        if (c.finish === '鎏金') for (let k = 0; k < count('crystal'); k++) times(150)
      }
      if (c.finish === '点翠') gazeUp(8)
      if (c.finish === '鎏金') times(150)
      if (timeline) {
        const finish = c.finish === '鎏金' ? ' ×1.5' : c.finish === '点翠' ? ' +8眼' : ''
        const tail = crack && j + 1 === repeats ? ' · 碎金得六两' : ''
        record('good', i, (j ? '连响 ' : c.suit + c.rank + ' ') + (blocked ? '封底' : '+' + cardValue(c) + '底') + finish + tail)
      }
    }
  }
  for (const card of held) {
    if (card.finish === '玄铁' && !rule('steel')) {
      times(150)
      record('held', s.hand.indexOf(card), '玄铁 ×1.5')
    }
    if (card.rank >= 11) {
      for (let n = 0; n < bird; n++) {
        times(140)
        record('held', s.hand.indexOf(card), '尊阶留手 ×1.4')
      }
    }
  }

  const flush = pattern === '同花' || pattern === '同花顺' || pattern === '同花葫芦'
  const straight = pattern === '顺子' || pattern === '同花顺'
  const shades = (cards: Card[]) => new Set(cards.map(c => c.suit)).size
  const each = (items: Card[], test: (c: Card) => boolean, percent: number) => {
    for (const item of items) if (test(item)) times(percent)
  }
  for (let i = 0; i < active.length; i++) {
    const { id, source, echo } = active[i]
    const r = relics[source]
    const beforeBase = base, beforeTicks = ticks
    switch (id) {
      case 'triple': if (flush) times(300); break
      case 'dew': each(scoring, c => c.finish === '万象', 200); break
      case 'lotus': if (shelf.length === 5 && shades(shelf) === 1) times(350); break
      case 'crack': if (flush && shades(members) === 2) times(400); break
      case 'sunset': each(scoring, c => c.suit === '赤丹', 140); break
      case 'crane': if (straight && members.some(c => c.rank === 1)) times(500); break
      case 'horizon': if (straight && members.length === 4) times(400); break
      case 'amber': each(scoring, c => c.rank % 2 === 0, 140); break
      case 'wind': if (straight && span(members) >= 6) times(500); break
      case 'dragon': if ([11, 12, 13].every(n => scoring.some(c => c.rank === n))) times(600); break
      case 'moon': add(r.growth ?? 0); gazeUp(r.eye ?? 0); break
      case 'wine': gazeUp(r.eye ?? 0); break
      case 'soil': case 'bank': times(factor(id, r, s.silver)); break
      case 'bone': if (s.stock.length - devour <= 43) times(300); break
      case 'kiln': if (shelf.length === 1 && shelf[0].rank <= 5) times(500); break
      case 'grain': add(Math.max(0, 52 - s.stock.length + devour) * 15); break
      case 'snow': if (!rule('steel')) each(held, c => c.finish === '玄铁', 170); break
      case 'pearl': if (held.length >= 5) times(300); break
      case 'pillow': if (new Set(held.map(c => c.rank)).size < held.length) times(250); break
      case 'bowl': each(held, c => c.finish === '灵石', 200); break
      case 'incense': if (held.some(c => held.filter(h => h.suit === c.suit).length >= 3)) times(300); break
      case 'thunder': each(shelf, c => !!(c.finish || c.seal), 140); break
      case 'brush': each(shelf, c => c.seal === '血契红印' || modern?.deck === 'blood' && !s.hits && c === scoring[0], 200); break
      case 'chime': if (s.opened >= 2) times(400); break
      case 'hook': if (s.curses > 0) times(400); break
      case 'fish': if (shelf.length === 2 && pattern === '对子') times(400); break
      case 'scroll': if (shades(scoring) === 4) times(600); break
      case 'host': if (s.relics.length === 5) times(300); break
      case 'lantern': if (scoring.length >= 2 && scoring.every(c => !!c.finish)) times(500); break
      case 'tide': if (s.hammers === 1) times(500); break
      default: if (modern) v3Effect(modern, id, source, pattern, scoring, held, shelf, times, add)
      // The remaining voices already changed the hand, card or held-card phase.
    }
    if (timeline) {
      const name = relics[i].name
      const silent = modern && (modern.muted === i || modern.relics[i].fragile === 0)
      const label = silent ? name + ' · 失效' : !id ? name + (i === 4 && rule('mute') ? ' · 禁鸣' : ' · 空照')
        : i === source ? name : name + '照' + r.name
      const cargo = beforeBase !== base ? ' +' + (base - beforeBase) + '底' : ''
      const eye = beforeTicks === ticks ? '' : id === 'moon' || id === 'wine'
        ? ' +' + (ticks - beforeTicks) / UNIT + '眼' : ' ×' + Number((ticks / beforeTicks).toFixed(2))
      record('relic', i, label + cargo + eye, echo)
    }
  }
  for (const law of s.rules) {
    switch (law.id) {
      case 'even': if (ids.length % 2) times(50); break
      case 'red': if (scoring.some(c => c.suit === '青阵')) times(150); break
      case 'odd': if (scoring.every(c => c.rank % 2 === 1)) times(200); break
      case 'single': if (shelf.length === 1) times(300); else if (shelf.length === 5) times(70); break
      case 'variety': if (shades(shelf) === 1) times(50); else if (shades(shelf) === 4) times(300); break
      case 'empty': if (s.silver >= 15) times(50); else if (s.silver < 5) times(200); break
      case 'tithe': if (s.hammers === 1) times(200); else if (!s.hits) times(70); break
    }
    record('rule', -1, law.name)
  }
  if (modern?.challenge === 11 && shades(shelf.filter(c => c.finish !== '万象')) + shelf.filter(c => c.finish === '万象').length < 3) {
    times(0)
    record('rule', -1, '不足3色，得0分')
  }
  if (modern?.challenge === 18 && s.silver > 10) {
    times(50)
    record('rule', -1, '超过10两，倍率减半')
  }
  const total = modern ? Math.min(1e300, Math.floor(base * ticks / UNIT)) : totalOf(base, ticks)
  record('total', -1, '落槌')
  return {
    pattern, base, eye: ticks / UNIT, total, beats,
    scoring: scoring.map(c => c.id), eaten: eaten.map(c => c.id), shattered, bonus: shattered.length * 6,
  }
}
