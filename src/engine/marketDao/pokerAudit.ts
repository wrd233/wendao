/** Audit-only evidence from a complete game, never synthetic boosters or hands. */
import { relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { cards, patterns, rules, schools, suits, targets } from '../../data/marketDao/poker.ts'
import { voices } from './pokerEffects.ts'
import { appraise, rankHand } from './pokerScore.ts'
import { act } from './pokerSession.ts'
import { plans, playNight, type Plan } from './pokerSweep.ts'
import type { Difficulty, Pattern, Session } from './pokerTypes.ts'

// Each strategy and both controls see the same consecutive seeds. Controls
// use the default route; all groups start without external unlocks.
export const cohort: [Difficulty, number][] = [[1, 512], [2, 512], [3, 512]]
const watches = [1, 2, 3, 4, 5]
const unique = (items: { id: string }[]) => new Set(items.map(c => c.id)).size === items.length
const safe = (n: number) => Number.isSafeInteger(n) && n >= 0

function check(ok: unknown, detail: string): asserts ok {
  if (!ok) throw Error('鬼市五更审计：' + detail)
}

export function checkCatalogue() {
  check(cards.length === 52 && unique(cards) && suits.length === 4 && new Set(suits).size === 4 && suits.every(suit => {
    const ranks = cards.filter(c => c.suit === suit).map(c => c.rank).sort((a, b) => a - b)
    return ranks.length === 13 && ranks.every((r, i) => r === i + 1)
  }), '四色点数不齐')
  check(unique(relics) && relics.length >= 36 && schools.length === 6 && new Set(schools).size === 6
    && schools.every(plan => relics.filter(r => r.school === plan && !r.legendary).length >= 5), '秘器或流派缺失')
  check(unique(spells) && spells.length >= 16 && unique(rules) && rules.length >= 12, '奇术或暗规缺失')
  check(patterns.length === 11 && new Set(patterns).size === patterns.length, '牌型缺失')
  for (const [d] of cohort) {
    const curve = targets[d]
    check(curve.length === 5 && curve.every((n, i) => safe(n) && n > (curve[i - 1] ?? 0)
      && (d === 1 || n > targets[d - 1 as Difficulty][i])), '压舱曲线倒挂')
  }
  return { cards: cards.length, relics: relics.length, spells: spells.length, rules: rules.length, patterns: patterns.length }
}

function strike(s: Session, ids: string[], next: Session) {
  const actual = next.last
  const preview = appraise(s, ids, false)
  const where = [s.difficulty, s.seed, s.route, s.watch, ids.join('/')].join(' · ')
  check(actual && actual.total === preview.total && actual.base === preview.base && actual.eye === preview.eye
    && actual.pattern === preview.pattern && actual.scoring.join() === preview.scoring.join()
    && actual.eaten.join() === preview.eaten.join() && actual.shattered.join() === preview.shattered.join(),
  '预显与落槌不符 ' + where)
  check(safe(actual.total) && safe(actual.base) && Number.isFinite(actual.eye) && actual.eye > 0
    && actual.beats.every(b => safe(b.base) && Number.isFinite(b.eye) && b.eye > 0)
    && next.score === Math.min(Number.MAX_SAFE_INTEGER, s.score + actual.total), '货底或眼力溢出 ' + where)
  const scaled = BigInt(Math.round(actual.eye * 10_000))
  const floor = BigInt(actual.base) * scaled / 10_000n
  check(actual.total === Math.min(Number.MAX_SAFE_INTEGER, Number(floor)), '定点结算不符 ' + where)
  const removed = [...actual.eaten, ...actual.shattered]
  check(next.stock.length === s.stock.length - removed.length && removed.every(id => !next.stock.some(c => c.id === id)),
    '吞牌或碎金未离库 ' + where)
  // At most two repeats per seat plus one original and one red seal per
  // scoring card. A held card can trigger once per seat plus its iron.
  const seats = s.relics.length
  const limit = 2 + s.rules.length + seats + actual.scoring.length * (2 + 2 * seats)
    + (s.hand.length - ids.length) * (1 + seats)
  check(actual.beats.length <= limit && actual.beats.filter(b => b.kind === 'relic').length === seats
    && actual.beats.at(-1)?.kind === 'total', '连响越界 ' + where)
  return actual
}

/** Use an earned five-seat table, not a fixture. Walk every legal order
 * via the real drag action. Probe hammers do not count as campaign games. */
export function probeSeatings(s: Session) {
  const seats = s.relics.map(r => r.id)
  check(s.phase === 'play' && seats.length === 5 && seats.includes('mirror') && seats.includes('shell')
    && !s.rules.some(r => r.id === 'mute'), '复刻对照缺席')
  const seen = new Set<string>()
  let mutual = 0, self = 0, dangling = 0, longest = 0
  function visit(table: Session, fixed: number) {
    if (fixed < seats.length) {
      for (let from = fixed; from < seats.length; from++) {
        visit(from === fixed ? table : act(table, { type: 'move', from, to: fixed }), fixed + 1)
      }
      return
    }
    const order = table.relics.map(r => r.id)
    seen.add(order.join('/'))
    const m = order.indexOf('mirror'), c = order.indexOf('shell')
    const ids = [table.hand[0].id]
    const score = strike(table, ids, act(table, { type: 'hammer', ids }))
    longest = Math.max(longest, score.beats.length)
    const silent = (i: number) => score.beats.some(b => b.kind === 'relic' && b.index === i && b.label.endsWith('空照'))
    const cycle = m === 0 && c === 1
    check(silent(m) === (cycle || m === 4) && silent(c) === (cycle || c === 0), '空照判断错误 ' + order.join('/'))
    const active = voices(table)
    const leftSource = c === 0 || cycle ? -1 : m === 0 ? 1 : 0
    const rightSource = m === 4 ? -1 : m + 1 === c ? leftSource : m + 1
    check(active[m].source === rightSource && active[c].source === leftSource, '照错席位 ' + order.join('/'))
    mutual += Number(cycle)
    self += Number(c === 0)
    dangling += Number(m === 4)
  }
  visit(s, 0)
  check(seen.size === 120 && mutual === 6 && self === 24 && dangling === 24, '复刻排列未跑全')
  return { orders: seen.size, mutual, self, dangling, longest }
}

function signature(plan: Plan, s: Session, ids: string[], score: NonNullable<Session['last']>, dyed: Set<string>) {
  const shelf = ids.map(id => s.hand.find(c => c.id === id)!)
  switch (plan) {
    case '同花改色':
      return score.pattern.includes('同花') && score.scoring.some(id => dyed.has(id))
    case '顺子跳空': {
      if (score.pattern !== '顺子' && score.pattern !== '同花顺') return false
      // Remove ONLY the gap privilege, preserving the same chosen cards,
      // four-card compass and any suit equivalence.
      const active = voices(s).map(v => v.id)
      const plain = rankHand(shelf, { compass: active.includes('compass'), twin: active.includes('twin') })
      return active.includes('dice') && plain.pattern !== '顺子' && plain.pattern !== '同花顺'
    }
    case '尊阶复判':
      return shelf.some((card, i) => card.rank >= 11 && score.beats.filter(b => b.kind === 'good' && b.index === i).length > 1)
    case '吞噬精简': return score.eaten.length > 0 && s.stock.length - score.eaten.length < 52
    case '玄铁留手': return score.beats.some(b => b.kind === 'held' && b.label.startsWith('玄铁'))
    case '血契豪赌': return s.opened >= 2 && s.curses > 0
    default: return false
  }
}

type Probe = ReturnType<typeof probeSeatings> & { plan: Plan; seed: number; watch: number; turn: number }

export function runLane(difficulty: Difficulty, count: number, append?: (record: unknown) => void) {
  check(Number.isSafeInteger(count) && count > 0, '样本数有误')
  const seenRules = new Set<string>()
  const forms = new Set<Pattern>()
  const winners = Array.from({ length: count }, () => 0)
  const probes: Probe[] = []
  const stats = plans.map(plan => {
    const peaks: number[] = []
    const losses = watches.map(() => 0)
    let wins = 0, recognized = 0, signatureWins = 0, signatureSeed = 0, signatureHits = 0
    let strikes = 0, moves = 0, swaps = 0, buys = 0, spellsBought = 0, casts = 0, crafts = 0, raises = 0
    let opened = 0, cursed = 0, longest = 0, peak = 0, peakSeed = 0, million = 0
    for (let seed = 1; seed <= count; seed++) {
      let own = false, turn = 0
      const dyed = new Set<string>()
      const result = playNight(seed, difficulty, plan, (s, a, next) => {
        turn++
        check(safe(next.silver) && safe(next.best) && safe(next.score) && next.spells.length <= 2
          && next.relics.length <= 5 && unique(next.relics), '越界：' + [difficulty, seed, plan, turn])
        append?.([seed, plan, s.watch, a, next.phase, next.silver, next.score, a.type === 'hammer' ? next.last : null])
        switch (a.type) {
          case 'move': moves++; break
          case 'buy': buys++; break
          case 'buySpell': spellsBought++; break
          case 'swap': swaps++; break
          case 'raise': raises++; break
          case 'craft': crafts++; break
          case 'cast':
            casts++
            if (s.spells[a.slot].id === 'recolor') {
              for (const id of a.ids) {
                if (s.hand.find(c => c.id === id)?.suit !== next.hand.find(c => c.id === id)?.suit) dyed.add(id)
              }
            }
            break
          case 'hammer': {
            strikes++
            check(s.hand.length === 8 && unique(s.hand) && unique(s.stock)
              && s.hand.every(card => s.stock.some(c => c.id === card.id)), '牌库与手牌不同步')
            const score = strike(s, a.ids, next)
            for (const rule of s.rules) seenRules.add(rule.id)
            forms.add(score.pattern)
            if (signature(plan, s, a.ids, score, dyed)) {
              own = true
              signatureHits++
            }
            if (score.total >= 1_000_000) million++
            longest = Math.max(longest, score.beats.length)
            if (!probes.length && s.relics.length === 5 && s.relics.some(r => r.id === 'mirror')
              && s.relics.some(r => r.id === 'shell') && !s.rules.some(r => r.id === 'mute')) {
              probes.push({ plan, seed, watch: s.watch, turn, ...probeSeatings(s) })
            }
            break
          }
        }
      })
      append?.(result)
      peaks.push(result.best)
      if (result.best > peak) {
        peakSeed = seed
        peak = result.best
      }
      if (result.won) {
        wins++
        if (result.school === plan) {
          recognized++
          if (own) {
            signatureWins++
            signatureSeed ||= seed
          }
        }
        if (plan !== '盲打' && plan !== '留色对照') winners[seed - 1]++
      } else losses[result.watch - 1]++
      opened += result.opened
      cursed += result.curses
    }
    check(wins + losses.reduce((t, v) => t + v) === count, '漏算败局')
    peaks.sort((a, b) => a - b)
    return {
      plan, wins, losses, recognized, signatureWins, signatureSeed, signatureHits,
      strikes, moves, swaps, buys, spellsBought, casts, crafts, raises, opened, cursed,
      best: {
        median: peaks[Math.floor((count - 1) / 2)], p95: peaks[Math.ceil(count * .95) - 1],
        peak, peakSeed, million, longest,
      },
    }
  })
  return {
    difficulty, targets: targets[difficulty], firstSeed: 1, lastSeed: count,
    games: count * stats.length, wins: stats.reduce((n, v) => n + v.wins, 0),
    winnersPerSeed: [0, 1, 2, 3, 4, 5, 6].map(n => winners.filter(v => v === n).length),
    unbeatenSeeds: winners.flatMap((n, i) => n === 0 ? [i + 1] : []),
    coverage: { rules: [...seenRules].sort(), patterns: patterns.filter(p => forms.has(p)) },
    copies: probes[0] ?? null, stats,
  }
}

export function verify(lanes: ReturnType<typeof runLane>[]) {
  const catalogue = checkCatalogue()
  check(lanes.length === cohort.length, '难度档漏跑')
  for (const [index, [d, n]] of cohort.entries()) {
    const lane = lanes[index]
    check(lane.difficulty === d && lane.firstSeed === 1 && lane.lastSeed === n && lane.games === n * plans.length
      && lane.stats.length === plans.length && lane.stats.every((row, i) => row.plan === plans[i]), '样本错位')
    check(lane.coverage.rules.length === rules.length && patterns.slice(0, 9).every(p => lane.coverage.patterns.includes(p)),
      d + ' 档基本牌型或暗规漏测')
    check(lane.copies?.orders === 120 && lane.copies.mutual === 6, d + ' 档缺双复刻证据')
    for (const row of lane.stats) {
      if (row.plan === '盲打') check(row.wins === 0, d + ' 档盲打竟有胜局')
      else if (row.plan !== '留色对照') {
        check(row.signatureWins > 0 && row.wins >= row.recognized && row.recognized >= row.signatureWins,
          d + ' 档未以本门机制取胜：' + row.plan)
        check(row.buys && row.casts && row.moves && row.swaps, row.plan + ' 缺少实际操作')
      }
    }
  }
  const rows = lanes.flatMap(lane => lane.stats)
  const n = cohort.reduce((t, [, size]) => t + size, 0)
  const builds = rows.filter(r => r.plan !== '盲打' && r.plan !== '留色对照')
  const summary = {
    games: lanes.reduce((a, l) => a + l.games, 0), builds: n * schools.length,
    wins: builds.reduce((a, r) => a + r.wins, 0),
    controls: n * (plans.length - schools.length), controlsPerPolicy: n,
    blindWins: rows.reduce((a, r) => a + (r.plan === '盲打' ? r.wins : 0), 0),
    oppositeEndWins: rows.reduce((a, r) => a + (r.plan === '留色对照' ? r.wins : 0), 0),
    strikes: rows.reduce((a, r) => a + r.strikes, 0), million: builds.reduce((a, r) => a + r.best.million, 0),
    peak: Math.max(...builds.map(r => r.best.peak)), longest: Math.max(...rows.map(r => r.best.longest)),
  }
  check(summary.games === summary.builds + summary.controls, '构筑与对照局数不符')
  check(summary.builds >= 6000 && summary.million > 0 && safe(summary.peak) && summary.peak >= 1_000_000,
    '真实构筑局数或百万落槌不足')
  return { catalogue, summary, lanes }
}
