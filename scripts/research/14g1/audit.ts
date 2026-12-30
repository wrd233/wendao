import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { get, main, reset, plan, Run, epoch } from '../v13IdlePacingSim'
import { createGrandInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine'
import {
  grandIdleStonesPerMin as rate,
  grandIdleEssencePerMin,
  grandRealmSpec,
} from '../../../src/data/grandTower'
import { DISCLOSURE_REGISTRY } from '../../../src/data/fiveDomainsContract'
import {
  WORLD_BOSS_SPECS,
  REINCARNATION_GATE_SPECS,
  DAO_MASTERY_EXP_THRESHOLDS,
} from '../../../src/data/playerLoopContract'
import { DAO_IDS, DAO_LADDER } from '../../../src/data/daoLadder'
import { toGrandStageRef } from '../../../src/data/grandTowerContract'
import { DAO_PRACTICE_XP_EVENTS, daoNaturalTierCapForRealm } from '../../../src/engine/daoMasteryEngine'
import { createArena, stepArena, inkResult, ARENA_HZ } from '../../../src/engine/towerInk'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { applyGrowth } from '../../../src/engine/natalCraft/growth'
import { weaponDamageRatio } from '../../../src/engine/natalCraft/growth/battle'
import { enhanceCapFor, enhanceCumulativeCost } from '../../../src/engine/natalCraft/growth/training'
import { grandCultivationGoal } from '../../../src/engine/tribulationEngine'
import { calculateOfflineProgress } from '../../../src/engine/offlineEngine'
import { readFrontierRushView, frontierRushPatch } from '../../../src/engine/frontierRushEngine'
import { settleWorldBossBattlePatch } from '../../../src/engine/worldBossMetaEngine'
import { seededRandom } from '../../../src/utils/random'
import type { GameState } from '../../../src/types/game'
import type { TowerPlan } from '../../../src/engine/towerInkState'

const [frozenDir, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const json = (name: string, data: unknown) =>
  writeFileSync(out + '/' + name + '.json', JSON.stringify(data, null, 2) + '\n')
Date.now = () => epoch + 7200000
Math.random = seededRandom(1013)
const initial = createGrandInitialState(epoch)
const stages = Array.from({ length: 601 }, (_, i) => {
  const n = i + 1,
    ref = toGrandStageRef(n),
    spec = grandRealmSpec(Math.floor(i / 50))
  const s = {
    ...initial,
    realmIndex: spec.realmIndex,
    bestTowerWave: n,
    towerPeakWave: n,
    domainSegment: spec.domainSegment,
    minorSubStage: 3 as const,
  }
  const rush = readFrontierRushView(s)
  assert(rate(n) > rate(i))
  return [
    n,
    ref.label,
    s.realmIndex,
    rate(n),
    rate(n) - rate(i),
    grandIdleEssencePerMin(s, n),
    n === 601 ? '' : rush.stones,
    DISCLOSURE_REGISTRY.filter((x) => x.unlockStage === n && x.unlockKind !== 'realm')
      .map((x) => x.id)
      .join('|'),
  ]
})
writeFileSync(
  out + '/frontier.csv',
  [
    'wave,label,realm,stonesPerMin,deltaPerMin,baseEssencePerMin,rushQuoteBeforeEligibility,stageRules',
    ...stages.map((row) => row.join(',')),
  ].join('\n') + '\n',
)
const domains = Array.from({ length: 13 }, (_, i) => grandRealmSpec(i))
assert(domains.every((d) => d.stages.every((g) => g.target <= g.cap)))
const paths = DAO_IDS.flatMap((id) =>
  DAO_LADDER[id].tiers.map(([name, realm, proof, reward], i) => ({
    id,
    tier: i + 1,
    name,
    realm,
    proof,
    reward,
    naturalExp: DAO_MASTERY_EXP_THRESHOLDS[i + 1],
    naturalRealm: domains.find((d) => daoNaturalTierCapForRealm(d.realmIndex) > i)?.realmIndex,
  })),
)
assert.equal(paths.length, 49)
assert.equal(new Set(DISCLOSURE_REGISTRY.map((x) => x.id)).size, DISCLOSURE_REGISTRY.length)
json('atlas', {
  domains,
  abyss: [601, 650, 850, 1600, 10000].map((stage) => ({ stage, stonesPerMin: rate(stage) })),
  unlocks: DISCLOSURE_REGISTRY,
  paths,
  xp: DAO_PRACTICE_XP_EVENTS,
  bosses: WORLD_BOSS_SPECS,
  lives: REINCARNATION_GATE_SPECS,
})
const load = (m: string) =>
  parseSave(readFileSync(frozenDir + '/regular-13-normal-' + m + '.save', 'utf8'), epoch + 7200000)!
const base = load('120m')
assert.equal(base.bestTowerWave, 164)
function wait(s: GameState, minutes: number) {
  const after = { ...s, ...calculateOfflineProgress(s, 60 * minutes, seededRandom(13), true).nextState }
  assert.equal(after.bestTowerWave, s.bestTowerWave)
  return after
}
function advance(s: GameState) {
  const run = new Run(false)
  reset(s)
  run.advance()
  return parseSave(serializeSave(get(), Date.now()), Date.now())!
}
function fight(s: GameState, p: TowerPlan) {
  const setup = makeHordeSetup(s, p, 165)
  const result = inkResult(stepArena(createArena(setup), 120 * ARENA_HZ))
  return {
    form: p.form,
    stance: p.stance,
    dps: setup.budget!.targetDps,
    ehp: setup.budget!.targetEhp,
    won: result.won,
    reason: result.reason,
    seconds: result.ticks / ARENA_HZ,
    enemyHp: result.enemyHp,
    hp: result.hp,
  }
}
const rows: unknown[] = []
function sample(label: string, s: GameState, cost = 0) {
  const w = main(s)
  const options = (['sword', 'blade', 'thunder', 'gu', 'star'] as const).flatMap((form) =>
    (['A', 'B'] as const).map((stance) => fight(s, { ...plan(false), form, stance })),
  )
  rows.push({
    label,
    level: w.enhance,
    realm: s.realmIndex,
    stones: s.spiritStones,
    spirit: s.spirit,
    cost,
    ready: grandCultivationGoal(s).ready,
    won: options.filter((x) => x.won).length,
    options,
  })
}
sample('hold', base)
const weapon = main(base)
const purchases = []
for (let to = 61; to <= 79; to++) {
  const cmd = {
    kind: 'train-to',
    objectId: weapon.id,
    axis: 'enhance',
    to,
    goal: 'own',
    credits: 'preserve',
  } as const
  const result = applyGrowth(base, cmd)
  const ceiling = enhanceCumulativeCost(to) - enhanceCumulativeCost(60)
  if (!result.ok) {
    purchases.push({ to, ceiling, reason: result.reason })
    continue
  }
  const after = { ...base, ...result.patch }
  const cost = result.receipt.cost.stones
  assert.equal(base.spiritStones - after.spiritStones, cost)
  assert(cost <= ceiling)
  assert.equal(main(after).enhance, to)
  assert(parseSave(serializeSave(after, Date.now()), Date.now()))
  const atLimit = applyGrowth({ ...base, spiritStones: cost }, cmd)
  assert(atLimit.ok)
  assert(!applyGrowth({ ...base, spiritStones: cost - 1 }, cmd).ok)
  purchases.push({
    to,
    ceiling,
    cost,
    intrinsic: weaponDamageRatio(base, weapon.id, to) - 1,
    nineMinutesReady: grandCultivationGoal(wait(after, 9)).ready,
  })
  if ([61, 65, 70, 78].includes(to)) sample('train' + to, after, cost)
}
const ready = wait(base, 9)
sample('wait9', ready)
if (grandCultivationGoal(ready).ready) sample('advance9', advance(ready))
const night = wait(base, 480),
  rush = frontierRushPatch(night)
if (rush) sample('rush8h', { ...night, ...rush }, night.spiritStones - rush.spiritStones!)
sample('advance8h', advance(night))
const starter = load('30m')
const raids = [0, 1, 3, 5, 8, 12, 18, 25, 30].map((barsBroken) => {
  const state = { ...starter, worldBoss: undefined }
  const patch = settleWorldBossBattlePatch(
    state,
    {
      bossId: 'red_furnace_lord',
      mode: 'daily_raid',
      victory: barsBroken > 0,
      barsBroken,
      totalDamage: 1,
      hordeKills: 0,
      shieldBreaks: 0,
      pillarsBroken: 0,
      starCoreBlasts: 0,
      durationSec: 90,
      usedManual: false,
    },
    Date.now(),
  )!
  return {
    barsBroken,
    essence: (patch.relicEssence ?? state.relicEssence) - state.relicEssence,
    crystals: patch.worldBoss?.crystals,
  }
})
json('frozen', { cap: enhanceCapFor(weapon, base), purchases, rows, raids })
console.table(rows.map((r: any) => [r.label, r.won, r.options[0].reason, r.options[0].dps, r.cost]))
