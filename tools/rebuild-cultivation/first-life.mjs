import assert from 'node:assert/strict'
import { compareGate, HOUR, rounded } from './references.mjs'

const route = ['灵海', '涌泉', '剑骨', '锋芒', '印堂', '泥丸']

// Fresh first life. Each caller asks for the next *resource* edge, never the
// timestamp at which the CSV says a realm should change.
function boundary(C, g) {
  const ms = C.nextBoundaryMs(g)
  assert(Number.isSafeInteger(ms) && ms > 0, '没有后续切点：' + g.r + '.' + g.s)
  return C.train(g, ms)
}

function toGate(C, g) {
  for (let i = 0; i < 100 && !C.growthView(g).atGate; i++) g = boundary(C, g)
  assert(C.growthView(g).atGate, '未到关前')
  return g
}

function pass(C, g, gates, plan) {
  const preview = C.previewGate(g, gates, plan)
  assert.deepEqual([preview.growth, preview.gates], [g, gates])
  const result = C.attemptGate(g, gates, plan)
  assert.deepEqual(result.receipt, preview.receipt)
  assert(result.success && result.thunder?.success)
  assert.equal(result.growth.r, g.r + 1)
  assert.equal(result.growth.mind, g.mind - result.thunder.mindSpent)
  return result
}

// Same opening balances and legal self-guard without the E2 multiplier.
// No choice time in the restore.csv control group.
export function noBoost(C, practice) {
  const start = C.setSupply(C.newGrowth({ circuit: '均引' }), { practice })
  const landed = pass(C, toGate(C, start), C.newGateBook(), {})
  const g = C.train(landed.growth, 3 * HOUR - landed.growth.elapsedMs)
  const qi = g.qi + Number(g.qiCarry.numerator) / Number(g.qiCarry.denominator)
  const before = C.REALMS[0].q + route.length * 15 + C.REALMS[1].q - start.qi
  return {
    stage: g.r + '.' + g.s, mind: g.mind, body: C.growthView(g).bodyCount,
    earnedQi: rounded(before + qi),
  }
}

export function firstGate(C, combat) {
  const start = C.newGrowth()
  assert.deepEqual([start.r, start.s, start.qi, start.mind, C.growthView(start).stoneCount], [0, 0, 20, 10, 75])
  const first = boundary(C, start)
  const full = boundary(C, first)
  assert.deepEqual([first.r, full.qi], [1, 90])
  const nodes = []
  let g = full
  for (const name of route) {
    const before = g.qi
    g = C.openMeridian(g, name)
    nodes.push({ name, before, after: g.qi })
    assert.equal(g.qi, before - 15)
  }
  assert(C.hasCircuit(g))
  // B1's non-tower route is a real unassisted storm. During the visit we
  // also use the already integrated G09 as a separate old-tablet sparring
  // exercise. It is NOT a first tower opponent, a qualification or a reward.
  const drill = combat.simulateFrost({ seed: '17', style: '照水' })
  assert(drill.tick > 0 && drill.outcome !== '进行中' && drill.rewards.length === 0)
  const sparMs = drill.tick * 1000 / combat.FROST_HZ
  assert(Number.isSafeInteger(sparMs) && sparMs <= 71_000)
  const ready = toGate(C, C.train(g, sparMs))
  assert.deepEqual(ready, C.train(g, ready.elapsedMs - g.elapsedMs))
  assert(!C.growthView(C.train(g, ready.elapsedMs - g.elapsedMs - 1)).atGate)
  const gates = C.newGateBook()
  // V1 TRIALS[1] is an interaction budget, not a mechanical cooldown.
  const decisionMs = 66_000
  const waited = C.train(ready, decisionMs)
  const landed = pass(C, waited, gates, {})
  assert.deepEqual([landed.thunder.total, landed.thunder.remaining, landed.thunder.mindSpent], [84, 16, 0])
  assert(C.aspectCandidates(landed.gates).includes('守一'))
  const atMs = landed.growth.elapsedMs
  assert(atMs >= 15 * 60_000 && atMs <= 20 * 60_000)
  return {
    landed,
    intro: {
      nodes, openedMs: full.elapsedMs,
      sparring: { scene: 'G09 旧碑试影，非 G12 首塔，不立证不领奖', sharedBreathMs: sparMs, rewards: drill.rewards },
      decisionMs, actualMinutes: rounded(atMs / 60_000), selfGuard: '九击实过，留下守一依据',
      carriedQi: landed.growth.qi, carry: landed.growth.qiCarry,
      gate: compareGate(2, ready.elapsedMs, atMs),
    },
  }
}

// V1 player 17's first three gates. Visits and decision times are inputs from
// B2 / V1 / life.py. Estate yields are not the subject of this test; use one
// auditable G04 standing-income sample instead of inventing a market.
export function standard(C, assets, landed) {
  const after = C.train(landed.growth, (113 + 174) * 1000)
  let g = C.setSupply(C.setRoute(after, '聚气'), { practice: 4, environment: 8 })
  const readyGold = toGate(C, g)
  assert.equal(C.growthView(readyGold).qiRateMicro, 6_000_000)
  g = C.attendGrowth(C.train(readyGold, 24 * HOUR - readyGold.elapsedMs))
  g = C.train(g, 148_000)
  g = C.setSupply(g, { practice: 8 })
  g = C.train(g, 121_000)
  const dew = C.growthView(g).dewCount
  assert.equal(dew, 53)
  const gold = pass(C, g, landed.gates, { mirror: '中留', aspect: '混元' })
  assert.equal(gold.growth.qi, 59400)
  const subsidy = 600
  g = C.grantStones(gold.growth, subsidy, 'V1：常业留给普通燃石的测试批次')
  const initialStones = C.growthView(g).stoneCount
  g = C.setSupply(g, { fuel: '普通' })
  const readySoul = toGate(C, g)
  assert.equal(C.growthView(readySoul).qiRateMicro, 11_880_000)
  g = C.attendGrowth(C.train(readySoul, 40 * HOUR - readySoul.elapsedMs))
  const soul = pass(C, C.train(g, 127_000), gold.gates, { mirror: '分用', mind: [8, 9] })
  const view = C.growthView(soul.growth)
  const paid = initialStones - view.stoneCount
  const effectiveCost = paid - view.fuelRemainder
  const fuelMs = soul.growth.elapsedMs - gold.growth.elapsedMs
  assert(Math.abs(effectiveCost - fuelMs * 150 / 4 / HOUR) < 1e-9)
  assert.equal(view.lockedStones, 0)
  assert(assets.reconcile(soul.growth.book).ok)
  return {
    gates: [compareGate(4, readyGold.elapsedMs, gold.growth.elapsedMs),
      compareGate(5, readySoul.elapsedMs, soul.growth.elapsedMs)],
    dew, carriedQi: soul.growth.qi, mind: soul.growth.mind,
    fuel: { source: 'G04 合成常业留款，不模拟市场和全部收入', subsidy, paid,
      fragments: rounded(view.fuelRemainder), effectiveCost: rounded(effectiveCost), fuelMs },
  }
}

// D3 inputs represent identified acts of other domains, not manufactured growth
// or automatic qualification. No G10/G12 data or unmerged code is consulted.
const boundaryName = '灵台'
const law = '归一'
const facts = {
  6: { kind: '入世', site: '荒泉', divert: 2, cycles: 1, regrowth: true },
  8: { kind: '立界', boundary: boundaryName, inside: 4, outside: 2, afterClose: 3 },
  9: { kind: '初境', boundary: boundaryName, law,
    samples: [{ subject: '试石甲', left: 1, right: 1 }, { subject: '试石乙', left: 2, right: 2 }] },
  10: { kind: '入法', boundary: boundaryName, law, left: 2, right: 2, loss: 1, need: 3 },
}
const guard = { 2: 0, 4: 0, 5: 2, 6: 3, 8: 5, 9: 6, 10: 7 }

// The neutral first life does not spend the V1 comparison branch's sample
// stones. Each restorable old peak is reached by real training and gates.
export function originalPeaks(C, landed) {
  const peaks = []
  const gatesAt = []
  let { growth: g, gates } = landed
  while (g.r < 10 || g.s < 2) {
    if (!C.growthView(g).atGate) {
      const prior = [g.r, g.s]
      g = boundary(C, g)
      assert(g.r > prior[0] || g.s > prior[1] || C.growthView(g).atGate, '修炼未抵达下一段')
    } else {
      const target = g.r + 1
      if (facts[target]) gates = C.recordGateProof(g, gates, {
        ...facts[target], event: 'event:试样-' + target, actor: g.actor, mode: '实事',
      })
      const choice = target === 4 ? { mirror: '中留', aspect: '混元' } : target === 5 ? { mirror: '分用' } : {}
      const mind = Array.from({ length: guard[target] }, (_, i) => 9 - i)
      const next = pass(C, g, gates, { ...choice, mind })
      g = C.attendGrowth(next.growth)
      gates = next.gates
      gatesAt.push({ target, elapsedMs: g.elapsedMs, hours: rounded(g.elapsedMs / HOUR) })
    }
    if (g.r >= 5 && !C.growthView(g).atGate) peaks.push({ growth: g, gates })
  }
  assert.equal(peaks.length, 16)
  const storms = gates.history.map(({ thunder: t }) => ({
    target: t.target, power: t.total, remaining: t.remaining, cost: t.mindSpent, hits: t.hits.length,
  }))
  assert.deepEqual(storms.map(t => [t.target, t.remaining, t.cost, t.hits]), [
    [2, 16, 0, 9], [4, 6, 0, 9], [5, 24, 38, 9], [6, 30, 66, 9],
    [8, 23, 140, 9], [9, 18, 186, 9], [10, 9, 238, 9],
  ])
  assert.deepEqual([storms[0].power, storms[1].power, storms.at(-1).power], [84, 94, 224])
  return { peaks, gatesAt, storms }
}
