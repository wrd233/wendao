// Use the same frozen pressure driver on each revision. Only replace the bulk
// step with its 120 Hz single-step equivalent so that the first mismatch is observable.
import { testPressure, main } from 'v13-driver'
import { createArena, stepArena, inkResult, ARENA_LIMIT } from '../../../src/engine/towerInk'
import { domainBudget } from '../../../src/engine/domainBudget'
import { daoAspectExecuteThreshold } from '../../../src/engine/towerInk/daoAspect'
import { write, read, attackTrial } from '../14g2/lab'
const stages = []
const view = s => ({ floor: s.bestTowerWave, peak: s.towerPeakWave, realm: s.realmIndex, minor: s.minorSubStage,
  level: main(s).enhance, stars: main(s).stars, stones: s.spiritStones, qi: s.qi, team: s.starGuardians.activeSquad,
  rush: s.idleClock?.frontierRush?.through ?? null, hearts: s.heartDemonGauge })
let before
globalThis.preRest = s => { before = view(s) }
globalThis.tracePressure = (a, floor, s) => {
  const z = a.setup
  if (![51, 65].includes(floor)) return inkResult(stepArena(a, ARENA_LIMIT))
  const execution = { gear: z.gear?.execution ?? 0, divine: z.gear?.executeUltimate ?? 0,
    dao: daoAspectExecuteThreshold(a, a.enemies[0]) }
  const hits = []
  const changes = []
  const b = z.budget
  let hp = a.player.hp
  for (let i = 0; i < ARENA_LIMIT && a.status === 'running'; i++) {
    const n = a.log.length
    stepArena(a)
    for (const h of a.log.slice(n)) if (h.actual || h.broken)
      hits.push([h.tick, h.kind, h.source, h.target, h.actual, h.broken])
    if (hp !== a.player.hp) changes.push([a.tick, hp, a.player.hp])
    hp = a.player.hp
  }
  const result = inkResult(a)
  const cross = []
  if (LAB_VERSION !== 'v13' && floor === 65) {
    const old = read('v13-divergence.json').stages.find(r => r.floor === floor)
    const scaled = attackTrial(z, old.attack / z.player.attack)
    const r = inkResult(stepArena(createArena(scaled), ARENA_LIMIT))
    cross.push({ change: 'only restore V13 team attack', reason: r.reason, ticks: r.ticks, left: r.enemyHp / z.enemy.hp })
    if (LAB_VERSION === 'g2') {
      const { encounter, excess, paid } = b.allocation
      for (const [change, pool, weapon] of [
        ['no encounter', b.X - encounter, excess],
        ['no weapon reserve bonus', b.X, 0],
        ['price excess back in pool', b.X - encounter + paid, 0],
      ]) {
        const spread = domainBudget(b.domain, 0, pool, 0, weapon).spread
        const x = inkResult(stepArena(createArena(attackTrial(z, spread / b.spread)), ARENA_LIMIT))
        cross.push({ change, spread, reason: x.reason, ticks: x.ticks, left: x.enemyHp / z.enemy.hp })
      }
    }
  }
  const row = { floor, state: view(s), base: b.baseDps, dps: b.targetDps, ehp: b.targetEhp, spread: b.spread,
    attack: z.player.attack, allyAttack: z.starSquad?.members.map(g => g.attack), claims: b.claims, pool: b.X, allocation: b.allocation,
    pacing: b.pacing, barrier: z.barrier?.suppression.kind, enemy: z.enemy.hp,
    reason: result.reason, ticks: result.ticks, left: result.enemyHp / z.enemy.hp, cross,
    execution, hits, changes }
  console.log(JSON.stringify({ ...row, hits: hits.slice(0,2), changes: changes.slice(0,1) }))
  stages.push(row)
  return result
}
const result = testPressure(2, true, false)
write('divergence.json', { before, stages, result })
console.log(result)
