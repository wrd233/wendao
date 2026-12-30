import {expect,it,describe} from 'vitest'
import {createInitialState,serializeSave,parseSave} from '../../saveEngine'
import {equipRelicSlot} from '../../gearSetEngine'
import {previewLoadout} from '../../loadoutPreview'
import {readGrowthBattle} from '../growth/battle'
import {validEpochInheritance} from '../../ascensionEngine'
import {collectRelics} from '../../equipmentCollection'
import {startTribulation} from '../../tribulationEngine'
import {projectLifetime,readLifetime} from './core'
import {readOriginalJourney24} from './journey'
import {applyLifetime} from './actions'
import {finishRite23} from './rites'
import {rememberOriginal24,JOURNAL_LIMIT24} from './journal'
import {apply,first,freshTwinState,now,wood} from './testKit'
import type {GameState} from '../../../types/game'
const silk='relic_silk_sword',plan={form:'sword',stance:'A',auto:true} as const
const fresh=()=>createInitialState(now)
const state=(s:GameState,p:Partial<GameState>|null)=>{expect(p).toBeTruthy();return {...s,...p}}
const reload=(s:GameState)=>parseSave(serializeSave(s,now),now)!
describe('original seat, proof of participation and optional rights',()=>{
 it('the species presenter never silently selects a twin; named selection, dismount, rewear and reloading agree immediately',()=>{
  let s=freshTwinState();const [a,b]=s.relicLifetime!.items
  expect(previewLoadout(s,{kind:'owned',id:wood},{floor:1,plan})).toMatchObject({status:'blocked',reason:'equipment-limit',originalCause:'ambiguous-original'})
  s=apply(s,{kind:'equip',id:b.id})
  expect(readGrowthBattle(s).carriers.map(x=>x.id)).toEqual([b.id]);expect(s.relicStars[wood]).toBe(b.stars)
  const gone=state(s,equipRelicSlot(s,'weapon',null))
  expect(gone.equippedBySlot.weapon).toBeNull();expect(gone.relicLifetime!.slots.weapon).toBeUndefined()
  expect(readGrowthBattle(gone).carriers).toEqual([])
  expect(equipRelicSlot(gone,'weapon',wood)).toBeNull()
  s=apply(gone,{kind:'equip',id:a.id})
  expect(readGrowthBattle(s)).toEqual(readGrowthBattle(reload(s)))
  expect(readGrowthBattle(s).carriers.map(x=>x.id)).toEqual([a.id])
 })
 it('displacing a namesake cannot transfer its guard, warmth or oath to a sibling',()=>{
  let s=freshTwinState();const b=readLifetime(s);const [o,other]=b.items
  o.guardedNine=true;o.bonded=true;o.used=1;b.contract=o.id
  s=state(s,projectLifetime(s,b));expect(s.swordTrials.nineThunderRelics).toContain(wood)
  s=apply(s,{kind:'equip',id:other.id})
  expect(s.swordTrials.nineThunderRelics).not.toContain(wood);expect(s.natalWeaponId).toBeNull()
  s=state(s,collectRelics(s,[silk],{source:'tower',sourceId:'4',eventKey:'controlled'}))
  s=state(s,equipRelicSlot(s,'weapon',silk))
  expect(s.natalWeaponId).toBe(wood);expect(s.relicLifetime!.contract).toBe(o.id)
  expect(readGrowthBattle(s).carriers.map(x=>x.species)).toEqual([silk])
  expect(s.relicLifetime!.items.find(x=>x.id===other.id)!.guardedNine).toBeUndefined()
  expect(reload(s).relicLifetime!.slots).toEqual(s.relicLifetime!.slots)
 })
 it('a stored, loaned, deliberately reshaped or unseated original cannot earn a witness from a label',()=>{
  let s=freshTwinState();s=apply(s,{kind:'reshape',id:first});expect(readGrowthBattle(s).carriers.map(x=>x.id)).not.toContain(first)
  expect(applyLifetime(s,{kind:'equip',id:first})).toMatchObject({ok:false,reason:'different-form'})
  const lone=fresh(),book=readLifetime(lone);book.items[0].form='crucible'
  const g=state(lone,projectLifetime(lone,book));expect(equipRelicSlot(g,'weapon',wood)).toBeNull()
  expect(previewLoadout(g,{kind:'owned',id:wood},{floor:1,plan})).toMatchObject({status:'blocked',originalCause:'unwearable-original'})
 })
 it('gives nine real choices, never sells a tenth and never counts failed/dismounted/incomplete trials',()=>{
  let s=fresh()
  const play=(g:GameState,pass:boolean,remove:boolean)=>{
   const a={...g,tribulation:startTribulation(g)},w=a.tribulation.companion23!
   const frame=remove?state(a,equipRelicSlot(a,'weapon',null)):a
   let end=state(frame,finishRite23(frame,w,pass))
   expect(finishRite23(end,w,pass)).toEqual({})
   if(remove)end=state(end,equipRelicSlot(end,'weapon',wood))
   return {...end,tribulation:null}
  }
  s=play(s,false,false);s=play(s,true,true);expect(readOriginalJourney24(s,first)?.rights.issued).toBe(0)
  for(let k=1;k<=12;k++)s=play(s,true,false)
  const v=readOriginalJourney24(s,first)!
  expect(v.rights).toMatchObject({issued:9,open:9,remaining:0});expect(v.encounterFacts).toMatchObject({count:12,byKind:{breakthrough:12}})
  expect(applyLifetime(s,{kind:'take',id:first,rite:v.encounterFacts.last!})).toEqual({ok:false,reason:'no-witness'})
  expect(v.rites).toEqual(readOriginalJourney24(reload(s),first)?.rites)
  // Existing format below/over cap is not normalized into new invoices. Every old choice stays usable.
  const old=readLifetime(s),o=old.items[0],last=o.scars.at(-1)!;delete o.afterNinth
  for(let k=0;k<2;k++){const next=++old.rites;o.scars.push({...last,id:last.id.split('/').slice(0,-1).join('/')+'/'+next,choice:k?'later':'taken'})}
  s=reload(state({...s,spiritStones:100,relicEssence:20},projectLifetime(s,old)))
  s=apply(s,{kind:'take',id:first,rite:o.scars.at(-1)!.id});s=play(s,true,false)
  expect(readOriginalJourney24(s,first)!.rights).toMatchObject({issued:11,taken:2,legacyExcess:2})
 })
 it('disjoint twins must prove their own epoch qualification; alias and phantom cannot borrow the oath, promoted grade or engraving',()=>{
  let s=freshTwinState();const b=readLifetime(s),[rare,blank]=b.items
  Object.assign(rare,{used:1,bonded:true,quality:1,inscription:{id:'storm_etch',tierId:'silver'}});b.contract=rare.id;b.slots.weapon=rare.id
  s=state(s,projectLifetime(s,b));const choice={kind:'relic' as const,id:wood}
  expect(validEpochInheritance(s,choice,rare.id)).toEqual(choice);expect(validEpochInheritance(s,choice)).toBeNull()
  expect(validEpochInheritance(s,choice,blank.id)).toBeNull()
  const echo=readLifetime(s);echo.items[0].phase='projection';expect(validEpochInheritance(state(s,projectLifetime(s,echo)),choice,rare.id)).toBeNull()
  for(const field of ['quality','used','inscription','bonded'] as const){
   const deprived=readLifetime(s);if(field==='used')deprived.items[0].used=0;else delete deprived.items[0][field]
   expect(validEpochInheritance(state(s,projectLifetime(s,deprived)),choice,rare.id)).toBeNull()
  }
 })
 it('keeps proven personal lethality separate from generic party victory',()=>{
  const s=fresh(),b=readLifetime(s),o=b.items[0];o.used=2
  rememberOriginal24(o,s,'win','tower:5')
  expect(readOriginalJourney24(state(s,projectLifetime(s,b)),first)?.firstKill).toBeNull()
  rememberOriginal24(o,s,'kill','tower:9:122:3')
  for(let i=0;i<40;i++)rememberOriginal24(o,s,'forge','evidence:'+i)
  const j=readOriginalJourney24(reload(state(s,projectLifetime(s,b))),first)!
  expect(j.events).toHaveLength(JOURNAL_LIMIT24);expect(j.firstKill).toEqual({life:1,epoch:0,floor:9,tick:122,target:3})
 })
})
