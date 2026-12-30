import { profile } from 'v13-profile'
import { DAO_IDS } from '../../../src/data/daoLadder'
import { createArena } from '../../../src/engine/towerInk'
import { start, write, team, teams, paid, setup, fight, main, assert, withLevel } from './lab'

const phase = process.env.SWEEP ?? 'builds'
const rows = []
function run(s, floor, p, label, detail = false) {
  const z = setup(s, floor, p)
  const comparison = globalThis.comparison
  const r = fight(z, detail || phase === 'builds')
  const a = createArena(z)
  const initial = a.enemies.filter(
    (e) => !e.treasure && !e.intrusion && (e.wave ?? 1) === (a.enemies[0].wave ?? 1),
  )
  const pack = Math.max(...initial.map((e) => initial.filter((f) => Math.hypot(e.x - f.x, e.y - f.y) <= 3).length))
  const row = {
    label,
    comparison,
    level: main(s).enhance,
    role: z.grandStage.role,
    starting: initial.length,
    pack,
    dao: z.daoAttach?.dao,
    tier: z.daoAttach?.tier,
    awakened: z.daoAttach?.awakened,
    ...r,
  }
  rows.push(row)
  return row
}
if (phase === 'builds') {
  const s = start()
  const ids = Object.keys(s.starGuardians.owned)
  const trained = paid(s, 70)
  for (const [i, g] of ids.entries())
    for (const h of ids.slice(i + 1))
      for (const stance of ['A', 'B']) {
        for (const raw of [s, trained])
          for (const floor of [165, 174]) {
            run(team(raw, [g, h]), floor, { stance }, 'pairs')
          }
      }
  for (const floor of [161, 162, 163, 164, 165, 170, 174, 180, 200]) {
    const baseline = { bestTowerWave: floor - 1, towerPeakWave: floor - 1, heartDemonFrontier: floor - 1 }
    for (const [i, ids] of teams.entries())
      for (const form of ['sword', 'gu'])
        for (const raw of [s, trained]) {
          run(team({ ...raw, ...baseline }, ids), floor, { form, stance: i ? 'B' : 'A' }, 'scenes')
        }
  }
  // Independent actual levels: use the very same body, balances and current realm for the lower control.
  for (const level of [50, 59, 60, 61, 69, 70, 78]) {
    const raw = level < 60 ? withLevel(s, level) : paid(s, level)
    run(raw, 165, { stance: 'A' }, 'steps')
  }
  for (const raw of [start(60), s])
    for (const ids of [...teams, ['bo_qing', 'long_gong'], ['chen_yi', 'bo_qing']]) {
      for (const floor of [165, 175, 180, 200]) {
        run(team(raw, ids), floor, { stance: 'A' }, 'survival')
      }
    }
} else if (phase === 'hold') {
  for (const [i, b] of [
    [1, 'B'],
    [7, 'D'],
  ]) {
    const { s, floor } = profile(i, b)
    for (const form of ['sword', 'blade', 'thunder', 'gu', 'star'])
      for (const stage of [floor - 33, floor - 19, floor - 5, floor]) {
        for (const dao of i === 1 ? [null] : DAO_IDS) {
          const active = dao
            ? [dao, ...s.activeSingularities.filter((id) => id !== dao)].slice(0, s.activeSingularities.length)
            : []
          const r = run({ ...s, activeSingularities: active }, stage, { form, attachedDao: dao }, 'matrix')
          if (dao) assert.equal(r.dao, dao)
        }
      }
  }
} else throw Error(phase)
write('tactics-' + phase + '.json', rows)
console.log(phase, rows.length, 'wins', rows.filter((x) => x.outcome === 'won').length)
