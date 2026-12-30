import {describe,expect,it} from 'vitest'
import type {GameState} from '../../../types/game'
import {RELICS,RELIC_MAP} from '../../../data/relicsAndTechniques'
import {createInitialState,parseSave,serializeSave} from '../../saveEngine'
import {resolveGearMechanisms,relicKey,towerTrainingState} from '../../towerInk/attunement'
import {makeHordeSetup} from '../../towerFusion'
import {createArena,stepArena} from '../../towerInk'
import {body23,newOriginal,projectLifetime,readLifetime} from '../lifetime/core'
import {applyGrowth,type GrowthCommand} from './index'
const wood='relic_wooden_sword',old='old:'+wood
const init=():GameState=>({...createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,spiritStones:1000,relicEssence:100})
const action=(s:GameState,c:GrowthCommand)=>{const v=applyGrowth(s,c);if(!v.ok)throw Error(v.reason);return {...s,...v.patch}}
const save=(s:GameState)=>parseSave(serializeSave(s,1024),1024)!
const want={kind:'train-to',axis:'star',to:3,goal:'mechanism',credits:'use-held',objectId:old} as const
const withCredits=()=>{const s=init(),b=readLifetime(s);b.legacyStars={[wood]:1};return {...s,...projectLifetime(s,b)}}
describe('具名门槛、同型借训、失活解离',()=>{
 it('一次跨两级只划一次未归属旧额，剩余走原价；不够全款与整套已遮盖均不写前缀',()=>{
  const s=withCredits(),snap=JSON.stringify(s),q=applyGrowth(s,want);expect(q.ok).toBe(true);if(!q.ok)return
  expect(q.receipt).toMatchObject({target:old,cost:{stones:36,essence:9},steps26:[{method:'allocate-star',level:2},{method:'star',level:3}],channel26:{before:0,after:1}})
  const next={...s,...q.patch},single=action(action(s,{kind:'allocate-star',objectId:old}),{kind:'star',objectId:old})
  expect(save(next)).toEqual(save(single));expect(next.spiritStones).toBe(s.spiritStones-36)
  expect(applyGrowth({...s,spiritStones:35},want)).toEqual({ok:false,reason:'materials'})
  const b=readLifetime(s),donor=newOriginal(b,'relic_silk_sword','test');donor.stars=5;b.items.push(donor);b.seq++
  const overlapped={...s,...projectLifetime(s,b)};expect(applyGrowth(overlapped,want)).toEqual({ok:false,reason:'channel-unchanged'})
  expect(applyGrowth(overlapped,{...want,goal:'own'}).ok).toBe(true)
  expect(applyGrowth(s,{...want,objectId:wood}).ok).toBe(false);expect(JSON.stringify(s)).toBe(snap)
  const full=applyGrowth(s,{...want,credits:'preserve'});expect(full.ok&&full.receipt.cost).toMatchObject({stones:60,essence:15})
 })
 it('衣甲的首件实付反馈是受到敌攻后还击；单买 +2 不冒充还击，不削弱 +3；非甲非剑没有这条渠道',()=>{
  const ss=init(),b=readLifetime(ss),plate=RELICS.find(r=>r.slot==='armor'&&!r.legendaryEffect)!,a=newOriginal(b,plate.id,'case')
  b.seq++;b.items.push(a);b.slots.armor=a.id
  const odd=RELICS.find(r=>r.slot==='ornament')!,j=newOriginal(b,odd.id,'case');b.seq++;b.items.push(j);b.slots.ornament=j.id
  const s={...ss,...projectLifetime(ss,b)},buy={...want,axis:'enhance' as const,objectId:a.id,goal:'temper' as const}
  expect(applyGrowth(s,{...buy,to:2})).toEqual({ok:false,reason:'channel-unchanged'})
  expect(applyGrowth(s,{...buy,objectId:j.id})).toEqual({ok:false,reason:'not-an-active-channel'})
  const v=applyGrowth(s,buy);expect(v.ok&&v.receipt).toMatchObject({cost:{stones:72,essence:0},channel26:{before:0,after:.08}})
  if(!v.ok)return
  const before=makeHordeSetup(s,{form:'sword',stance:'A',auto:false},55),after=makeHordeSetup({...s,...v.patch},{form:'sword',stance:'A',auto:false},55)
  expect(stepArena(createArena(before),2400).log.some(r=>r.kind==='反震')).toBe(false)
  expect(stepArena(createArena(after),2400).log.some(r=>r.kind==='反震'&&r.actual>0)).toBe(true)
 })
 it('同款备用甲的三项已购训练可以借用而不串账，个人还击、天赋、雷权和契约从不出借',()=>{
  const ss=init(),b=readLifetime(ss),plate=RELICS.find(r=>r.slot==='armor'&&!r.legendaryEffect)!,w=newOriginal(b,plate.id,'test')
  b.seq++;b.items.push(w);b.slots.armor=w.id;const twin=newOriginal(b,plate.id,'test');b.seq++;b.items.push(twin)
  Object.assign(twin,{stars:5,refine:10,spirit:900,enhance:5});const s={...ss,...projectLifetime(ss,b)},raw=JSON.stringify(s),lenders:string[]=[]
  const x=towerTrainingState(s,(_r,_d,_a,_b,_c,id)=>{if(id)lenders.push(id)})
  expect(lenders).toContain(twin.id);expect(x.relicStars[plate.id]).toBe(5);expect(x.relicRefineLevels[plate.id]).toBe(10)
  expect(resolveGearMechanisms(s)[relicKey(plate.id)!]).toBe(2)
  expect(makeHordeSetup(s,{form:'sword',stance:'A',auto:true},55).gear?.retaliation).toBe(0)
  expect(readLifetime(s).items.find(i=>i.id===w.id)).toMatchObject({stars:1,refine:0,spirit:0,scars:[]})
  expect(JSON.stringify(s)).toBe(raw)
  for(const bad of [{holder:'pupil:1'},{owner:'pupil:1'},{phase:'projection'},{form:wood}]){
   const badBook=readLifetime(s);Object.assign(badBook.items.find(o=>o.id===twin.id)!,bad)
   const state={...s,...projectLifetime(s,badBook)},v=towerTrainingState(state);
   expect(v.relicStars[plate.id]??1).toBe(1)
  }
  expect(RELIC_MAP[plate.id].slot).toBe('armor')
 })
 it('低阶回凡或重新配装不能困住已驯器灵；解离最近的真身，不给低阶新契、不返材料',()=>{
  const s=init(),high={...s,daoTiers:{...s.daoTiers,gear_soul:3}},bound=action(high,{kind:'attune',objectId:old,spirit:'blood'})
  const low={...bound,daoTiers:{}},v=applyGrowth(low,{kind:'attune',objectId:old,spirit:null})
  expect(v.ok&&v.receipt.cost).toMatchObject({stones:0,essence:0});if(!v.ok)return
  const free=save({...low,...v.patch});expect(free.tamedSwordSpirits).toContain('blood');expect(readLifetime(free).items.find(o=>o.id===old)?.swordSpirit).toBeUndefined()
  expect(applyGrowth(free,{kind:'attune',objectId:old,spirit:'blood'}).ok).toBe(false)
  expect(applyGrowth(free,{kind:'attune',objectId:old,spirit:null})).toMatchObject({ok:false,reason:'unchanged'})
  const book=readLifetime(low),o=book.items.find(i=>i.id===old)!;o.holder='pupil:1';expect(!body23(o)).toBe(true)
  expect(applyGrowth({...low,...projectLifetime(low,book)},{kind:'attune',objectId:old,spirit:null}).ok).toBe(false)
 })
})

import { enhancementJump } from './index'
import { hashFurnace } from './smith'
import { trainingPrice24 } from './training'

describe('剑鸣大成',()=>{
 function setup(enhance:number,stars:number,crit:0|1|2,realmIndex=10) {
  const s:GameState={...init(),grandTowerScale:600,realmIndex,spiritStones:1e8}
  const book=readLifetime(s)
  Object.assign(book.items.find(x=>x.id===old)!,{enhance,stars})
  let seed=0
  while(enhancementJump(hashFurnace(seed,1,'enhance:'+old)/2**32)!==crit)seed++
  book.smith={seed,n:0}
  return {...s,...projectLifetime(s,book)}
 }
 it('炼虚五星在 180 截断',()=>{
  const c={kind:'enhance',objectId:old} as const
  const r=applyGrowth(setup(179,5,2,8),c)
  if(!r.ok)throw Error(r.reason)
  expect(r.receipt.after).toBe(180)
  expect(applyGrowth(setup(180,5,0,8),c)).toEqual({ok:false,reason:'enhance-cap'})
 })
 it('抽样边界、星限硬截断和 V21 单次履历',()=>{
  expect([0,.01499,.015,.09999,.1,.999].map(enhancementJump)).toEqual([2,2,1,1,0,0])
  for(const stars of [1,2,3,4,5])for(const left of [1,2,3]){
   const cap=stars===5?200:stars*20
   const s=setup(cap-left,stars,2)
   const c={kind:'enhance',objectId:old} as const
   const r=applyGrowth(s,c)
   if(!r.ok)throw Error(r.reason)
   expect(r.receipt).toMatchObject({before:cap-left,after:cap,critJump:left-1,cost:{stones:trainingPrice24('enhance',cap-left+1).stones}})
   const loaded=save({...s,...r.patch})
   expect(loaded.relicLifetime!.smith!.n).toBe(1)
   expect(applyGrowth(loaded,c)).toEqual({ok:false,reason:'enhance-cap'})
   expect(loaded.relicLifetime!.items.find(x=>x.id===old)!.stars).toBe(stars)
  }
 })
 it('目标少一级也立停，只按实际付费序号推进，整笔不足不扣',()=>{
  const s=setup(0,1,2)
  const train={...want,axis:'enhance',goal:'own',to:2} as const
  const result=applyGrowth({...s,spiritStones:12},train)
  expect(result.ok&&result.receipt).toMatchObject({after:2,critJump:1,cost:{stones:12},steps26:[{level:2,critJump:1}]})
  const snap=JSON.stringify(s)
  expect(applyGrowth({...s,spiritStones:12},{...train,to:4})).toEqual({ok:false,reason:'materials'})
  expect(JSON.stringify(s)).toBe(snap)
  const bulk=action(s,{...train,to:20})
  let single=s
  while((single.relicLifetime!.items.find(x=>x.id===old)!.enhance??0)<20)
   single=action(single,{kind:'enhance',objectId:old})
  expect(save(bulk)).toEqual(save(single))
  expect(bulk.relicLifetime!.smith!.n).toBeLessThan(20)
  expect(action(s,{kind:'star',objectId:old}).relicLifetime!.smith!.n).toBe(0)
 })
})
