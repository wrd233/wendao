import { benchmark } from './measure'
import { quoteCombatInvestment } from '../../../src/engine/combatBudget/quote'
import { plan, paid, start, team, teams, write, assert } from './lab'

const s = start()
const bought = paid(s, 70)
const samples = []
const first = quoteCombatInvestment(s, bought, plan(false), 165)
console.log(JSON.stringify(first))
assert(first.available)
for (const [i, ids] of teams.entries()) {
  for (const stance of ['A', 'B'] as const) {
    const before = team(s, ids)
    const after = team(bought, ids)
    const p = { ...plan(false), stance }
    const q = quoteCombatInvestment(before, after, p, 165)
    assert(q.available)
    samples.push({ i, stance, ...q })
  }
}
write('quotes.json', samples)
benchmark('quote', s, bought, (a, b) => {
  const q = quoteCombatInvestment(a, b, plan(false), 165)
  assert(q.available)
  return q.targetDpsGain
})
