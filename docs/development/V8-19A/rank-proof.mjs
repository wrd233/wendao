// Independent ordinary five-card population. No special finish, seal, rule or
// relic may be present. This never changes the 12,288-night balance cohort.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cards, patterns } from '../../../src/data/marketDao/poker.ts'
import { rankHand } from '../../../src/engine/marketDao/pokerRank.ts'
import { act, newSession } from '../../../src/engine/marketDao/pokerSession.ts'
import { nextAction } from '../../../src/engine/marketDao/pokerSweep.ts'

function choose(n,k) {
  let c = 1
  for (let i = 1; i <= k; i++) c = c * (n+1-i) / i
  return c
}

// Ten runs: 1–5 through 9–13, plus 10–13/1. Four monochrome suit assignments.
const noRun = choose(13,5)-10, mixed = 4**5-4
const expected = {
  散牌:noRun*mixed, 对子:13*choose(4,2)*choose(12,3)*4**3, 两对:choose(13,2)*choose(4,2)**2*11*4,
  三条:13*4*choose(12,2)*4**2, 顺子:10*mixed, 同花:noRun*4, 葫芦:13*4*12*choose(4,2),
  四条:13*48, 同花顺:10*4, 五条:0, 同花葫芦:0,
}
const counts = Object.fromEntries(patterns.map(p => [p,0]))
let hands = 0
for (let a = 0; a < 48; a++)
  for (let b = a+1; b < 49; b++)
    for (let c = b+1; c < 50; c++)
      for (let d = c+1; d < 51; d++)
        for (let e = d+1; e < 52; e++) {
          const hand = [cards[a],cards[b],cards[c],cards[d],cards[e]]
          const result = rankHand(hand)
          counts[result.pattern]++
          hands++
        }
assert.equal(hands,choose(52,5))
assert.deepEqual(counts,expected)

// Post-hoc counterexamples to "none of six pilots won, therefore unwinnable".
// These five replays are NOT samples for computing an improved win rate.
const report = JSON.parse(readFileSync(new URL('./balance.json',import.meta.url),'utf8'))
const examples = [
  [59,'尊阶复判','开匣',170006426],
  [200,'顺子跳空','理色',94640],
  [383,'顺子跳空','换左二',154700],
  [438,'血契豪赌','换左二',347648],
  [504,'玄铁留手','理色换左二',158916],
]
assert.deepEqual(examples.map(r => r[0]),report.lanes[2].unbeatenSeeds)
const alternatives = examples.map(([seed,plan,change,peak]) => {
  let s = newSession(seed,3,[],plan), actions = 0
  function take(a) {
    const next = act(s,a)
    assert.notEqual(next,s)
    assert(++actions <= 256)
    s = next
  }
  if (change.includes('理色')) take({type:'sort',by:'suit'})
  if (change.includes('换左二')) take({type:'swap',ids:s.hand.slice(0,2).map(c => c.id)})
  while (s.phase !== 'won' && s.phase !== 'lost') {
    take(s.phase === 'box' && change === '开匣' ? {type:'box',open:true} : nextAction(s,plan))
  }
  assert.equal(s.phase,'won')
  assert.equal(s.best,peak)
  return {seed,plan,change,peak,actions}
})
console.log(JSON.stringify({hands,counts,alternatives},null,2))
