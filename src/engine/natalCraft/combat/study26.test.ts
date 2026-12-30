import {describe, it, expect} from 'vitest'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena} from '../../towerInk'
import {impact,receive,sealStrike} from '../../towerInk/exchange'
import {driveRelics} from '../../towerInk/lifetime'
import {newChannel,stepChannel,type ChannelBuild} from './trajectory'
import type {ArenaHit,ArenaState} from '../../towerInk/types'
import type {StudyKey26} from '../research/fitted26'

const learner='control:wood',source='control:source'
const donors={'iron-set':'relic_iron_cleaver','silk-recall':'relic_silk_sword','seal-pin':'relic_earth_seal',
 'mirror-turn':'relic_water_mirror','robe-answer':'relic_jiuxiao_armor','gourd-cache':'relic_venom_gourd'} as const
const spec=(key:StudyKey26):ChannelBuild=>({objectId:learner,species:'relic_wooden_sword',
  shape:{payload:'native',trigger:'outward',aim:'origin',hold:0,tether:false,branches:0},sources:[],
  study26:{key,originId:source,originSpecies:donors[key],recipientId:learner}})
// Small controlled arrangements test geometry and causal accounting, not acquired progress or win rates.
function room(key:StudyKey26){
 const a=createArena(makeHordeSetup(createInitialState(17,()=>.5),{form:'sword',stance:'A',auto:false},5))
 const b=spec(key),c=newChannel()
 Object.assign(a.player,{hp:40,maxHp:40,shield:0,x:0,y:0,lastMove:-99})
 Object.assign(a.setup.player,{defense:0,dodge:0,lifesteal:0})
 a.setup.revive=0;a.setup.lawRules=undefined
 a.enemies=[0,1,2].map((i)=>({...a.enemies[0],id:i+1,role:'挡' as const,x:2+i*.5,y:0,spawnTick:0,radius:.15,
   hp:10000,maxHp:10000,poise:16,maxPoise:16,openUntil:0}))
 a.living=[{spec:b,channel:c}];return {a,b,c}
}
const native=(a:ArenaState,k='去',phase='常',amount=10)=>({kind:k,tick:a.tick,source:k==='来'?1:0,target:k==='来'?0:1,
  damage:20,actual:amount,phase} as ArenaHit)
const hazard=(a:ArenaState,end:number,white=false)=>({source:1,shape:'circle' as const,start:a.tick,end,from:{x:2,y:0},to:{x:0,y:0},
  radius:2,white,damage:65,sequence:1,name:'对照'})
const final=(z:ReturnType<typeof room>,t:number,cb:(a:ArenaState)=>ArenaHit[]=()=>[])=>{
 for(z.a.tick=1;z.a.tick<=t;z.a.tick++)stepChannel(z.a,z.c,z.b,cb(z.a))
}
describe('original-bound studies in the native contact loop',()=>{
 it('recalls to the hand position at the turn, not the donor or any fresh homing target',()=>{
  const a=room('silk-recall'),b=room('silk-recall')
  for(const z of [a,b])final(z,50,s=>{if(s.tick===10&&z===b)s.player.y=1.8;return s.tick===1?[native(s)]:[]})
  const pass=(z:typeof a)=>z.c.log.find(x=>x.why==='recall-to-moving-grip')!
  expect(pass(a).to.y).toBe(0);expect(pass(b).to.y).toBe(1.8)
  expect(pass(b).study26?.originId).toBe(source);expect(pass(b).objectId).toBe(learner)
  expect(a.c.log.some(x=>x.phase==='end')).toBe(true)
 })
 it('one crossing/fold strand cannot claim the same lateral budget again on its return',()=>{
  const z=room('silk-recall')
  Object.assign(z.b,{shape:{...z.b.shape,route:'crossing'}})
  // A real body lies on the outbound curved segment; subsequent travel cannot mint a second sweep.
  Object.assign(z.a.enemies[1],{x:1,y:.775,radius:.45})
  final(z,48,s=>s.tick===1?[native(s)]:[])
  const hits=z.c.log.filter(e=>e.phase==='hit')
  expect(hits.filter(e=>e.why==='crossed-trajectory').map(e=>e.target)).toEqual([2])
  expect(hits.filter(e=>e.why==='folded-sweep')).toHaveLength(0)
  expect(z.c.log.some(e=>e.why==='recall-to-moving-grip')).toBe(true)
 })
 it('the planted stroke needs uninterrupted footing and has a longer, narrower pressure contact',()=>{
  const set=room('iron-set'),step=room('iron-set'),plain=room('iron-set');delete plain.b.study26
  for(const z of [set,step,plain])final(z,65,s=>{if(z===step)s.player.lastMove=s.tick;return s.tick===1?[native(s)]:[]})
  const hit=(z:typeof set)=>z.c.log.find(x=>x.phase==='hit')!
  expect(step.c.counter).toBe(0);expect(hit(set).tick).toBeGreaterThan(hit(plain).tick)
  expect(hit(set).amount).toBeLessThan(hit(plain).amount);expect(hit(set).pressure25!.poise).toBeGreaterThan(2.35)
 })
 it('a vanished warning cannot be struck retroactively or substituted with a different cast',()=>{
  const held=room('seal-pin'),gone=room('seal-pin')
  for(const z of [held,gone])final(z,25,s=>{
   if(s.tick===1)s.hazards.push(hazard(s,50));if(z===gone&&s.tick===2)s.hazards[0].start=2
   return []
  })
  expect(held.c.log.some(x=>x.phase==='hit')).toBe(true);expect(held.c.defused).toBe(1)
  expect(gone.c.log.some(x=>x.why==='sealed-window-closed')).toBe(true);expect(gone.c.defused).toBe(0)
 })
 it('gourd needs two real contacts on different ticks; the payload is shared, not multiplied',()=>{
  const z=room('gourd-cache'),single=room('gourd-cache')
  for(const row of [z,single])final(row,40,s=>s.tick===1?[native(s),native(s)]:s.tick===2&&row===z?[native(s)]:[])
  expect(single.c.counter).toBe(0);expect(z.c.counter).toBe(1)
  const hits=z.c.log.filter(x=>x.phase==='hit');expect(hits).toHaveLength(2)
  expect(hits[0].target).not.toBe(hits[1].target);expect(hits[0].amount/hits[1].amount).toBeCloseTo(.64/.36,3)
 })
 it('an actual secondary poison hit with the same visible glyph cannot recharge the gourd',()=>{
  const {a,b,c}=room('gourd-cache'),enemy=a.enemies[0]
  for(let i=1;i<=4;i++){
   a.tick=i
   const h=i<3?sealStrike(a,enemy,'蛊',1):impact(a,enemy,'蛊',1)
   expect(h?.actual).toBeGreaterThan(0)
   stepChannel(a,c,b,[h!]);expect(c.counter).toBe(i===4?1:0)
  }
 })
 it('eighteen simultaneous proposed strands fit nine globally, with no recursive release from their contacts',()=>{
  // Isolated cap stress deliberately supplies more synchronized channels than a single study socket allows.
  const {a,b}=room('gourd-cache')
  a.living=Array.from({length:6},(_,i)=>({spec:{...b,objectId:'lab'+i,shape:{...b.shape,branches:2}},channel:newChannel()}))
  for(a.tick=1;a.tick<=95;a.tick++){
   const at=a.log.length
   if(a.tick<=2)impact(a,a.enemies[0],'去',1)
   driveRelics(a,at)
  }
  expect(a.livePeak).toBe(9)
  expect(a.living.reduce((n,l)=>n+l.channel.overflow,0)).toBe(9)
  expect(a.living.reduce((n,l)=>n+l.channel.counter,0)).toBe(6)
  expect(a.living.every(l=>l.channel.flights.length===0)).toBe(true)
 })
 it('robe answers only a real absorbed contact, not a blocked, unshielded, or linked story',()=>{
  const hit=room('robe-answer'),un=room('robe-answer'),silent=room('robe-answer')
  for(const z of [hit,un,silent])final(z,35,s=>s.tick===1?z===hit?[native(s,'来','护',5)]:z===un?[native(s,'来','中',20)]:[]:[])
  expect(hit.c.log.filter(x=>x.phase==='hit')).toHaveLength(1)
  expect(un.c.counter).toBe(0);expect(silent.c.counter).toBe(0)
 })
 it('a stored shield answer waits for that caster to threaten again; a different caster does not release it',()=>{
  const z=room('robe-answer')
  Object.assign(z.b,{shape:{...z.b.shape,timing:'counterbeat',hold:1}})
  final(z,40,s=>{
   if(s.tick===3)s.hazards.push({...hazard(s,80),source:2})
   if(s.tick===6)s.hazards.push(hazard(s,81))
   return s.tick===1?[native(s,'来','护',4)]:[]
  })
  const starts=z.c.log.filter(e=>e.phase==='launch')
  expect(starts.map(e=>[e.tick,e.target])).toEqual([[6,1]])
 })
 it('sealing a window cannot use a prior crossing or a folded tip to strike an unmarked bystander',()=>{
  const z=room('seal-pin')
  Object.assign(z.b,{shape:{...z.b.shape,route:'fold',branches:2}})
  final(z,60,s=>{if(s.tick===1)s.hazards.push(hazard(s,50));if(s.tick===2)s.hazards=[];return []})
  expect(z.c.log.filter(e=>e.phase==='launch')).toHaveLength(1)
  expect(z.c.log.filter(e=>e.phase==='hit')).toHaveLength(0)
 })
 it('does not memorialize a rescue when another real lethal contact kills the hero in the same tick',()=>{
  const {a}=room('mirror-turn');a.tick=100;a.player.guardUntil=101
  a.hazards.push(hazard(a,100),{...hazard(a,100),source:2})
  receive(a,{x:0,y:0})
  expect(a.log.filter(e=>e.intercept26)).toHaveLength(1)
  expect(a.player.hp).toBe(0);expect(a.rescue26).toBeUndefined()
 })
 it('timed mirror accounts only a lethal otherwise unrescued contact, never a generic dodge or an unspent warning',()=>{
  for(const mode of ['rescue','shot','no-study','no-guard','survive','shield','native-parry','revive','miss','dash','dodge','law'] as const){
   const {a,b}=room('mirror-turn');a.tick=100;a.player.guardUntil=mode==='no-guard'?0:101
   if(mode==='no-study')delete b.study26
   if(mode==='survive')a.player.hp=100
   if(mode==='shield')a.player.shield=50
   if(mode==='revive')a.setup.revive=.2
   if(mode==='law'){a.setup.lawRules={...a.setup.lawRules,lifeGuardCharge:10} as NonNullable<typeof a.setup.lawRules>;a.player.charge=50}
   if(mode==='miss')a.player.y=5
   if(mode==='dash')a.player.dashUntil=101
   if(mode==='dodge')a.setup.player.dodge=1
   if(mode==='shot')a.shots.push({source:1,x:0,y:0,vx:0,vy:0,until:101,damage:65})
   else a.hazards.push(hazard(a,100,mode==='native-parry'))
   receive(a,{x:a.player.x,y:a.player.y})
   if(mode==='rescue'||mode==='shot')expect(a.rescue26).toEqual({objectId:learner,originId:source,tick:100,enemy:1,
    kind:mode==='shot'?'shot':'hazard',hp:40,shield:0,incoming:65,wouldDebit:40})
   else expect(a.rescue26).toBeUndefined()
   if(mode==='no-guard'||mode==='no-study')expect(a.player.hp).toBe(0)
   if(mode==='rescue'||mode==='shot'){
    expect(a.player.hp).toBe(40);expect(a.log.filter(e=>e.intercept26)).toHaveLength(1)
    expect(a.log.find(e=>e.intercept26)?.actual).toBe(0);expect(a.player.guardUntil).toBe(100)
   }
  }
 })
})
