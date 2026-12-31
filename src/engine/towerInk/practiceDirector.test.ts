import { expect, it } from 'vitest'
import { LIVE } from '../../data/v15Combat'
import { createGrandInitialState, serializeSave } from '../saveEngine'
import { makeHordeSetup } from '../towerFusion'
import { runPracticeEncounter } from './practiceArena'
import { diagnoseCombatDefeat, EXAM_PRODUCER } from './diagnoseCombatDefeat'
import { createArena, inkResult, stepArena } from './index'
import { combatRules } from './combatArbiter'
import { arenaPhase, attachAttempt, observationWriter, type Observation } from './observation'
import { TicketLedger } from './ticketLedger'

function bench() {
  const state=createGrandInitialState(100)
  state.realmIndex=3
  state.battlePillSlots=['battle_fury','battle_life']
  state.pills.battle_fury=state.pills.battle_life=1
  return state
}
it('48 题试演直连真实败报，不消耗战备，不改档或账号奖励',()=>{
  const state=bench(),original=structuredClone(state),save=serializeSave(state,11)
  const counts:Record<string,number>={}
  for(const e of LIVE.exams){
    const trial=runPracticeEncounter(state,{form:'sword',stance:'A',auto:false,guardians:[]},e.floor,{seed:113})
    const {observations:rows}=trial
    expect(trial.exam?.questionId).toBe(e.questionId)
    expect(rows.filter(row=>row.family==='encounter'&&row.terminal)).toHaveLength(1)
    const d=diagnoseCombatDefeat(rows,e.floor)
    counts[d.id]=(counts[d.id]??0)+1
    if(trial.summary.won)expect(d.id).toBe('NONE_NOT_LOSS')
    else {
      expect(d.id,e.encounterId).not.toMatch(/^(?:NONE_|EVIDENCE_)/)
      expect(d.diagnosisKey).toBe(e.diagnosisKey)
      if(rows.some(o=>o.type.startsWith('exam.final.'))&&trial.exam!.opportunities>=2){
        expect(d.id).toBe(trial.exam!.passed?'EXAM_PASSED':d.id==='PART_REMAINED'&&e.questionId==='Q6'?'PART_REMAINED':'MISS_'+e.questionId)
      }
    }
  }
  console.info('R15 trials',JSON.stringify(counts))
  expect(Object.keys(counts).some(id=>id.startsWith('MISS_'))).toBe(true)
  expect(state).toEqual(original)
  expect(serializeSave(state,11)).toBe(save)
},30000)
it('同阵同敌实战与试演同拍，全部家族参与仲裁，重复试演互不借券',()=>{
  const state=bench(),save=serializeSave(state,23)
  const events=new Set<string>()
  for(const k of LIVE.kits){
    const opts={form:k.signature.weaponFormId,stance:k.signature.stance,guardians:k.guardianIds,
      auto:true,tactics:{kit:k.kitId}}
    const floor=[115,165,280,180,230,245][LIVE.kits.indexOf(k)]
    const trial=runPracticeEncounter(state,opts,floor,{seed:37})
    expect(trial.guardians).toEqual(k.guardianIds)
    expect(trial).toEqual(runPracticeEncounter(state,opts,floor,{seed:37}))
    const paid=new Set<string>()
    for(const r of trial.observations){
      if(r.type==='ticket'&&r.accepted){
        expect(paid.has(r.rootEventID)).toBe(false)
        paid.add(r.rootEventID)
        expect(combatRules[r.family]).toBeDefined()
      }
      if(r.terminal&&r.family!=='encounter'&&r.accepted)events.add(r.type)
    }
  }
  console.info('real practice',Array.from(events))
  expect(events.size).toBeGreaterThan(0)
  expect(serializeSave(state,23)).toBe(save)

  const plan={form:'blade',stance:'A',auto:true,ecology:true} as const
  const setup=makeHordeSetup(state,plan,145,undefined,undefined,false,47)
  const s=createArena(setup),rows:Observation[]=[]
  const trial=runPracticeEncounter(state,plan,145,{seed:47})
  const context={...EXAM_PRODUCER,seed:47,attemptID:trial.attemptID,setupFingerprint:setup.fingerprint,
    saveEpoch:String(state.schemaVersion),inputTapeHash:trial.observations[0].inputTapeHash,encounterMode:'tower' as const}
  attachAttempt(s,new TicketLedger(context.attemptID,arenaPhase(s),combatRules,observationWriter(context,x=>rows.push(x))))
  expect(inkResult(stepArena(s,7300))).toMatchObject(trial.summary)
  expect(rows.map(x=>({...x,encounterMode:'practice'}))).toEqual(trial.observations)
  expect(diagnoseCombatDefeat(rows,145)).toEqual(diagnoseCombatDefeat(trial.observations,145))
  expect(diagnoseCombatDefeat([...rows,...trial.observations],145).id).toBe('NONE_INVALID')
  expect(serializeSave(state,23)).toBe(save)
},30000)
