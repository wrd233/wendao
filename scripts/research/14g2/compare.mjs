import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const contract = 'baa0b1e8a85e149307f45a6b66ad867b2556de3b:docs/design/14g/'
const original = (file) => execFileSync('git', ['show', contract + file], { encoding: 'utf8' })
const dir = process.argv[2]
const read = (file) => readFileSync(dir + '/' + file, 'utf8')
const official = original('v13-stage165.csv')
assert.equal(
  createHash('sha256').update(official).digest('hex'),
  '670d5271d7eee7d869ea809074e183f04ce0407b24f93826e642340981134d6c',
)
const csv = (s) =>
  s
    .trim()
    .split(/\r?\n/)
    .map((r) => r.split(','))
const [header, ...reference] = csv(official)
const [columns, ...rows] = csv(read('v13-stage165.csv'))
assert.deepEqual(header, columns)
assert.equal(rows.length, 120)
const deltas = {}
rows.forEach((row, i) => {
  assert.equal(row.length, header.length)
  row.forEach((x, col) => {
    const y = reference[i][col]
    if (x !== y) (deltas[header[col]] ??= []).push({ row: i + 1, value: x, expected: y })
  })
})
const other = JSON.parse(
  original('wendao-combat-budget.html').split('type="application/json">')[1].split('</script>')[0],
)
const fixed = JSON.parse(read('v13-fixed.json'))
assert.equal(fixed.length, 35)
const diffs = []
for (const f of fixed) {
  const old = other.fixture.find((x) => x.d === f.d && x.j === f.slot)
  assert.equal(f.level, old.l)
  for (const [i, a] of f.arena.entries()) {
    const [, seconds, left, outcome] = old.arena[i]
    if (seconds !== a.seconds || Math.abs(left - a.left) > 1e-10 || outcome !== a.outcome)
      diffs.push({ d: f.d, j: f.slot, i, seconds, left, outcome, local: [a.seconds, a.left, a.outcome] })
  }
}
writeFileSync(dir + '/baseline-delta.json', JSON.stringify({ deltas, diffs }, null, 2))
console.log('A0 differences by column', Object.fromEntries(Object.entries(deltas).map(([k, v]) => [k, v.length])))
console.log('35×4 differences', diffs.length, diffs.slice(0, 3))
for (const key of ['cost', 'seconds', 'outcome', 'enemyHpLeftFraction']) assert.ok(!deltas[key], key)
