// 14G5 W1-A. No save writes. Run from repo root; JSON is written to stdout.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { STAR_GUARDIANS, GUARDIAN_RANKS, type GuardianId } from '../../../src/data/starGuardians'
import { createInitialState } from '../../../src/engine/saveEngine'
import { buildStarBattleSquad, grantGuardianCopy, readStarGuardians } from '../../../src/engine/starGuardians/engine'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { ARENA_HZ, createArena, stepArena, type ArenaState } from '../../../src/engine/towerInk'
import { takeHit } from '../../../src/engine/towerInk/exchange'
import { damageGuardian, onPlayerGraze, tryGuardianSavePlayer, triggerStarShift, guardianDamageMitigation } from '../../../src/engine/towerInk/guardians'
import { audit } from './w1-a-ledger'
const R=(x:number)=>Math.round(x*1000)/1000
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,16)
type Config={rank:number; gu:number; ap:number; en:number}
const zero:Config={rank:11,gu:0,ap:0,en:0}
function world(id:GuardianId,c:Config) {
  const s=createInitialState(1700000000042)
  s.realmIndex=11; s.daoTiers={...s.daoTiers,talent_sovereign:7}
  let sg=grantGuardianCopy(readStarGuardians(s),id).sg
  sg.owned={...sg.owned,[id]:{...sg.owned[id]!,rank:c.rank,natalGuLevel:c.gu,apertureCount:c.ap,engraveLevel:c.en}}
  s.starGuardians={...sg,activeSquad:[id],activeReflections:[]}
  return s
}
function setup(id:GuardianId,c:Config,floor=45) {
  return makeHordeSetup(world(id,c),{form:'sword',auto:true,stance:'A'},floor)
}
function projections(id:GuardianId){
  const ranks=GUARDIAN_RANKS.map(r=>{
    const m=buildStarBattleSquad(world(id,{rank:r.rank,gu:30,ap:9,en:60}),{hp:1000,attack:100}).members[0]
    assert.equal(m.effectiveRank,r.rank)
    return [m.effectiveRank,m.guLevel,m.apertureCount,m.engraveLevel,R(m.attack),m.maxHp,m.maxShield]
  })
  return ranks
}
const states=STAR_GUARDIANS.map(g=>({id:g.id,base:setup(g.id,zero,45)}))
function field(id:GuardianId,c:Config){
  const base=states.find(s=>s.id===id)!.base
  const orig=base.starSquad!.members[0]
  // Single-factor mechanism assay; remove the smooth ATK/HP/ward paths, same actors and PRNG.
  const partner={...orig,id:(id==='hei_loulan'?'bo_qing':'hei_loulan') as GuardianId,name:'对照队友',guLevel:0,apertureCount:0,engraveLevel:0,attack:30,maxHp:1000,maxShield:200,effectiveRank:7}
  const m={...orig,attack:30,maxHp:1000,maxShield:200,effectiveRank:c.rank,guLevel:c.gu,apertureCount:c.ap,engraveLevel:c.en}
  const s=createArena({...base,auto:false,starSquad:{...base.starSquad!,members:[m,partner]},player:{...base.player,hp:1000,attack:80,defense:0,dodge:0},enemy:{...base.enemy,hp:100000,attack:18}})
  const temp=s.enemies[0]
  s.enemies=[0,1,2,3].map((j)=>({...temp,id:10+j,x:[0.6,1.8,4.2,7.2][j],y:0,hp:100000,maxHp:100000,spawnTick:0,role:j===3?'王':'追',nextCast:999999,openUntil:0,radius:0.35})) as typeof s.enemies
  s.obstacles=[];s.hazards=[];s.shots=[];s.player.x=s.player.y=0
  return s
}
function report(s:ArenaState){
  const g=s.guardians![0], p=s.player;
  return {hp:R(g.hp),shield:R(g.shield),alive:g.alive,immune:g.invulnUntil,energy:R(g.energy),blocks:g.blockedShots,
    stacks:g.stacks,playerHP:R(p.hp),playerWard:R(p.shield),blue:R(s.blueShield||0),charge:R(p.charge),q:p.ready.q,
    mitigation:R(guardianDamageMitigation(s)),skill:g.cdSkill,wasSaved:g.specialUsed,
    allyEnergy:R(s.guardians![1].energy),allyRevive:R(s.guardians![1].reviveProgress),
    hazards:s.hazards.length,shots:s.shots.length,dash:s.dashCharges,buffs:s.starBuffs??{},
    zones:s.zones?.map(z=>[z.kind,z.radius,z.until,z.power]),walls:s.obstacles?.filter(z=>z.kind==='earth_wall').map(z=>z.hp),
    orbs:s.pickups?.map(z=>z.power),enemies:s.enemies.map(e=>[e.id,R(e.hp),R(e.poise),R(e.kx||0),e.slowUntil||0,e.erosionUntil||0]),
    hits:s.log.filter(e=>e.target!==0).map(h=>[h.kind,h.target,R(h.actual),R(h.poise)]),events:(s.guardianBanners??[]).map(b=>b.move)}
}
function probes(id:GuardianId,c:Config){
 const out:Record<string,ReturnType<typeof report>>={}
 const fresh=()=>field(id,c)
 const silent=(s:ArenaState)=>{for(const m of s.guardians!){m.energy=0;m.cdSkill=m.cdBasic=99999;m.x=m.y=0}}
 const volley=(s:ArenaState,n:number,x:number)=>{for(let j=0;j<n;j++)s.shots.push({x,y:0,vx:0,vy:0,source:s.enemies[0].id,damage:1,until:99999})}
 function take(tag:string,fn:(s:ArenaState)=>void){
   const s=fresh(); fn(s);out[tag]=report(s)
 }
 take('opening',()=>{})
 take('first-180',s=>{silent(s);s.tick=179;stepArena(s,1)})
 take('release',s=>{silent(s);if(id==='hei_loulan')s.enemies.forEach(e=>e.openUntil=99);s.guardians![0].energy=100;s.guardians![0].shield=0;s.player.shield=0;volley(s,2,4.0);stepArena(s,1)})
 take('double-release',s=>{silent(s);for(let i=0;i<2;i++){s.guardians![0].energy=100;stepArena(s,1)}})
 take('ally-release',s=>{silent(s);s.guardians![1].energy=100;stepArena(s,1)})
 take('block-eight',s=>{silent(s);s.guardians![1].x=-10;s.guardians![0].shield=0;volley(s,8,1);stepArena(s,1)})
 take('outer-block',s=>{silent(s);s.guardians![1].x=-10;volley(s,1,1.8);stepArena(s,1)})
 take('pulse-600',s=>{silent(s);s.guardians![1].x=-10;s.tick=599;volley(s,1,3.8);stepArena(s,1)})
 take('hazard-cd-ready',s=>{silent(s);s.guardians![0].cdSkill=0;s.hazards.push({source:10,shape:'circle',start:0,end:40,from:{x:8,y:0},to:{x:8,y:0},radius:1,white:false,damage:1,sequence:1,name:'研究预警'});stepArena(s,1)})
 take('skill-on-cd',s=>{silent(s);s.guardians![0].cdSkill=0;stepArena(s,1)})
 take('self-low',s=>{silent(s);const g=s.guardians![0];g.shield=0;damageGuardian(s,g,721);stepArena(s,1)})
 take('one-shot',s=>{silent(s);damageGuardian(s,s.guardians![0],99999);stepArena(s,1)})
 take('player-lethal-hook',s=>{silent(s);s.player.hp=0;s.playerHistory=[{x:4,y:2}];tryGuardianSavePlayer(s);stepArena(s,1)})
 take('player-graze-hook',s=>{silent(s);s.player.ready.q=500;onPlayerGraze(s,s.player);stepArena(s,1)})
 take('star-shift',s=>{silent(s);s.guardians![0].energy=70;triggerStarShift(s);stepArena(s,1)})
 take('ally-lantern',s=>{silent(s);const a=s.guardians![1];a.alive=false;a.hp=0;a.x=10;a.y=7;stepArena(s,1)})
 take('execution-line',s=>{silent(s);for(const e of s.enemies){e.role='追';e.hp=e.maxHp*.19};s.guardians![0].cdBasic=0;stepArena(s,1)})
 take('frost-dash',s=>{silent(s);if(id!=='bai_ningbing')return;s.starBuffs={baiFrostUntil:99};s.player.dashUntil=20;s.guardians!.forEach(g=>{g.x=8;g.y=8});volley(s,1,0.6);stepArena(s,1)})
 take('wall-regen',s=>{silent(s);if(id!=='lu_weiyin')return;s.blueShield=0;s.lastDamageTick=0;s.obstacles=[{kind:'earth_wall',id:1,x:1,y:0,radius:.95,hp:4,maxHp:4,until:720,color:'x',ownerId:id}];stepArena(s,1)})
 take('threshold',s=>{silent(s);s.player.charge=50;s.player.charge12=600;s.guardians![0].energy=100;for(const e of s.enemies)e.hp=0.13*e.maxHp;stepArena(s,1)})
 take('basic-open',s=>{silent(s);s.guardians![0].cdBasic=0;s.enemies.forEach(e=>{e.x=0.9;e.openUntil=999});stepArena(s,1)})
 take('frost-hit',s=>{silent(s);s.guardians![0].energy=100;s.frozenUntil=999;stepArena(s,1)})
 take('full-tree',s=>{silent(s);if(id!=='chen_yi')return;s.player.hp=s.player.maxHp;s.lastDamageTick=s.tick;s.blueShield=0;s.zones=[{id:1,kind:'heal_tree',x:0,y:0,radius:3,ownerId:id,power:1,until:99,color:'x',swallowedShots:0}];s.tick=29;stepArena(s,1)})
 take('hole-expires',s=>{silent(s);if(id!=='you_hun')return;const e=s.enemies[0];e.hp=1;s.zones=[{id:1,kind:'black_hole',x:0,y:0,radius:4,ownerId:id,power:1,until:30,color:'x',swallowedShots:3}];s.tick=29;stepArena(s,1)})
 take('tornado-kill',s=>{silent(s);if(id!=='wu_yong')return;s.enemies[0].hp=1;s.zones=[{id:1,kind:'tornado',x:0,y:0,radius:4,ownerId:id,power:1,until:99,color:'x',swallowedShots:0}];s.tick=29;stepArena(s,1)})
 take('orb',s=>{silent(s);if(id!=='dongfang_changfan')return;s.player.charge=s.player.charge12=0;s.blueShield=0;s.pickups=[{id:1,x:0,y:0,kind:'star_orb',until:90,power:1,color:'x'}];stepArena(s,1)})
 take('wall-hit',s=>{silent(s);s.blueShield=0;s.player.shield=0;s.player.hp=s.player.maxHp;s.guardians!.forEach(g=>{g.x=8;g.y=8});s.blueShieldMax=0;takeHit(s,s.enemies[0],'研究重击',650);stepArena(s,1)})
 return out
}
// Layer-isolated adjacent levels. All other layers stay at maximum to expose conditional cross-layer nodes.
const full={rank:11,gu:30,ap:9,en:60}
const axes: [string,keyof Config,number][]=[['G1','gu',1],['G10','gu',10],['G20','gu',20],['G30','gu',30],['A3','ap',3],['A9','ap',9],['E30','en',30],['E60','en',60]]
function diffObservable(a:ReturnType<typeof probes>,b:ReturnType<typeof probes>){
 const result:Record<string,string[]>={}
 for(const k of Object.keys(a)) {
   const change=Object.keys(a[k]).filter(key=>JSON.stringify((a[k] as any)[key])!==JSON.stringify((b[k] as any)[key]))
   if(change.length)result[k]=change
 }
 return result
}
function fight(id:GuardianId,c:Config,floor:number){
 const q=setup(id,c,floor);const s=createArena(q)
 const m=q.starSquad!.members[0];let firstUlt:null|number=null,firstSkill:null|number=null,deadTicks=0
 const ids=new Set<number>(), turns=new Set<number>()
 while(s.status==='running'){
   stepArena(s);const g=s.guardians![0];if(!g.alive)deadTicks++
   if(firstSkill===null&&g.lastCastTick!=null)firstSkill=g.lastCastTick
   for(const b of s.guardianBanners??[])if(b.guardianId===id&&b.move===(id==='hei_loulan'?'力道虚影':STAR_GUARDIANS.find(x=>x.id===id)!.ultimateName)){
     turns.add(b.start);firstUlt??=b.start;
   }
   for(let i=s.log.length-1;i>=0&&s.log[i].tick===s.tick;i--)if(s.log[i].kind===g.name && s.log[i].actual>0)ids.add(s.log[i].target)
 }
 return {floor,levels:[m.effectiveRank,m.guLevel,m.apertureCount,m.engraveLevel],ticks:s.tick,result:s.status,
   playerHP:R(s.player.hp),enemyHPSum:R(s.enemies.reduce((n,e)=>n+e.hp,0)),firstUlt,firstSkill,ultCount:turns.size,deadTicks,
   distinctBasicTargets:ids.size,effectiveAttack:R(m.attack),effectiveHP:m.maxHp}
}
assert.equal(ARENA_HZ,120)
const heroes=STAR_GUARDIANS.map(g=>{
 const comparisons=axes.map(([key,axis,n])=>{
   const a=probes(g.id,{...full,[axis]:n-1}),b=probes(g.id,{...full,[axis]:n})
   const changed=diffObservable(a,b)
   // Retain machine-readable actual counterfactual values; one diagnostic per edge, all changed channels indexed.
   const chosen=Object.keys(changed)[0]
   return {key,thresh:n,kind:key==='G1'?'通用幅度':audit[g.id].nodes[key][0],
      changed,baselineDigest:hash(a),thresholdDigest:hash(b),
      witness:chosen?{scene:chosen,values:Object.fromEntries(changed[chosen].map(k=>[k,[(a[chosen] as any)[k],(b[chosen] as any)[k]]]))}:null}
 })
 const ranks=projections(g.id)
 const natural=[45,400].flatMap(f=>[zero,full].map(c=>fight(g.id,c,f)))
 return {id:g.id,name:g.name,faction:g.faction,role:g.role,baseRole:audit[g.id].base,refs:audit[g.id].refs,
   composedRankStats:ranks,rank0and11EqualStatDigest:[hash(probes(g.id,{...zero,rank:0})),hash(probes(g.id,zero))],
   nodes:axes.map(([key],i)=>({key,claim:i===0?'首级，无专属文案':[...g.natalGu.milestones,g.aperture.tier3,g.aperture.tier9,g.engrave.e30,g.engrave.e60][i-1].summary,
     ...Object.fromEntries(['type','actual'].map((k,j)=>[k,key==='G1'?['平滑','通用护道人攻击项 +0.022，无此级专属消费者'][j]:audit[g.id].nodes[key][j]]))})),comparisons,natural}
})
for(const h of heroes){
 assert(h.natural.length===4 && h.natural.every(n=>n.ticks>0 && n.result!=='running'))
 for(const c of h.comparisons)if(c.kind==='无专属'||c.kind==='通用幅度'||c.kind==='基础已有')assert.equal(c.baselineDigest,c.thresholdDigest,h.id+':'+c.key)
 assert.equal(h.rank0and11EqualStatDigest[0],h.rank0and11EqualStatDigest[1])
}
const output={schema:'14g5/w1a/1',v13:'14891402409462bacffde61cc5507634e59dd128',hz:ARENA_HZ,
 units:{normalized:'1 tick=1/120s；固定两位护道人、攻击生命与盾、累计入场面板；27个定向情境单 tick 或双 tick；每个结点上限背景，比较 n-1 与 n。单钩子/人工阈值不等于自然遭遇概率；测试未观察到≠未实现。',live:'真实 makeHordeSetup、无事件注入、无产出结算；同种子同 F45/F400；只改同一个人的养成，非同预算队伍胜率。',rankProjection:'[投影转数,投影蛊,投影窍,投影刻,攻击,HP,盾]；犹如已持有的存档观测，低转尊者合成边界不是可购买态。'},
 counts:{heroes:heroes.length,nodes:heroes.length*axes.length,rankProjections:heroes.length*12,pairs:heroes.length*axes.length,
 normalizedScenesPerArm:Object.keys(probes('long_gong',full)).length,liveFights:heroes.flatMap(h=>h.natural).length},
 heroes}
console.log(JSON.stringify(output,null,2))
