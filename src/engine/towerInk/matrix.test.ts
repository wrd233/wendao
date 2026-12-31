import { expect, it } from 'vitest'
import { LIVE } from '../../data/v15Combat'
import { MERIDIAN_NODES } from '../../data/meridians'
import { grantGuardianCopy, readStarGuardians, toggleStarReflection } from '../starGuardians/engine'
import { makeHordeSetup } from '../towerFusion'
import { createGrandInitialState } from '../saveEngine'
import { readLifetime } from '../natalCraft/lifetime/core'
import { createArena, stepArena } from './index'
import { runPracticeEncounter } from './practiceArena'

const wood='relic_wooden_sword'
// Floor, realm substage, training and stars. Each column holds these fixed
// for all six pairs. These are separate frontier snapshots, not a save path.
const columns=[
  [15,0,0,1], [30,0,5,1], [45,0,10,1], [65,1,3,1],
  [95,3,40,2], [145,3,60,2], [80,1,40,1], [50,1,20,1],
] as const
function wooden(floor:number,minor:0|1|2|3,enhance:number,stars:number) {
  const state=createGrandInitialState(100)
  state.realmIndex=Math.ceil(floor/50)
  state.minorSubStage=minor
  state.unlockedMeridians=MERIDIAN_NODES.map(n=>n.id)
  state.equippedBySlot.weapon=wood
  state.ownedRelics=[wood]
  state.equippedRelics=[wood]
  delete state.relicLifetime
  const bag=state.relicLifetime=readLifetime(state)
  const main=bag.items.find(o=>o.id===bag.slots.weapon)!
  main.enhance=enhance
  main.stars=state.relicStars[wood]=stars
  return state
}
it('120 Hz，同列同装，换阵能翻盘，六组均有败场',()=>{
  const results=LIVE.kits.map(kit=>{
    const row=columns.map(([floor,minor,enhance,stars],i)=>{
      const {weaponFormId:form,stance}=kit.signature
      const state=wooden(floor,minor,enhance,stars)
      // Only the matrix uses the two-slot reflection. Unlock it via history,
      // then use the live activation path; no extra personal skill levels.
      state.everDaoTiers.talent_sovereign=7
      state.everDaoTiers.sect_court=1
      Object.assign(state,toggleStarReflection(state,'sect'))
      let sg=readStarGuardians(state)
      for(const id of kit.guardianIds)sg=grantGuardianCopy(sg,id).sg
      state.starGuardians={...sg,activeSquad:[...kit.guardianIds]}
      const setup=makeHordeSetup(state,{form,stance,auto:true,ecology:true},floor,undefined,undefined,false,73)
      expect(setup.starSquad!.members.map(g=>g.id)).toEqual(kit.guardianIds)
      expect(setup.starSquad!.members.every(g=>g.guLevel===0)).toBe(true)
      const s=createArena(setup)
      expect(s.exam!.questionId).toBe('Q'+(i+1))
      stepArena(s,7300)
      expect(s.status).not.toBe('running')
      return s.status+':'+s.tick
    })
    console.info(kit.kitId,row.join(' '))
    return row.map(x=>x.startsWith('win:'))
  })
  expect(results.every(row=>row.includes(false)&&row.includes(true))).toBe(true)
  expect(columns.every((_,i)=>results.some(row=>row[i]))).toBe(true)
  expect(columns.filter((_,i)=>results.some(row=>!row[i])).length).toBeGreaterThanOrEqual(2)
},30000)

it.each(['blade','star'] as const)('F95 双禁均成立，空队木剑 %s 两次真露相且通关',form=>{
  const state=wooden(95,3,40,2)
  const trial=runPracticeEncounter(state,{guardians:[],form,stance:'A',auto:true},95,{seed:73})
  const marks=trial.observations.filter(o=>o.type==='exam.phase.exposed'&&o.before!>o.after!)
  console.info('F95',form,trial.summary.reason,trial.summary.ticks,marks.map(x=>x.tick))
  expect(trial.guardians).toEqual([])
  expect(trial.summary.won).toBe(true)
  expect(new Set(marks.map(m=>m.phaseID)).size).toBeGreaterThanOrEqual(2)
  expect(trial.observations.filter(o=>o.type==='ticket'&&o.accepted&&o.family==='anchor')).toHaveLength(1)
})
