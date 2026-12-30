import { Run, get, reset } from 'v13-driver'
import { grandCultivationGoal } from '../../../src/engine/tribulationEngine'
import { paid, start, team, teams, edge, main, setup, fight, write, assert } from './lab'

// A separate sensitivity check: vary the starting balance only. Never overwrite the natural run.
const reconcile = process.env.A0_CASH === '1'
const prefix = reconcile ? 'cash-only-' : ''
const r = new Run(false)
const anchor = start()
if (reconcile) {
  assert.equal(LAB_VERSION, 'v13')
  anchor.spiritStones = 265873
}
assert.equal(anchor.bestTowerWave, 164)
assert.equal(main(anchor).enhance, 60)
assert.equal(main(anchor).stars, 3)
assert.equal(anchor.realmIndex, 3)
const cols =
  'level,cost,cashBeforeWait,waitSeconds,realm,guardians,stance,weaponMultiplier,baseDps,poolX,spread,targetDps,seconds,outcome,enemyHpLeftFraction'
const csv = [cols]
const results = []
function sample(s, level, cash, wait) {
  const cost = anchor.spiritStones - cash
  for (const ids of teams)
    for (const stance of ['A', 'B'] as const) {
      const z = setup(team(s, ids), 165, { stance })
      const f = fight(z, [60, 69, 70, 75, 78].includes(level))
      assert.equal(f.team, ids.join('+'))
      const record = [
        level,
        cost,
        cash,
        wait,
        s.realmIndex,
        f.team,
        stance,
        edge(level),
        f.base,
        f.X,
        f.spread,
        f.dps,
        f.seconds,
        f.outcome,
        f.left,
      ]
      results.push({ level, cost, cash, wait, realm: s.realmIndex, ...f })
      if (s.realmIndex === 3 || level === 60 || level >= 69) csv.push(record.join(','))
      if ([60, 70, 75, 76, 78].includes(level)) console.log(record.join(','))
    }
}
let state = anchor
for (let lv = 60; lv <= 78; lv++) {
  state = paid(state, lv)
  const cash = state.spiritStones
  sample(state, lv, cash, 0)
  reset(state)
  r.time = 7200
  let eta = 0
  while (!grandCultivationGoal(get()).ready && eta < 4000) {
    r.tick(1)
    eta++
  }
  r.advance()
  assert.equal(get().realmIndex, 4)
  sample(get(), lv, cash, eta)
  if (lv === 60) write(prefix + 'crossed.json', get())
}
assert.equal(csv.length, 121)
write(prefix + 'stage165.csv', csv.join('\n') + '\n')
write(prefix + 'stage165.json', results)
