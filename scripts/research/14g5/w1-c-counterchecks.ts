// Tiny matched-pair boundary tests. NOT reachable-account or human-input results.
import { strict as assert } from 'node:assert'
import { createInitialState } from '../../../src/engine/saveEngine'
import { makeHordeSetup,makeWorldBossSetup } from '../../../src/engine/towerFusion'
import { createArena,stepArena,queueInput,ARENA_HZ } from '../../../src/engine/towerInk'
import { impact } from '../../../src/engine/towerInk/exchange'
import { ecologyDamageMultiplier } from '../../../src/engine/towerInk/ecology'
import { createWorldBossArena,stepWorldBossArena } from '../../../src/engine/towerInk/worldBossArena'
import { WORLD_BOSS_SPECS } from '../../../src/data/playerLoopContract'
import { ENEMY_ARCHETYPES } from '../../../src/data/towerEcology'
import { distance,point } from '../../../src/engine/towerInk/geometry'
const st=createInitialState(14050017);st.grandTowerScale=600;st.realmIndex=2
const spawn=(n:number)=>{const a=createArena(makeHordeSetup(st,{...st.towerInk,ecology:true,auto:false},n))
a.beatOrigin=5000;return a}
function stride(distanceFromPlayer:number){
 const a=spawn(1);a.obstacles=[];const e=a.enemies.find(x=>x.archetype==='swarm_mite')!
 a.enemies=[e];Object.assign(e,{x:distanceFromPlayer,y:0,hp:1e5,maxHp:1e5,abilityCd:1,spawnTick:0})
 const start=point(a.player);let contact=0,min=Infinity;queueInput(a,{type:'move',x:1,y:0})
 for(let i=0;i<90;i++){stepArena(a);const d=distance(e,a.player);if(d<1.5)contact++;min=Math.min(min,d)}
 return {distanceFromPlayer,tick:a.tick,travel:distance(start,a.player),within1p5:contact,minimumDistance:min}
}
function face(side:1|-1,poise:number){const a=spawn(2);const e=a.enemies.find(x=>x.archetype==='shield_guard')!
 Object.assign(e,{x:0,y:0,facing:1,poise,openUntil:poise?0:361,spawnTick:0,hp:1e6,maxHp:1e6});Object.assign(a.player,{x:2*side,y:0})
 stepArena(a);const factor=ecologyDamageMultiplier(a,e)
 return {side,poise,ecologyMultiplier:factor,hit:impact(a,e,'定值诊断',0,0,{derived:true,absolute:100})!.actual}}
const truePhases=WORLD_BOSS_SPECS.map(b=>{
 const a=createWorldBossArena(makeWorldBossSetup(st,b.id,'true_kill'),7),out=[]
 // Move only boss HP to threshold; no fake pre-filled phase, adds, interruptions or hazards.
 for(const ratio of [.66,.65,.31,.30]){
   a.raid.boss.hp=a.raid.boss.maxHp*ratio
   stepWorldBossArena(a);out.push({ratio,tick:a.tick,phase:a.raid.phase,pendingCasts:a.raid.pendingCasts,livePillars:a.enemies.filter(e=>e.raidKind==='pillar'&&e.hp).length})
 }
 return {id:b.id,events:a.raid.events.filter(e=>e.kind==='phase').map(e=>e.tick),out}
})
const wallParry=[false,true].map(timed=>{
 const a=spawn(15),e=a.enemies[0];a.obstacles=[];a.setup={...a.setup,enemy:{...a.setup.enemy,attack:50,speed:1}}
 Object.assign(a.player,{x:0,y:0,hp:500,maxHp:500,shield:0});a.blueShield=a.blueShieldMax=0
 Object.assign(e,{x:1.5,y:0,nextCast:1,sequence:1,hp:1e6,maxHp:1e6}) // next cast = even white penetration
 stepArena(a)
 const warning={name:a.hazards[0]?.name,white:a.hazards[0]?.white,end:a.hazards[0]?.end}
 while(a.tick<Math.min(140,warning.end+1)&&a.status==='running'){
   if(timed&&a.tick===warning.end-4)queueInput(a,{type:'guard'})
   stepArena(a)
 }
 return {timed,warning,hp:a.player.hp,poise:e.poise,guards:a.tally.guards,counters:a.tally.counters,log:a.log.map(l=>[l.tick,l.kind,l.actual]).slice(-8)}
})
function pillar(expire:number){const a=spawn(153),e=a.enemies.find(x=>x.archetype==='juggernaut_ram')!
  a.enemies=[e];Object.assign(a.player,{x:0,y:0,hp:1e5,maxHp:1e5})
  Object.assign(e,{x:1.4,y:0,spawnTick:0,abilityCd:1,hp:1e5,maxHp:1e5});a.obstacles=[{...a.obstacles!.find(o=>o.kind==='pillar')!,x:.75,y:0,radius:.45,until:expire}]
  for(let i=0;i<20;i++)stepArena(a)
  return {expire,remainingStun:(e.stunUntil??0)>a.tick?e.stunUntil!-a.tick:0,firstCrash:a.log.find(l=>l.kind==='撞柱')?.tick??null,mult:ecologyDamageMultiplier(a,e),remainingPillars:a.obstacles.length}
}
function guardShell(floor:number,half:boolean){const a=spawn(floor),e=a.enemies[0]
 e.hp=e.maxHp*(half?.5:.51);stepArena(a);const allies=a.enemies.filter(x=>'scaleGuard'in x)
 const mult=ecologyDamageMultiplier(a,e),until=(e as any).scalesUntil??null
 stepArena(a,24);const prior=e.hp
 if(allies.length)impact(a,allies[0],'定点斩卫',0,0,{derived:true,trueDamage:true,absolute:allies[0].maxHp*10})
 return {floor,half,count:allies.length,mult,until,afterUntil:(e as any).scalesUntil??null,reflected:e.maxHp?(prior-e.hp)/e.maxHp:0}
}
const output={ramPillar:[pillar(1),pillar(600)],guardShell:[guardShell(50,false),guardShell(50,true),guardShell(150,true)],hz:ARENA_HZ,scope:'controlled boundary; not natural victories',mite:[stride(.3),stride(10)],shield:[face(1,5),face(-1,5),face(1,0),face(-1,0)],truePhases,wallParry}
assert.equal(output.mite[0].travel,output.mite[1].travel)
assert.equal(output.shield[0].hit,output.shield[1].hit)
assert(truePhases.every(b=>b.out.map(x=>x.phase).join(',')==='1,2,2,3'))
process.stdout.write(JSON.stringify(output)+'\n')
