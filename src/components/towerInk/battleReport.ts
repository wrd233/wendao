import { lookupFloor, routesAfterBan } from '../../data/v15Combat'
import { fingerprint, type InkResult, type TowerPlan } from '../../engine/towerFusion'
import type { ArenaState } from '../../engine/towerInk'
import { combatRules } from '../../engine/towerInk/combatArbiter'
import { diagnoseCombatDefeat, EXAM_PRODUCER } from '../../engine/towerInk/diagnoseCombatDefeat'
import { arenaPhase, attachAttempt, observationWriter, type Observation, type ObservationContext } from '../../engine/towerInk/observation'
import { TicketLedger } from '../../engine/towerInk/ticketLedger'

export const encounterId = (floor:number) => lookupFloor(floor)?.encounterId ?? 'tower/'+floor
export function listenToBattle(s:ArenaState, epoch:number, practiceID?:string, collect=true) {
  const {setup} = s
  const context: ObservationContext = {
    ...EXAM_PRODUCER, encounterMode:practiceID ? 'practice':'tower', saveEpoch:String(epoch),
    // The native tower replay constructs this exact ID, including the chain offset.
    attemptID:practiceID ?? 'tower/'+setup.floor+'/'+s.stageStartTick,
    seed:setup.eventSeed!, setupFingerprint:setup.fingerprint, inputTapeHash:fingerprint(s.inputs),
  }
  if (practiceID && import.meta.env.VITE_EXAM_TRACE === '1' &&
    import.meta.env.VITE_EXAM_SHA && import.meta.env.VITE_EXAM_TREE) {
    context.sourceSHA=import.meta.env.VITE_EXAM_SHA
    context.srcTree=import.meta.env.VITE_EXAM_TREE
  }
  const rows: Observation[] = []
  attachAttempt(s,new TicketLedger(context.attemptID,arenaPhase(s),combatRules,collect ? observationWriter(context,row=>rows.push(row)) : undefined))
  return {rows,context}
}

export function defeatReading(rows: readonly Observation[], floor:number, plan:TowerPlan, seed:number,
  summary:Pick<InkResult,'ticks'|'enemyHp'|'reason'>, context?:ObservationContext) {
  const exam=lookupFloor(floor)
  const routes=exam ? routesAfterBan(exam,null,null).filter(r=>!r.requiredGuardians.length) : []
  const form=routes.some(r=>r.weaponFormIds.some(f=>f===plan.form)) ? plan.form : routes[0]?.weaponFormIds[0] ?? plan.form
  const diagnosis=diagnoseCombatDefeat(rows,floor,undefined,{ context, examId:exam?.questionId, form,
    legalRouteIds:routes.map(r=>r.routeId), practiceReady:true })
  return {floor,seed,diagnosis,plan:{auto:plan.auto,form:plan.form,stance:plan.stance,attachedDao:plan.attachedDao},
    ticks:summary.ticks,enemyHp:summary.enemyHp,reason:summary.reason}
}
export type DefeatReading = ReturnType<typeof defeatReading> & {
  witness?: {
    epoch: number
    fingerprint: string
    guardians: string[]
    tape: NonNullable<InkResult['tape']>
    hp: number
    intrusion: boolean
  }
}
