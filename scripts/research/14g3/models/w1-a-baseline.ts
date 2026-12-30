// Read-only numerical V13 projection: no CLI, I/O or mutable global state.
import { GRAND_ABYSS_BAND_SIZE as BAND, MORTAL_GRAND_CAP as CAP,
  grandDomShape, grandStageHpBudget, grandStageThreatMult, grandStageTimeLimitSec, toGrandStageRef } from '../../../../src/data/grandTowerContract'
import { GRAND_DOMAINS, grandIdleStonesPerMin, grandIdleEssencePerMin, grandRealmForce } from '../../../../src/data/grandTower'
import { grandAbyssMultiplier } from '../../../../src/data/abyss'
import { grandEnemy } from '../../../../src/engine/domainBudget'
import { createInitialState } from '../../../../src/engine/saveEngine'
import { grandStageBudget } from '../../../../src/engine/towerProgress'

const SEED = 14030001
const prec = (n: number) => Number(n.toPrecision(12))
export function buildCurveV13() {
  const forge = createInitialState(SEED)
  forge.unlockedSystems = ['forge']
  const noForge = createInitialState(SEED)
  noForge.realmIndex = 0; noForge.unlockedSystems = []
  const rows = []
  for (let stage = 1; stage <= CAP + 4 * BAND; stage++) {
    const ref = toGrandStageRef(stage)
    const { slot, domain } = ref
    const e = grandEnemy(ref)
    const entryRef = toGrandStageRef(stage - slot + 1)
    const entry = grandEnemy(entryRef)
    const hpSeconds = grandStageHpBudget(slot)
    const effectiveShape = e.hp / entry.hp * grandStageHpBudget(1) / hpSeconds
    const diagnosticShape = grandStageBudget(stage, 1).required / grandStageBudget(entryRef.stage, 1).required
    const liveThreat = e.attack / entry.attack
    const prev = stage === 1 ? e : grandEnemy(toGrandStageRef(stage - 1))
    const prevStones = grandIdleStonesPerMin(Math.max(1, stage - 1))
    const s = grandIdleStonesPerMin(stage)
    const k = Math.min(domain - 1, GRAND_DOMAINS.length)
    const effectiveEntryDps = entry.hp / grandStageHpBudget(1) * 1.65
    const normalizedSec = e.hp / effectiveEntryDps
    rows.push({stage, domain, slot, role: ref.role, abyss: +ref.abyss, rawShape:prec(grandDomShape(slot)),
      liveShape:prec(effectiveShape), probeShape:prec(diagnosticShape), hpSeconds, threat:prec(grandStageThreatMult(slot)),
      liveThreat:prec(liveThreat), timeLimit: grandStageTimeLimitSec(slot), hp:prec(e.hp), attack:prec(e.attack),
      hpVsPrev:prec(e.hp/prev.hp), attackVsPrev:prec(e.attack/prev.attack), stonesPerMin:prec(s),
      stoneGainVsPrev:prec(s/prevStones), essenceForgeOpen:prec(grandIdleEssencePerMin(forge,stage)),
      essenceForgeClosedMortal:prec(grandIdleEssencePerMin(noForge,stage)), realmForceAtPlayerIndex:prec(grandRealmForce(k)),
      abyssEnemyBandMultiplier:prec(ref.abyss ? grandAbyssMultiplier(stage) : 1),
      entryIdealTtk:prec(normalizedSec), entryIdealTtkOverLimit:prec(normalizedSec/grandStageTimeLimitSec(slot)),
    })
  }
  return rows
}
export type V13CurveRow = ReturnType<typeof buildCurveV13>[number]
