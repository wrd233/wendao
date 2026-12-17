// The achievement ceiling must be reachable by play. This independent probe
// compares the same commander with and without investing in the eight spare pads.
import assert from 'node:assert/strict'
import { createDefense, issue, stepDefense, verifiedDefense, TICKS } from '../../../src/engine/caveDao/defense.ts'
import { ENDLESS_REWARD_LIMIT, earnedMarks, firstMap, recordBest } from '../../../src/engine/caveDao/campaignRecord.ts'
import { commander, styles } from './plays.mjs'

const seeds = [100, 191, 282]
const talents = { camp: 3, cannon: 3, sword: 3, rune: 3, seal: 3 }
const options = { stage: 5, endless: true, talents, cores: 3, blueprints: 3 }
const order = [2, 3, 7, 6, 8, 9, 4, 5, 10, 11, 12, 13, 0, 1]

function play(seed, expand) {
  const game = createDefense({ ...options, seed })
  const act = commander(game, 2, false)
  let queue
  while (game.status === 'playing') {
    assert(game.tick < TICKS * 1800, '未在半小时内取得终局')
    if (expand && !queue && game.towers.length === 6 && game.towers.every(t => t.level === 4)) {
      queue = []
      for (const pad of order.filter(p => !game.towers.some(t => t.pad === p))) {
        queue.push({ type: 'build', pad, kind: pad % 2 ? 'sword' : 'rune' },
          { type: 'upgrade', pad }, { type: 'upgrade', pad }, { type: 'upgrade', pad, branch: 0 })
      }
    }
    if (game.tick % (TICKS / 2) === 0 && queue?.length && issue(game, queue[0])) queue.shift()
    else act()
    stepDefense(game)
  }
  const proof = verifiedDefense(game)
  assert(proof && proof.status === 'lost' && proof.cleared < proof.wave, '终局回放不符')
  assert.equal(proof.towers.length, expand ? 14 : 6)
  const track = { ...firstMap(), stars: [3, 3, 3, 3, 3], talents }
  const marks = recordBest(track, 5, 0, proof.cleared)
  assert.equal(marks, Math.min(proof.cleared, ENDLESS_REWARD_LIMIT))
  assert.equal(recordBest(track, 5, 0, proof.cleared), 0, '同纪录不能再领')
  return { towers: proof.towers.length, cleared: proof.cleared, ticks: proof.tick, marks, total: earnedMarks(track) }
}

const outcomes = seeds.map(seed => ({ seed, opening: play(seed, false), expanded: play(seed, true) }))
assert(outcomes.some(({ expanded }) => expanded.cleared >= ENDLESS_REWARD_LIMIT && expanded.total === 72),
  '无法凭战役与无尽守关抵达化界阵祖')
console.log(JSON.stringify({ options, strategy: styles[2], early: false, order, outcomes }, null, 2))
