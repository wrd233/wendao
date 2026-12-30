import {computeDerivedStats} from '../../modifierEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena,stepArena} from '../../towerInk'
import {REALMS} from '../../../data/realms'
import {subStageCost} from '../../../data/heartDemon'
import {MERIDIAN_NODES} from '../../../data/meridians'
import {describe,it,expect} from 'vitest'
import {createInitialState,serializeSave,parseSave} from '../../saveEngine'
import type {GameState} from '../../../types/game'
import {seededRandom} from '../../../utils/random'
import {applyGrowth,type GrowthCommand} from './index'
import {chooseRelicReforge} from '../../gearDepthEngine'
import {traditionalEconomy24} from './economy'
import {weaponDamageRatio} from './battle'
import {qualityWays24,trainingPrice24,enhanceMultiplierFor,enhanceCumulativeCost,nextEnhanceMilestone} from './training'
import {newOriginal,projectLifetime,readLifetime} from '../lifetime/core'
import {applyLifetime} from '../lifetime/actions'
const wood='relic_wooden_sword',old='old:'+wood
function world(){
 const a={...createInitialState(1717,seededRandom(17)),realmIndex:6,herbs:{green_spirit_grass:4},daoTiers:{gear_soul:4 as const},spirit:4000,spiritStones:100000,relicEssence:1000}
 const b=readLifetime(a);b.items[0].used=1
 return {...a,...projectLifetime(a,b)} as GameState
}
function paid(s:GameState,c:GrowthCommand){
 const r=applyGrowth(s,c)
 if(!r.ok)throw Error(r.reason)
 return {receipt:r.receipt,s:{...s,...r.patch}}
}
const take=(s:GameState,c:GrowthCommand)=>paid(s,c).s
const subject=(s:GameState,id=old)=>readLifetime(s).items.find(o=>o.id===id)!
function equip(s:GameState,id:string){
 const p=applyLifetime(s,{kind:'equip',id});if(!p.ok)throw Error(p.reason);return {...s,...p.patch}
}
describe('传统成长与具名物权的价格、分支和晚期调校',()=>{
 it('四条成器依据任选；不是四倍乘算，没使用过仍不可晋品',()=>{
  expect(qualityWays24({stars:3,enhance:2,spirit:0})).toEqual(['mixed'])
  expect(qualityWays24({stars:4,spirit:0})).toEqual(['stars'])
  expect(qualityWays24({stars:1,enhance:4,spirit:0})).toEqual(['enhancement'])
  expect(qualityWays24({stars:1,spirit:224})).toEqual([])
  expect(qualityWays24({stars:1,spirit:225})).toEqual(['warmth'])
  for(const path of ['star','enhance','warm'] as const){
   let s=world();const start=structuredClone(s)
   if(path==='warm')s={...s,relicSpiritExp:{[wood]:225}};else for(let i=0;i<(path==='star'?3:4);i++)s=take(s,{kind:path,objectId:old})
   const q=paid(s,{kind:'quality',objectId:old})
   expect(q.receipt.cost).toEqual({stones:320,essence:16,herbs:{}});expect(subject(q.s).quality).toBe(1)
   const b=readLifetime(s);b.items[0].used=0;const untested={...s,...projectLifetime(s,b)}
   expect(applyGrowth(untested,{kind:'quality',objectId:old})).toEqual({ok:false,reason:'grade-not-ready'})
   expect(subject(start).quality).toBeUndefined()
  }
 })
 it('洗练按目的原物；穷尽保底没有暴露，锁定兄弟与抵扣均不借；消耗仍以原生报价为准',()=>{
  let s=world();const made=paid(s,{kind:'smith',method:'plain',keep:'all',species:wood})
  const id=made.receipt.target!;s=made.s
  const oldBook=readLifetime(s),o=oldBook.items[0]
  oldBook.contract=old;o.bonded=true;o.forge=1;o.affixes=[{id:'wind',grade:2},{id:'fury',grade:1}];o.lockedAffix=0
  s={...s,...projectLifetime(s,oldBook)}
  expect(applyGrowth(s,{kind:'lock-affix',objectId:id,index:0})).toEqual({ok:false,reason:'affix-lock-unavailable'})
  expect(applyGrowth(s,{kind:'lock-affix',objectId:old,index:0})).toEqual({ok:false,reason:'unchanged'})
  s=take(s,{kind:'lock-affix',objectId:old,index:null});expect(subject(s).lockedAffix).toBeUndefined()
  s=take(s,{kind:'lock-affix',objectId:old,index:0});expect(subject(s).lockedAffix).toBe(0)
  expect(traditionalEconomy24(s,id)?.prices.wash.stones).toBeLessThan(traditionalEconomy24(s,old)!.prices.wash.stones)
  const req={kind:'wash',objectId:id,boosted:false} as const
  const pre=structuredClone(s),a=paid(s,req);expect(s).toEqual(pre)
  expect(a.s.pendingRelicRoll?.original23).toBe(id);expect(a.s.pendingRelicRoll?.lockIndex).toBeUndefined()
  expect(a.receipt.cost.spirit).toBe(traditionalEconomy24(s,id)!.prices.wash.spirit)
  expect(a.s.spiritStones).toBe(s.spiritStones-a.receipt.cost.stones)
  expect(a.s.spirit).toBe(s.spirit-a.receipt.cost.spirit!);expect(a.receipt).not.toHaveProperty('affixes')
  const reload=parseSave(serializeSave(a.s,1717),1717)!;expect(reload).toBeTruthy()
  expect(applyGrowth(reload,req)).toEqual({ok:false,reason:'unsettled-reforge'})
  const done={...reload,...chooseRelicReforge(reload,true)};expect(subject(done).affixes).toEqual(o.affixes)
  expect(subject(done,id).affixes).toEqual(a.s.pendingRelicRoll?.affixes);expect(chooseRelicReforge(done,true)).toBeNull()
  const low={...s,realmIndex:0,daoTiers:{}};expect(applyGrowth(low,req)).toEqual({ok:false,reason:'realm'})
  expect(applyGrowth({...s,spiritStones:0},req)).toEqual({ok:false,reason:'wash-unavailable'})
  expect(applyGrowth(s,{...req,boosted:true})).toEqual({ok:false,reason:'wash-unavailable'})
 })
 it('洗练炉签随付费序号而非重命名、换页或读档改变，不偷偷改定向连败',()=>{
  let a=world(),b=readLifetime(a);b.smith={seed:17,n:5,species:wood,target:'twin',misses:5};a={...a,...projectLifetime(a,b)}
  const req={kind:'wash',objectId:old,boosted:false} as const
  const v=take(a,req),renamed=applyLifetime(a,{kind:'rename',id:old,name:'青初'})
  expect(renamed.ok).toBe(true);if(!renamed.ok)return
  expect(take({...a,...renamed.patch},req).pendingRelicRoll).toEqual(v.pendingRelicRoll)
  expect(take(parseSave(serializeSave(a,1717),1717)!,req).pendingRelicRoll).toEqual(v.pendingRelicRoll)
  expect(readLifetime(v).smith).toEqual({seed:17,n:6,species:wood,target:'twin',misses:5})
 })
 it('器灵唯一：重复操作不改档，双生同名换下后有独立账；须主动解离才可交给另一柄',()=>{
  const cast=paid(world(),{kind:'smith',method:'plain',keep:'all',species:wood}),copy=cast.receipt.target!
  const a=take(cast.s,{kind:'attune',objectId:old,spirit:'blood'})
  expect(a.tamedSwordSpirits).toContain('blood');expect(subject(a).swordSpirit).toBe('blood')
  expect(applyGrowth(a,{kind:'attune',objectId:old,spirit:'blood'})).toEqual({ok:false,reason:'unchanged'})
  const swapped=equip(a,copy);expect(swapped.boundSwordSpirits[wood]).toBeUndefined()
  expect(applyGrowth(swapped,{kind:'attune',objectId:copy,spirit:'blood'})).toEqual({ok:false,reason:'spirit-occupied'})
  const r=take(swapped,{kind:'attune',objectId:old,spirit:null});const c=take(r,{kind:'attune',objectId:copy,spirit:'blood'})
  expect(subject(c).swordSpirit).toBeUndefined();expect(subject(c,copy).swordSpirit).toBe('blood')
  const again=parseSave(serializeSave(c,1717),1717)!;expect(equip(again,old).boundSwordSpirits[wood]).toBeUndefined()
 })
 it('只读账没有写权、不披露随机，不把神识门槛当收费或把弱器的剩余蜕变档算给名器',()=>{
  const s=world(),b=readLifetime(s),rare=newOriginal(b,'relic_roaring_sword','test')
  b.items.push(rare);b.seq++;const p={...s,...projectLifetime(s,b)},before=structuredClone(p)
  const a=traditionalEconomy24(p,old)!,r=traditionalEconomy24(p,rare.id)!
  expect(a.prices.quality).toHaveLength(3);expect(r.prices.quality).toHaveLength(1)
  expect(a.prices.refine.at(-1)).toEqual({level:10,stones:45,essence:24})
  expect(a.prices.inscriptions[0]).toMatchObject({realm:6,stones:6800,minSpirit:620,guardCost:28})
  expect(traditionalEconomy24(p,wood)).toBeNull();expect(traditionalEconomy24(p,'missing')).toBeNull();expect(p).toEqual(before)
  expect(trainingPrice24('star',5)).toEqual({stones:60,essence:15})
 })
})

it('180 灵石淬锋至五级，炼气与筑基塔伤、炼气三至五层整层有效秒伤均提升至少七成',()=>{
 expect(enhanceCumulativeCost(5)).toBe(180)
 expect(nextEnhanceMilestone(0,20)).toBe(5)
 expect(enhanceMultiplierFor(5)).toBe(2)
 expect(enhanceMultiplierFor(10)).toBe(3)
 for(const realmIndex of [1,2]){
  const nodes=['dantian','qi_1','sword_1']
  const base={...createInitialState(1717,seededRandom(17)),realmIndex,spiritStones:180,unlockedMeridians:nodes}
  const start={...base,...projectLifetime(base,readLifetime(base))}
  let end:GameState=start
  for(let n=0;n<5;n++)end=take(end,{kind:'enhance',objectId:old})
  expect(end.spiritStones).toBe(0)
  expect(computeDerivedStats(start).swordDamage*weaponDamageRatio(start,old,5)).toBeCloseTo(computeDerivedStats(end).swordDamage)
  for(const floor of [3,4,5]){
   const fight=(s:GameState)=>{
    const setup=makeHordeSetup(s,{form:'sword',stance:'A',auto:true},floor)
    const arena=stepArena(createArena(setup),3000)
    expect(arena.status).toBe('win')
    const actual=arena.log.filter(hit=>hit.source===0).reduce((sum,hit)=>sum+hit.actual,0)
    return {dps:actual*100/arena.tick,attack:setup.player.attack}
   }
   const before=fight(start),after=fight(end)
   expect(before.dps).toBeGreaterThan(0)
   expect(after.attack).toBeGreaterThanOrEqual(before.attack*1.7)
   if(realmIndex===1)expect(after.dps).toBeGreaterThanOrEqual(before.dps*1.7)
  }
 }
})

it('从新档按实测速率冲穴和破小境',()=>{
 const s=createInitialState(1717,seededRandom(17))
 let seconds=0
 const rate=()=>computeDerivedStats(s).qiPerSec
 function spend(cost:number){
  seconds+=Math.max(0,cost-s.qi)/rate()
  s.qi=Math.max(0,s.qi-cost)
 }
 const initial=rate()
 for(const id of ['qi_1','sword_1','spirit_1','qi_2','spirit_2','sword_2','small_cycle']){
  if(id==='qi_2'){spend(REALMS[0].breakthroughReq.qi);s.realmIndex=1}
  spend(MERIDIAN_NODES.find(n=>n.id===id)!.qiCost)
  s.unlockedMeridians.push(id)
  if(id==='qi_1')expect(rate()).toBeGreaterThan(initial*2)
  if(id==='sword_1')expect(computeDerivedStats(s).swordCount).toBe(2)
 }
 for(const stage of [1,2] as const){
  const before=computeDerivedStats(s)
  spend(subStageCost(s))
  s.realmSubStage=stage
  expect(rate()).toBeGreaterThan(before.qiPerSec*1.15)
  expect(computeDerivedStats(s).swordDamage).toBeGreaterThan(before.swordDamage*1.14)
 }
 spend(REALMS[1].breakthroughReq.qi)
 expect(seconds).toBeGreaterThanOrEqual(600)
 expect(seconds).toBeLessThanOrEqual(900)
})
