// Recalculate the local comparisons used in W1F_EXTERNAL_BENCHMARKS.md.
// Public observations are explicit, dated inputs, NOT case data from Wendao.
// Run in the repository root. No network, no save I/O and no npm dependency.
import { execFileSync } from 'node:child_process'
import { grandIdleStonesPerMin, grandIdleEssencePerMin } from '../../../src/data/grandTower'
import { MAX_ARTIFACT_STARS, ARTIFACT_UPGRADE_CRYSTAL_COST } from '../../../src/data/playerLoopContract'
import { MAJOR_REALM_TIER_BY_INDEX, REALM_SUPPRESSION_TUNING } from '../../../src/data/fiveDomainsContract'
import { domainBudget } from '../../../src/engine/domainBudget'
import { readArtifactAggregateBonuses } from '../../../src/engine/reincarnationArtifactEngine'
import { enhanceMultiplierFor, trainingPrice24 } from '../../../src/engine/natalCraft/growth/training'
import { createInitialState } from '../../../src/engine/saveEngine'

const snapshot = createInitialState(1700000000000)
snapshot.realmIndex = 2 // Forge gate satisfied by realm; fixed structural counterfactual, not natural play.
const levels = [64, 65, 99, 100, 149, 150, 199, 200]
const round = (n: number) => Number(n.toFixed(8))
const exp = (a: number, b: number) => round(b / a - 1)
const ratio = (a: number, b: number) => round(b / a)
const spirit = (s: number) => grandIdleEssencePerMin(snapshot, s)
const cost = (l: number) => trainingPrice24('enhance', l).stones
const foe = (d: number) => domainBudget(d, .10, 1, 0)
const mirror = (s: number) => readArtifactAggregateBonuses({reincarnationArtifacts:{
  owned: s === 0 ? {} : {spring_autumn_mirror: s}, pendingChoices: []
}})
const relative = (n: number, k: number) => round(enhanceMultiplierFor(k) / enhanceMultiplierFor(n) - 1)
const geometricCost = (c: number, r: number, n: number) =>
  r === 1 ? c*n : c*Math.expm1(n*Math.log(r)) / (r-1)

// Historical developer examples / published field tables; these are *observations*, not a TT2 emulator.
const externalFacts = {
  afkDust160: 12000, afkQualifiedHeroCount: 5,
  nikkeBaseDustPerHour72: 29.23, nikkeBaseDustPerHour73: 29.36,
  nikkeBaseCreditsPerHour72: 14520, nikkeBaseCreditsPerHour73: 14760,
  tt2ApproxRelicRatioAt10000To10100: 1.26,
  tt2ApproxBoSAtInvestment1e8: 26, tt2ApproxBoSAtInvestment1e9: 52,
  d4Season2FixedCrit: 1.50, d4Season2FixedVuln: 1.20,
}
// Toy counterexamples: inputs belong exclusively to the illustration, not to either game's live economy.
const example = { r: 1.07, c: 100, n: 10, additivePool: 2, oneAffix: .18, conditionalUptime: .25 }
const sumDirect = Array.from({length: example.n}, (_, i) => example.c * example.r**i).reduce((a,b) => a+b,0)
const durationRatio = 2
const rows = {
  provenance: {
    schema: 1,
    sourceTree: execFileSync('git',['rev-parse','HEAD:src'],{encoding:'utf8'}).trim(),
    designatedV13: '14891402409462bacffde61cc5507634e59dd128',
    externallyObservedOn: '2026-12-30',
    seed: { initialStateTimestampMs: 1700000000000 },
    measurement: 'pure-contract probes; not Store progression, actual time, retention or installed rival build'
  },
  externalInputs: externalFacts,
  measuredFromSource: {
    forgeEligibleBase: levels.map(stage => ({stage, stonesPerMinute:round(grandIdleStonesPerMin(stage)),
      essencePerMinute:round(spirit(stage)), eightHoursEssence:round(spirit(stage)*480)})),
    starTwoQuote: trainingPrice24('star', 2),
    hoursForStarTwoEssence: [99,100].map(stage=>round(trainingPrice24('star',2).essence/spirit(stage)/60)),
    essence99To100Change:exp(spirit(99),spirit(100)),
    stone99To100Change:exp(grandIdleStonesPerMin(99),grandIdleStonesPerMin(100)),
    mirrorAlone: [0,1,MAX_ARTIFACT_STARS].map(stars => ({stars,idleStonesMult:mirror(stars).idleStonesMult,
      cultivationMult:mirror(stars).cultivationMult,oldStageStride:mirror(stars).oldStageStride})),
    crystalGrossStarUpgradeSchedule: [...ARTIFACT_UPGRADE_CRYSTAL_COST],
    majorTiersByRealmIndex:[...MAJOR_REALM_TIER_BY_INDEX],
    suppressionProbe: Object.fromEntries(Object.entries(REALM_SUPPRESSION_TUNING).map(([k,v])=>[k,
      { outgoing:v.damageDealtMult, incoming:v.damageTakenMult }])),
    weaponNear40: [39,40,41].map(l=>({target:l, cost:cost(l), gain:relative(l-1,l)})),
    // primaryOnly, pool and deltaEhp intentionally held fixed; no assertion about actual character DPS.
    spreadAtFixedInputs: [3,4,7,8].map(d=>({domain:d,primaryOnly:.10,pool:1,deltaEhp:0,
      spread:round(foe(d).spread),nextPoolGain:round(domainBudget(d,.10,1.1,0).spread/foe(d).spread-1)})),
  },
  mathematicalControls: {
    fiveHeroesCross160DustAtEqualRate: externalFacts.afkDust160*externalFacts.afkQualifiedHeroCount,
    nikkeDust72to73Change: exp(externalFacts.nikkeBaseDustPerHour72,externalFacts.nikkeBaseDustPerHour73),
    nikkeCredits72to73Change: exp(externalFacts.nikkeBaseCreditsPerHour72,externalFacts.nikkeBaseCreditsPerHour73),
    relicsPerHourRatioWhenRunTimeDoubles:round(externalFacts.tt2ApproxRelicRatioAt10000To10100/durationRatio),
    bosExampleLogElasticity:round(Math.log(ratio(externalFacts.tt2ApproxBoSAtInvestment1e8,externalFacts.tt2ApproxBoSAtInvestment1e9))/Math.log(10)),
    toyGeometric:{ ...example, sumClosed:round(geometricCost(example.c,example.r,example.n)), sumDirect:round(sumDirect) },
    d4ConditionalBaseWhenBothApply:round(externalFacts.d4Season2FixedCrit*externalFacts.d4Season2FixedVuln),
    hypotheticalAdditiveGain: round(example.oneAffix/(1+example.additivePool)),
    hypotheticalTimeWeightedGain: round(.20*example.conditionalUptime)
  }
}
if (Math.abs(sumDirect - geometricCost(example.c,example.r,example.n)) > 1e-8) throw Error('geometric closed sum mismatch')
console.log(JSON.stringify(rows,null,2))
