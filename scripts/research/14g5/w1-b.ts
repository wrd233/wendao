// V13 120Hz research: stdout is the deterministic report. Do not mutate saves.
// ./node_modules/.bin/esbuild scripts/research/14g5/w1-b.ts --bundle --platform=node --outfile=/tmp/g5-w1b.cjs && node /tmp/g5-w1b.cjs
import assert from 'node:assert/strict'
import {createInitialState} from '../../../src/engine/saveEngine'
import {makeHordeSetup,openInkFloor,inkMedicine,autoHordeSetup,inkForms,type InkSetup} from '../../../src/engine/towerFusion'
import {createArena,stepArena,queueInput,ARENA_HZ,ARENA_LIMIT} from '../../../src/engine/towerInk'
import {BATTLE_FORMS,BATTLE_MOVES} from '../../../src/engine/towerInk/moves'
import {readLifetime} from '../../../src/engine/natalCraft/lifetime/core'
import {daoAspectDamageMult,healWithDaoOverflow} from '../../../src/engine/towerInk/daoAspect'
import {nextMove} from '../../../src/engine/towerInk/forms'
import {isPrimaryPulse26} from '../../../src/engine/towerInk/exchange'
import {GEAR_SETS,RELIC_SLOTS} from '../../../src/data/gearSets'
import {RELIC_MAP} from '../../../src/data/relicsAndTechniques'
import {DAO_IDS} from '../../../src/data/daoLadder'
import {REALMS} from '../../../src/data/realms'
import {activeGearSets,equipRelicSlot} from '../../../src/engine/gearSetEngine'
import {grantGuardianCopy,readStarGuardians} from '../../../src/engine/starGuardians/engine'
import {prepareBattleMedicine} from '../../../src/engine/battleMedicine'
import type {GameState} from '../../../src/types/game'
const forms = ['sword','blade','thunder','gu','star'] as const
const styles = ['A','B'] as const

const drugs = ['battle_fury','battle_life','battle_wind','battle_pierce','battle_focus']
const setForm = ['sword','gu','star','thunder','blade','thunder','sword','sword','blade'] as const
const hits = new Set(['去','回','劈','扫','蛊','爆','霆','余','环','束'])
const r=(n:number)=>Math.round(n*1e5)/1e5
const keys=(o:any)=>Object.keys(o).sort()

const seed=17
function fixture():GameState {
 const a=createInitialState(seed)
 const sg=readStarGuardians(a)
 let s={...a,grandTowerScale:600,realmIndex:6,realmSubStage:1,minorSubStage:1,
   bestTowerWave:350,towerPeakWave:350,heartDemonGauge:0,spiritStones:36000,spirit:3600,
   unlockedSystems:REALMS[6].unlocksSystems,spiritFire:'lotus',spiritFires:['lotus'],pillToxicity:40,
   ownedRelics:[...new Set([...a.ownedRelics,...Object.values(RELIC_MAP).filter(x=>x.gearSet).map(x=>x.id)])],
   battlePillSlots:[null,null],pills:Object.fromEntries(drugs.map(d=>[d,12])),
   daoTiers:Object.fromEntries(DAO_IDS.map(d=>[d,6])),starGuardians:{...sg,activeSquad:[],activeReflections:[]},
   relicLifetime:undefined
 } as GameState
 for(const key of ['wu_yong','bai_ningbing','chen_yi'] as const) {
   const g=grantGuardianCopy(s.starGuardians!,key).sg
   s.starGuardians={...g,owned:{...g.owned,[key]:{...g.owned[key]!,rank:7,natalGuLevel:20,apertureCount:3,engraveLevel:0}}}
 }
 return s
}
const base=fixture()
const frontier=(s:GameState,floor:number)=>{const x={...s,bestTowerWave:floor-1,towerPeakWave:floor-1};assert(openInkFloor(x,floor));return x}
const setup=(s:GameState,form:typeof forms[number]='sword',stance:'A'|'B'='A',floor=365,dao:any=null)=>makeHordeSetup(frontier(s,floor),{form,stance,auto:true,ecology:true,attachedDao:dao},floor)
function equipSet(idx:number,n:number) {
 let s={...base};const set=GEAR_SETS[idx]
 for (let i=0;i<n;i++) {
  const k=Object.values(RELIC_MAP).find(x=>x.gearSet===set.id&&x.slot===RELIC_SLOTS[i])?.id
  assert(k);const patch=equipRelicSlot(s,RELIC_SLOTS[i],k);assert(patch);s={...s,...patch}
 }
 const active=activeGearSets(s).find(x=>x.id===set.id)
 assert.equal(!!active?.two,n>=2);assert.equal(!!active?.four,n>=4)
 return s
}
function run(q:InkSetup, horizon=2160, preset?:(s:ReturnType<typeof createArena>)=>void) {
 const s=createArena(q);preset?.(s)
 const charge=r(s.player.charge), shield=r(s.player.shield),hp=r(s.player.hp)
 const series:Record<string,number>={},first:Record<string,number>={}
 let eroded=0, guarded=0, frost=0, poison=0, arrayInside=0,arenaActiveTicks=0,tornado=0,tree=0,openn=0,low=0
 let firstArt:number|null=null,firstQ:number|null=null,firstBreak:number|null=null
 let maxTargets=0,totalTargets=0,actions=0,miss=0,nextQ:number|null=null,at=0,score=0,primaryDmg=0
 let firstMain:number|null=null
 const firstTargets:number[]=[]
 for (let i=0;i<horizon&&s.status==='running';i++) {
   stepArena(s,1)
   const live=s.enemies.filter(e=>e.spawnTick<=s.tick&&e.hp>0)
   if(live.length)arenaActiveTicks++
   if(live.some(e=>(e.erosionUntil??0)>s.tick))eroded++
   if(s.player.shield>0)guarded++
   if(live.some(e=>e.openUntil>s.tick))openn++
   if((s.frozenUntil??0)>s.tick)frost++
   if(live.some(e=>e.venomUntil>s.tick||(e.mireUntil??0)>s.tick))poison++
   if(s.daoState?.dao==='cave_world'&&Math.hypot(s.player.x-s.daoState.arrayCenter.x,s.player.y-s.daoState.arrayCenter.y)<=2.35)arrayInside++
   if(s.zones?.some(z=>z.kind==='tornado'&&z.until>s.tick))tornado++
   if(s.zones?.some(z=>z.kind==='heal_tree'&&z.until>s.tick))tree++
   if(s.player.hp<=s.player.maxHp*.35)low++
   const targets=new Set<number>()
   if(s.tally.casts && firstArt===null)firstArt=s.tick
   if(s.tally.q && firstQ===null)firstQ=s.tick
   if(s.tally.q>=2&&nextQ===null)nextQ=s.tick
   if(s.tally.breaks&&firstBreak===null)firstBreak=s.tick
   while(at<s.log.length) {
     const e=s.log[at++];series[e.kind]=(series[e.kind]??0)+1;first[e.kind]??=e.tick
     if(e.actual>0&&e.target>0)score+=e.actual
     if(hits.has(e.kind)&&!e.q&&isPrimaryPulse26(e)) {
      if(e.phase==='空')miss++
      if(e.target>0&&e.actual>0){targets.add(e.target);primaryDmg+=e.actual;firstMain??=e.tick}
     }
   }
   if(targets.size){actions++;totalTargets+=targets.size;maxTargets=Math.max(maxTargets,targets.size);if(firstTargets.length<6)firstTargets.push(targets.size)}
 }
 return {end:s.status==='running'?'observation_cut':s.status,ticks:s.tick,attack:r(s.config.attack),frequency:s.config.frequency,quote:q.budget? r(q.budget.targetDps):null,
   hp0:hp,hp:r(s.player.hp),shield0:shield,shield:r(s.player.shield),charge0:charge,stage:q.daoAttach?.stage??null,
   firstMain,firstArt,firstQ,secondQ:nextQ,firstBreak,breaks:s.tally.breaks,interrupts:s.tally.interrupts,
   maxTargets,meanTargets:actions?r(totalTargets/actions):null,totalTargets,actions,miss,firstTargets,damage:r(score),mainDamage:r(primaryDmg),
   coverageTicks:{enemyEroded:eroded,hasLiveEnemy:arenaActiveTicks,shield:guarded,enemyOpen:openn,freeze:frost,poisonAny:poison,insideOwnArray:arrayInside,tornado,tree,lowHp:low},
   eventCounts:Object.fromEntries(keys(series).map(k=>[k,series[k]])),firstTicks:Object.fromEntries(keys(first).map(k=>[k,first[k]])) }
}

const liveForms=[],galleries=[],attachments=[],gear=[],medicine=[],synergies=[]
// Different stances/forms are legal UI plan choices, not rerolled opponents. F365=slot15 hard wall and F364=ordinary stage.
for(const floor of [364,365])for(const f of forms)for(const st of styles) {
 const q=setup(base,f,st,floor)
 const rec=run(q,ARENA_LIMIT)
 liveForms.push({floor,form:f,stance:st,...rec})
}
// Meter-only bench: two equal layouts, six full-health static targets, same attack/frequency,
// no guardian, auto-Q or ultimate; real step/contacts, but not a natural encounter. True hitbox geometry is not inferred from DPS.
const galleryShapes={line:[[1.9,0],[2.4,.1],[2.9,-.1],[3.4,.1],[3.9,-.1],[4.4,0]],fan:[[2.4,0],[0,2.9],[-2.4,0],[0,-2.9],[4,4],[-4,-4]]}
for(const f of forms)for(const st of styles)for(const [shape,xy] of Object.entries(galleryShapes)) {
 const baseQ=setup(base,f,st,364);const q={...baseQ,auto:false,player:{...baseQ.player,attack:100,speed:1,crit:0,critDamage:1,hp:100000,dodge:0},enemy:{...baseQ.enemy,attack:1}}
 const s=createArena(q);s.player.x=0;s.player.y=0
 const template=s.enemies[0];s.enemies=xy.map(([x,y],j)=>({...template,id:j+1,x,y,role:'追',archetype:undefined,radius:.12,hp:1e8,maxHp:1e8,maxPoise:10000,poise:10000,spawnTick:0,nextCast:1e6,abilityCd:1e6}))
 // No summon queue should obscure which of the six fixed IDs was touched. Freeze positions every tick, before real movement/impact.
 let idx=0;const counts:number[]=[],ticks:number[]=[],names:string[]=[],seen=new Set<number>();let hitsTotal=0,miss=0
 for(let tick=0;tick<480 && s.status==='running';tick++) {
  s.enemies.forEach((e,j)=>{if(j<6){[e.x,e.y]=xy[j];e.kx=e.ky=0}});s.player.x=0;s.player.y=0
  stepArena(s,1)
  const byPart=new Map<string,Set<number>>()
  for(;idx<s.log.length;idx++){const e=s.log[idx];if(!hits.has(e.kind)||e.q||!isPrimaryPulse26(e))continue
   if(e.phase==='空'){miss++;continue} if(e.target<1||e.target>6||e.actual<=0)continue
   const bag=byPart.get(e.kind)??new Set<number>();bag.add(e.target);byPart.set(e.kind,bag);seen.add(e.target)}
  for(const [k,bag] of byPart){counts.push(bag.size);ticks.push(s.tick);names.push(k);hitsTotal+=bag.size}
 }
 galleries.push({form:f,stance:st,shape,ticks,move:names,targetsPerBeat:counts,firstDistinctTargets:seen.size,hitsTotal,miss})
}
for(const dao of DAO_IDS){
 for(const tier of [1,3,...(dao==='alchemy_sage'||dao==='meridian_innate'?[4]:[6]),7]){
  const s={...base,daoTiers:{...base.daoTiers,[dao]:tier}};const q=setup(s,'thunder','B',364,dao)
  assert.equal(q.daoAttach?.dao,dao)
  attachments.push({dao,tier,release:q.daoAttach?.release,mastery:q.daoAttach?.masteryScale,...run(q)})
 }
}
for(const [idx,set] of GEAR_SETS.entries())for(const n of [0,2,4]){
 const s=equipSet(idx,n),q=setup(s,setForm[idx],'A',364)
 gear.push({set:set.id,count:n,form:setForm[idx],matching:q.formTraits?.id===inkForms[q.form],gear:Object.fromEntries(Object.entries(q.gear??{}).filter(([,v])=>!!v)),description:set.bonuses,...run(q)})
}
// Keep the same 4 poison pieces; only change plan. Tests 'poison breaks armor' vs actual sword-only resonance gate.
for(const f of ['sword','gu'] as const){const n=4,s=equipSet(1,n),q=setup(s,f,'B',364);gear.push({set:'jiuyou_tag_control',count:n,form:f,...run(q)})}
for(const drug of ['none',...drugs])for(const n of drug==='none'?[0]:[1,2]){
 const s={...base,battlePillSlots:(n===0?[null,null]:n===1?[drug,null]:[drug,drug]) as GameState['battlePillSlots']}
 const {used,spent,effects}=inkMedicine(s,365)
 assert.equal(used.length,n);assert.equal(spent.length,n)
 const q=setup(s,'sword','A',365)
 medicine.push({drug,n,used,spent,effects,entry:'selected',...run(q,ARENA_LIMIT)})
 if(n===1){const a=autoHordeSetup(frontier(s,365),{form:'sword',stance:'A',auto:true,ecology:true,attachedDao:null},365)
  assert.equal(a.pills.length,0);medicine.push({drug,n,used:a.pills,entry:'autoHordeSetup',...run(a,ARENA_LIMIT)})}
}
const preserveState={...equipSet(5,4),battlePillSlots:['battle_focus','battle_focus'] as GameState['battlePillSlots']}
const preserve=[0.349999,.35].map(rand=>{const x=prepareBattleMedicine(preserveState,()=>rand);return {rand,spent:x.spent,used:x.used,effects:x.effects}})
for(const floor of [364,365])for(const g of [null,'wu_yong','bai_ningbing','chen_yi'] as const)for(const [form,dao] of [['thunder','cave_world'],['gu','alchemy_sage'],['blade','meridian_innate']] as const) {
 const s={...base,starGuardians:{...base.starGuardians!,activeSquad:g?[g]:[]}}
 const q=setup(s,form,'B',floor,dao)
 if(g)assert(q.starSquad?.members.some(x=>x.id===g))
 synergies.push({floor,guardian:g,dao,form,...run(q,1800)})
}

// Graduation bracket: use true primary original metadata, not a raw attack injection. Same physical
// inventory inside each band; this is a funded profile, not 120 levels allegedly bought on screen.
const ladder=[]
for(const [level,stars,minor] of [[50,2,1],[120,5,3]]) {
 const x={...base,minorSubStage:minor,realmSubStage:minor===3?2:1,relicStars:{...base.relicStars,relic_wooden_sword:stars}} as GameState
 const bag=readLifetime(x),o=bag.items.find(z=>z.id===bag.slots.weapon);assert(o&&o.species==='relic_wooden_sword')
 o.enhance=level;o.stars=stars;x.relicLifetime=bag
 for(const floor of [364,365])for(const form of forms)for(const stance of styles){
  const q=setup(x,form,stance,floor),v=run(q,ARENA_LIMIT)
  ladder.push({level,stars,minor,floor,form,stance,end:v.end,ticks:v.ticks,firstQ:v.firstQ,firstArt:v.firstArt,firstBreak:v.firstBreak,meanTargets:v.meanTargets,damage:v.damage,hp:v.hp,quote:v.quote})
 }
}
// Source-path ablation, not measured natural proc frequency: place Chen's already-cast tree on a
// full-HP bearer for one real 30th tick; inspect each shield pool separately; direct alchemy heal is a positive control.
const treePulse=[]
for(const dao of [null,'alchemy_sage'] as const)for(const gu of [9,10]){
 const sg=base.starGuardians!, chen={...sg.owned.chen_yi!,natalGuLevel:gu}
 const state={...base,starGuardians:{...sg,activeSquad:['chen_yi'] as const,owned:{...sg.owned,chen_yi:chen}}} as unknown as GameState
 const q=setup(state,'sword','A',364,dao),a=createArena({...q,auto:false});const ch=a.guardians!.find(g=>g.id==='chen_yi')!
 assert.equal(ch.guLevel,gu);a.tick=29;a.blueShield=0;a.player.shield=0;a.player.hp=a.player.maxHp
 a.zones??=[];a.zones.push({id:++a.nextZoneId,kind:'heal_tree',x:a.player.x,y:a.player.y,radius:3.2,until:200,ownerId:'chen_yi',color:'#fff',power:1,swallowedShots:0})
 stepArena(a,1)
 const afterTree={normal:r(a.player.shield),blue:r(a.blueShield??0)}
 healWithDaoOverflow(a,a.player.maxHp*.032)
 treePulse.push({dao,gu,tick:a.tick,maxHp:r(a.player.maxHp),afterTree,afterDirectEqualHeal:{normal:r(a.player.shield),blue:r(a.blueShield??0)}})
}
// One legal pickup boundary for the shop-speed copy claim; no other change to its input or elapsed ticks.
const goldPulse=[]
for(const speed of [1,2])for(const coins of [0,1,20]){
 const q=setup(base,'sword','A',364,'market_tycoon'),a=createArena({...q,auto:false,player:{...q.player,speed}})
 a.pickups=Array.from({length:coins},()=>({kind:'gold_drop' as const,x:a.player.x,y:a.player.y,until:960}))
 const before=nextMove(a).at
 stepArena(a,1)
 goldPulse.push({speed,coins,stacks:a.daoState?.stacks,frequency:a.config.frequency,nextAtBefore:before,nextAtAfter:nextMove(a).at,damageMult:r(daoAspectDamageMult(a))})
}
assert.deepEqual(treePulse.map(v=>v.afterTree.normal),[0,0,0,0])
assert(treePulse[3].afterTree.blue>0&&treePulse[3].afterDirectEqualHeal.normal>0)
for(const off of [0,3]){assert.equal(goldPulse[off].frequency,goldPulse[off+2].frequency);assert.equal(goldPulse[off].nextAtAfter,goldPulse[off+2].nextAtAfter);assert(goldPulse[off+2].damageMult>1)}
const moves=Object.fromEntries(BATTLE_FORMS.map(f=>[f,BATTLE_MOVES[f]]))
console.log(JSON.stringify({schema:'14G5/W1-B/4',base:'14891402409462bacffde61cc5507634e59dd128',hz:ARENA_HZ,seed,
  methods:{live:'makeHordeSetup → createArena → stepArena; synthetic inventory, untouched encounter; 364/365, same fixed owned roster and form/stance toggles',gallery:'480 ticks; six controlled targets, restored coordinates each tick, nominal attack=100/frequency=100; no manual inputs, guardian or ultimate; not a frontier win test',coverage:'ticks within each separately reported observation; multi-flag overlap is not uptime contribution',meanTargets:'distinct targets per successful native primary attack tick; misses reported separately; does not include Q/derived hits',cut:'observation_cut is not timeout/defeat; no inferred winner',dose:'spent is seeded preparation receipt, not a written inventory transaction'},moves,galleryShapes,liveForms,galleries,attachments,gear,medicine,preserve,synergies,ladder,treePulse,goldPulse}))
