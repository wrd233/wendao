// All alternatives stay in the control bundle. Compare both endpoints, not just a boosted post-buy.
import { profile } from 'v13-profile'
import { domainBudgetFor } from '../../../src/data/grandTowerContract'
import { enhanceCapFor } from '../../../src/engine/natalCraft/growth/training'
import { setup, attackTrial, edge, paid, fight, start, teams, team, write, main, withLevel, assert } from './lab'
assert.equal(LAB_VERSION, 'v13')
const queries = []
function examine(name, lo, hi, floor, plan, run = true) {
  const before = setup(lo, floor, plan)
  const after = setup(hi, floor, plan)
  const { X: x, L, P, domain } = before.budget
  const y = after.budget.X
  const { primaryCapS: S, halfSatK: K } = domainBudgetFor(domain)
  const M = L / S
  const t = edge(main(hi).enhance) / edge(main(lo).enhance) - 1
  function raw(u, k = K) {
    return 1 + ((M - 1) * u) / (u + k)
  }
  const bestK = Math.sqrt(M * x * y)
  const byPolicy = new Map()
  const memo = new Map()
  function trial(key, a, b) {
    const targets = [a, b].map((m) => m * P)
    const effect = targets.map((value, i) => {
      const z = i ? after : before
      const ratio = value / z.budget.spread
      if (!run) return
      const id = i + '/' + ratio
      if (!memo.has(id)) {
        const r = fight(attackTrial(z, ratio))
        memo.set(id, {
          seconds: r.seconds,
          outcome: r.outcome,
          left: r.left,
          waves: r.waves,
          attack: r.attack,
          allies: r.allies,
        })
      }
      return memo.get(id)
    })
    byPolicy.set(key, { targets, gain: b / a - 1, overflow: Math.max(0, targets[1] / L - 1), effect })
  }
  trial('control', before.budget.spread / P, after.budget.spread / P)
  trial('bestK', raw(x, bestK), raw(y, bestK))
  // X contains the main increment once. Keep the observed non-main residual from the post-purchase setup.
  const residual = Math.max(0, y - t)
  for (const R of [0.12, 0.16, 0.2]) {
    const upper = M / (1 + R)
    const knee = M * (1 - R)
    const available = upper - knee
    const soft = (value) =>
      value < knee ? value : knee + (available * (value - knee)) / (available + value - knee)
    const a = soft(raw(x)),
      b = soft(raw(residual))
    if (R === 0.16) {
      for (const w of [0.25, 0.5, 0.75]) trial('linear' + w, a, b * (1 + Math.min(R, w * t)))
      trial('hard', Math.min(upper, raw(x)), Math.min(upper, raw(residual)) * (1 + (R * t) / (R + t)))
    }
    trial('reserve' + R, a, b * (1 + (R * t) / (R + t)))
  }
  trial('unbounded', raw(x), raw(residual) * (1 + t))
  const results = Object.fromEntries(byPolicy)
  queries.push({
    name,
    floor,
    domain,
    first: main(lo).enhance,
    last: main(hi).enhance,
    P,
    L,
    S,
    K,
    x,
    y,
    t,
    bestK,
    results,
  })
  console.log(
    name,
    ...['control', 'bestK', 'reserve0.16', 'unbounded'].map((key) => {
      const r = results[key],
        f = r.effect[1]
      return [
        r.targets[0].toFixed(3),
        r.targets[1].toFixed(3),
        (100 * r.gain).toFixed(2),
        f && (f.outcome === 'won' ? f.seconds.toFixed(3) : f.left.toFixed(4)),
      ].join('/')
    }),
  )
}
const s = start()
for (const [i, ids] of teams.entries())
  for (const stance of ['A', 'B']) {
    examine('165-' + i + stance, team(s, ids), team(paid(s, 70), ids), 165, { stance })
  }
for (const tier of ['A', 'B', 'C', 'D']) {
  const { s, floor, plan } = profile(7, tier)
  const lo = { ...s, daoTiers: { ...s.daoTiers, gear_soul: 7 } }
  const cap = enhanceCapFor(main(lo), lo)
  assert(cap >= 210)
  examine('end-' + tier, withLevel(lo, 200), withLevel(lo, 210), floor, plan)
  if (tier !== 'D') continue
  for (const stars of [0, 1, 5]) {
    const boosted = {
      ...lo,
      reincarnationArtifacts: {
        owned: {
          ...(stars && { kunlun_forge_anvil: stars }),
          star_myriad_seal: 5,
          primordial_dao_stele: 5,
          ten_thousand_swords_box: 5,
        },
        pendingChoices: [],
      },
    }
    const max = enhanceCapFor(main(boosted), boosted)
    examine('stacked-' + stars, withLevel(boosted, 200), withLevel(boosted, max), floor, plan)
  }
}
write('candidates.json', queries)
