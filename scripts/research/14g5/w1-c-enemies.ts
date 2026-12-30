/**
 * W1-C, enemy audits. stdout is the complete bounded aggregate; no save/Store mutation.
 * Direct engine fixtures are explicitly separated from natural setup battles.
 */
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { createInitialState } from '../../../src/engine/saveEngine'
import { ARENA_HZ,createArena,stepArena, type ArenaEnemy, type ArenaState, type ArenaInput } from '../../../src/engine/towerInk'
import { makeHordeSetup,makeWorldBossSetup, type InkSetup } from '../../../src/engine/towerFusion'
import { createWorldBossArena,stepWorldBossArena,finalizeWorldBossOutcome,type WorldBossArena } from '../../../src/engine/towerInk/worldBossArena'
import { GRAND_DOMAINS } from '../../../src/data/grandTower'
import { MORTAL_GRAND_CAP,toGrandStageRef } from '../../../src/data/grandTowerContract'
import { ENEMY_ARCHETYPES,TOWER_BOSS_SPECS,TOWER_BOSS_MAP, type EnemyArchetypeId } from '../../../src/data/towerEcology'
import { towerKingAt } from '../../../src/data/towerBestiary'
import { WORLD_BOSS_SPECS,type WorldBossId } from '../../../src/data/playerLoopContract'
import { ecologyDamageMultiplier } from '../../../src/engine/towerInk/ecology'
import { impact } from '../../../src/engine/towerInk/exchange'
import { point,distance } from '../../../src/engine/towerInk/geometry'
import { startingEquipment } from '../../../src/engine/gearSetEngine'
import { readLifetime } from '../../../src/engine/natalCraft/lifetime/core'
import { wornOriginals23 } from '../../../src/engine/natalCraft/growth/battle'
import { createStarGuardiansState,grantGuardianCopy } from '../../../src/engine/starGuardians/engine'
import { REALMS } from '../../../src/data/realms'

const base='14891402409462bacffde61cc5507634e59dd128', hz=ARENA_HZ
const srcTree=execFileSync('git',['rev-parse','HEAD:src'],{encoding:'utf8'}).trim()
const rnd=(n:number)=>Number(n.toPrecision(9))
const freq=(xs:string[])=>Object.fromEntries([...new Set(xs)].sort().map(x=>[x,xs.filter(k=>k===x).length]))
function makeParty(floor:number,raid=false) {
  const st=createInitialState(14050017),ref=toGrandStageRef(floor),d=GRAND_DOMAINS[Math.min(ref.domain,12)-1]
  Object.assign(st,{grandTowerScale:600,domainSegment:d.domainSegment,realmIndex:d.realmIndex,minorSubStage:3,realmSubStage:2,
    unlockedSystems:[...REALMS[d.realmIndex].unlocksSystems],heartDemonGauge:0,caveLeylines:[],bestTowerWave:floor-1,towerPeakWave:floor-1})
  if(ref.abyss){st.realmIndex=11;st.ascensionCount=1;st.immortalRank=1}
  Object.assign(st,startingEquipment(st,['relic_wooden_sword']))
  st.ownedRelics=[...st.equippedRelics];st.starterReplicaIds=[]
  st.relicStars.relic_wooden_sword=d.stars;st.relicLifetime=readLifetime(st)
  const o=wornOriginals23(st)[0];assert(o);o.stars=d.stars;o.enhance=Math.min(200,d.endLevel)
  st.equippedTechniques=st.unlockedTechniques=['tech_qingyun_sword']
  st.towerInk={...st.towerInk,form:'sword',stance:'A',auto:true,ecology:true}
  if(raid){let g=createStarGuardiansState()
    for (const id of ['wu_yong','bo_qing'] as const) g=grantGuardianCopy(g,id).sg
    g.activeSquad=['wu_yong','bo_qing'];st.starGuardians=g
    st.bestTowerWave=st.towerPeakWave=floor
  }
  return st
}
const native=(n:number)=>{const s=makeParty(n);return makeHordeSetup(s,s.towerInk,n)}
const roster:Record<string,number>={},walls:any[]=[], stages:any[]=[],seen=new Map<EnemyArchetypeId,number>()
for(let n=1;n<=MORTAL_GRAND_CAP;n++){
  if(n%100===0)console.error('W1-C stage',n,'of',MORTAL_GRAND_CAP)
  const setup=native(n),a=createArena(setup),r=setup.grandStage!,king=a.enemies.find(e=>e.role==='王'&&!e.intrusion)
  const archs=a.enemies.filter(e=>e.archetype&&!e.intrusion&&!e.treasure).map(e=>e.archetype!)
  for(const ar of archs)if(!seen.has(ar))seen.set(ar,n)
  const families=Object.keys(freq(archs)).sort()
  stages.push([n,r.role,a.flow.waves,king?.bossId??'',a.enemies.length, families.join('|')])
  if(king)roster[king.bossId!]=(roster[king.bossId!]??0)+1
  if(r.isHardWall||r.isDomainBoss){
    const firstName=king!.name,p0=king!.poise,mult=ecologyDamageMultiplier(a,king!),sub=a.themeSubtitle
    const tells=new Map<string,{tick:number;window:number;white:boolean}>()
    let firstOpen:number|null=null,firstHalf:number|null=null, guards=0
    while(a.status==='running'){
      stepArena(a)
      for(const h of a.hazards)if(!tells.has(h.name))tells.set(h.name,{tick:h.start,window:h.end-h.start,white:h.white})
      if(firstOpen===null&&king!.openUntil>a.tick)firstOpen=a.tick
      if(firstHalf===null&&king!.hp<=king!.maxHp/2)firstHalf=a.tick
      guards=Math.max(guards,a.enemies.filter(e=>'scaleGuard' in e).length)
    }
    walls.push({n,boss:king!.bossId,name:firstName,signature:TOWER_BOSS_MAP[king!.bossId!].signature,role:r.role,sub,p0,mult,
      status:a.status,tick:a.tick,hpFraction:rnd(a.player.hp/a.player.maxHp),bossFraction:rnd(king!.hp/king!.maxHp),
      firstOpen,firstHalf,guards,breaks:a.tally.breaks,tells:Object.fromEntries(tells),reinforces:a.log.filter(e=>e.kind==='重铸').length,
      scaleBacks:a.log.filter(e=>e.kind==='鳞甲反噬').length})
  }
}
// Equal-response probes use real setup/enemy IDs but modify input boundary for observing casts.
// Do not interpret artificial budgets, initial positions/cooldowns or health as natural wins.
function lab(setup:InkSetup){return createArena({...setup,auto:false,player:{...setup.player,hp:1e7,attack:.01},
  enemy:{...setup.enemy,attack:20,hp:1e6,speed:1}})}
const archetypes:any[]=[]
for(const [id,cfg] of Object.entries(ENEMY_ARCHETYPES)){
  const n=seen.get(id as EnemyArchetypeId)!;assert(n)
  const a=lab(native(n)),e=a.enemies.find(x=>x.archetype===id&&!x.intrusion&&!x.treasure)!
  const patient={...e,id:1000,archetype:'wolf_stalker' as const,role:'追' as const,hp:500,maxHp:1000,x:3,y:0,stunUntil:2000,spawnTick:0}
  a.enemies=[e,patient];Object.assign(a.player,{x:0,y:0})
  Object.assign(e,{id:1,x:id==='laser_obelisk'||id==='archer_spirit'||id==='shaman_lantern'?5:1.4,y:0,spawnTick:0,wave:1,abilityCd:1,hp:1000,maxHp:1000})
  a.obstacles=id==='juggernaut_ram'?[{...a.obstacles!.find(o=>o.kind==='pillar')!,x:.75,y:0,radius:.45,hp:1,maxHp:1,until:1}]:[]
  // Prevent player blows in instrumentation; all AI, motion, impacts & death paths still step normally.
  a.beatOrigin=4000
  const h=new Map<string,string>(),links=new Set<string>();let spawned=0,shots=0,firstFuse:null|number=null,firstBlast:null|number=null
  let healApplied=0,firstLink:null|number=null,stun=0,firstCharge:null|number=null,beam=0,firstChargeStop:null|number=null
  for(let i=0;i<360&&a.status==='running';i++){
    const oldHp=patient.hp
    stepArena(a)
    for(const x of a.hazards)if(!h.has(x.name))h.set(x.name,[x.start,x.end,x.shape,x.white?'white':'red'].join(':'))
    for(const x of a.enemyLinks??[]){links.add(x.kind);firstLink??=a.tick}
    if(e.fuseUntil&&firstFuse===null)firstFuse=a.tick
    if(e.chargeUntil&&firstCharge===null)firstCharge=a.tick
    if(e.stunUntil&&firstCharge!==null&&firstChargeStop===null)firstChargeStop=a.tick
    if(!e.hp&&firstBlast===null)firstBlast=a.tick
    healApplied+=Math.max(0,patient.hp-oldHp)
    shots=Math.max(shots,a.shots.filter(x=>x.source===e.id).length)
    spawned=Math.max(spawned,a.enemies.filter(x=>x.summoned).length)
    stun=Math.max(stun,(e.stunUntil??0)-a.tick);beam=Math.max(beam,(e.beamUntil??0)-a.tick)
  }
  const m0=ecologyDamageMultiplier(a,e)
  archetypes.push({id,n,role:cfg.role,firstFuse,firstBlast,firstCharge,firstChargeStop,shots,spawned,beam,stun,
    healApplied:rnd(healApplied),patientNet:rnd(patient.hp-500),firstLink,links:[...links],warnings:Object.fromEntries(h),multAfter:m0,
    firstLog:a.log.filter(l=>['爆蛊','爆蛊反噬','撞柱'].includes(l.kind)).slice(0,3).map(l=>[l.tick,l.kind,l.actual])})
}
// Cover every catalogue signature (legacy ecology route, not a claim that all 15 are mortal domain kings).
const kingProbes=TOWER_BOSS_SPECS.map((spec,i)=>{
  const floor=5*(i+1),st=makeParty(floor);delete st.grandTowerScale;st.heartDemonGauge=undefined
  const setup=makeHordeSetup(st,{...st.towerInk,ecology:true},floor)
  const calmEnraged=[1,.45].map(fraction=>{
    const a=lab(setup),e=a.enemies[0];assert.equal(e.bossId,spec.id);a.beatOrigin=4000
    e.hp=e.maxHp*fraction;e.poise=e.maxPoise-2;e.nextCast=2000
    e.spawnTick=0;e.abilityCd=1;const pos=point(e),p=e.poise
    stepArena(a)
    return {fraction,tick:a.tick,shots:a.shots.length,hazards:a.hazards.map(h=>[h.name,h.end-h.start]),spawned:a.enemies.filter(x=>x.summoned).length,
      displacement:rnd(distance(pos,e)),chargeUntil:e.chargeUntil??null,poiseDelta:rnd(e.poise-p),ecologyMultiplier:ecologyDamageMultiplier(a,e),next:e.abilityCd}
  })
  return {id:spec.id,sig:spec.signature,name:spec.name,legacyName:towerKingAt(floor).name,floor,mortalEncounters:roster[spec.id]??0,calmEnraged}
})
function wallBreak(pressure:number){
  const a=lab(native(15)),e=a.enemies[0];a.beatOrigin=4000
  while(a.tick<168 && a.status==='running')stepArena(a)
  assert.equal(a.tick,168)
  const before=a.hazards.map(h=>h.name),m0=ecologyDamageMultiplier(a,e)
  const hit=impact(a,e,'机制探针',0,pressure,{derived:true,absolute:0})!
  const after=a.hazards.map(h=>h.name),m1=ecologyDamageMultiplier(a,e),end=e.openUntil
  stepArena(a,361);return {pressure,before,after,m0,m1,opened:hit.broken,openedUntil:end,poiseAfter:e.poise,
    rebound:a.log.filter(l=>l.kind==='重铸').map(l=>l.tick)}
}
function pilot(a:WorldBossArena):ArenaInput[] {
  const cmds:ArenaInput[]=[],p=a.player,r=a.raid
  const pillar=a.enemies.filter(e=>e.raidKind==='pillar'&&e.hp>0).sort((x,y)=>distance(x,p)-distance(y,p))[0]
  const well=r.pickup??r.boss
  if(a.tick%12===0){const dest=pillar??{x:-.4,y:0}
    cmds.push({type:'point',...point(dest)},{type:'aim',...point(pillar??well)})
    if(a.tick>=p.ready.q)cmds.push({type:'q'})
    if(p.charge>=100&&a.tick>=p.ready.art&&(!r.shieldHp||pillar))cmds.push({type:'art'})
    if(pillar&&distance(p,pillar)>4&&a.tick>=p.ready.dash)cmds.push({type:'dash'})
  }
  if(a.hazards.some(h=>h.source===r.boss.id&&h.end-a.tick===4&&distance(p,h.to)<h.radius))cmds.push({type:'point',...point(r.boss)},{type:'dash'})
  else if(r.starCore&&a.tick>=p.ready.dash&&a.shots.some(b=>distance(p,b)<.78))cmds.push({type:'dash'})
  return cmds
}
const raids:any[]=[]
for(const b of WORLD_BOSS_SPECS){
  console.error('W1-C raid',b.id)
  for(const seed of b.order===5?[0,1,2,3,4,5]:[7,13]){
    for(const mode of ['auto','mechanism','no-add-damage'] as const){
      const st=makeParty(b.raidUnlockStage,true);st.towerInk.auto=mode==='auto'
      const setup=makeWorldBossSetup(st,b.id,'daily_raid'),a=createWorldBossArena(setup,seed)
      // Paired ablation: same living adds, cooldowns, identical decision rule, only secondary target damage disabled.
      if(mode==='no-add-damage'){const original=a.raid.damageScale.bind(a.raid)
        a.raid.damageScale=(e,t,d)=>e===a.raid.boss?original(e,t,d):0}
      while(a.status==='running')stepWorldBossArena(a,mode==='auto'?undefined:pilot(a))
      const r=a.raid,o=finalizeWorldBossOutcome(a),first:any={}
      for(const v of r.events)first[v.kind]??=v.tick
      raids.push({id:b.id,mode,seed,mechanics:r.mechanics,fight:a.status,ticks:a.tick,
        budget:{attack:rnd(setup.player.attack),hp:rnd(setup.player.hp),barHp:rnd(setup.barBaseHp)},damage:rnd(o.totalDamage),bars:o.barsBroken,kills:r.hordeKills,
        breaks:r.shieldBreaks,volleys:r.volleys,pillars:r.pillarsBroken,interrupts:r.interrupts,rains:r.events.filter(v=>v.kind==='rain').length,
        stars:r.starCoreBlasts,grazes:r.grazes,frenzy:r.frenzyStacks,first,phase:r.phase})
    }
  }
}
const demonCases=['crimson_goblin','corrupted_general','demon_avatar','light_pouch'].map(kind=>{
 const a=lab({...native(15),heartDemonGauge:75,demonIntrusion:{kind:kind as any,seed:17,affix:'ward'}})
 const e=a.enemies.find(x=>x.intrusion===kind)!;a.beatOrigin=4000;const spawn={hp:rnd(e.maxHp),ward:rnd(e.wardHp??0),tier:a.demonTier}
 const warnings=new Set<string>();let timed=null as number|null
 for(let i=0;i<1450&&a.status==='running';i++){stepArena(a);for(const h of a.hazards)if(h.source===e.id)warnings.add(h.name)
   if(e.escaped){timed=a.tick;break}}
 const a2=lab({...native(22),heartDemonGauge:75,demonIntrusion:{kind:kind as any,seed:17,affix:'ward'}})
 const victim=a2.enemies.find(x=>x.intrusion===kind)!;const peers=a2.enemies.filter(x=>x!==victim&&x.hp>0).length
 stepArena(a2);impact(a2,victim,'受控斩杀',0,0,{derived:true,trueDamage:true,absolute:victim.maxHp*4})
 return {kind,spawn,escapeTick:timed,warning:[...warnings],kill:a2.intrusionOutcome??null,prePeers:peers,postPeers:a2.enemies.filter(x=>x!==victim&&x.hp>0).length,purgeTick:a2.demonBurstTick??null}
})
const data={baseSrcTreeAtBuild:srcTree,v13Reference:base,hz,seed:14050017,disclosures:{stage:'setup roster + step to terminal for 48 walls only; fixed bamboo original, graduation, no guardians, frontier; no persistence or reward claim',
 controlled:'10 agents: near ready, no player weapon response, matched HP/atk, optional patient/pillar, 360t. 15 kings: legacy IDs, forced calm/enraged snapshots 1 tick, recovery tested on grand walls. Intrusion injected explicitly, not a natural probability.',
 raid:'per encounter same snapshot except auto flag; 2 no-duplicate-copy guardians; no-add is causal clamp, not playable. Numbers are controlled sample outcomes, not accounts/players.'},
 stageColumns:['stage','role','waves','kingId','actorsIncludingTreasure','regularArchetypesExcludingIntrusionsAndTreasure'],stages,roster,walls,archetypes,kingProbes,wallBreak:[wallBreak(0),wallBreak(32)],
 raids,demonCases}
assert.equal(stages.length,600);assert.equal(walls.length,48);assert.equal(archetypes.length,10);assert.equal(kingProbes.length,15)
assert.equal(raids.length,42);assert.equal(new Set(raids.filter(x=>x.id==='chaos_sovereign').map(x=>x.mechanics.join('/'))).size,6)
for(const x of raids)assert(Number.isFinite(x.damage)&&x.ticks>0&&x.fight!=='running')
process.stdout.write(JSON.stringify(data)+'\n')
