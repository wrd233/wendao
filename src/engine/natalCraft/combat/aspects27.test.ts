import {describe,it,expect} from 'vitest'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena} from '../../towerInk'
import {driveRelics} from '../../towerInk/lifetime'
import {impact,receive,sealStrike} from '../../towerInk/exchange'
import {newChannel,stepChannel,type ChannelBuild} from './trajectory'
import {aspectGeometry27} from './aspects27'
import type {Shape} from './shaping'
import type {Species} from './carriers'
import {readAspectRule27,readAspectCombat27} from '../../treasures27/fieldFacts'
import type {ArenaHit} from '../../towerInk/types'

/** Controlled physical boundary tests, not a natural drop/reward source or a player timeline. */
function room(body:Species,aspect:1|2){
 const a=createArena(makeHordeSetup(createInitialState(17,()=>.5),{form:'sword',stance:'A',auto:false},5))
 const shape:Shape={trigger:'outward',payload:'native',aim:'origin',hold:0,tether:false,branches:0}
 aspectGeometry27(shape,body,aspect)
 const b:ChannelBuild={shape,objectId:'actual-receiver',species:body,aspect27:aspect,sources:[],source:'innate'}
 const c=newChannel()
 Object.assign(a.player,{x:0,y:0,lastMove:-99,hp:200,maxHp:200,shield:0})
 Object.assign(a.setup.player,{dodge:0,defense:0})
 a.enemies=[1,2,3].map(i=>({...a.enemies[0],id:i,role:'挡',x:i,y:0,hp:1e7,maxHp:1e7,spawnTick:0,openUntil:0,poise:99,maxPoise:99}))
 a.living=[{spec:b,channel:c}]
 function tick(t:number,fn?:()=>void){
  a.tick=t;const i=a.log.length;fn?.();stepChannel(a,c,b,a.log.slice(i))
 }
 function hit(id=1){impact(a,a.enemies[id-1],'去',1)}
 function incoming(n=15){
  a.hazards.push({shape:'circle',source:1,start:a.tick-5,end:a.tick,from:{x:1,y:0},to:{x:0,y:0},radius:1,white:false,damage:n,sequence:1,name:'control'})
  receive(a,{x:a.player.x,y:a.player.y})
 }
 function settle(from:number,until=100){for(let t=from;t<=until;t++)tick(t)}
 return {a,b,c,tick,settle,hit,incoming,events:(why:string)=>c.log.filter(row=>row.why===why)}
}
describe('seven-body whole-item aspects: actual placement, stored contacts, and finite chamber',()=>{
 it('bamboo either plants its foot or spends a finite returning sweep after a step; hold preserves art',()=>{
  for(const facet of [1,2] as const){
   const staticRoom=room('relic_wooden_sword',facet),stepRoom=room('relic_wooden_sword',facet),reserve=room('relic_wooden_sword',facet)
   reserve.a.hold=true
   for(const z of [staticRoom,stepRoom,reserve]){
    z.tick(50,()=>{if(z===stepRoom)z.a.player.lastMove=50;z.hit()})
    z.settle(51)
   }
   const fires=facet===1?staticRoom:stepRoom,miss=facet===2?staticRoom:stepRoom
   expect(fires.c.log.filter(x=>x.phase==='hit').length).toBeGreaterThan(0)
   expect(fires.events(facet===1?'planted-node':'running-fold')).toHaveLength(1)
   expect(fires.a.player.charge).toBeCloseTo(reserve.a.player.charge-4)
   expect(miss.c.counter).toBe(0);expect(reserve.c.counter).toBe(0)
   if(facet===2)expect(fires.events('recall-to-moving-grip')).toHaveLength(1)
  }
 })
 it('silk needs a different body or a real displacement of the hand, not repeated hits at one point',()=>{
  const change=room('relic_silk_sword',1),move=room('relic_silk_sword',2),same=room('relic_silk_sword',2)
  for(const z of [change,move,same]){
   z.tick(5,()=>z.hit(1))
   z.tick(35,()=>{if(z===move)z.a.player.y=1.2;z.hit(z===change?2:1)})
   z.settle(36)
  }
  expect(change.events('crossed-spool')[0].from).toEqual({x:1,y:0})
  expect(move.events('shifted-spool')[0].from).toEqual({x:0,y:0})
  expect(same.c.counter).toBe(0)
 })
 it('cleaver planted under a visible windup trades HP for poise; dash shoulder has its own narrow window',()=>{
  const brace=room('relic_iron_cleaver',1),drive=room('relic_iron_cleaver',2),neutral=room('relic_iron_cleaver',1)
  for(const z of [brace,drive,neutral]){
   z.tick(51,()=>{
    if(z===brace)z.a.hazards.push({shape:'circle',source:1,start:45,end:95,from:{x:1,y:0},to:{x:0,y:0},radius:1,white:true,damage:50,sequence:1,name:'control'})
    if(z===drive)z.a.player.dashUntil=50
    z.hit(1)
   });z.settle(52)
  }
  expect(brace.events('braced-cast')).toHaveLength(1);expect(brace.c.defused).toBe(1)
  expect(brace.c.log.find(e=>e.phase==='hit')?.pressure25?.poise).toBeGreaterThan(3.5)
  expect(drive.events('driven-shoulder')).toHaveLength(1);expect(drive.c.defused).toBe(0)
  expect(neutral.c.counter).toBe(0)
 })
 it('a gourd mine opens for a different body at the locked site; the other shape needs two primary hits on the same body',()=>{
  const mine=room('relic_venom_gourd',1),ampoule=room('relic_venom_gourd',2)
  for(const z of [mine,ampoule]){
   z.tick(1,()=>{z.hit();z.hit()})
   z.tick(2,()=>{sealStrike(z.a,z.a.enemies[0],'蛊',1)})
   if(z===ampoule){expect(z.c.counter).toBe(0);z.tick(3,()=>z.hit())}
   z.settle(4)
  }
  expect(mine.events('cache-entry')[0].to).toEqual({x:1,y:0})
  const mineHits=mine.c.log.filter(x=>x.phase==='hit')
  expect(mineHits.length).toBeGreaterThan(1)
  expect(new Set(mineHits.map(x=>x.target)).size).toBe(mineHits.length)
  expect(ampoule.c.log.filter(x=>x.phase==='hit').map(x=>x.target)).toEqual([1])
  expect(ampoule.events('cache-repeat')).toHaveLength(1)
 })
 it('a seal fixes a real footprint then retracts the same moving target, or uses a still-open exact cast',()=>{
  const tension=room('relic_earth_seal',1),stay=room('relic_earth_seal',1),gate=room('relic_earth_seal',2)
  for(const z of [tension,stay,gate]){
   z.tick(1,()=>z.hit())
   z.tick(3,()=>{
    if(z===tension)z.a.enemies[0].x=2.2
    if(z===gate)z.a.hazards.push({shape:'circle',source:2,start:3,end:50,from:{x:2,y:0},to:{x:0,y:0},radius:1,white:true,damage:10,sequence:2,name:'control'})
   })
   z.settle(4)
  }
  expect(tension.events('stake-reel')).toHaveLength(1);expect(tension.a.enemies[0].x).toBeCloseTo(1)
  expect(stay.c.counter).toBe(0);expect(gate.c.defused).toBe(1)
  expect(gate.events('stake-cast')[0].target).toBe(2)
 })
 it('robe: real guarded contact immediately repels; real bodily injury is held until another actual strike',()=>{
  const shield=room('relic_jiuxiao_armor',1),bank=room('relic_jiuxiao_armor',2),dry=room('relic_jiuxiao_armor',2)
  for(const z of [shield,bank,dry]){
   z.a.player.shield=z===bank?0:40
   z.tick(1,()=>z.incoming())
   expect(z.c.counter).toBe(z===shield?1:0)
   z.tick(9,()=>z.hit(2));z.settle(10)
  }
  expect(shield.events('cloth-push')).toHaveLength(1)
  expect(bank.events('cloth-relay')[0].target).toBe(2);expect(dry.c.counter).toBe(0)
 })
 it('the first real corpse keeps its thread or footprint; only a different live recipient can pay out',()=>{
  const silk=room('relic_silk_sword',1),seal=room('relic_earth_seal',1)
  silk.a.enemies[0].hp=.01
  silk.tick(1,()=>{silk.hit();silk.hit(2)})
  expect(silk.a.enemies[0].hp).toBe(0);expect(silk.events('crossed-spool')).toHaveLength(1)
  expect(silk.events('crossed-spool')[0]).toMatchObject({target:2,from:{x:1,y:0}})
  seal.a.enemies[0].hp=.01;seal.tick(1,()=>seal.hit())
  seal.tick(2,()=>{seal.a.enemies[1].x+=.7});seal.settle(3)
  expect(seal.events('stake-reel')[0].target).toBe(2)
 })
 it('inspection only attributes the exact fitted original; capped and empty releases spend no gauge',()=>{
  const z=room('relic_wooden_sword',1);z.tick(55,()=>z.hit());z.settle(56)
  const v=readAspectCombat27(z.a,'actual-receiver');expect(v.ok).toBe(true)
  if(v.ok){expect(v.observation).toBe('has-real-health-debit');expect(v.abilityChargeSpent).toBe(4);expect(v.positiveTargets).toEqual([1])}
  expect(readAspectCombat27(z.a,'unworn')).toMatchObject({ok:false,reason:'no-sealed-direct-aspect'})
  expect(readAspectRule27('relic_jiuxiao_armor',42)).toBeNull();expect(readAspectRule27('__proto__',1)).toBeNull()
 })
 it('two worn bodies see the same real step, sharing ONE reserve; a consuming first slot cannot spend it twice',()=>{
  const one=room('relic_wooden_sword',1),cloth=room('relic_jiuxiao_armor',1)
  one.a.living?.push({spec:{...cloth.b,objectId:'second-worn-receiver'},channel:cloth.c})
  Object.assign(one.a.player,{charge:5,charge12:60,shield:100})
  one.a.tick=60;one.hit();one.incoming();driveRelics(one.a,0)
  expect(one.events('planted-node')).toHaveLength(1);expect(cloth.c.counter).toBe(0)
  expect(one.a.player.charge).toBe(1)
 })
 it('a real push blocked at the arena edge is spent, but cannot be reported as genuine body displacement',()=>{
  const z=room('relic_jiuxiao_armor',1)
  z.a.player.x=8;z.a.enemies[0].x=9.15;z.a.player.shield=40;z.a.enemies[0].y=0
  z.tick(1,()=>{z.a.hazards.push({shape:'circle',source:1,start:0,end:1,from:{x:9.15,y:0},to:{x:8,y:0},radius:1,white:false,damage:12,sequence:1,name:'edge'})
   receive(z.a,{x:8,y:0})})
  z.settle(2)
  const f=readAspectCombat27(z.a,'actual-receiver')
  expect(f.ok&&[f.abilityChargeSpent,f.displacementRequests,f.displacements]).toEqual([4,1,0])
  expect(f.ok&&f.positionWitnesses[0]).toMatchObject({target:1,changed:false})
 })
 it('negative: dead, expired, inherited secondaries and a full chamber do not duplicate a paid release',()=>{
  const z=room('relic_silk_sword',1)
  z.tick(1,()=>z.hit(1));z.tick(310,()=>z.hit(2))
  expect(z.c.counter).toBe(0);expect(z.c.expiredWindows).toBe(1)
  const charge=z.a.player.charge
  const i=z.a.log.length;z.a.tick=311;z.hit(1);stepChannel(z.a,z.c,z.b,z.a.log.slice(i),0)
  expect(z.c.overflow).toBe(1);expect(z.a.player.charge).toBe(charge);expect(z.c.flights).toHaveLength(0)
  z.a.status='lose';stepChannel(z.a,z.c,z.b,[{} as ArenaHit])
  expect(z.c.log.every(x=>x.phase!=='hit')).toBe(true)
 })
})
