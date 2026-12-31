import { STAR_GUARDIAN_MAP, type GuardianId } from '../../data/starGuardians'
import { COMBAT_BUDGET_RULES } from '../../data/combatBudget/rules'
import type { GameState } from '../../types/game'
import { grantGuardianCopy, readStarGuardians, unlockedGuardianSlots } from '../starGuardians/engine'
import { fingerprint, makeHordeSetup, prepareCombatReference, type TowerPlan } from '../towerFusion'
import { isFloor, isTowerPlan } from '../towerInkState'
import { appendArenaTape, ARENA_HZ, ARENA_LIMIT, createArena, inkResult, stepArena, type RecordedInput } from './index'
import { arenaPhase, attachAttempt, observationWriter, type Observation } from './observation'
import { combatRules } from './combatArbiter'
import { EXAM_PRODUCER } from './diagnoseCombatDefeat'
import { configureCombat, type CombatPlan } from './tactics'
import { TicketLedger } from './ticketLedger'

prepareCombatReference()

export interface PracticeOverrides extends Partial<Pick<TowerPlan, 'form' | 'stance' | 'auto' | 'attachedDao'>> {
  guardians?: readonly GuardianId[]
  tactics?: CombatPlan
}

export interface PracticeOptions {
  seed?: number
  tape?: readonly RecordedInput[]
  attemptID?: string
  sourceSHA?: string
  srcTree?: string
  saveEpoch?: string
}

/** Only this ephemeral projection can borrow missing naked cards. Never return the
 * projection, a settlement-capable InkResult, a store action or an arena handle. */
function trialRoster(state: GameState, ids: readonly GuardianId[]) {
  if (!Array.isArray(ids as unknown) || ids.length > unlockedGuardianSlots(state) || ids.length !== new Set(ids).size)
    throw new RangeError('Invalid practice squad')
  let sg = readStarGuardians(state)
  for (const id of ids) {
    if (!Object.hasOwn(STAR_GUARDIAN_MAP, id)) throw new RangeError('Unknown guardian')
    if (!sg.owned[id]) sg = grantGuardianCopy(sg, id).sg
  }
  return { ...state, starGuardians: { ...sg, activeSquad: [...ids], merchantGuestId: null } }
}

/** Same read-only entry snapshot for the live practice canvas and its tape replay. */
export function practiceSetup(state: GameState, overrides: PracticeOverrides, floor: number,
  options: PracticeOptions = {}) {
  if (!isFloor(floor) || state.grandTowerScale !== 600) throw new RangeError('Invalid practice stage')
  const { seed } = options
  if (seed !== undefined && (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff))
    throw new RangeError('Invalid practice seed')
  const live = state.towerInk
  const plan: TowerPlan = {
    auto: overrides.auto ?? live.auto, form: overrides.form ?? live.form, stance: overrides.stance ?? live.stance,
    attachedDao: overrides.attachedDao === undefined ? live.attachedDao : overrides.attachedDao, ecology: true,
  }
  if (!isTowerPlan(plan)) throw new RangeError('Invalid practice plan')
  const view = overrides.guardians === undefined ? state : trialRoster(state, overrides.guardians)
  // The prepared dose is previewed exactly as on entry. No consumption path is called.
  return makeHordeSetup(view, plan, floor, undefined, undefined, false, seed)
}

export function runPracticeEncounter(state: GameState, overrides: PracticeOverrides, floor: number,
  options: PracticeOptions = {}) {
  const setup = practiceSetup(state, overrides, floor, options)
  const { tape = [] } = options
  const arena = createArena(setup)
  appendArenaTape(arena, tape)
  const inputTapeHash = fingerprint(arena.inputs)
  const setupFingerprint = overrides.tactics
    ? fingerprint({ setup: setup.fingerprint, tactics: overrides.tactics }) : setup.fingerprint
  const encounterMode = 'practice' as const
  const attemptID = options.attemptID ?? [encounterMode, setupFingerprint, inputTapeHash].join('/')
  const observations: Observation[] = []
  const producer = options.sourceSHA === undefined && options.srcTree === undefined
    ? EXAM_PRODUCER : {sourceSHA:options.sourceSHA??'unknown',srcTree:options.srcTree??'unknown'}
  const observe = observationWriter({
    ...producer,
    rulesVersion: COMBAT_BUDGET_RULES.version, saveEpoch: options.saveEpoch ?? String(state.schemaVersion),
    encounterMode, attemptID, seed: setup.eventSeed!, setupFingerprint, inputTapeHash,
  }, row => observations.push(row))
  attachAttempt(arena, new TicketLedger(attemptID, arenaPhase(arena), combatRules, observe))
  configureCombat(arena, overrides.tactics)
  const { won, ticks, hp, enemyHp, reason, dodges, interrupts, casts } = inkResult(stepArena(arena, ARENA_LIMIT))
  return {
    encounterMode, attemptID, floor, seed: setup.eventSeed!, hz: ARENA_HZ,
    form: setup.form, stance: setup.stance, guardians: setup.starSquad?.members.map(g => g.id) ?? [],
    exam: arena.exam && {questionId:arena.exam.questionId, opportunities:arena.exam.opportunities,
      passed:arena.exam.passed, mastery:arena.exam.mastery},
    summary: { won, ticks, hp, enemyHp, reason, dodges, interrupts, casts }, observations,
  }
}
