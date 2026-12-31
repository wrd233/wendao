// Run after the three divergence probes. Keep the evidence small enough for code review.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const lab = process.argv[2]
const read = v => JSON.parse(readFileSync(lab + '/' + v + '-divergence.json', 'utf8'))
const [v13, g2, current] = ['v13', 'g2', 'current'].map(read)
const summary = ({ before, result, stages }) => ({
  beforeRest: before, result,
  stages: stages.map(({ hits, changes, ...s }) => {
    const chase = hits.findIndex(h => h[0] === 5029 && h[1] === '本命追锋' && h[3] === 1)
    const hp = chase < 0 ? null : hits.slice(0, chase).reduce((hp, h) => h[3] === 1 ? hp - h[4] : hp, s.enemy)
    return { ...s, first: hits[0], last: hits.at(-1),
      ...(hp !== null && { tick5029: { hp, fraction: hp / s.enemy, hits: hits.slice(chase - 1, chase + 1) } }) }
  }),
})
assert.deepEqual(v13.before, g2.before)
const frames = v13.stages.map((a, i) => {
  const b = g2.stages[i]
  for (const k of ['state','enemy','pacing','base','ehp','barrier','execution']) assert.deepEqual(a[k], b[k])
  let n = 0
  while (n < Math.min(a.hits.length,b.hits.length) &&
    a.hits[n].slice(0,4).every((v, j) => v === b.hits[n][j])) n++
  const h = a.hits.findIndex((h,i) => h[4] !== b.hits[i]?.[4])
  const p = a.changes.findIndex((c,i) => c[2] !== b.changes[i]?.[2])
  return { floor: a.floor, firstAmountChange: [a.hits[h], b.hits[h]], sameOrderedEvents: n,
    firstOrderChange: [a.hits[n], b.hits[n]], firstPlayerHpChange: p < 0 ? null : [a.changes[p], b.changes[p]] }
})
assert.equal(v13.result.wins, 14)
assert.equal(g2.result.wins, 29)
const old = summary(v13), later = summary(g2)
assert(old.stages[1].tick5029.fraction > old.stages[1].execution.gear)
assert(later.stages[1].tick5029.fraction < later.stages[1].execution.gear)
const [restore, noEncounter, noReserve] = later.stages[1].cross
assert.equal(restore.left, old.stages[1].left)
assert.equal(noEncounter.reason, 'won')
assert.equal(noReserve.reason, 'timeout')
writeFileSync(new URL('results/divergence.json', import.meta.url),
  JSON.stringify({ hit: ['tick','kind','source','target','actual','broken'], frames, v13: old, g2: later,
    current: summary(current) }, null, 2) + '\n')
