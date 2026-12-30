import { kit } from 'v13-driver'
import { setup, fight, write, plan, edge, main, withLevel, attackTrial } from './lab'

const fixed = []
for (const d of [2, 4, 6, 8, 10, 11, 12]) {
  const high = kit(d, true)
  const level = main(high).enhance - 10
  const low = withLevel(high, level)
  const growth = edge(level + 10) / edge(level) - 1
  for (const slot of [14, 15, 30, 45, 50]) {
    const floor = (d - 1) * 50 + slot
    // Each independent fixture stands immediately before this specific floor.
    const frontier = { bestTowerWave: floor - 1, towerPeakWave: floor - 1, heartDemonFrontier: floor - 1 }
    const original = setup({ ...low, ...frontier }, floor, plan(true))
    const upgraded = setup({ ...high, ...frontier }, floor, plan(true))
    const arena = [
      original,
      upgraded,
      attackTrial(original, 1 + growth / 2),
      attackTrial(original, 1 + growth),
    ].map((z) => fight(z, slot === 14 || (slot === 50 && d >= 11)))
    console.log(
      floor,
      arena.map((a) => (a.outcome === 'won' ? a.seconds.toFixed(3) : a.left.toFixed(5))),
    )
    fixed.push({ d, slot, level, growth, gain: arena[1].dps / arena[0].dps - 1, arena })
  }
}
write('fixed.json', fixed)
