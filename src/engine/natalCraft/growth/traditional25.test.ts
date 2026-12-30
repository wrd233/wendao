import {describe,it,expect} from 'vitest'
import {createInitialState,parseSave,serializeSave} from '../../saveEngine'
import {computeDerivedStats} from '../../modifierEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena,stepArena} from '../../towerInk'
import {RELICS} from '../../../data/relicsAndTechniques'
import {applyLifetime} from '../lifetime/actions'
import {newOriginal,projectLifetime,readLifetime} from '../lifetime/core'
import type {GameState} from '../../../types/game'
import {applyGrowth,type GrowthCommand} from './index'
import {readTraditionalProgress25} from './economy'
const wood='relic_wooden_sword',id='old:'+wood
function fresh():GameState {return {...createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,spiritStones:5000,relicEssence:300,herbs:{green_spirit_grass:80}}}
function apply(s:GameState,cmd:GrowthCommand){const v=applyGrowth(s,cmd);if(!v.ok)throw Error(v.reason);return {s:{...s,...v.patch},receipt:v.receipt}}
const train=(s:GameState,n:number,x=id)=>{while(n--)s=apply(s,{kind:'enhance',objectId:x}).s;return s}
const make=(s:GameState)=>apply(s,{kind:'smith',species:wood,method:'plain',keep:'all'})
const duel=(s:GameState,floor:number)=>stepArena(createArena(makeHordeSetup(s,{form:'sword',stance:'A',auto:true},floor)),600)
describe('个人手艺、门槛成本与实际原物回收',()=>{
 it('两次未到开锋，第三次获得实际首击复响；无战斗不把预演写经历',()=>{
  const s=fresh(),t=train(s,2);expect(computeDerivedStats(t).gear?.openingEcho).toBe(0)
  const base=JSON.stringify(t),p=readTraditionalProgress25(t,id)!;expect(JSON.stringify(t)).toBe(base)
  expect(p.next).toMatchObject({kind:'enhance',from:2,to:3,price:{stones:36,essence:0},effectiveNow:true})
  const third=train(t,1),r=duel(third,45);expect(computeDerivedStats(third).gear?.openingEcho).toBeCloseTo(.08)
  expect(readTraditionalProgress25(third,id)?.personal.value).toBeCloseTo(.08)
  expect(r.log.some(x=>x.kind==='剑影'&&x.actual!>0)).toBe(true);expect(duel(t,45).log.some(x=>x.kind==='剑影')).toBe(false)
  expect(readLifetime(third).items.find(x=>x.id===id)?.used).toBe(0)
  expect(readTraditionalProgress25(s,wood)).toBeNull()
 })
 it('自己的器甲反击；兵器的首击和甲衣触发互不替代；较强传奇只取最高而不叠乘',()=>{
  let s=fresh();const a=RELICS.find(x=>x.slot==='armor'&&!x.legendaryEffect)!,b=readLifetime(s),o=newOriginal(b,a.id,'test')
  b.seq++;b.items.push(o);b.slots.armor=o.id;s={...s,...projectLifetime(s,b)}
  s=train(s,3,o.id);s=train(s,3);const g=computeDerivedStats(s).gear!
  expect(g.retaliation).toBeCloseTo(.08);expect(g.openingEcho).toBeCloseTo(.08)
  const trial=makeHordeSetup(s,{form:'sword',stance:'A',auto:false},55)
  const guarded=stepArena(createArena(trial),2400),ablated=stepArena(createArena({...trial,gear:{...trial.gear!,retaliation:0}}),2400)
  expect(guarded.log.some(x=>x.kind==='反震'&&x.actual>0)).toBe(true)
  expect(ablated.log.some(x=>x.kind==='反震')).toBe(false)
  const old=readLifetime(s);const r=RELICS.find(x=>x.legendaryEffect==='sword_echo'&&x.slot==='armor')!;const bonus=newOriginal(old,r.id,'test')
  old.items.push(bonus);old.seq++;old.slots.armor=bonus.id;s={...s,...projectLifetime(s,old)}
  expect(computeDerivedStats(s).gear!.openingEcho).toBeCloseTo(.45)
 })
 it('培养同型备用件不会给当前佩位串账，未装备的锻材和反事实均不触发；他器借来的分剑不冒作新获得',()=>{
  const m=make(fresh()),x=m.receipt.target!,spare=train(m.s,3,x)
  expect(computeDerivedStats(spare).gear!.openingEcho).toBe(0)
  expect(readTraditionalProgress25(spare,x)).toMatchObject({wearing:false,next:null,personal:{value:.08}})
  const set=applyLifetime(spare,{kind:'equip',id:x});expect(set.ok).toBe(true);if(!set.ok)return
  const live={...spare,...set.patch};expect(computeDerivedStats(live).gear!.openingEcho).toBeCloseTo(.08)
  const b=readLifetime(spare),other=newOriginal(b,'relic_silk_sword','fixture');b.seq++;b.items.push(other);other.stars=5
  const overlapped={...spare,...projectLifetime(spare,b)}
  const next=readTraditionalProgress25(overlapped,id)!;expect(next.mechanism).toMatchObject({intrinsic:0,kit:2})
  expect(next.steps.find(v=>v.kind==='star')?.effectiveNow).toBe(false)
 })
 it('只按具名原物、只收未投资且仍有另一真身的平锻余件。撤、重复和交托无双收',()=>{
  const m=make(fresh()),x=m.receipt.target!,s=m.s,q={kind:'reclaim',objectId:x} as const
  expect(m.receipt.cost).toMatchObject({stones:12,essence:0,herbs:{green_spirit_grass:1}})
  const v=apply(s,q),end=v.s;expect(v.receipt.forfeited?.id).toBe(x);expect(v.receipt.essenceReturned).toBe(2)
  expect(end.spiritStones).toBe(s.spiritStones);expect(end.relicEssence-s.relicEssence).toBe(2);expect(end.herbs).toEqual(s.herbs)
  expect(readLifetime(parseSave(serializeSave(end,1024),1024)!).items.map(i=>i.id)).toEqual([id])
  expect(applyGrowth(end,q).ok).toBe(false);expect(applyGrowth(s,{...q,objectId:wood}).ok).toBe(false)
  for(const change of [{locked:true},{used:1},{enhance:1},{spirit:1},{holder:'pupil:1'},{owner:'pupil:1'},{phase:'projection'},{source:'tower:5:first:1'},{guardedNine:true},{scars:[{}]}]){
   const b=readLifetime(s);Object.assign(b.items.find(o=>o.id===x)!,change)
   const before={...s,...projectLifetime(s,b)};expect(applyGrowth(before,q).ok).toBe(false)
  }
  const last=readLifetime(s);last.items=last.items.filter(o=>o.id===x);last.slots={};const only={...s,...projectLifetime(s,last)}
  expect(applyGrowth(only,q)).toEqual({ok:false,reason:'protected-original'})
 })
})
