import { describe, expect, it } from 'vitest'
import { createInitialState } from '../../saveEngine'
import { readLifetime } from './core'
import { readOriginalJourney24 } from './journey'
import { noteMemory26 } from './memory26'

const day=1798471800000
function archive() {
  const state=createInitialState(day,()=>.35)
  state.relicLifetime=readLifetime(state)
  const original=state.relicLifetime.items[0]
  original.study26={lessons:[{key:'mirror-turn',originId:'r58',originSpecies:'relic_water_mirror',
    originSource:'tower:31:attempt',recipientId:original.id,life:1,epoch:0}]}
  return {state,original}
}

describe('V8-26B witnessed recollections are not bonuses',()=>{
 it('requires a lethal contact actually linked to this paid art and does not infer one from a victory',()=>{
  const {state,original}=archive(),id=original.id
  expect(readOriginalJourney24(state,id)?.firstRescue).toBeNull()
  const rescue={floor:75,tick:1501,enemy:1,hp:69.367,shield:0,incoming:73.6962,wouldDebit:69.367,
    kind:'hazard' as const,originId:'r58'}
  noteMemory26(original,state,'rescue',rescue)
  noteMemory26(original,state,'rescue',{...rescue,tick:1502})
  const untouched=JSON.stringify(state)
  expect(readOriginalJourney24(state,id)?.firstRescue).toMatchObject({life:1,epoch:0,tick:1501,originId:'r58'})
  expect(JSON.stringify(state)).toBe(untouched)
  for(const tamper of [{originId:'r59'},{incoming:60},{wouldDebit:1}]){
   const fake=structuredClone(state)
   Object.assign(fake.relicLifetime!.items[0].memory26!.rescue!,tamper)
   expect(readOriginalJourney24(fake,id)?.firstRescue).toBeNull()
  }
 })
 it('does not imply a remembered lightning decision still grants an installed source',()=>{
  const {state,original}=archive(),id=original.id,rite='1/0/breakthrough/4/1'
  original.scars=[{id:rite,kind:'breakthrough',target:'4',life:1,choice:'taken'}]
  noteMemory26(original,state,'lightning',{rite})
  original.scars[0].choice='open'
  const fact=readOriginalJourney24(state,id)!
  expect(fact.firstVoluntaryRefinement).toEqual({life:1,epoch:0,rite,choiceNow:'open'})
  expect(fact.rights).toMatchObject({issued:1,taken:0,installed:0})
 })
})
