import { goods, patterns, relics, schools, starter } from '../../data/marketDao/catalog.ts'
import { rules, targets } from '../../data/marketDao/rules.ts'
import { playNight, type Plan } from './balance.ts'
import type { Difficulty } from './types.ts'

export const cohort: [Difficulty, number][] = [[1, 1024], [2, 256], [3, 256]]
const controls: Plan[] = ['随缘看价', '照单全收', '只看价不买器', '见器就买']
const pilots: Plan[] = [...schools, ...controls]
const watches = [1, 2, 3, 4, 5]

type Night = ReturnType<typeof playNight>
function check(cond: boolean, name: string) {
  if (!cond) throw Error('掌眼均衡审计：' + name)
}

export function checkCatalogue() {
  const ids = (rows: { id: string }[]) => new Set(rows.map(r => r.id)).size
  check(goods.length >= 36 && ids(goods) === goods.length, '奇货数量或重名')
  check(relics.length >= 32 && ids(relics) === relics.length, '秘器数量或重名')
  check(rules.length >= 12 && ids(rules) === rules.length, '暗规数量或重名')
  check(schools.length === 6 && new Set(schools).size === 6, '门路重复')
  const common = relics.filter(r => !r.legendary && !starter.includes(r.id))
  check(schools.every(s => common.filter(r => r.school === s).length >= 5), '单路专器不足')
  check(new Set(goods.map(g => g.kind)).size === 5 && new Set(goods.map(g => g.era)).size === 4
    && new Set(goods.map(g => g.finish)).size === 5, '奇货三维不齐')
  for (const [difficulty] of cohort) {
    const curve = targets[difficulty]
    check(curve.length === 5 && curve.every((n, i) => Number.isSafeInteger(n) && n > (curve[i - 1] ?? 0)
      && (difficulty === 1 || n > targets[difficulty - 1 as Difficulty][i])), '压舱价倒挂')
  }
  return { goods: goods.length, relics: relics.length, legends: relics.filter(r => r.legendary).length, rules: rules.length, patterns: patterns.length }
}

function summarize(rows: Night[]) {
  const plan = rows[0].plan
  const wins = rows.filter(r => r.won)
  const peak = rows.reduce((a, b) => a.best >= b.best ? a : b)
  const longest = rows.reduce((a, b) => a.longest >= b.longest ? a : b)
  const sorted = rows.map(r => r.best).sort((a, b) => a - b)
  const sum = (value: (night: Night) => number) => rows.reduce((n, row) => n + value(row), 0)
  const losses = watches.map(w => rows.filter(r => !r.won && r.watch === w).length)
  check(losses.reduce((a, b) => a + b, 0) + wins.length === rows.length, plan + ' 漏算散场')
  const schoolWins = wins.filter(r => r.own >= 2 && r.school === plan).length
  if (!controls.includes(plan)) check(schoolWins > 0, plan + ' 未以本门两件以上实响秘器通关')
  return {
    plan, wins: wins.length, schoolWins, losses,
    best: { median: sorted[Math.floor((rows.length - 1) / 2)], p95: sorted[Math.ceil(rows.length * .95) - 1],
      peak: peak.best, seed: peak.seed, longest: longest.longest, chainSeed: longest.seed },
    strikes: sum(r => r.strikes), moves: sum(r => r.moves), swaps: sum(r => r.swaps),
    purchases: sum(r => r.purchases), smelts: sum(r => r.smelts), gilds: sum(r => r.gilds), signs: sum(r => r.signs),
    twoJadeOrChina: sum(r => r.jade), withFake: sum(r => r.fake), with12Silver: sum(r => r.hoards),
    single: sum(r => r.singles), repeats: sum(r => r.repeats), underCurse: sum(r => r.seals),
    boxes: sum(r => r.boxes), curses: sum(r => r.curses),
  }
}

/** Every policy sees every consecutive seed. Offering a preference at entry
 * only biases the first stall offer. There are no granted or legendary tools. */
export function sample(difficulty: Difficulty, count: number, accept: (night: Night) => void) {
  const ruled = new Set<string>()
  const played = new Set<string>()
  const solved = new Map<number, Plan[]>()
  const failed = new Map<Plan, Night>()
  const stats = pilots.map(plan => {
    const rows: Night[] = []
    for (let seed = 1; seed <= count; seed++) {
      const game = playNight(seed, difficulty, plan)
      accept(game)
      rows.push(game)
      for (const r of game.rules) ruled.add(r)
      for (const p of game.forms) played.add(p)
      if (controls.includes(plan)) continue
      if (game.won) {
        const winners = solved.get(seed) ?? []
        winners.push(plan)
        solved.set(seed, winners)
      } else if (!failed.has(plan)) failed.set(plan, game)
    }
    return summarize(rows)
  })
  const unsolved = Array.from({ length: count }, (_, i) => i + 1).filter(seed => !solved.has(seed))
  check(!unsolved.length, difficulty + ' 档六路均未闯过的种子：' + unsolved.join('、'))
  check(ruled.size === rules.length && played.size === patterns.length, difficulty + ' 档暗规或行话未跑全')
  const builds = stats.slice(0, schools.length)
  check(Math.max(...builds.map(row => row.best.longest)) >= 20, '连响不足二十拍')
  check(Math.max(...builds.map(row => row.best.peak)) >= 300_000, '没有实际三十万槌价')
  const easiest = Math.max(...builds.map(row => row.wins))
  check(stats.slice(schools.length + 1).every(row => row.wins * 2 < easiest), '盲收或放弃整备也能稳过')
  const firstLoss = [...failed].map(([plan, g]) => ({ plan, seed: g.seed, watch: g.watch, alternate: solved.get(g.seed)?.[0] }))
  return {
    difficulty, targets: targets[difficulty], firstSeed: 1, lastSeed: count,
    games: count * stats.length, wins: stats.reduce((a, row) => a + row.wins, 0),
    strikes: stats.reduce((a, row) => a + row.strikes, 0), coverage: { rules: ruled.size, patterns: played.size },
    solvedSeeds: solved.size, winsByNumberOfSchools: schools.map((_, i) => [...solved.values()].filter(p => p.length === i + 1).length),
    firstLoss, stats,
  }
}
