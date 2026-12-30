import { Run, get, reset } from 'v13-driver'
import { paid, start, team, teams, main, fight, write, assert, plan } from './lab'

import { grandTowerWorldLimit } from '../../../src/engine/towerAutoEngine'
import { frontierRushPatch, readFrontierRushView } from '../../../src/engine/frontierRushEngine'

// Carry forward only an actual first clearance. Restart at the next gate to isolate the four cells.
// No realm advance, freebies, AFK rewards or off-line growth between independent probes.
const rows = []
const route = [],
  denied = [],
  overnight = []
const pilot = new Run(false)
for (const minute of [5, 15, 30, 60]) {
  let state = start(minute)
  const initial = main(state).enhance
  const target = initial === 59 ? 60 : initial === 5 ? 10 : initial + 10
  pilot.time = minute * 60
  for (let i = 0; i < 6; i++) {
    const floor = state.bestTowerWave + 1
    if (floor === 165 || floor === 17) break
    const limit = grandTowerWorldLimit(state)
    if (floor > limit) {
      denied.push({ minute, floor, limit })
      break
    }
    const after = paid(state, target)
    const trials = []
    for (const [bought, s] of [state, after].entries())
      for (const ids of minute < 60 ? [['chen_yi']] : teams) {
        for (const form of ['sword', 'gu'] as const)
          for (const stance of ['A', 'B'] as const) {
            const p = { ...plan(false), form, stance }
            reset(team(s, ids))
            const entry = get().beginGrandChain(p, floor)
            assert(entry, 'entry ' + floor)
            const row = {
              minute,
              bought,
              cost: state.spiritStones - s.spiritStones,
              cash: s.spiritStones,
              level: main(s).enhance,
              ...fight(entry.setup,true),
            }
            get().finishGrandChain('voluntary')
            trials.push(row)
          }
      }
    const available = trials.filter((r) => !r.bought && r.outcome === 'won')
    const flips = trials.filter(
      (r) =>
        r.bought &&
        r.outcome === 'won' &&
        trials.some(
          (u) =>
            !u.bought && u.form === r.form && u.stance === r.stance && u.team === r.team && u.outcome !== 'won',
        ),
    )
    console.log(
      floor,
      available.length,
      flips.length,
      ...trials.map((x) => (x.outcome === 'won' ? x.seconds.toFixed(2) : '-' + x.left.toFixed(3))),
    )
    rows.push(...trials)
    if (flips.length || !available.length) write('frontier-' + floor + '.json', state)
    if (!available.length) {
      reset(state)
      pilot.tick(8 * 3600, true)
      const asleep = get()
      const patch = frontierRushPatch(asleep)
      const view = readFrontierRushView(asleep)
      const branch = { minute, floor, view, stones: asleep.spiritStones, qi: asleep.qi, attempts: [] }
      overnight.push(branch)
      if (patch) {
        const rested = { ...asleep, ...patch }
        write('rush-' + floor + '.json', rested)
        for (const s of [rested, paid(rested, target)])
          for (const ids of minute < 60 ? [['chen_yi']] : teams) {
            for (const form of ['sword', 'gu'] as const)
              for (const stance of ['A', 'B'] as const) {
                const p = { ...plan(false), form, stance }
                reset(team(s, ids))
                const entry = get().beginGrandChain(p, floor)
                assert(entry)
                const r = fight(entry.setup, true)
                branch.attempts.push({ level: main(s).enhance, cost: rested.spiritStones - s.spiritStones, ...r })
                get().finishGrandChain('voluntary')
                console.log('rush', floor, form, stance, r.team, main(s).enhance, r.seconds, r.left)
              }
          }
      }
      break
    }
    const ref = available[0]
    const p = { ...plan(false), form: ref.form, stance: ref.stance }
    reset(team(state, ref.team.split('+')))
    const live = get().beginGrandChain(p, floor)
    assert(live)
    const win = fight(live.setup)
    assert.equal(win.outcome, 'won')
    pilot.tick(win.seconds)
    const receipt = get().commitGrandChainStage(floor, true, {
      plan: p,
      manual: false,
      treasureSlain: win.treasureSlain,
      intrusionKilled: !!win.intrusion && win.intrusion !== 'escaped',
    })
    assert(receipt?.newlyCleared)
    get().finishGrandChain('voluntary')
    route.push(win)
    state = JSON.parse(JSON.stringify(get()))
  }
}
write('frontiers.json', { rows, route, denied, overnight })
