import {describe,expect,it} from 'vitest'
import {createInitialState,serializeSave,parseSave} from '../saveEngine'
import {seededRandom} from '../../utils/random'
import {awardOrigin23,collectWithOrigin} from '../battleRewards/origin23'
import {readLifetime,projectLifetime} from '../natalCraft/lifetime/core'
import {applyStudy26} from '../natalCraft/research/study26'
import {readTreasureChoices27,tryTreasureChoice27,readOriginalProtection27} from './choice'
import {applyLifetime} from '../natalCraft/lifetime/actions'
import type {GameState} from '../../types/game'

const clock=1798471800000, wood='old:relic_wooden_sword', mirror='relic_water_mirror'
function fixture(){
 const s=createInitialState(clock,seededRandom(17)), b=readLifetime(s)
 s.realmIndex=4;s.spiritStones=100;s.relicEssence=10;s.bestTowerWave=31;s.towerPeakWave=31
 const o=b.items.find(x=>x.id===wood)!;o.used=2;o.bonded=true;b.contract=wood
 Object.assign(s, projectLifetime(s,b))
 Object.assign(s,collectWithOrigin(s,[mirror],awardOrigin23(s,'tower','31','frontier')))
 const source=readLifetime(s).items.find(o=>o.species===mirror)!
 return {s,p:{sourceId:source.id,keeperId:wood}}
}
describe('exact original three-way inspection / real engine trial (controlled wallet and access)',()=>{
 it('keeps separate slots separate and quotes only the voluntary first lesson',()=>{
  const {s,p}=fixture(), raw=serializeSave(s,clock),q=readTreasureChoices27(s,p)
  expect(q.keep).toMatchObject({ok:true,keeperWorn:true,sourceWorn:false,price:{stones:0,essence:0},action:null})
  expect(q.equip).toMatchObject({ok:true,sourceWorn:true,keeperWorn:true,displacedOriginals:[],price:{stones:0,essence:0}})
  expect(q.borrow).toMatchObject({ok:true,keeperWorn:true,sourceWorn:false,lessonOrigin:p.sourceId,price:{stones:48,essence:4},actualDebit:null})
  expect(serializeSave(s,clock)).toBe(raw)
  expect(readTreasureChoices27(s,{...p,sourceId:mirror}).equip).toEqual({ok:false,reason:'missing-exact-original'})
 })
 it('shows mixed trial/hypothesis and real affordability separately, and never commits a forecast',()=>{
  const {s,p}=fixture();s.spiritStones=0
  const raw=serializeSave(s,clock)
  expect(readTreasureChoices27(s,p).borrow).toMatchObject({ok:false,reason:'materials'})
  const trial=tryTreasureChoice27(s,p,'borrow',{floor:1,plan:{form:'sword',stance:'A',auto:true}})
  expect(trial).toMatchObject({ok:true,confirmable:false,withheld:'materials',actualDebit:null,authority:'unpaid-tower-rehearsal'})
  expect(serializeSave(s,clock)).toBe(raw)
  expect(readOriginalProtection27(s,p.sourceId)).toMatchObject({ok:true,reclaim:{allowed:false}})
 })
 it('never rewrites a paid lesson to a later namesake; stale original, rite, changed seat and locked floor are not advice',()=>{
  const {s,p}=fixture()
  const learn=applyStudy26(s,{kind:'learn',sourceId:p.sourceId,objectId:p.keeperId,fit:true})
  if(!learn.ok)throw Error(learn.reason)
  const paid={...s,...learn.patch}, b=readLifetime(paid),twin=structuredClone(b.items.find(o=>o.id===p.sourceId)!)
  twin.id='r'+(++b.seq);twin.source='smith:field:2';delete twin.journal;b.items.push(twin)
  const later={...paid,...projectLifetime(paid,b)}
  expect(readTreasureChoices27(later,{...p,sourceId:twin.id}).borrow).toMatchObject({ok:true,lessonOrigin:p.sourceId,action:null,price:{stones:0,essence:0}})
  const away=structuredClone(paid)
  const lender=away.relicLifetime!.items.find(o=>o.id===p.sourceId)!
  lender.holder='pupil:1:qingxuan'
  expect(readTreasureChoices27(away,p).equip).toMatchObject({ok:false,reason:'source-not-held'})
  expect(readTreasureChoices27(away,p).borrow).toMatchObject({ok:true,lessonOrigin:p.sourceId,sourceRetained:false,price:{stones:0,essence:0}})
  const low={...s,realmIndex:2}
  expect(readTreasureChoices27(low,p).equip).toMatchObject({ok:false,reason:'slot-or-trial'})
  const unwear=applyLifetime(paid,{kind:'unwear',id:p.keeperId})
  if(!unwear.ok)throw Error(unwear.reason)
  expect(readTreasureChoices27({...paid,...unwear.patch},p).keep).toMatchObject({ok:false,reason:'keeper-not-worn'})
  expect(readTreasureChoices27({...paid,saveStatus:'failed'},p).equip.ok).toBe(false)
  expect(tryTreasureChoice27(paid,p,'keep',{floor:99,plan:{form:'sword',stance:'A',auto:true}})).toMatchObject({ok:false,reason:'floor-locked'})
  const recovered=parseSave(serializeSave(paid,clock),clock) as GameState
  expect(readTreasureChoices27(recovered,p).borrow).toMatchObject({ok:true,lessonOrigin:p.sourceId,price:{stones:0,essence:0}})
 })
})
