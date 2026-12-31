// Match each historical pair by its two loadouts, not by its place in the report.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const read = name => JSON.parse(readFileSync(process.argv[2] + '/current-' + name + '.json','utf8'))
const history = '51d7993656ea3dc5174e6cc88e0febb79cbb471f:docs/design/14g2/measurements/timing.json'
const original = JSON.parse(execFileSync('git', ['show', history], { encoding: 'utf8' })).rows
const live = new Set(read('frontiers').rows.map(r => r.floor))
const pairs = read('audit')
const fixed = read('fixed')
const rows = []
function reinforcement(test, floor) {
  if (test !== 'half-full' && test !== 'fixed') return
  const s = fixed.find(f => f.arena[0].floor === floor)
  const pair = test === 'fixed' ? s.arena.slice(0,2) : s.arena.slice(2)
  const [a,b] = pair.map(r => ({
    bossLoss: r.hits.filter(h => h[2] === 1).reduce((sum,h) => sum + h[3], 0) / r.hpPool,
    spawns: r.actors.filter(x => x[1] === '毒瘴鳞卫').map(x => x[4]),
  }))
  if (a.bossLoss < .5 && b.bossLoss >= .5 && !a.spawns.length && b.spawns.length) return [a,b]
}
let lost = 0
for (const r of pairs) {
  const key = JSON.stringify(r.group)
  const index = original.findIndex(x => JSON.stringify(x.slice(0,6)) === key)
  if (r.outcome[0] === 'won' && r.outcome[1] !== 'won') lost++
  if (index < 0 && !r.anomaly) continue
  const [test, floor] = r.group
  const source = test !== 'frontiers' ? test : live.has(floor) ? 'current-route' : '14g2-replay'
  const dt = r.ticks[1] - r.ticks[0]
  const deltaLeft = r.left[1] - r.left[0]
  const old = index < 0 ? null : { row: index + 1, dt: original[index][9], deltaLeft: original[index][10] }
  const earlierWave = r.waves[0].some((t,i) => t && r.waves[1][i] && r.waves[1][i] < t)
  const earlierKill = r.death?.[1] && (!r.death[0] || r.death[1][0] < r.death[0][0])
  const adds = reinforcement(test, floor)
  const classification = !r.anomaly ? 'resolved' : adds ? 'reinforcements'
    : earlierWave ? 'wave' : earlierKill ? 'retarget' : 'inspect'
  rows.push({ old, source, classification, adds, dt, deltaLeft, ...r })
}
const historical = rows.filter(r => r.old)
const counts = list => Object.fromEntries([...new Set(list.map(r=>r.classification))]
  .map(k => [k,list.filter(r => r.classification === k).length]))
const summary = { comparisons: pairs.length, lost, matched: historical.length, previous: counts(historical),
  current: counts(rows.filter(r=>r.anomaly)), new: rows.filter(r=>!r.old).length }
console.log(summary)
for (const r of rows.filter(r=>r.anomaly)) console.log(
  r.old?.row ?? '-',r.group.slice(0,2).join('/'), r.classification, r.dt, r.deltaLeft.toFixed(5),
  r.outcome.join('/'),JSON.stringify(r.death),JSON.stringify(r.order))
assert.equal(original.length, 33)
assert.equal(new Set(historical.map(r => r.old.row)).size, 33)
assert.equal(historical.length, 33)
assert.equal(pairs.length, 378)
assert.equal(lost, 0)
for (const r of rows.filter(x => x.anomaly)) {
  assert(r.dps[1] >= r.dps[0] && r.attack[1] >= r.attack[0], JSON.stringify(r.group))
  assert.notEqual(r.classification, 'inspect', JSON.stringify(r.group))
}
writeFileSync(new URL('results/timing.json',import.meta.url),
  JSON.stringify({ history, summary, rows: rows.sort((a,b)=>(a.old?.row ?? 100) - (b.old?.row ?? 100)) }, null, 2)+'\n')
