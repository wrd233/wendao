/** Actual reducer pilot for the audit. Not imported by the game.
 * No reserve, future offers, lucky-box outcome or covered objects are inspected.
 * Evaluate the public arithmetic for visible choices; not a model of human speed. */
import { goods, starter } from '../../data/marketDao/catalog.ts'
import { appraise, isHidden, maxShelf, schoolOf } from './score.ts'
import { act, newSession, priceCraft, priceRaise } from './session.ts'
import type { Action, Difficulty, Good, Pattern, Relic, School, Session } from './types.ts'

export type Plan = School | '随缘看价' | '照单全收' | '只看价不买器' | '见器就买'

/** Preferences only depend on what is already on the table.
 * The same two introductory instruments are not a school-specific build. */
function desirability(s: Session, tool: Relic): number {
  const id = tool.id
  const route = s.route
  const purse = route === '聚宝生息'
  const gambler = route === '血契豪赌'
  const single = route === '孤品独绝'
  const preference = route === tool.school && !starter.includes(id) ? 45 : 0
  switch (id) {
    case 'bell': return 88
    case 'ink': return 54
    case 'ring': return preference + 85
    case 'twin': return preference + 86
    case 'first': case 'left': case 'last': return preference + 76
    case 'dew': case 'bridge': case 'glaze': return preference + 70
    case 'bowl': return preference + 55
    case 'pure': return preference + 26
    case 'seal': case 'mirror': case 'black': return preference + 66
    case 'mask': return preference + 60
    case 'crowd': return preference + 49
    case 'vault': return preference + (purse ? 82 : 42)
    case 'bank': return preference + (purse ? 74 : 30)
    case 'cash': return preference + (purse ? 70 : 25)
    case 'abacus': return preference + (purse ? 55 : 26)
    case 'debt': return purse ? 0 : 65
    case 'lamp': return single ? 145 : 5
    case 'pearl': return single ? 139 : 4
    case 'stamp': return single ? 137 : 8
    case 'solitary': return single ? 135 : 5
    case 'trim': return preference + 74
    case 'oath': return gambler ? 143 : 0
    case 'pact': return gambler ? 132 : 0
    case 'scar': return gambler ? s.curses ? 136 : 78 : 0
    case 'blade': return preference + 70
    case 'bone': return preference + 50
    default: return 60
  }
}

function shop(s: Session): Action {
  const route = s.route
  const silver = route === '聚宝生息'
  const floor = silver ? [0, 5, 12, 17, 24][s.watch] : 0
  const disposable = s.silver - floor
  const thin = route === '孤品独绝' || s.relics.some(r => r.id === 'trim')
  const optimize = (a: Relic, b: Relic) => desirability(s, b) - desirability(s, a)
  const weakest = [...s.relics].sort(optimize).at(-1)!
  const threshold = s.relics.length === 5 ? desirability(s, weakest) : 24
  const upgrade = [...s.offers].sort(optimize).find(r => r.price <= disposable && desirability(s, r) > threshold)
  if (upgrade) return { type: 'buy', id: upgrade.id, replace: s.relics.length === 5 ? s.relics.indexOf(weakest) : undefined }
  const fake = (g: Good) => g.finish === '裂纹赝品'
  const pure = (g: Good) => g.kind === '玉器' || g.kind === '古瓷'
  if (thin && goods.length - s.stock.length < 2 && disposable >= priceCraft('熔毁去杂')) {
    const scrap = s.stock.find(fake) ?? s.stock[0]
    return { type: 'craft', id: scrap.id, craft: '熔毁去杂' }
  }
  // A worked antique returns to hand next watch. All of these are public at the stall.
  const clean = s.stock.filter(g => g.finish === '素坯').sort((a, b) => b.value - a.value)
  const choice = route === '玉瓷清供' ? clean.find(pure) ?? clean[0] : clean[0]
  const pattern: Pattern = route === '孤品独绝' ? '孤品单鉴'
    : route === '浑水摸鱼' ? '浑水摸鱼' : s.last?.pattern ?? '三才清供'
  if (choice && disposable >= priceCraft('点翠贴金')) return { type: 'craft', id: choice.id, craft: '点翠贴金' }
  if (disposable >= priceRaise(s, pattern)) return { type: 'raise', pattern }
  if (s.relics.some(t => t.id === 'debt') && disposable >= priceCraft('熔毁去杂') && s.silver > 4 && s.stock.length > 12) {
    return { type: 'craft', id: (s.stock.find(fake) ?? s.stock[0]).id, craft: '熔毁去杂' }
  }
  return { type: 'next' }
}

function preview(s: Session) {
  const uncovered = s.hand.filter(g => !isHidden(s, g))
  // Flat eye gains precede gilding; the river offering costs only the cheapest base.
  const first = s.rules.some(r => r.id === 'first')
  const worth = (g: Good) => g.finish === '裂纹赝品' ? 0 : g.value + (g.finish === '包浆古韵' ? 30 : 0)
  const weight = (g: Good) => g.finish === '血契异珍' ? -1 : g.finish === '点翠贴金' ? 1 : 0
  const visible = uncovered.sort((a, b) => weight(a) - weight(b))
  let best: string[] = []
  let highest = -1
  const limit = maxShelf(s)
  const group: Good[] = []
  function visit(i: number) {
    for (let j = i; j < visible.length; j++) {
      group.push(visible[j])
      const ids = group.map(g => g.id)
      if (first && group.length > 1) {
        const cheap = group.reduce((a, b) => worth(a) <= worth(b) ? a : b)
        ids.unshift(...ids.splice(ids.indexOf(cheap.id), 1))
      }
      const value = appraise(s, ids, false).total
      if (!Number.isSafeInteger(value) || value < 0) throw Error('货架溢出：' + ids.join('、'))
      if (value > highest) {
        highest = value
        best = ids
      }
      if (group.length < limit) visit(j + 1)
      group.pop()
    }
  }
  visit(0)
  return { ids: best, total: highest }
}

/** Compare single, legal drags. Stop on a local maximum rather than peeking into
 * future hands. The outer loop actually performs every selected move. */
function improve(s: Session, ids: string[], total: number): Action | undefined {
  let move: Action | undefined
  for (let from = 0; from < s.relics.length; from++) {
    for (let to = 0; to < s.relics.length; to++) {
      if (to === from) continue
      const drag: Action = { type: 'move', from, to }
      const result = appraise(act(s, drag), ids, false).total
      if (result > total) {
        move = drag
        total = result
      }
    }
  }
  return move
}

export function choose(s: Session, plan: Plan): Action {
  const naive = plan === '照单全收' || plan === '见器就买'
  const shopless = plan === '只看价不买器' || plan === '照单全收'
  if (s.phase === 'box') return { type: 'box', open: plan === '血契豪赌' }
  if (s.phase === 'shop' && plan === '见器就买') {
    const offer = s.offers.find(r => r.price <= s.silver)
    return offer && s.relics.length < 5 ? { type: 'buy', id: offer.id } : { type: 'next' }
  }
  if (s.phase === 'shop') return shopless ? { type: 'next' } : shop(s)
  if (naive) return { type: 'hammer', ids: s.hand.slice(0, maxShelf(s)).map(g => g.id) }
  const { ids, total } = preview(s)
  const better = improve(s, ids, total)
  if (better) return better
  if (s.swaps && total * s.hammers < s.target - s.score) {
    const unselected = s.hand.filter(g => !ids.includes(g.id)).map(g => g.id)
    if (unselected.length) return { type: 'swap', ids: unselected.slice(0, 3) }
  }
  return { type: 'hammer', ids }
}

export function playNight(seed: number, difficulty: Difficulty, plan: Plan, trace?: (s: Session, action: Action) => void) {
  const route = plan === '照单全收' || plan === '只看价不买器' || plan === '随缘看价' || plan === '见器就买' ? undefined : plan
  let s = newSession(seed, difficulty, [], route)
  let turns = 0, strikes = 0, moves = 0, swaps = 0, purchases = 0, smelts = 0, gilds = 0, signs = 0
  let longest = 0, singles = 0, jade = 0, fake = 0, repeats = 0, hoards = 0, seals = 0
  const heard = new Set<string>()
  const rules = new Set<string>()
  const forms = new Set<Pattern>()
  while (s.phase !== 'won' && s.phase !== 'lost') {
    const action = choose(s, plan)
    trace?.(s, action)
    const next = act(s, action)
    if (++turns > 160 || next === s) throw Error([seed, difficulty, plan, s.watch, s.phase, JSON.stringify(action)].join(' · '))
    if (action.type === 'move') moves++
    if (action.type === 'swap') swaps++
    if (action.type === 'buy') purchases++
    if (action.type === 'raise') signs++
    if (action.type === 'craft') {
      if (action.craft === '熔毁去杂') smelts++
      if (action.craft === '点翠贴金') gilds++
    }
    if (action.type === 'hammer') {
      const score = next.last
      if (!score || score.total !== appraise(s, action.ids, false).total || !Number.isSafeInteger(score.total)
        || score.beats.some(b => !Number.isSafeInteger(b.base) || !Number.isFinite(b.eye))) {
        throw Error([seed, difficulty, plan, s.watch, '预显与落槌不符或溢出'].join(' · '))
      }
      strikes++
      singles += Number(action.ids.length === 1)
      hoards += Number(s.silver >= 12)
      seals += Number(s.curses > 0)
      const shelf = s.hand.filter(g => action.ids.includes(g.id))
      jade += Number(shelf.filter(g => g.kind === '玉器' || g.kind === '古瓷').length >= 2)
      fake += Number(shelf.some(g => g.finish === '裂纹赝品'))
      repeats += Number(score.beats.some(b => b.label.startsWith('复·')))
      for (const beat of score.beats) {
        if (beat.kind !== 'relic' || ['未应', '封印', '无应'].includes(beat.label)) continue
        const r = s.relics[beat.index]
        if (r.school === route && !starter.includes(r.id)) heard.add(r.id)
      }
      longest = Math.max(longest, score.beats.length)
      forms.add(score.pattern)
      for (const r of s.rules) rules.add(r.id)
    }
    s = next
  }
  const own = s.relics.filter(r => r.school === route && heard.has(r.id)).length
  return {
    seed, plan, difficulty, won: s.phase === 'won', watch: s.watch, best: s.best, school: schoolOf(s),
    own, relics: s.relics.map(r => r.id), rules: [...rules], forms: [...forms], longest,
    boxes: s.opened, curses: s.curses, silver: s.silver, turns, strikes, moves, swaps, purchases, smelts,
    gilds, signs, singles, jade, fake, repeats, hoards, seals,
  }
}
