// Read-only V13 facts + separate V15 assignment/receipt contract checker. No store, OS clock or reward write.
import assert from 'node:assert/strict'
import { kits } from './w2-a-kits'
import { STAR_GUARDIANS, type GuardianId } from '../../../src/data/starGuardians'
import { COMBAT_FORMS, type CombatFormId } from '../../../src/engine/combat/combatForm'
import { WORLD_BOSS_SPECS, WORLD_BOSS_TICKET_REGEN_MS, WORLD_BOSS_SWEEP_RATIO } from '../../../src/data/playerLoopContract'
import { GRAND_ABYSS_START, grandStageHpBudget, toGrandStageRef } from '../../../src/data/grandTowerContract'
import { readWorldBossState, getWorldBossAvailability, worldBossTicketCap } from '../../../src/engine/worldBossMetaEngine'
import { ROGUELIKE_BOONS } from '../../../src/data/towerBoons'
import { TOWER_EVENTS } from '../../../src/data/towerEvents'
import { createInitialState } from '../../../src/engine/saveEngine'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { createArena, stepArena, inkResult, rollChainEncounter, ARENA_HZ } from '../../../src/engine/towerInk'
const src = '14891402409462bacffde61cc5507634e59dd128'
const tracks=['T1','T2','T3','T4'] as const, questions=['Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8'] as const
type Track = typeof tracks[number]; type Q = typeof questions[number]; type Route = [Track,Q,CombatFormId];
type Job = [GuardianId,string,Route,Route,Q,string,string];
const sw='flying_sword',hm='heavy_melee',th='thunder_cast',ve='venom_aura',or='orbit_array'
// Main/alternate are falsifiable proposals, not "current skill implemented" or observed win labels.
const jobs:Job[]=[
 ['long_gong','LG_INTERCEPT',['T3','Q8',or],['T1','Q4',hm],'Q5','拦到原本将命中主角的弹 ID；救下下个动作','无弹孤王'],
 ['feng_jiuge','FJ_RELAY',['T1','Q6',or],['T4','Q3',sw],'Q4','递音前移的第一次小技先于读条，或落进同一破定窗','受援人先亡、瞬杀早于接拍'],
 ['chen_yi','CY_LANTERN',['T3','Q4',or],['T4','Q7',ve],'Q5','把倒地星灯拉到可救距离，救起本人才能处理下一波召唤','无减员的持续单桩'],
 ['bo_qing','BQ_FRACTURE',['T2','Q3',hm],['T1','Q5',sw],'Q1','记录同一目标首次破定到有效点杀的间隔','零散小怪不够形成单点窗口'],
 ['bai_ningbing','BN_FROST',['T3','Q8',sw],['T4','Q2',or],'Q5','凝弹后真正穿过原危险线而非只挂慢速标记','无弹的长线单体'],
 ['zi_shan','ZS_INTERRUPT',['T2','Q6',th],['T1','Q4',sw],'Q1','可断预警确实取消；无预警不预付收益','无读条的密群'],
 ['wu_yong','WY_GATHER',['T1','Q1',ve],['T2','Q7',or],'Q5','风眼移入射程的不同活体数；骨兵或小怪不含王本体','锚定孤王免拉'],
 ['lu_weiyin','LW_WALL',['T4','Q4',or],['T3','Q8',hm],'Q2','挡下实际一击且墙体付出耐久，近身者得以转位','远后排绕过墙'],
 ['hei_loulan','HL_BREACH',['T1','Q3',th],['T2','Q7',hm],'Q2','使壳露出并使下一击命中；有壳的召唤护卫先被拆掉','远射者不入近圈'],
 ['dongfang_changfan','DF_ORB',['T4','Q6',th],['T1','Q2',ve],'Q4','球从出生到被接走；接给位于远侧的实际受援人','瞬杀早于接球'],
 ['qihai_laozu','QH_RETURN',['T2','Q8',or],['T3','Q6',sw],'Q5','实际入射弹→接住→反核/回击；分记是否救人','无弹不制造虚拟弹'],
 ['chu_du','CD_ANCHOR',['T3','Q4',hm],['T2','Q5',ve],'Q8','受压时守过下一拍或令对方错过一次冲锋','多角弹幕不靠单线锁位解决'],
 ['xing_su','XS_GRID',['T4','Q2',sw],['T1','Q1',or],'Q5','换一次落格后命中的不同目标数；不复制主攻','单体静桩换格无收益'],
 ['hong_lian','HLT_REWIND',['T3','Q4',sw],['T4','Q8',th],'Q3','留痕回位后避开已预警一击并离开弹道','回位不移除敌壳'],
 ['you_hun','YH_CHAIN',['T2','Q7',ve],['T1','Q1',th],'Q5','吞弹或小怪真实死亡后爆及另一独立活体；上限不续链','无弹无从属的独体'],
]
assert.deepEqual(jobs.map(x=>x[0]),STAR_GUARDIANS.map(g=>g.id))
const forms=Object.keys(COMBAT_FORMS) as CombatFormId[]
const edges=jobs.flatMap(([id,primitive,main,alt,dead,metric,counter])=>[main,alt].map(([t,q,f],i)=>({id,primitive,rank:i?'alternate':'primary',track:t,q,form:f,dead,metric,counter})))
assert.equal(edges.length,30)
const conditions:Record<string,string>={'bo_qing:Q5':'孤王有可重复原生破定机会；不可破定的纯木桩不成立'}
for(const j of jobs) {
 const k=kits.find(k=>k.id===j[0]);assert(k && k.primitive===j[1])
 for(const route of [j[2],j[3]]){assert(!k.weakness.includes(route[1]));assert(k.questions.includes(route[1])||conditions[j[0]+':'+route[1]])}
 assert(k.weakness.includes(j[4])&&!k.questions.includes(j[4]))
}
const vuln=(items:typeof edges)=>questions.filter(q=>!items.some(e=>e.q===q))
const check=(items:typeof edges)=>({unsolved:vuln(items),remainingEdges:items.length})
const removeOne=STAR_GUARDIANS.map(g=>({omit:g.id,...check(edges.filter(e=>e.id!==g.id))}))
const removeForm=forms.map(f=>({omit:f,...check(edges.filter(e=>e.form!==f))}))
const removeFaction=[...new Set(STAR_GUARDIANS.map(g=>g.faction))].map(f=>({omit:f,...check(edges.filter(e=>STAR_GUARDIANS.find(g=>g.id===e.id)!.faction!==f))}))
assert(removeOne.every(r=>!r.unsolved.length) && removeForm.every(r=>!r.unsolved.length),JSON.stringify({removeOne,removeForm}))
for(const e of edges){assert.notEqual(e.q,e.dead);assert(forms.includes(e.form));assert(tracks.includes(e.track));}
const formGrid=jobs.map(([id,primitive,main,alt,dead,metric,counter])=>({id,primitive,main,alternate:alt,dead,metric,counter,
  alternateCondition:conditions[id+':'+alt[1]]??null,formCells:Object.fromEntries(forms.map(f=>[f,f===main[2]?'P':f===alt[2]?'S':null]))}))
const rotation:Q[][]=[['Q1','Q6'],['Q2','Q8'],['Q3','Q7'],['Q4','Q5']]
const rotate=(n:number)=>Number.isSafeInteger(n)&&n>=0?rotation[n%4]:null
assert.equal(rotate(-1),null);assert.equal(rotate(Infinity),null)
const cycles=Array.from({length:28},(_,d)=>({day:d+1,preview:rotate(Math.floor(d/7))}))
const missing=jobs.filter(x=>!cycles.some(c=>c.preview?.includes(x[2][1])))
assert(!missing.length)
// An open rotation is a preview emphasis, never the only day a mentor can be practiced.
const schedules=[[],[0],[6,13,20,27],Array.from({length:28},(_,d)=>d)].map(days=>({
  visits:days.length,liveQuestionIds:[...new Set(days.flatMap(d=>cycles[d].preview??[]))],
  archiveAvailableQuestionIds:days.length?[...questions]:[],
  compulsoryTrackEntries:0,extraScheduledClaims:0,newCurrency:0,
}))
const nativeState=createInitialState(7); nativeState.bestTowerWave=400; nativeState.towerPeakWave=400
const start=1_000_000; nativeState.worldBoss=readWorldBossState(nativeState,start)
const ticketCheck=[0,12,24,48,72,168].map(h=>({elapsedHours:h,tickets:readWorldBossState(nativeState,start+h*3600_000).tickets}))
const sg=structuredClone(nativeState);sg.worldBoss!.records.vermilion_phoenix={bestBarsBroken:0,totalRaids:0,lifeSlain:false,everSlain:false,claimedBarMilestones:[]}
const noHistory=getWorldBossAvailability(sg,'vermilion_phoenix',start)
sg.worldBoss!.records.vermilion_phoenix!.bestBarsBroken=1
const withHistory=getWorldBossAvailability(sg,'vermilion_phoenix',start)
assert(!noHistory.canSweep && withHistory.canSweep && !withHistory.canTrueKill)
function intrusion(stage:number,gauge:number,life:number,frontier:number){
 const st=createInitialState(7)
 Object.assign(st,{realmIndex:1,grandTowerScale:600,bestTowerWave:frontier,towerPeakWave:frontier,heartDemonGauge:gauge,reincarnationCount:life,caveLeylines:[]})
 const raw=makeHordeSetup(st,{...st.towerInk,auto:true,form:'sword',stance:'A',ecology:true},stage)
 const ref=toGrandStageRef(stage), p=raw.player
 const predicted=Math.min(2.4,Math.max(.15,raw.enemy.hp/(Math.max(1,p.attack*p.speed*(1+p.crit*(p.critDamage-1)))*grandStageHpBudget(ref.slot))))
 // Native towerActions.ts roll; deliberately synthetic frontier, not a natural clear or owner award.
 const seed=(Math.imul(stage,0x6d2b79f5)^Math.imul(life+1,0x9e3779b1))>>>0
 const entry=rollChainEncounter(st,stage,predicted,seed)
 const locked=rollChainEncounter({...st,...entry.patch},stage,predicted,seed^123)
 const setup=entry.intrusion?{...raw,demonIntrusion:{kind:entry.intrusion,seed:entry.seed}}:raw
 const a=createArena(setup)
 const initialIntruders=a.enemies.filter(e=>e.intrusion).map(e=>e.intrusion)
 while(a.status==='running')stepArena(a)
 const res=inkResult(a)
 return {stage,gauge,life,frontier,seed,qualified:entry.qualified,locked:locked.seed===entry.seed,rolled:entry.intrusion,initialIntruders,hz:ARENA_HZ,
 endTick:a.tick,status:a.status,won:res.won,intrusionOutcome:res.intrusionOutcome??null,issuerCredited:false}
}
const demonRuns=[0,30,70,100].flatMap(g=>[0,1].flatMap(life=>[28,29].map(frontier=>intrusion(29,g,life,frontier))))
assert(demonRuns.length===16 && demonRuns.every(r=>r.qualified?r.locked:true))
assert(demonRuns.filter(r=>!r.qualified).every(r=>r.rolled===null && r.intrusionOutcome===null))
// This candidate routes an authenticated pre-existing owner's receipt once; it does not pay rewards.
// The engine-origin snapshot below is synthetic test input, never accepted as proof of production support.
type Claim = {run:string;owner:'tower'|'boss'|'demon'|'variant';evt:string;scope:'paid'|'trial'|'replay'|'sweep';terminal:boolean}
const authority:Claim[]=[
 {run:'r1',evt:'frontier#29',owner:'tower',scope:'paid',terminal:true},
 {run:'r1',evt:'locked-intrusion#29',owner:'demon',scope:'paid',terminal:true},
 {run:'r2',evt:'boss#first-bar',owner:'boss',scope:'paid',terminal:true},
 {run:'r3',evt:'floor#601',owner:'variant',scope:'paid',terminal:true}
]
function gate(c:Claim,seen:Set<string>){
 const authorized=authority.find(a=>a.run===c.run && a.evt===c.evt && a.owner===c.owner)
 if(!authorized || !c.terminal || c.scope!==authorized.scope)return false
 const k=JSON.stringify([c.run,c.evt,c.owner]);if(seen.has(k))return false;seen.add(k);return true
}
const seen=new Set<string>(),tests:{name:string,expected:boolean,actual:boolean}[]=[]
function probe(name:string,c:Claim,expect:boolean){const a=gate(c,seen);tests.push({name,expected:expect,actual:a});assert.equal(a,expect,name)}
for(const c of authority){
 for(const scope of ['trial','replay','sweep'] as const) probe(c.evt+':'+scope,{...c,scope},false)
 probe(c.evt+':early',{...c,terminal:false},false)
 probe(c.evt+':different-run',{...c,run:'other'},false)
 probe(c.evt+':spoof-owner',{...c,owner:c.owner==='tower'?'variant':'tower'},false)
 probe(c.evt+':legitimate',c,true);probe(c.evt+':duplicate',c,false)
}
const omitPairs=STAR_GUARDIANS.flatMap(g=>forms.map(f=>({omitHero:g.id,omitForm:f,...check(edges.filter(e=>e.id!==g.id&&e.form!==f))})))
const strictNoConditional=STAR_GUARDIANS.map(g=>({omit:g.id,...check(edges.filter(e=>e.id!==g.id&&!conditions[e.id+':'+e.q]))}))
const oneStarter=['long_gong','wu_yong','bo_qing'].map(id=>({id,...check(edges.filter(e=>e.id===id))}))
const proofRules=[
 ['threatened_shot_absorbed','unique_projectile',1],['window_cast_advanced','tick',12],['ally_saved_to_next_action','ally',1],
 ['poise_window_strike','distinct_opening',1],['frozen_shot_route_crossed','unique_projectile',1],['live_cast_interrupted','unique_cast',1],
 ['victim_relocated_into_hit','unique_enemy',1],['wall_breaks_live_line','unique_trajectory',1],['crack_open_then_followhit','unique_opening',1],
 ['orb_collected_before_counter','unique_orb',1],['real_shot_released_at_core','unique_projectile',1],['frontline_next_action_retained','action',1],
 ['grid_shift_adds_new_target','unique_enemy',1],['return_avoids_resolved_impact','unique_hazard',1],['secondary_live_victim_hit','unique_enemy',1]
] as const
type Witness={issuer:string,kind:string,unit:string,budget:string,pairBudget:string,stage:string,pairStage:string,seed:number,pairSeed:number,entity:string,delta:number,source:'native'|'guide',terminal:boolean}
function passes(id:string,run:Witness) {
 const i=jobs.findIndex(r=>r[0]===id);if(i<0)return false
 const [kind,unit,min]=proofRules[i]
 return run.source==='native'&&run.terminal&&run.issuer===id&&run.kind===kind&&run.unit===unit&&
   run.budget!==''&&run.budget===run.pairBudget&&run.stage!==''&&run.stage===run.pairStage&&run.seed===run.pairSeed&&run.entity!==''&&Number.isFinite(run.delta)&&run.delta>=min
}
const proofTests=jobs.map((j,i)=>{
 const [kind,unit,min]=proofRules[i], baseline:Witness={issuer:j[0],kind,unit,budget:'v13-shadow-quote',pairBudget:'v13-shadow-quote',stage:'same-stage',pairStage:'same-stage',seed:17,pairSeed:17,entity:'object-in-run',delta:min,source:'native',terminal:true}
 const mutations={zero:{delta:0},noEntity:{entity:''},otherBudget:{pairBudget:'other'},otherStage:{pairStage:'other'},otherSeed:{pairSeed:18},emptyBudget:{budget:'',pairBudget:''},early:{terminal:false},wrongUnit:{unit:'score'},paperOnly:{source:'guide' as const},anotherActor:{issuer:'unlisted'},nonfinite:{delta:NaN}}
 const accepted=passes(j[0],baseline)
 const falsePositives=Object.entries(mutations).filter(([,m])=>passes(j[0],{...baseline,...m})).map(x=>x[0]);assert(accepted&&!falsePositives.length)
 return {id:j[0],kind,unit,min,positive:accepted,syntheticNegativeCount:Object.keys(mutations).length,falsePositives}
})
const allowedOnThreeStarters=check(edges.filter(e=>['long_gong','wu_yong','bo_qing'].includes(e.id)))
const data={
 protocol:'14g5/w2d/1',source:src,
 v13:{sourceIdentity:{guardians:STAR_GUARDIANS.map(g=>g.id),forms,boonCatalog:ROGUELIKE_BOONS.length,eventsCatalog:TOWER_EVENTS.length,abyssStart:GRAND_ABYSS_START},
   bossTickets:{regenHours:WORLD_BOSS_TICKET_REGEN_MS/3600000,cap:worldBossTicketCap(nativeState),sweepRatio:WORLD_BOSS_SWEEP_RATIO,ticketCheck,noHistory,withHistory},
   bosses:WORLD_BOSS_SPECS.map(b=>({boss:b.id,mechanic:b.mechanic,raid:b.raidUnlockStage,kill:b.killUnlockStage})),
   heartDemonRuns:demonRuns,scope:'16 deterministic fixture fights; no qualification, spending or natural win claim beyond shown native call outputs'},
 candidate:{coverageKind:'finite design assignment, not victory proof',tracks,questions,formGrid,edges,forms:forms.map(f=>({id:f,primary:edges.filter(e=>e.form===f&&e.rank==='primary').length,alternate:edges.filter(e=>e.form===f&&e.rank==='alternate').length})),
   rotation,cycles,schedules,removeOne,removeForm,removeFaction,omitPairs,conditions,strictNoConditional,oneStarter,allowedOnThreeStarters,receipts:tests,proofTests,additionalCurrencies:[],additionalDailyTimers:[],
   negative:{sameEventNotAnotherReward:!gate(authority[0],seen),absentWeakness:jobs.every(x=>edges.every(e=>e.id!==x[0]||e.q!==x[4])),emptyRoster:check([])},
   releaseGate:'not satisfied by assignment. Require paired equal-cost native observation with counter and component ablation for every main seat; publish unresolved before rollout.'}}
console.log(JSON.stringify(data,null,2))
