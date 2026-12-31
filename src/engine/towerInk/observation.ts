import { combatRules } from './combatArbiter'
import { TicketLedger } from './ticketLedger'
import type { ArenaState } from './types'

export type EncounterMode = 'tower' | 'daily_raid' | 'true_kill' | 'practice'

export interface Observation {
  sourceSHA: string
  srcTree: string
  rulesVersion: string
  saveEpoch: string
  encounterMode: EncounterMode
  attemptID: string
  seed: number
  setupFingerprint: string
  inputTapeHash: string
  tick: number
  rootEventID: string
  parentID: string | null
  origin: 'native' | 'derived'
  sourceUID: string
  targetUID: string | null
  partUID: string | null
  phaseID: string
  castUID: string | null
  family: string
  type: string
  before: number | null
  after: number | null
  unit: string
  causeID: string | null
  accepted: boolean
  rejection: string | null
  terminal: boolean
}

export type ObservationContext = Pick<Observation, 'sourceSHA' | 'srcTree' | 'rulesVersion' | 'saveEpoch'
  | 'encounterMode' | 'attemptID' | 'seed' | 'setupFingerprint' | 'inputTapeHash'>
export type ObservationSink = (row: Readonly<Observation>) => void
export type ObservationWriter = (event: Omit<Observation, keyof ObservationContext>) => void

/** No arena, player or other mutable reference crosses this boundary. */
export function observationWriter(context: ObservationContext, sink: ObservationSink): ObservationWriter {
  const metadata = { ...context }
  return event => {
    try { sink(Object.freeze({ ...event, ...metadata })) }
    catch { /* Losing telemetry must never abort a hit or retry a paid ticket. */ }
  }
}

interface Attempt {
  group?: string
  ledger: TicketLedger
  parent: string | null
  last: string | null
  // Telemetry-only impacts cannot renumber roots referenced by an input tape.
  impactSerial: number
  serial: number
}

// Do not add sidecars to fingerprints, snapshots, input tapes or saves.
const attempts = new WeakMap<ArenaState, Attempt>()
export const arenaPhase = (s: ArenaState) => [s.setup.floor, s.stageStartTick, s.flow.wave, s.exam ? s.exam.phase : Number(s.tally.enraged)].join('/')

export function attachAttempt(s: ArenaState, ledger: TicketLedger) {
  if (attempts.has(s) || s.status !== 'running' || !ledger.enterPhase(arenaPhase(s), s.tick))
    throw new Error('Invalid arena attempt')
  if (s.setup.grandStage && !ledger.kindOfFamily('synergy'))
    ledger = new TicketLedger(ledger.attemptID,arenaPhase(s),combatRules,ledger.observe)
  attempts.set(s, { ledger, parent: null, last: null, serial: 0, impactSerial: 0 })
}

export function combatAttempt(s:ArenaState) {
  if (!attempts.has(s)) attachAttempt(s,new TicketLedger('tower/'+s.setup.floor+'/'+s.stageStartTick,arenaPhase(s),combatRules))
  return attempts.get(s)!
}

/** Called only for settled hits. An independent secondary without a known native
 * parent is not a new source. Nested echoes retain the real parent's ID. */
export function observeImpact(s: ArenaState, type: string, enemyID: number, sourceHp: number,
  before: number, after: number, incoming: boolean, derived: boolean, nativeHit?: string) {
  const attempt = attempts.get(s)
  if (!attempt?.ledger.observe || before <= after) return
  const { ledger } = attempt
  const sourceUID = incoming ? 'enemy/' + enemyID : 'player'
  const targetUID = incoming ? 'player' : 'enemy/' + enemyID
  const phaseID = arenaPhase(s)
  const family = incoming ? 'hit' : 'attack'
  let id = attempt.parent
  if (!derived && (nativeHit || attempt.group)) {
    id = attempt.parent = nativeHit ?? attempt.group!
  } else if (!derived) {
    ledger.enterPhase(phaseID, s.tick)
    id = ledger.issueRootEvent('native', sourceUID, s.tick, {
      eventUID: 'impact/' + ++attempt.impactSerial, kind: family, sourceHp, phaseID,
      targetUIDs: [targetUID], open: s.tick, close: s.tick + 1,
    })
    attempt.parent = id
    if (id) attempt.last = id
  }
  if (!id) return
  ledger.observe?.({ tick: s.tick, rootEventID: id, parentID: derived ? id : null,
    origin: derived ? 'derived' : 'native', sourceUID, targetUID, partUID: null, phaseID, castUID: null,
    family, type, before, after, unit: 'hp', causeID: derived ? id : null,
    accepted: true, rejection: null, terminal: false })
}

export function closeImpact(s: ArenaState) {
  const attempt = attempts.get(s)
  if (attempt) attempt.parent = null
}

export function finishAttempt(s: ArenaState) {
  const attempt = attempts.get(s)
  if (!attempt) return
  const { ledger, last } = attempt
  ledger.finish()
  attempts.delete(s)
  ledger.observe?.({ tick: s.tick, rootEventID: last ?? '', parentID: last, origin: 'derived',
    sourceUID: 'arena', targetUID: null, partUID: null, phaseID: arenaPhase(s), castUID: null,
    family: 'encounter', type: s.status, before: null, after: s.player.hp, unit: 'hp',
    causeID: last, accepted: true, rejection: null, terminal: true })
}
