import {describe,it,expect} from 'vitest'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena} from '../../towerInk'
import {impact,receive} from '../../towerInk/exchange'
import {newChannel,stepChannel,bezier,type ChannelBuild} from './trajectory'
import {aspectGeometry27} from './aspects27'
import type {Species} from './carriers'
import type {Shape} from './shaping'
import {readAspectCombat27} from '../../treasures27/fieldFacts'

function chamber(species:Species,stance:'A'|'B'='B'){
 const a=createArena(makeHordeSetup(createInitialState(17,()=>.5),{form:'sword',stance,auto:false},5))
 const shape:Shape={trigger:'outward',payload:'native',aim:'origin',hold:0,tether:false,branches:0}
 aspectGeometry27(shape,species,2)
 const b:ChannelBuild={species,shape,sources:[],source:'innate',objectId:'own-body',aspect27:2},c=newChannel()
 Object.assign(a.player,{x:0,y:0,lastMove:-99,hp:200,maxHp:200,shield:0})
 Object.assign(a.setup.player,{defense:0,dodge:0})
 a.enemies=[1,2,3].map(id=>({...a.enemies[0],id,role:'挡',x:id,y:0,hp:1e7,maxHp:1e7,spawnTick:0,poise:99,maxPoise:99}))
 a.living=[{spec:b,channel:c}]
 const tick=(t:number,act?:()=>void)=>{a.tick=t;const i=a.log.length;act?.();stepChannel(a,c,b,a.log.slice(i))}
 const hit=(id=1)=>impact(a,a.enemies[id-1],'去',1)
 const bolt=(x:number,y:number,vx:number,source=1)=>({x,y,vx,vy:0,source,damage:12,until:500})
 const hazard=(start:number,end:number,white:boolean,source=1)=>({shape:'circle' as const,source,start,end,from:{x:source,y:0},to:{x:0,y:0},radius:1.5,white,damage:22,sequence:source,name:'probe'})
 const events=(why:string)=>c.log.filter(x=>x.why===why)
 const settle=(from:number,until=105)=>{for(let t=from;t<=until;t++)tick(t)}
 return {a,c,tick,hit,hazard,events,bolt,settle}
}
describe('six stance B geometries on the real contact pipeline, none grant a thunder source',()=>{
 it('silk pays the unspent returning half to cut a single actual crossing bolt; A retains its return',()=>{
  for(const stance of ['A','B'] as const){
   const z=chamber('relic_silk_sword',stance);z.tick(2,()=>z.hit());z.tick(7,()=>{z.a.player.y=1.2;z.hit()})
   let t=8;for(;t<60&&!z.c.flights.some(f=>f.returning);t++)z.tick(t)
   const f=z.c.flights.find(q=>q.returning)!;expect(f).toBeDefined()
   const p=bezier(f.from,f.via,f.to,(t-f.start)/(f.arrives-f.start));z.a.shots.push(z.bolt(p.x,p.y,0),z.bolt(p.x,p.y,0))
   z.tick(t);expect(z.events('silk-sheared-bolt28').length).toBe(stance==='B'?1:0)
   expect(z.a.shots.length).toBe(stance==='B'?1:2)
   if(stance==='B'){expect(z.c.flights).toHaveLength(0);expect(readAspectCombat27(z.a,'own-body')).toMatchObject({turnedProjectiles:1,guardSpent:0})}
  }
 })
 it('cleaver makes a two-tick close shoulder with less damage but real added poise; a late dash never qualifies',()=>{
  const hits=[]
  for(const [stance,dash] of [['A',80],['B',80],['B',49]] as const){
   const z=chamber('relic_iron_cleaver',stance);z.a.player.dashUntil=dash;z.tick(50,()=>z.hit());z.settle(51)
   hits.push([z.c.log.find(r=>r.phase==='hit')!.tick,z.c.log.find(r=>r.phase==='hit')!.amount,z.a.enemies[0].poise])
   expect(z.events('shoulder-set28').length).toBe(stance==='B'&&dash===80?1:0)
  }
  expect(hits[1][0]).toBe(52);expect(hits[1][1]).toBeLessThan(hits[0][1]);expect(hits[1][2]).toBeLessThan(hits[0][2]);expect(hits[2][0]).toBe(hits[0][0])
 })
 it('the gourd vial only passes from an actual corpse to an occupant; a live escaped target cannot transfer it',()=>{
  for(const kind of ['occupied','empty','escaped'] as const){
   const z=chamber('relic_venom_gourd');z.tick(1,()=>z.hit());z.tick(3,()=>z.hit());expect(z.events('cache-repeat')).toHaveLength(1)
   z.a.enemies[1].x=kind==='empty'?8:1.2;z.a.enemies[2].x=8
   if(kind==='escaped')z.a.enemies[0].x=8
   else {z.a.enemies[0].hp=.01;z.hit();expect(z.a.enemies[0].hp).toBe(0)}
   z.settle(4);expect(z.events('inherited-vial28').map(x=>x.target)).toEqual(kind==='occupied'?[2]:[])
  }
 })
 it('a late stamp is bound to its original white cast, not a second warning from the same caster or a red king',()=>{
  for(const kind of ['valid','replaced','red'] as const){
   const z=chamber('relic_earth_seal');z.a.enemies[0].role='王';z.a.hazards.push(z.hazard(1,70,kind!=='red'))
   z.tick(5,()=>z.hit());z.tick(6)
   if(kind==='replaced'){z.a.hazards=[];z.a.hazards.push(z.hazard(7,90,true))}
   z.settle(7,28);expect(z.events('late-stamp28').length).toBe(kind==='red'?0:1);expect(z.c.defused).toBe(kind==='valid'?1:0)
  }
 })
 it('a robe can trade a later landed counter only for confirmed injury, not a shield absorption, HP or uncapped ward',()=>{
  for(const [stance,shield] of [['A',0],['B',0],['B',80]] as const){
   const z=chamber('relic_jiuxiao_armor',stance);z.a.player.hp=70;z.a.player.shield=shield
   z.tick(5,()=>{z.a.hazards.push(z.hazard(1,5,false));receive(z.a,z.a.player)})
   const hp=z.a.player.hp,post=z.a.player.shield;z.tick(11,()=>z.hit(2));z.settle(12)
   const gain=z.a.player.shield-post
   expect(z.a.player.hp).toBe(hp)
   if(stance==='B'&&!shield){expect(gain).toBeGreaterThan(0);expect(gain).toBeLessThanOrEqual(Math.min(20,70-hp));expect(readAspectCombat27(z.a,'own-body')).toMatchObject({actualWardAdded:gain})}else expect(gain).toBe(0)
  }
 })
 it('a mirror reacts to one genuinely inbound next-tick hit with an actual still guard, not stale, expired or merely near bullets',()=>{
  for(const kind of ['valid','passing','dead','expired','moving','reserved','no-guard'] as const){
   const z=chamber('relic_water_mirror');z.a.enemies[0].x=5;z.a.player.guardUntil=kind==='no-guard'?0:70
   if(kind==='dead')z.a.enemies[0].hp=0;if(kind==='moving')z.a.player.lastMove=45;if(kind==='reserved')z.a.hold=true
   const v=z.bolt(.46,kind==='passing'?.5:0,-.08);if(kind==='expired')v.until=51;z.a.shots=[v,{...v}];z.tick(50)
   expect(z.events('turned-bolt28').length).toBe(kind==='valid'?1:0)
   if(kind==='valid'){expect(z.a.shots.length).toBe(1);expect(z.a.player.guardUntil).toBe(50);expect(readAspectCombat27(z.a,'own-body')).toMatchObject({observation:'confirmed-projectile-intercept',guardSpent:1,actualHealthDebited:0})}
   expect(z.a.living![0].spec.sources).toHaveLength(0)
  }
 })
})
