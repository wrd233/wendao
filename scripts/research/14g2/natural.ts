import { writeFileSync } from 'node:fs'
import { Run, get, main } from 'v13-driver'
import { seededRandom } from '../../../src/utils/random'
import { enhanceCapFor } from '../../../src/engine/natalCraft/growth/training'
import { grandCultivationGoal } from '../../../src/engine/tribulationEngine'

const seed = Number(process.env.PULLS ?? 13)
const expert = process.env.EXPERT === '1'
const key = [LAB_VERSION, expert ? 'active' : 'ordinary', seed].join('-')
const run = new Run(expert)
run.pulls = seededRandom(seed)
const checkpoints = []
for (const m of [5, 15, 30, 60, 120]) {
  run.play(m * 60)
  run.snapshot(m + 'm')
  const state = get()
  const weapon = main(state)
  checkpoints.push({
    snapshot: run.steps.at(-1),
    ledger: run.flows.at(-1),
    wave: state.bestTowerWave,
    weapon: weapon.enhance,
    cap: enhanceCapFor(weapon, state),
    guardians: state.starGuardians?.activeSquad,
    spirit: state.spirit,
    stones: state.spiritStones,
    goal: grandCultivationGoal(state),
  })
  console.log(key, run.steps.at(-1).join(' '), state.spiritStones)
  // A raw copy of this isolated Run's data only. Store actions are rebound by reset().
  writeFileSync(LAB_DIR + '/' + key + '-' + m + '.json', JSON.stringify(state))
}
writeFileSync(
  LAB_DIR + '/' + key + '.json',
  JSON.stringify(
    {
      seed,
      expert,
      checkpoints,
      events: run.events,
      wins: run.winAt,
      earlyChains: run.earlyChains,
      peak: run.peakShare,
      failures: run.fails,
      surge: run.surge,
    },
    null,
    2,
  ),
)
