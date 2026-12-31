import type { GuardianId } from '../../data/starGuardians'
import { createGrandInitialState } from '../saveEngine'
import { grantGuardianCopy, readStarGuardians } from '../starGuardians/engine'
import { makeHordeSetup, type TowerPlan } from '../towerFusion'
import { createArena } from './index'
import { arenaPhase, attachAttempt, observationWriter, type Observation } from './observation'
import { combatRules } from './combatArbiter'
import { TicketLedger } from './ticketLedger'

export function combatFixture(ids:readonly GuardianId[],floor=15,form:TowerPlan['form']='sword',stance:TowerPlan['stance']='A') {
  const state=createGrandInitialState(100)
  state.realmIndex=6
  let sg=readStarGuardians(state)
  for(const id of ids) sg=grantGuardianCopy(sg,id).sg
  state.starGuardians={...sg,activeSquad:[...ids]}
  const setup=makeHordeSetup(state,{auto:true,form,stance,ecology:true},floor,undefined,undefined,false,73)
  const s=createArena(setup)
  const rows:Observation[]=[]
  const observe=observationWriter({attemptID:'test',sourceSHA:'test',srcTree:'tree',saveEpoch:'22',rulesVersion:'I',
    seed:73,setupFingerprint:setup.fingerprint,inputTapeHash:'empty',encounterMode:'tower'},row=>rows.push(row))
  const ledger=new TicketLedger('test',arenaPhase(s),combatRules,observe)
  attachAttempt(s,ledger)
  return {s,rows,ledger,state}
}
