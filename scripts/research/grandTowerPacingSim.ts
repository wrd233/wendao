// Node 24. Resolve the project's extensionless TS imports without building or writing a bundle.
import { transformSync } from 'esbuild'
import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import type { GameState } from '../../src/types/game.ts'
import type { InkSetup } from '../../src/engine/towerFusion.ts'

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('.') && ctx.parentURL?.startsWith('file:') && !spec.endsWith('.ts')) {
      for (const suffix of ['.ts', '/index.ts']) {
        const url = new URL(spec + suffix, ctx.parentURL)
        if (existsSync(url)) return next(url.href, ctx)
      }
    }
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    // Node's strip-only loader cannot lower RewardGate (const enum).
    if (url.endsWith('/src/engine/questEngine.ts')) {
      const code = readFileSync(new URL(url), 'utf8')
      return {
        format: 'module',
        source: transformSync(code, { loader: 'ts', target: 'esnext' }).code,
        shortCircuit: true,
      }
    }
    return next(url, ctx)
  },
})
const { REALMS } = await import('../../src/data/realms.ts')
const { REALM_FORCE, realmMartialTraining, subStageGains } = await import('../../src/data/heartDemon.ts')
const { MERIDIAN_NODES } = await import('../../src/data/meridians.ts')
const { createInitialState, parseSave, SCHEMA_VERSION } = await import('../../src/engine/saveEngine.ts')
const {
  enhanceCumulativeCost: cost,
  enhanceMultiplierFor: edge,
  enhanceCapFor,
  trainingPrice24: price,
} = await import('../../src/engine/natalCraft/growth/training.ts')
const { originalStarMultiplier: star } = await import('../../src/engine/natalCraft/growth/battle.ts')
const { readLifetime } = await import('../../src/engine/natalCraft/lifetime/core.ts')
const { computeDerivedStats } = await import('../../src/engine/modifierEngine.ts')
const { calculateOfflineProgress } = await import('../../src/engine/offlineEngine.ts')
const { makeHordeSetup } = await import('../../src/engine/towerFusion.ts')
const { runInkDuel, ARENA_HZ } = await import('../../src/engine/towerInk/index.ts')
const { lastTowerMilestone } = await import('../../src/engine/towerProgress.ts')
const { spiritRecovery } = await import('../../src/engine/progressionEngine.ts')
const seed = 1790000000000
const initial = createInitialState(seed)
const plan = { form: 'sword', stance: 'A', auto: true } as const
function dps({ player: p }: InkSetup) {
  return p.attack * p.speed * (1 + p.crit * (p.critDamage - 1))
}

// d = zero-based mortal domain; r = V21 realm index. Each half of r4/r5 has its own cycle.
const names = [
  '青林',
  '灵雾',
  '赤岩',
  '火狱',
  '玄铁',
  '寒潭',
  '九幽',
  '琉璃',
  '剑冢',
  '雷谷',
  '明王',
  '天门',
  '混沌',
]
const realms = [1, 2, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11]
const levels = [0, 20, 40, 60, 80, 100, 116, 132, 148, 164, 180, 190, 200]
const domains = Array.from({ length: 12 }, (_, i) => i)
const slots = Array.from({ length: 50 }, (_, i) => i + 1)
const gain = [1, 1.19, 1.4, 1.66]
const burst = 2.55
const rankStars = (d: number) => Math.min(Math.max(d, 1), 5)
const weapon = (l: number, z: number) => edge(l) * star(z)
const partial = (ids: string[]) => ({ ...initial, unlockedMeridians: ids })
const before = partial(['dantian', 'qi_1'])
const sword = partial([...before.unlockedMeridians, 'sword_1'])
const cycle = partial(MERIDIAN_NODES.slice(0, 8).map((n) => n.id))
const reference = makeHordeSetup(cycle, plan, 5)
const p0 = dps(reference)
const openPower = dps(makeHordeSetup(before, plan, 5))
const midPower = dps(makeHordeSetup(sword, plan, 5))
const force = (d: number) => burst ** d
// Absorb retired edgeSpeed into martial training on the two transitions where it falls.
const speed = (d: number, l: number) => 1 + (d === 0 ? 0.05 : d === 1 ? 0.025 : 0) * Math.min(l, 5)
const martial = (d: number) => ((burst * gain[3]) ** d * 1.25) / speed(d, 5)
function power(d: number, l: number, z: number, k: number) {
  const base = d === 0 && k < 3 ? midPower : p0
  return base * martial(d) * speed(d, l) * weapon(l, z) * gain[k]
}
const shape = (j: number) =>
  1.011 ** (j - 15) *
  (1.015 / 1.011) ** Math.min(7, Math.max(0, j - 15)) *
  1.03 ** (Math.floor(j / 5) - 3) *
  1.04 ** (Math.floor(j / 10) - 1) *
  1.05 ** Math.floor(j / 25)
const ramp = (d: number) => weapon(levels[d + 1], rankStars(d + 1)) / weapon(d ? levels[d] : 5, rankStars(d))
function threshold(d: number, j: number) {
  if (!d && j <= 10) return (openPower * shape(j)) / shape(10)
  const l = d ? levels[d] : 5
  const entry = power(d, l, rankStars(d), 0)
  if (j <= 36) return entry * shape(j) * (!d && j >= 30 ? p0 / midPower : 1)
  const base = power(d, l, rankStars(d), 3)
  const progress = Math.log(shape(Math.min(j, 49)) / shape(36)) / Math.log(shape(49) / shape(36))
  return base * ramp(d) ** progress * (j === 50 ? 1.011 * 1.03 * 1.04 * 1.05 * 1.22 : 1)
}
const trials = [
  { j: 16, weight: 13, limit: 7.0 },
  { j: 23, weight: 16, limit: 9.7 },
  { j: 30, weight: 23, limit: 14.5 },
]
function budget(j: number) {
  return trials.find((t) => t.j === j)?.weight ?? (j === 50 ? 36 : [19, 7, 9, 10, 12][j % 5])
}
const hp = (d: number, j: number) => threshold(d, j) * budget(j)

// Full, forward-only stones per minute. No sweep clock. Logarithmic abyss knee after five bands.
const rates = [0]
for (let s = 1; s <= 600; s++) {
  const j = ((s - 1) % 50) + 1
  const step = j <= 10 ? 1.062 : 1.008
  const boss = j % 5 ? 1 : j <= 10 ? 1.12 : 1.035
  rates.push(s === 1 ? 18 : s === 5 ? 36 : rates[s - 1] * step * boss * (j === 50 ? 1.5 : 1))
}
function income(s: number) {
  if (s <= 600) return rates[s]
  const x = s - 600
  return rates[600] * (1 + (2 * x) / (250 + x)) * (1 + (0.25 * Math.floor(x / 50)) / (5 + Math.floor(x / 50)))
}
function stage(s: number) {
  const d = Math.floor((s - 1) / 50),
    j = ((s - 1) % 50) + 1
  const b = Math.max(0, d - 12)
  const bend = Math.min(5, b) + 3 * Math.log1p(Math.max(0, b - 5) / 3)
  const t = d < 12 ? threshold(d, j) : power(12, 200, 5, 0) * shape(j) * 1.22 ** Math.floor(j / 50) * 3.4 ** bend
  return { s, d, j, t, h: t * budget(j), i: income(s) }
}

// Reference rates measured with only the main meridian path. No cave, oil, destiny, extra drops or spells.
const stats = [initial, before, sword, cycle].map((s) => computeDerivedStats(s))
const qBase = stats[3].qiPerSec * 60
const qCult = (d: number) => 1.6 * 3.2 ** d
const qTower = (s: number) => 1.003 ** Math.min(s, 600)
const qRate = (d: number, s: number, k: number) =>
  (s < 10 ? stats[1].qiPerSec * 60 : !d && k < 3 ? stats[2].qiPerSec * 60 : qBase) *
  (s < 10 ? 1 : qCult(d)) *
  qTower(s)
const peakMinutes = [9, 20, 36, 52, 75, 98, 120, 150, 180, 210, 240, 270, 300]
const peak = (d: number) => Math.round(qRate(d, 50 * d + 50, 3) * peakMinutes[d])
const sub = (d: number, k: number) => Math.ceil(peak(d) * [0.18, 0.24, 0.32][k])
const stoneMinutes = [9, 35, 48, 69, 90, 96, 105, 130, 172, 198, 217, 240]
const feeMinutes = [7, 21, 58, 114, 200, 170, 342, 280, 490, 390, 650, 565]
const fee = (d: number) => Math.round(feeMinutes[d] * income(50 * d + 49))
const markups = domains.map(
  (d) => (stoneMinutes[d] * income(50 * d + 36)) / (cost(levels[d + 1]) - cost(levels[d])),
)
function levelPrice(l: number, legacy = false) {
  const d = levels.findIndex((v) => v >= l) - 1
  const old = price('enhance', l).stones
  return legacy || d === 0 ? old : Math.round(old * markups[d])
}
const spiritRates = realms.map(
  (r) =>
    computeDerivedStats({ ...cycle, realmIndex: r, unlockedSystems: REALMS[r].unlocksSystems }).spiritPerSec * 60,
)
const spiritMinutes = [6, 45, 112, 190, 295, 312, 390, 518, 565, 770, 770, 950]
const spiritMin: number[] = []
for (const d of domains) {
  const base = spiritMin[d - 1] ?? 0
  spiritMin.push(Math.floor(base + spiritRates[d] * spiritMinutes[d]))
}

const essenceRate = (s: number) =>
  s < 65 ? 0 : s < 100 ? 6 / 32 : s < 150 ? 9 / 100 : s < 200 ? 12 / 170 : 15 / 280
const EPS = 1e-8
type Cash = [number, number, number, number]
type Row = ReturnType<typeof stage> & {
  at: number
  cleared: number
  wait: number
  seconds: number
  p: number
  k: number
  l: number
  z: number
  cause: string
  gap: Cash
  paid: Cash
  supply: Cash
  end: Cash
  actions: string[]
  push: number
}
type Options = { side?: number; at?: number; jackpot?: number; legacy?: boolean; freeEssence?: boolean }
const zero = (): Cash => [0, 0, 0, 0]
const plus = (a: Cash, b: Cash) => a.map((v, i) => v + b[i]) as Cash
const axes = ['石', '魄', '气', '神']
function simulate({ side = 1, at = 0, jackpot = 0, legacy = false, freeEssence = false }: Options = {}) {
  let l = 0,
    z = 1,
    k = 0,
    minute = 0
  let wallet: Cash = [initial.spiritStones, 0, initial.qi, initial.spirit]
  const rows: Row[] = []
  for (let s = 1; s <= 600; s++) {
    const a = stage(s),
      { d, j } = a
    const r = realms[d]
    const row: Row = {
      ...a,
      at: 0,
      cleared: 0,
      wait: 0,
      seconds: 0,
      p: 0,
      k: 0,
      l: 0,
      z: 0,
      cause: '',
      gap: zero(),
      paid: zero(),
      supply: zero(),
      end: zero(),
      actions: [],
      push: 0,
    }
    let longest = 0
    const frontier = () => (row.cleared ? s : s - 1)
    const rate = (): Cash => [
      income(frontier()),
      essenceRate(frontier()),
      s === 1 && !row.actions.length ? stats[0].qiPerSec * 60 : qRate(d, frontier(), k),
      s <= 10 ? stats[1].spiritPerSec * 60 : !d && k < 3 ? stats[2].spiritPerSec * 60 * 1.6 : spiritRates[d],
    ]
    const advance = (dt: number) => {
      const flow = rate()
      const add = flow.map((v) => v * dt) as Cash
      add[3] = spiritRecovery(wallet[3], spiritMin[d], flow[3], dt)
      const cap = s <= 10 ? 450 : Math.ceil(1.25 * (k < 3 ? sub(d, k) : peak(d)))
      add[2] = Math.min(add[2], Math.max(0, cap - wallet[2]))
      wallet = plus(wallet, add)
      row.supply = plus(row.supply, add)
      minute += dt
    }
    // Concurrent streams. Multiple purchases at one frontier remain serial; thresholds are not debits.
    function buy(name: string, bill: Cash, hold = false) {
      const gap = bill.map((v, i) => Math.max(0, v - wallet[i])) as Cash
      const speed = rate()
      const waits = gap.map((v, i) => (v > EPS ? v / speed[i] : 0))
      const dt = Math.max(...waits)
      assert(Number.isFinite(dt), 'unreachable ' + s + name)
      if (dt > longest) {
        longest = dt
        row.cause = axes[waits.indexOf(dt)]
      }
      row.wait += dt
      row.gap = plus(row.gap, gap)
      advance(dt)
      row.actions.push(name)
      if (!hold) debit(bill)
    }
    function debit(bill: Cash) {
      wallet = wallet.map((v, i) =>
        Math.abs(v - bill[i]) <= Math.max(EPS, 1e-14 * bill[i]) ? 0 : v - bill[i],
      ) as Cash
      row.paid = plus(row.paid, bill)
      assert(wallet.every((v) => v >= -EPS))
    }
    if (s - 1 === at && jackpot) {
      const reward = income(at) * jackpot
      wallet[0] += reward
      row.supply[0] += reward
    }
    function train(target: number) {
      const bill: Cash = zero()
      for (let n = l + 1; n <= target; n++) {
        if (n > enhanceCapFor({ stars: z }, { realmIndex: r, ascensionCount: 0 })) {
          const starBill = price('star', ++z)
          assert(s > 65 && z <= 5)
          bill[0] += starBill.stones
          bill[1] += freeEssence ? 0 : starBill.essence
        }
        bill[0] += levelPrice(n, legacy)
      }
      buy('Lv' + target, bill)
      l = target
    }
    if (s === 1) buy('灵海', [0, 0, MERIDIAN_NODES[1].qiCost, 0])
    if (s === 11) {
      buy('开阁', [0, 0, 360, 0])
      buy('剑骨', [0, 0, MERIDIAN_NODES[3].qiCost, 0])
      train(5)
    }
    const current = () => (s <= 10 ? openPower : power(d, l, z, k)) * side
    const improve = () => {
      if (k < 3) {
        const cycleCost =
          !d && k === 2
            ? MERIDIAN_NODES.slice(0, 8)
                .filter((n) => !sword.unlockedMeridians.includes(n.id))
                .reduce((v, n) => v + n.qiCost, 0)
            : 0
        buy('小' + (k + 1), [0, 0, sub(d, k) + cycleCost, 0])
        k++
      } else {
        const limit = levels[d + 1]
        assert(l < limit, 'power exhausted ' + s)
        let target = l + 1
        if (j < 43) {
          while (
            target < limit &&
            power(d, target, Math.ceil(Math.min(target, 100) / 20), 3) * side < threshold(d, 42)
          )
            target++
          if (power(d, target, Math.ceil(Math.min(target, 100) / 20), 3) * side >= threshold(d, 44)) target = limit
        } else target = limit
        train(target)
      }
    }
    while (j < 50 && current() < a.t * (1 - EPS)) improve()
    const gate: Cash = [fee(d), 0, peak(d), spiritMin[d]]
    if (j === 50) {
      // Full attainment empowers the existing boss insight; stronger builds may skip it and settle after combat.
      while (k < 3 || current() * 1.4 < a.t * (1 - EPS)) improve()
      if (current() < a.t) buy('参悟', gate, true)
    }
    const empowered = j === 50 && current() < a.t
    row.p = current() * (empowered ? 1.4 : 1)
    assert(row.p >= a.t * (1 - EPS))
    row.l = l
    row.k = k
    row.z = z
    // Baseline timing comes from one real duel per stage. Fixed loadouts reuse it;
    // the side scan varies DPS alone against the same calibrated work per encounter.
    if (side === 1) {
      if (!duels[s])
        duels[s] = {
          p: row.p,
          seconds: timedFight(
            d,
            j,
            row.p,
            trials.some((t) => t.j === j),
          ),
        }
      assert.equal(duels[s].p, row.p)
      row.seconds = duels[s].seconds
    } else {
      row.seconds = Math.max(Math.min(3, duels[s].seconds), (duels[s].seconds * duels[s].p) / row.p)
    }
    advance(row.seconds / 60)
    row.cleared = minute
    advance(0.7 / 60)
    if (j === 50) {
      if (!empowered) buy('验身', gate, true)
      const carry = Math.min(wallet[2] - 0.65 * peak(d), Math.floor(0.2 * sub(d + 1, 0)))
      debit([fee(d), 0, wallet[2] - carry, 0])
      k = 0
    }
    row.end = [...wallet]
    row.at = minute
    rows.push(row)
  }
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i],
      next = rows[i + 1]
    row.push = 1 + (!next || row.j === 50 || next.actions.length ? 0 : next.push)
  }
  return rows
}

// Old prices, inventory and battle snapshots are read through the unmodified V21 engine.
const samples = [
  // wave, realm, substage, weapon level, stars
  [5, 1, 2, 10, 1],
  [10, 2, 0, 20, 1],
  [25, 3, 2, 40, 2],
  [40, 4, 2, 60, 3],
  [55, 5, 2, 80, 4],
  [70, 6, 2, 100, 5],
  [80, 7, 2, 120, 5],
  [90, 8, 2, 150, 5],
  [100, 10, 2, 180, 5],
  [130, 11, 0, 200, 5],
] as const
type Sample = readonly [number, number, GameState['realmSubStage'], number, number]
function legacyState([w, r, k, l, z]: Sample) {
  const s: GameState = {
    ...cycle,
    realmIndex: r,
    realmSubStage: k,
    unlockedSystems: REALMS[r].unlocksSystems,
    bestTowerWave: w,
    towerPeakWave: w,
    towerRewardWave: lastTowerMilestone(w),
    imprintedSweepWave: w >= 10 ? w : 0,
    towerInk: { ...initial.towerInk, started: true },
    ascensionCount: +(w > 100),
    abyssBestWave: w > 100 ? w : 0,
    immortalRank: w > 100 ? 2 : 0,
  }
  const b = readLifetime(s)
  const blade = b.items.find((o) => o.id === b.slots.weapon)!
  blade.enhance = l
  blade.stars = z
  s.relicLifetime = b
  s.relicStars = { [blade.species]: z }
  const loaded = parseSave(JSON.stringify(s), seed)
  assert(loaded, 'V21 ' + w)
  const actual = readLifetime(loaded).items.find((o) => o.id === blade.id)!
  assert.equal(actual.enhance, l)
  assert.equal(actual.stars, z)
  assert(l <= enhanceCapFor(actual, loaded))
  return loaded
}
const originalBands = [
  [1, 5, 1, 50],
  [6, 25, 51, 150],
  [26, 40, 151, 250],
  [41, 55, 251, 350],
  [56, 80, 351, 450],
  [81, 100, 451, 600],
]
function original(w: number) {
  if (!w) return 0
  if (w > 100) return 600 + Math.round((w - 100) * 3.33)
  const [a, b, c, e] = originalBands.find(([, b]) => w <= b)!
  return c + Math.round(((e - c) * (w - a)) / (b - a))
}

const anchors = [
  [0, 0],
  [1, 1],
  [5, 50],
  [10, 70],
  [15, 100],
  [25, 150],
  [32, 200],
  [40, 250],
  [47, 300],
  [55, 350],
  [70, 400],
  [80, 450],
  [90, 500],
  [95, 550],
  [100, 600],
]
function corrected(w: number) {
  assert(Number.isSafeInteger(w) && w >= 0)
  if (w > 100) return 600 + Math.round(((w - 100) * 50) / 15)
  if (!w) return 0
  const i = anchors.findIndex(([a]) => a >= w)
  const [a, c] = anchors[i - 1],
    [b, e] = anchors[i]
  return c + Math.round(((w - a) * (e - c)) / (b - a))
}
type Records = Pick<
  GameState,
  'towerPeakWave' | 'bestTowerWave' | 'towerRewardWave' | 'abyssBestWave' | 'imprintedSweepWave'
> & { grandTowerScale?: 600 }
function migrate(x: Records): Records {
  if (x.grandTowerScale === 600) return x
  return {
    grandTowerScale: 600,
    bestTowerWave: corrected(x.bestTowerWave),
    towerPeakWave: corrected(x.towerPeakWave),
    towerRewardWave: corrected(lastTowerMilestone(x.towerRewardWave)),
    abyssBestWave: corrected(x.abyssBestWave),
    imprintedSweepWave: corrected(x.imprintedSweepWave),
  }
}
function streak(s: number, p: number) {
  let n = 0
  while (n < 50 && stage(s + n + 1).t <= p * (1 + EPS)) n++
  return n
}
function measure(item: Sample) {
  const [w, r, k, l, z] = item
  const state = legacyState(item)
  const setup = makeHordeSetup(state, plan, w)
  const result = runInkDuel(setup)
  assert(result.won)
  const old = calculateOfflineProgress(state, 3600, () => 0.5, true).summary
  assert.equal(old.towerAutoToWave, w)
  const a = original(w),
    migrated = migrate(state),
    b = migrated.bestTowerWave
  assert.deepEqual(migrate(migrated), migrated)
  const untrained: GameState = {
    ...cycle,
    realmIndex: r,
    unlockedSystems: REALMS[r].unlocksSystems,
    ascensionCount: state.ascensionCount,
    immortalRank: state.immortalRank,
    realmSubStage: 0,
    bestTowerWave: w,
    towerPeakWave: w,
    towerRewardWave: state.towerRewardWave,
    abyssBestWave: state.abyssBestWave,
    relicLifetime: readLifetime(initial),
  }
  const neutral = dps(makeHordeSetup(state, plan, 5))
  const naked = dps(makeHordeSetup(untrained, plan, 5))
  const residual =
    neutral / naked / ((subStageGains(r, k).martial / realmMartialTraining(r)) * speed(r - 1, l) * weapon(l, z))
  const D = Math.min(13, Math.ceil(b / 50))
  assert.equal(realms[D - 1], r)
  const K = w > 100 ? 0 : Math.max([0, 1, 3][k], trials.filter((t) => t.j <= stage(b).j).length)
  const p = power(D - 1, l, z, K) * residual
  const exit = b % 50 === 0 && w <= 100
  const floor = exit ? levels[D] : levels[D - 1]
  const stars = rankStars(exit ? D : D - 1)
  // Non-salvageable training floor on the combat slot only. No object is created.
  const ready = power(D - 1, Math.max(l, floor), Math.max(z, stars), K) * residual
  const promoted = exit ? ready * burst : w > 100 ? ready * 3.4 ** Math.floor((b - 600) / 50) : ready
  const goal = stage(b + 1)
  const cash = old.spiritStonesGained
  const nextLevel = Math.max(floor, l) + 1
  const challenge = runInkDuel({
    ...reference,
    floor: goal.s,
    enemy: {
      ...reference.enemy,
      domainId: Math.min(14, goal.d + 1),
      hp: goal.h,
      attack: 13,
      boss: goal.j % 5 === 0,
    },
    player: { ...reference.player, attack: (reference.player.attack * promoted) / p0 },
  })
  assert(challenge.won, 'post-migration stage ' + goal.s)
  return {
    w,
    r,
    k,
    l,
    z,
    seconds: challenge.ticks / ARENA_HZ,
    oldDps: dps(setup),
    oldHp: setup.enemy.hp,
    ticks: result.ticks,
    neutral,
    residual,
    a,
    b,
    cash,
    initialRatio: p / stage(a + 1).t,
    rawRatio: dps(setup) / stage(a + 1).t,
    rawSecond: dps(setup) / stage(a + 1).h,
    mapOnly: p / goal.t,
    projected: p,
    promoted,
    h: goal.h,
    ratio: promoted / goal.t,
    perSecond: promoted / goal.h,
    advance: streak(b, promoted),
    oldIncome: (income(a) * 60) / cash,
    newIncome: (income(b) * 60) / cash,
    buying:
      nextLevel > 200 ? null : (((income(b) * 60) / cash) * levelPrice(nextLevel, true)) / levelPrice(nextLevel),
  }
}

const cases = samples.map(measure)
// Many V21 players need far less than a complete 200-level sword to win.
// Find the first real win on a declared coarse training grid, with the minimum star cap.
const lean = samples.map(([w, r, k, max]) => {
  for (let l = 0; l <= max; l += 5) {
    const z = Math.max(1, Math.ceil(Math.min(l, 100) / 20))
    const sample: Sample = [w, r, k, l, z]
    const s = legacyState(sample)
    if (runInkDuel(makeHordeSetup(s, plan, w)).won) return measure(sample)
  }
  throw Error('legacy fixture ' + w)
})
function replay(d: number, factor: number) {
  const p = power(d, levels[d + 1], rankStars(d + 1), 3) * 1.4 * factor
  const setup = {
    ...reference,
    floor: (d + 1) * 50,
    enemy: { ...reference.enemy, domainId: d + 1, hp: hp(d, 50), attack: 22 },
    player: { ...reference.player, attack: (reference.player.attack * p) / p0 },
  }
  const result = runInkDuel(setup)
  assert(result.won)
  return result.ticks / ARENA_HZ
}
const reruns = domains.map((d) => [1, burst, burst * 2.6].map((x) => replay(d, x)))

function timedFight(d: number, j: number, p: number, solo: boolean) {
  const x = stage(d * 50 + j)
  const boss = solo || j % 5 === 0
  const result = runInkDuel({
    ...reference,
    floor: x.s,
    enemy: { ...reference.enemy, domainId: d + 1, hp: x.h, attack: j % 5 ? 13 : 22, boss },
    player: { ...reference.player, attack: (reference.player.attack * p) / p0 },
  })
  assert(result.won)
  return result.ticks / ARENA_HZ
}
const minor = [...domains, 12].map((d) =>
  trials.map(({ j, limit }, k) => {
    const test = (step: number) => timedFight(d, j, power(d, levels[d] || 5, rankStars(d), step), true)
    const pre = test(k),
      post = test(k + 1)
    assert(pre > limit && post <= limit, 'split ' + d + '/' + j + ' ' + pre + '/' + post)
    return { pre, post }
  }),
)
const duels: { p: number; seconds: number }[] = []
const baseline = simulate()
const controls = simulate({ legacy: true })
const noDust = simulate({ freeEssence: true })
const group = (rows: Row[], d: number) => rows.slice(50 * d, 50 * d + 50)
const total = (rows: Row[], d = 11) => rows[50 * d + 49].at
const elapsed = (rows: Row[], d: number) => total(rows, d) - (d ? total(rows, d - 1) : 0)
const sum = (rows: Row[], key: 'paid' | 'gap' | 'supply') => rows.reduce((c, x) => plus(c, x[key]), zero())
const idle = (rows: Row[]) => rows.reduce((n, x) => n + x.wait, 0)
const sideRuns = [1, 2, 3.5, 6].map((side) => {
  const rows = side === 1 ? baseline : simulate({ side })
  // Compare cleared frontiers in wall time, including the cost of stopping to cultivate.
  let back = 0
  const lead = rows.map((row) => {
    while (back < 600 && baseline[back].cleared <= row.cleared + EPS) back++
    return row.s - back
  })
  const local = domains.map((d) => {
    const ref = group(baseline, d)
    let b = 0
    const gap = group(rows, d).map((x) => {
      const time = x.cleared - (d ? total(rows, d - 1) : 0)
      while (b < 50 && ref[b].cleared - (d ? total(baseline, d - 1) : 0) <= time + EPS) b++
      return x.j - b
    })
    return {
      max: Math.max(...gap),
      compression: elapsed(baseline, d) / elapsed(rows, d),
      opening: rows[d * 50].push,
    }
  })
  return { side, minutes: total(rows), max: Math.max(...lead), local, compression: total(baseline) / total(rows) }
})
// Enumerate possible single stone shocks. No chests, clarity, combat penalty or repeated farming.
const shocks = domains.map((d) =>
  [120, 180, 240].map((jackpot) => {
    const tries = slots
      .filter((j) => j < 50 && d * 50 + j >= 25)
      .map((j) => {
        const rows = simulate({ at: d * 50 + j, jackpot })
        const g = group(rows, d)
        const left = g.slice(j)
        return {
          j,
          saved: total(baseline, d) - total(rows, d),
          wait: idle(g),
          left: idle(left),
          end: total(baseline) - total(rows),
          first: left.find((x) => x.wait > EPS)?.cause ?? '通',
          wall: g[49].wait,
        }
      })
    return {
      count: tries.length,
      best: tries.reduce((x, y) => (x.saved >= y.saved - EPS ? x : y)),
      min: Math.min(...tries.map((x) => x.wait)),
      noStop: tries.filter((x) => x.left < EPS).map((x) => x.j),
      at36: tries.find((x) => x.j === 36)!,
    }
  }),
)
const walks = Array.from({ length: 8 }, (_, i) => {
  const n = i + 8
  const changes = (starts: number[]) => starts.map((s) => 100 * (income(s + n) / income(s) - 1))
  const all = changes(Array.from({ length: 600 - n }, (_, j) => j + 1)).sort((a, b) => a - b)
  return {
    n,
    low: all[0],
    mid: all[Math.floor(all.length / 2)],
    high: all.at(-1)!,
    entry: changes([50])[0],
    hits: (100 * all.filter((x) => x >= 80 && x <= 200).length) / all.length,
  }
})
function check() {
  assert.equal(SCHEMA_VERSION, 21)
  assert.equal(cost(200), 86117227)
  assert.equal(baseline.length, 600)
  assert.equal(income(5) / income(1), 2)
  assert(baseline[9].at < 10)
  let wallet: Cash = [75, 0, 20, 10]
  for (const x of baseline) {
    assert(
      x.i > income(x.s - 1) &&
        x.h > 0 &&
        x.l <= enhanceCapFor({ stars: x.z }, { realmIndex: realms[x.d], ascensionCount: 0 }),
    )
    if (x.s < 65) assert.equal(x.supply[1], 0)
    if (x.s === 65) assert.equal(x.supply[1], essenceRate(65) * (0.7 / 60))
    const expected = plus(wallet, x.supply)
    expected.forEach((v, i) => assert(Math.abs(v - x.paid[i] - x.end[i]) < 1e-7 + 1e-12 * v))
    wallet = x.end
    if (x.j > 1) assert(x.t > baseline[x.s - 2].t)
    if (x.actions.some((a) => a.startsWith('小'))) assert(x.push >= 4 && x.push <= 8)
    if (x.actions.some((a) => a.startsWith('Lv')) && x.s !== 11) assert(x.push >= 6 && x.push <= 18)
  }
  for (const d of domains) {
    const gate = baseline[d * 50 + 49]
    assert.equal(gate.l, levels[d + 1])
    assert.equal(gate.z, rankStars(d + 1))
    assert.equal(gate.k, 3)
    const next = power(d + 1, gate.l, gate.z, 0)
    const n = streak(gate.s, next)
    assert(n >= 10 && n <= 18)
    if (d < 11) assert.equal(baseline[gate.s].push, n)
    assert(reruns[d][0] >= 22 && reruns[d][0] <= 35 && reruns[d][2] <= 5)
    assert(qRate(d + 1, gate.s, 0) / sub(d + 1, 0) > qRate(d, gate.s, 3) / peak(d))
    if (d >= 4) assert(gate.wait >= 120 && gate.wait <= 720)
    assert.equal(group(baseline, d).filter((x) => x.actions.some((a) => a.startsWith('小'))).length, 3)
    for (const shock of shocks[d]) assert(shock.min > 0)
  }
  for (let w = 1; w <= 1000; w++) assert(corrected(w) > corrected(w - 1))
  for (let i = 1; i <= 100; i++) assert.equal(corrected(100 + i * 15), 600 + i * 50)
  assert.equal(
    migrate({
      bestTowerWave: 0,
      towerPeakWave: 130,
      towerRewardWave: 115,
      abyssBestWave: 130,
      imprintedSweepWave: 0,
    }).towerRewardWave,
    650,
  )
  assert([...cases, ...lean].every((x) => x.ratio >= 1 && x.advance > 0 && x.advance <= 18))
  for (const s of [601, 650, 850, 851, 20000, Number.MAX_SAFE_INTEGER])
    assert([stage(s).h, income(s)].every(Number.isFinite))
}
check()

// Replay the first 16 candidates with the existing geometry. T is a proposed clear condition.
// The live 120-second clock on its own is an important negative control.
const fights = domains.map((d) => {
  const p = power(d + 1, levels[d + 1], rankStars(d + 1), 0)
  return slots.slice(0, 16).map((j) => {
    const x = stage((d + 1) * 50 + j)
    const result = runInkDuel({
      ...reference,
      floor: x.s,
      enemy: { ...reference.enemy, domainId: d + 2, hp: x.h, attack: j % 5 ? 13 : 22, boss: j % 5 === 0 },
      player: { ...reference.player, attack: (reference.player.attack * p) / p0 },
    })
    return { s: x.s, won: result.won, seconds: result.ticks / ARENA_HZ, qualified: p >= x.t * (1 - EPS) }
  })
})

assert(fights.every((a) => a.slice(0, 15).every((x) => x.won && x.qualified) && !a[15].qualified))
const { createArena, stepArena, ARENA_LIMIT } = await import('../../src/engine/towerInk/index.ts')
// Stitch independent encounters in memory only. Keep health, shield (including remaining duration) and charge.
function carryRun(d: number) {
  let hp = reference.player.hp,
    shield = reference.player.shield,
    life = ARENA_LIMIT + 1,
    charge = 71
  const trace = []
  for (let j = 0; j <= 16; j++) {
    const x = stage((d + 1) * 50 + j)
    const p = power(d + 1, levels[d + 1], rankStars(d + 1), 0) * (j === 0 ? 1.4 * 2.6 : 1)
    const a = createArena({
      ...reference,
      floor: x.s,
      enemy: {
        ...reference.enemy,
        domainId: x.d + 1,
        hp: x.h,
        attack: j % 5 ? 13 : 22,
        boss: j % 5 === 0 || j === 16,
      },
      player: { ...reference.player, attack: (reference.player.attack * p) / p0 },
    })
    Object.assign(a.player, { hp, shield, shieldUntil: life, charge, charge12: charge * 12 })
    stepArena(a, ARENA_LIMIT)
    const t = a.tick / ARENA_HZ
    trace.push({ j, t, hp: a.player.hp, charge: a.player.charge, won: a.status === 'win' })
    if (a.status !== 'win') break
    hp = Math.min(a.player.maxHp, a.player.hp + (j % 5 ? 0.12 : 0.25) * a.player.maxHp)
    shield = a.player.shield
    life = Math.max(0, a.player.shieldUntil - a.tick)
    charge = a.player.charge
  }
  return trace
}
const carried = domains.map((d) => {
  const trace = carryRun(d)
  assert.equal(trace.length, 17)
  assert(trace.slice(0, 16).every((x) => x.won))
  assert(trace[0].t <= 5 && trace[16].t > trials[0].limit)
  return trace
})
const smallRuns = domains.map((d) =>
  trials.map(({ j }, k) => {
    const p = power(d, levels[d] || 5, rankStars(d), k + 1)
    const span = slots.slice(j - 1, j + 6).map((i) => timedFight(d, i, p, i === j))
    assert(span[0] <= trials[k].limit)
    return span
  }),
)

// All numerical tables in the report use this renderer. --check never rewrites the report.
type Cell = string | number
const f = (v: number, n = 2) => (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n)
const fmt = (v: number) =>
  Math.abs(v) < EPS ? '0.00' : Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 0.01) ? v.toExponential(3) : f(v)
const md = (head: string, rows: Cell[][]) => {
  const labels = head.split('|')
  assert(
    rows.every((a) => a.length === labels.length),
    head,
  )
  return [labels, labels.map(() => '---'), ...rows].map((a) => '| ' + a.join(' | ') + ' |').join('\n')
}
const range = (a: number[]) => f(Math.min(...a)) + '–' + f(Math.max(...a))
const pack = (a: number[]) => a.map(fmt).join(' / ')
const raw = (a: number[]) => a.join(' / ')
const table: Record<string, string> = {}
table.summary = md('核验项|结果', [
  ['1-5 / 1-10 / 1-15 累计分钟', [5, 10, 15].map((s) => f(baseline[s - 1].at)).join(' / ')],
  ['取消限时后第 16 关仍获胜 / 测试数', raw([fights.filter((x) => x[15].won).length, fights.length])],
  ['从第 1 关到第 5 关（石/分）', income(1) + ' → ' + income(5)],
  [
    '600 关总小时 / 等待小时 / 等待占比',
    pack([total(baseline) / 60, idle(baseline) / 60]) + ' / ' + f((idle(baseline) / total(baseline)) * 100) + '%',
  ],
  ['单用旧淬锋原价 / 免器魄的总小时', pack([total(controls) / 60, total(noDust) / 60])],
  ['第 600 关石/分，按原价攒满一把 200 级所需秒数', pack([income(600), (60 * cost(200)) / income(600)])],
  ['全程套文档 10 低档，600 关石/分', fmt(18 * 1.06 ** 599 * 1.12 ** 120 * 1.5 ** 12)],
  [
    '单次灵石冲击总样本数 / 整域免等数',
    raw([shocks.flat().reduce((v, x) => v + x.count, 0), shocks.flat().filter((x) => x.min <= EPS).length]),
  ],
  ['首通 / 只破境 / 破境并启用旧王压制（秒）', [0, 1, 2].map((i) => range(reruns.map((a) => a[i]))).join(' / ')],
])
table.domains = md(
  '域|r|关|入域→域末 Lv ★|首关 T|王 H|石/分 首→末|淬锋系数|本域淬锋实付',
  domains.map((d) => {
    const g = group(baseline, d)
    return [
      names[d],
      realms[d],
      g[0].s + '–' + g[49].s,
      levels[d] + '→' + levels[d + 1] + ' ★' + rankStars(d + 1),
      fmt(g[0].t),
      fmt(g[49].h),
      fmt(g[0].i) + '→' + fmt(g[49].i),
      d ? markups[d].toPrecision(7) : 1,
      Math.round(sum(g, 'paid')[0] - fee(d) - (d >= 1 && d <= 4 ? price('star', d + 1).stones : 0)),
    ]
  }),
)
table.weapon = md(
  '等级|升到本级 原价|原累计|伤害倍率|本案单价|按域末原价可买满 200 所需分',
  [1, 5, 10, ...levels.slice(1)].map((l) => [
    l,
    price('enhance', l).stones,
    cost(l),
    edge(l),
    levelPrice(l),
    fmt(cost(200) / income(50 * levels.findIndex((v) => v >= l))),
  ]),
)
table.walks = md(
  '连过关数|新域开场 %|全窗最小 %|中位 %|最大 %|落入 +80～200% 的窗口占比 %',
  walks.map((x) => [x.n, ...[x.entry, x.low, x.mid, x.high, x.hits].map((v) => f(v, 1))]),
)
table.abyss = md(
  '关|域-关|T|H|石/分',
  [600, 601, 650, 700, 750, 800, 850, 851, 20000].map((s) => {
    const a = stage(s)
    return [s, a.d + 1 + '-' + a.j, fmt(a.t), fmt(a.h), fmt(a.i)]
  }),
)
table.walls = md(
  '域|前三次小境等待（分）|淬锋等待，关位·主因·分|50 主因·分|各段连穿|本域分钟|累计小时',
  domains.map((d) => {
    const g = group(baseline, d)
    const upgrades = g.filter((x) => x.actions.some((a) => a.startsWith('Lv')))
    return [
      d + 1,
      [16, 23, 30].map((j) => f(g[j - 1].wait, 1)).join(' / '),
      upgrades.map((x) => x.j + (x.cause || '·') + f(x.wait, 1)).join(' / '),
      g[49].cause + f(g[49].wait, 1),
      g
        .filter((x) => x.j === 1 || (x.actions.length && x.j < 50))
        .map((x) => x.push)
        .join('·'),
      f(elapsed(baseline, d), 1),
      f(total(baseline, d) / 60),
    ]
  }),
)
table.spread = md(
  'M|总时 h|全程峰值领先|总时压缩倍数|开场最长连穿',
  sideRuns.map((a) => [
    a.side,
    f(a.minutes / 60),
    a.max,
    f(a.compression, 4),
    Math.max(...a.local.map((x) => x.opening)),
  ]),
)
table.side = md(
  '域|1.0|2.0|3.5|6.0',
  domains.map((d) => [
    d + 1,
    ...sideRuns.map((run) => {
      const x = run.local[d]
      return [x.max, f(x.compression, 3), x.opening].join(' / ')
    }),
  ]),
)
table.cash = md(
  '域|灵石|器魄|灵气|神识',
  domains.map((d) => {
    const g = group(baseline, d),
      paid = sum(g, 'paid'),
      supply = sum(g, 'supply'),
      gap = sum(g, 'gap')
    return [d + 1, ...axes.map((_, i) => pack([supply[i], i === 3 ? spiritMin[d] : paid[i], gap[i]]))]
  }),
)
table.shocks = md(
  '域|36 后注资 2/3/4h 省时|4h 首卡·剩余等待|三档最佳注资位置·省时|三档整域最少等待|4h 直通尾段起点|4h 在 36 注资全程净省',
  shocks.map(([a, m, b], d) => [
    d + 1,
    pack([a.at36.saved, m.at36.saved, b.at36.saved]),
    b.at36.first + f(b.at36.left),
    [a, m, b].map((v) => v.best.j + '·' + f(v.best.saved)).join(' / '),
    pack([a.min, m.min, b.min]),
    b.noStop.join(',') || '—',
    f(b.at36.end),
  ]),
)
table.old = md(
  'r|现行名|cap / qi|神 / 石 / 关|修炼 / FORCE / 武道|中 · 满武道相对初期|中 · 满吐纳',
  REALMS.map((x, r) => {
    const b = x.breakthroughReq
    return [
      r,
      x.name,
      raw([x.qiCap, b.qi]),
      raw([b.spiritMin, b.spiritStones ?? 0, b.minTowerWave ?? 0]),
      raw([x.cultivationMultiplier ?? 1, REALM_FORCE[r]]) + ' / ' + f(realmMartialTraining(r), 4),
      r === 1 ? '1.18 · 1.36' : '1.08 · 1.16',
      r === 1 ? '1.20 · 1.40' : '1 · 1',
    ]
  }),
)
table.new = md('r|域|初期 cap / 初期 qi|冲顶 cap / qi|神识线|破境石|关|修炼 / FORCE / 武道', [
  [0, '1 前段', '450 / 360', '450 / 360', 0, 0, 10, '1 / 1 / 1'],
  ...[...domains, 12].map((d) => [
    realms[d],
    d + 1,
    raw([Math.ceil(1.25 * sub(d, 0)), sub(d, 0)]),
    raw([Math.ceil(1.25 * peak(d)), peak(d)]),
    spiritMin[d] ?? 0,
    d < 12 ? fee(d) : 0,
    d < 12 ? (d + 1) * 50 : 850,
    [qCult(d), force(d), martial(d)].map((v) => v.toPrecision(7)).join(' / '),
  ]),
])
table.breaks = md(
  '域末|旧顶→新初 %/分|加快倍数|新域整张大单 %/分|首通 / 无压制 / 试剑秒|新域连穿|15 关独立 / 继承秒|继承后第 16 关秒',
  domains.map((d) => {
    const s = 50 * (d + 1),
      old = (100 * qRate(d, s, 3)) / peak(d),
      next = (100 * qRate(d + 1, s, 0)) / sub(d + 1, 0)
    return [
      d + 1,
      f(old, 3) + '→' + f(next, 3),
      f(next / old),
      f((100 * qRate(d + 1, s, 0)) / peak(d + 1), 3),
      pack(reruns[d]),
      streak(s, power(d + 1, levels[d + 1], rankStars(d + 1), 0)),
      pack([
        fights[d].slice(0, 15).reduce((v, x) => v + x.seconds + 0.7, 0),
        carried[d].slice(1, 16).reduce((v, x) => v + x.t + 0.7, 0),
      ]),
      f(carried[d][16].t),
    ]
  }),
)
table.trials = md(
  '位|血量秒系数|限时秒|破前秒|破后秒|破后七战秒（不含转场）',
  trials.map(({ j, weight, limit }, i) => [
    j,
    weight,
    limit,
    range(minor.slice(0, 12).map((x) => x[i].pre)),
    range(minor.slice(0, 12).map((x) => x[i].post)),
    range(smallRuns.map((g) => g[i].reduce((s, x) => s + x, 0))),
  ]),
)
table.oldFight = md(
  '旧层|r·小阶·Lv·★|原关 DPS / HP|原关秒|初版已通|原 DPS / 新下一关 H（每秒）|换武道后 P / T|仅改表 P / T',
  cases.map((c) => [
    c.w,
    [c.r, c.k, c.l, c.z].join('·'),
    pack([c.oldDps, c.oldHp]),
    f(c.ticks / ARENA_HZ),
    c.a,
    fmt(c.rawSecond),
    f(c.initialRatio, 3),
    f(c.mapOnly, 3),
  ]),
)
table.rebase = md(
  '旧层|修正已通|投影 P / 下一关 H|P/H 每秒|P/T|连穿|首战秒|原石/h|初→修石/h 倍率|修正石/h|购买力倍数',
  cases.map((c) => [
    c.w,
    c.b,
    pack([c.promoted, c.h]),
    f(c.perSecond, 4),
    f(c.ratio, 3),
    c.advance,
    f(c.seconds),
    c.cash,
    fmt(c.oldIncome) + '→' + fmt(c.newIncome),
    fmt(c.cash * c.newIncome),
    c.buying === null ? '满级' : fmt(c.buying),
  ]),
)
table.lean = md(
  '旧层|低投入 Lv·★|原关胜利用秒|只换曲线 P/T|修正验身后 P/T|可连穿|新首战秒',
  lean.map((c) => [
    c.w,
    c.l + '·' + c.z,
    f(c.ticks / ARENA_HZ),
    f(c.initialRatio, 4),
    f(c.ratio, 3),
    c.advance,
    f(c.seconds),
  ]),
)
table.control = md(
  '域|石价系数基准分|破境石基准分|气基准分|神识/分|神识基准分|淬锋原价省时分|免器魄省时分',
  domains.map((d) => [
    d + 1,
    d ? stoneMinutes[d] : '原价',
    feeMinutes[d],
    peakMinutes[d],
    f(spiritRates[d]),
    spiritMinutes[d],
    f(elapsed(baseline, d) - elapsed(controls, d)),
    f(elapsed(baseline, d) - elapsed(noDust, d)),
  ]),
)
const ordered = [
  'summary',
  'domains',
  'walks',
  'abyss',
  'weapon',
  'walls',
  'spread',
  'side',
  'cash',
  'control',
  'shocks',
  'old',
  'new',
  'breaks',
  'trials',
  'oldFight',
  'rebase',
  'lean',
]
assert.equal(ordered.length, Object.keys(table).length)
const rendered = ordered
  .map((key) => [key, table[key]])
  .map(([key, value]) => '<!-- sim:' + key + ' -->\n' + value + '\n<!-- /sim -->')
if (process.argv.includes('--check')) {
  const report = readFileSync(
    new URL('../../docs/design/10c-macro-sawtooth-and-breakthrough-report.md', import.meta.url),
    'utf8',
  )
  assert.deepEqual(report.match(/<!-- sim:\w+ -->[\s\S]*?<!-- \/sim -->/g), rendered)
  console.log(
    'PASS',
    rendered.length,
    'tables, 600 stages, 4 profiles, 20 V21 fixture runs, 12 boss triplets, 12 linked returns, 36 minor trials',
  )
} else if (process.argv.includes('--json')) {
  console.log(
    JSON.stringify({
      baseline,
      sideRuns,
      shocks,
      walks,
      reruns,
      minor,
      smallRuns,
      fights,
      carried,
      cases,
      lean,
      table,
    }),
  )
} else {
  console.log(rendered.join('\n\n'))
  if (!process.argv.includes('--tables')) {
    console.log(
      's,d,j,H,T,P,I_per_min,level,stars,k,actions,limiter,wait_min,fight_sec,chain,elapsed_min,stone_gap,essence_gap,qi_gap,spirit_gap',
    )
    for (const x of baseline)
      console.log(
        [
          x.s,
          x.d + 1,
          x.j,
          x.h,
          x.t,
          x.p,
          x.i,
          x.l,
          x.z,
          x.k,
          x.actions.join('+'),
          x.cause,
          x.wait,
          x.seconds,
          x.push,
          x.at,
          ...x.gap,
        ].join(','),
      )
  }
}
