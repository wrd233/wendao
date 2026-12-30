// W2-C. All economy and qualification probes use the production code. The alternative interaction trace is a DESIGN model.
// From repo root: esbuild --bundle --platform=node --format=esm -> node. Read only; writes stdout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {calculateOfflineProgress,offlineEfficiencyCap} from '../../../../src/engine/offlineEngine';
import {offlineReturnFacts} from '../../../../src/engine/offlineReturnEngine';
import {previewIdleChest,claimIdleChestPatch} from '../../../../src/engine/idleChestEngine';
import {getWorldBossAvailability,readWorldBossState,settleWorldBossBattlePatch,sweepWorldBossPatch,worldBossTicketCap} from '../../../../src/engine/worldBossMetaEngine';
import {WORLD_BOSS_SPECS,WORLD_BOSS_BAR_MILESTONES,WORLD_BOSS_DAILY_TICKETS,WORLD_BOSS_TICKET_CAP,WORLD_BOSS_TICKET_REGEN_MS,WORLD_BOSS_SWEEP_RATIO} from '../../../../src/data/playerLoopContract';
import {REALMS} from '../../../../src/data/realms';
import {seededRandom} from '../../../../src/utils/random';
import {herbBill,furnaceReserveStop} from '../../../../src/engine/alchemyEngine';
import {PILL_MAP} from '../../../../src/data/pills';
import {caveCareOf,tendCave} from '../../../../src/engine/farmEngine';
import {bazaarRerollCost} from '../../../../src/engine/bazaarEngine';
import type {GameState} from '../../../../src/types/game';
const clock=Date.UTC(2026,11,30,4),day=86400,hour=3600,seed=1462503;
Date.now=()=>clock; Math.random=seededRandom(seed);
const base='14891402409462bacffde61cc5507634e59dd128';
const w1Path='docs/design/14g6/w1-b/friction.json';
const raw=fs.readFileSync(w1Path),w1=JSON.parse(raw.toString());
const futureRules=JSON.parse(fs.readFileSync('docs/design/14g6/w1-e/rules.json','utf8'));
assert(w1.profiles.length===18&&new Set(w1.profiles.map(p=>p.stageId+'/'+p.minutes)).size===18);
assert(futureRules.rules.length===8);
const seedFor=()=>seededRandom(seed);
const round=(v:number)=>Math.round(v*1000)/1000;
const merge=(a:GameState,p:Partial<GameState>|null)=>p?{...a,...p}:a;
const boss=WORLD_BOSS_SPECS[0].id;
function fixture(wave:number,realm:number,lives:number,bars=8):GameState {
 const s=createGrandInitialState(clock);
 let x={...s,bestTowerWave:wave,lifeManualTowerWave:wave,towerPeakWave:wave,towerRewardWave:wave,imprintedSweepWave:wave,heartDemonFrontier:wave,realmIndex:realm,reincarnationCount:lives-1,
   unlockedSystems:[...new Set([...s.unlockedSystems,...REALMS[realm].unlocksSystems])],towerAuto:{...s.towerAuto,enabled:false}};
 if(wave>=WORLD_BOSS_SPECS[0].raidUnlockStage)x={...x,worldBoss:{...readWorldBossState(x,clock),tickets:0,records:bars?{[boss]:{bestBarsBroken:bars,totalRaids:4,everSlain:false,lifeSlain:false,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(i=>i<=bars)}}:{}}};
 return x;
}
const caps={5:{entries:3,clicks:10,repeats:1,seconds:300,minBase:0.80},15:{entries:4,clicks:18,repeats:2,seconds:900,minBase:0.95},45:{entries:6,clicks:34,repeats:3,seconds:2700,minBase:0.95}};
const axisNames={qi:'修为',spirit:'神识',stones:'灵石（已实现净入库）',essence:'器魄',guard:'请星令',crystals:'已证日讨魂晶',boxes:'封存所得的待开匣数（不折钱）'};
const mats=['guMortal','guImmortal','guVenerable','apertureMat','sandCyan','starJade'] as const;
Object.assign(axisNames,{guMortal:'凡蛊材',guImmortal:'仙蛊材',guVenerable:'尊蛊材',apertureMat:'仙窍料',sandCyan:'青砂',starJade:'星玉',immortalSource:'仙源'});
function wallet(s:GameState){return {...Object.fromEntries(mats.map(k=>[k,s.starGuardians?.materials[k]??0])),immortalSource:s.immortalSource??0,qi:s.qi,spirit:s.spirit,stones:s.spiritStones,essence:s.relicEssence,guard:s.immortalSeekTokens,crystals:s.worldBoss?.crystals??0,boxes:s.heartDemonPool?.pendingBoxes?.length??0};}
function diff(a:GameState,b:GameState){const x=wallet(a),y=wallet(b);return Object.fromEntries(Object.keys(x).map(k=>[k,round(y[k]-x[k])]));}
function settle(s:GameState,hours:number){
 const z=calculateOfflineProgress(s,hours*hour,seedFor(),true),post=merge(s,z.nextState);
 const facts=offlineReturnFacts(post,z.summary,s);const now=clock+hours*hour*1e3;
 return {post:post.worldBoss?{...post,worldBoss:readWorldBossState(post,now)}:post,now,facts,summary:z.summary};
}
function spend(s:GameState,now:number,n:number,mode:'sweep'|'known-manual'){
 let x=s,executed=0;const best=s.worldBoss?.records[boss]?.bestBarsBroken??0;
 for(let i=0;i<n&&best>0;i++){
 const p=mode==='sweep'?sweepWorldBossPatch(x,boss,now):settleWorldBossBattlePatch(x,{bossId:boss,mode:'daily_raid',victory:true,barsBroken:best,usedManual:true,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:75},now);
 if(!p)break;x=merge(x,p);executed++;
 }return {x,executed};
}
function coverage(ref:Record<string,number>,got:Record<string,number>,min:number){
 const eligibleAxes=Object.keys(ref).filter(k=>ref[k]>0);
 const ratios=Object.fromEntries(eligibleAxes.map(k=>[k,round(got[k]/ref[k])]));
 const passes=eligibleAxes.length>0&&eligibleAxes.every(k=>got[k]+1e-7>=ref[k]*min);
 return {eligibleAxes,ratios,passes,min,payout:got,reference:ref,na:Object.keys(ref).filter(k=>!eligibleAxes.includes(k))};
}
function workday(wave:number,realm:number,lives:number){
 const start=fixture(wave,realm,lives),z=settle(start,24);const principal=z.post;
 const full=merge(principal,claimIdleChestPatch(principal));
 // A second proposal to release the same escrow can't pay a second time.
 assert.deepEqual(wallet(merge(full,claimIdleChestPatch(full))),wallet(full));
 const spent=spend(full,z.now,WORLD_BOSS_DAILY_TICKETS,'sweep'),manual=spend(full,z.now,WORLD_BOSS_DAILY_TICKETS,'known-manual');
 const represented=spent.executed>0;
 const vanillaSweepRef=diff(start,spent.x),noTickets=diff(start,full),manualRef=diff(start,manual.x);
 const ref=manualRef;
 const history=witnessPack(start,[8,8,8]);return {start,principal,history,now:z.now,ref,vanillaSweepRef,manualRef,noTickets,passive:diff(start,principal),represented,sealCount:previewIdleChest(principal).unitCount,spentTickets:spent.executed,offlineCapH:offlineEfficiencyCap(start)/hour};
}
const byStage=new Map<string,ReturnType<typeof workday>>();
type Action={id:string,screen:string,label:string,kind:'navigate'|'choose'|'act'};
function projected(p,represented:boolean) {
 const a:Action[]=[];const add=(id:string,screen:string,label:string,kind:Action['kind']='act')=>a.push({id,screen,label,kind});
 const home='归来一纸',lab='试阵',tower='塔前',side='自选游场',hall='镇世碑';
 add('mature',home,'收此刻已经产生的成果；列分项，不触碰稀缺库存');
 if(represented){add('inspect-tickets',home,'看已证旧敌、三场保档/无三证用旧价、花两令和余额','choose');add('authorize-two',home,'本次同意花两令，逐笔串行复核额度；不记住永久授权','choose');}
 if(p.minutes===5){add('next',home,'看当前一个真实阻碍或下一层','choose');add('frontier',tower,'有意愿时到塔前；可在这里安心离开','navigate');}
 else{
  add('load-rehearsal',lab,'开不花钱的同敌试阵；若暂无第二套，只试本式与可改站位','navigate');
  add('pick-one',lab,'只改一个已解锁、可逆的条件','choose');
  add('start-practice',lab,'与同条件重试比较；不发首胜或稳赚');
  add('compare',lab,'看发生的差异；没打完就保留已完成的部分');
  add('next',home,'选是否去真前沿','choose');add('frontier',tower,'回塔前看下一层。可选真打，过关不保证','navigate');
  if(p.minutes===45){
   add('depth',side,'挑一个真正想钻的游场；不为领钱而全巡','navigate');
   add('build-a',side,'搭第一套打法','choose');add('try-a',side,'尝试并留一份结果');
   add('build-b',side,'单改策略，再试已证的同一题','choose');add('try-b',side,'看是否真改变结果');
   add('read-diff',side,'收下自己的比较，不发第二次常规报酬');
   if(represented){add('rank',hall,'自愿看排名／个人纪录，可不去','navigate');add('try-rank',hall,'用无物质回报的试影挑战个人记录，不动日讨令','choose');}
  }
 }
 const counts=new Map<string,number>();for(const s of a.filter(x=>x.kind!=='navigate'))counts.set(s.id,(counts.get(s.id)??0)+1);
 return {actions:a,entries:new Set([home,...a.map(s=>s.screen)]).size,clicks:a.length,repeats:[...counts.values()].reduce((n,x)=>n+Math.max(0,x-1),0),seconds:round(a.length*1.5),
  automaticSurfaces:[],surfaceConvention:'试阵或游场的战果就地展开，未另算一张页面；这是拟议构图。真实面板若另起结算层，须重计。',abilitiesNote:'只计挑战发起/披露/结算，不含战内操作、阅读、下载与真人停留；一键不是跳过新胜。'};
}

// PROPOSED receipt floor, not V13. Project only deterministic recurring material deltas from three
// independent, explicitly conditioned real-mode settlement *fixtures*. These are supplied outcomes,
// not a proof that a human won. No call to manual settlement mutates the active state.
const permitted=['crystals','essence','immortalSource',...mats];
const actor='paired-fixture:owner-A',difficulty='normal-daily-raid',economy='pinned-base:regular-raid-v1';
function proofScope(s:GameState,owner=actor){return {owner,life:s.reincarnationCount,ascension:s.ascensionCount,enemy:boss,difficulty,economy,
 configuration:JSON.stringify({realm:s.realmIndex,squad:s.starGuardians?.activeSquad??[],weapon:s.equippedBySlot?.weapon??null,
 artifacts:s.reincarnationArtifacts?.owned??{},oldBossFlags:Object.entries(s.worldBoss?.records??{}).map(([k,v])=>[k,v.everSlain]),gear:s.equippedBySlot??{}})};}
type Witness=ReturnType<typeof proofScope>&{id:string,kind:'actual'|'trial',bars:number,ticketBefore:number,ticketAfter:number,
 received:Record<string,number>,firstMilestone:false,issuedAt:number};
type Ledger={ids:string[],byId:ReadonlyMap<string,Witness>};
function witnessPack(historical:GameState,bands:number[]):Ledger {
 const byId=new Map<string,Witness>(),ids:string[]=[];
 if(!historical.worldBoss)return {ids,byId};
 const record=historical.worldBoss.records[boss],earliest=clock-bands.length*day*1000;
 // Prior first milestone was paid on a separate raid. The three non-first battles must fit the aggregate record.
 if(!record||record.totalRaids<bands.length+1||bands.some(b=>b>record.bestBarsBroken))return {ids,byId};
 let running:GameState={...historical,worldBoss:{...historical.worldBoss,tickets:1,lastTicketAt:earliest,
   records:{...historical.worldBoss.records,[boss]:{...record,totalRaids:record.totalRaids-bands.length}}}};
 for(let i=0;i<bands.length;i++){
  const bars=bands[i],issuedAt=clock-(bands.length-i)*day*1000;
  const prior={...running,worldBoss:readWorldBossState(running,issuedAt)};
  const patch=settleWorldBossBattlePatch(prior,{bossId:boss,mode:'daily_raid',victory:true,barsBroken:bars,usedManual:true,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:75},issuedAt);
  assert(patch);const paid=merge(prior,patch);
  const receipt=diff(prior,paid),id='paid-old-battle:'+i;
  assert.equal(prior.worldBoss.tickets-paid.worldBoss!.tickets,1);
  assert.equal(prior.worldBoss.records[boss]!.totalRaids+1,paid.worldBoss!.records[boss]!.totalRaids);
  assert.deepEqual(prior.worldBoss.records[boss]!.claimedBarMilestones,paid.worldBoss!.records[boss]!.claimedBarMilestones);
  const captured:Witness={...proofScope(prior),id,kind:'actual',bars,ticketBefore:prior.worldBoss.tickets,ticketAfter:paid.worldBoss!.tickets,firstMilestone:false,issuedAt,
    received:Object.fromEntries(permitted.map(k=>[k,receipt[k]]))};
  ids.push(id);byId.set(id,captured);running=paid;
 }
 assert.equal(running.worldBoss!.records[boss]!.totalRaids,record.totalRaids);
 return {ids,byId};
}
// Caller supplies only IDs. Face values come from the trusted source ledger at the historical time, never recomputed with today's modifiers.
// In this lab those source rows are created by the production settlement on frozen synthetic inputs, not user-supplied claims.
function useOne(s:GameState,now:number,ids:string[],ledger:Ledger,ctx=proofScope(s)){
 const vanilla=spend(s,now,1,'sweep');if(!vanilla.executed||(s.worldBoss?.records[boss]?.totalRaids??0)<3||ids.length!==3||new Set(ids).size!==3)return vanilla.x;
 const best=s.worldBoss?.records[boss]?.bestBarsBroken??0,records=ids.map(id=>ledger.byId.get(id));
 const sane=records.every(r=>r&&r.id&&r.issuedAt<now&&r.kind==='actual'&&r.firstMilestone===false&&r.ticketBefore-r.ticketAfter===1&&r.ticketBefore>=1&&r.ticketAfter>=0&&
  (Object.keys(ctx) as (keyof typeof ctx)[]).every(k=>ctx[k]===r[k])&&Number.isInteger(r.bars)&&r.bars>0&&r.bars<=best&&permitted.every(k=>Number.isSafeInteger(r.received[k])&&r.received[k]>=0));
 if(!sane)return vanilla.x;
 const earned=diff(s,vanilla.x),supp=Object.fromEntries(permitted.map(k=>[k,Math.max(0,Math.min(...records.map(x=>x!.received[k]))-earned[k])]));
 const x=vanilla.x;return {...x,worldBoss:{...x.worldBoss!,crystals:x.worldBoss!.crystals+supp.crystals},
   immortalSource:(x.immortalSource??0)+supp.immortalSource,relicEssence:x.relicEssence+supp.essence,
   ...(x.starGuardians?{starGuardians:{...x.starGuardians,materials:{...x.starGuardians.materials,...Object.fromEntries(mats.map(k=>[k,x.starGuardians!.materials[k]+supp[k]]))}}}:{})} as GameState;
}
// A preview is a strict, single-use quote. A short balance or any subject/configuration/time/payout change
// rejects the entire purchase: never spend the first ticket and then silently miss the second.
function quoteTwo(s:GameState,now:number,ids:string[],book:Ledger,owner=actor){
 if(!s.worldBoss||!Number.isSafeInteger(s.worldBoss.tickets)||s.worldBoss.tickets<WORLD_BOSS_DAILY_TICKETS)return null;
 let result=s;const perTicket=[];
 for(let i=0;i<WORLD_BOSS_DAILY_TICKETS;i++){const next=useOne(result,now,ids,book,proofScope(s,owner));
   if(result.worldBoss!.tickets- (next.worldBoss?.tickets??0)!==1)return null;
   const delta=diff(result,next);perTicket.push(Object.fromEntries(permitted.map(k=>[k,delta[k]])));result=next;}
 const stamp=JSON.stringify({subject:proofScope(s,owner),now,ids:[...ids],balance:s.worldBoss.tickets,
   best:s.worldBoss.records[boss]?.bestBarsBroken??0,perTicket});
 return {stamp,result};
}
function executeActions(w:ReturnType<typeof workday>,actions:{id:string}[],prior:Set<string>|null=new Set<string>(),witnessIds=w.history.ids,expectedTickets=w.principal.worldBoss?.tickets??0,
 expectedQuote=quoteTwo(w.principal,w.now,witnessIds,w.history)?.stamp??null,currentOwner=actor){
 let s=w.principal;const receiptSet=new Set(prior??[]),scope=[JSON.stringify(proofScope(w.start,currentOwner)),w.start.bestTowerWave,w.now,boss].join('|'),key=(id:string)=>scope+'|'+id;
 if(prior===null)return {s,receiptSet}; // restore cannot prove atomic state + journal: read only
 for(const a of actions){
   if(!['mature','authorize-two'].includes(a.id)||receiptSet.has(key(a.id)))continue;
   if(a.id==='mature'){s=merge(s,claimIdleChestPatch(s));receiptSet.add(key(a.id));}
   else{if(!receiptSet.has(key('mature'))||(s.worldBoss?.tickets??0)!==expectedTickets)continue;
    const fresh=quoteTwo(s,w.now,witnessIds,w.history,currentOwner);
    if(!expectedQuote||!fresh||fresh.stamp!==expectedQuote)continue;
    s=fresh.result;receiptSet.add(key(a.id));}
 }
 return {s,receiptSet};
}
// Same play goals measured apart from removing mandatory duty: collapse only consecutive *pure navigation* click handlers.
// No paid buy/reroll, combat press, material choice, retreat, seed, result confirmation or wait is removed.
function sameIntents(p){
 const keep=[];let pending=null;
 const simpleRouteKeys=new Set(['home','dock','building','worldCard']); // not result dismiss / confirm even if tagged navigation
 for(const e of p.trace){if(simpleRouteKeys.has(e.control)){pending=e;continue;}if(pending){keep.push(pending);pending=null;}keep.push(e);}
 if(pending)keep.push(pending);
 const saved=p.trace.length-keep.length;
 return {clicks:keep.length,entries:new Set([p.fixture.startingScene,...keep.map(x=>x.to),...(p.automaticSurfaces??[])]).size,repeats:p.repeats,
    seconds:round(p.timing.modeledGesturePlusKilnSec[1]-1.5*saved),savedNavigationInputs:saved,lossOfOriginalChoices:0};
}
const rows=w1.profiles.map(p=>{
 const f=p.fixture;let w=byStage.get(p.stageId);if(!w){w=workday(f.wave,f.realm,f.lives);byStage.set(p.stageId,w);}
 const c=caps[p.minutes], proj=projected(p,w.represented), after={entries:proj.entries,clicks:proj.clicks,repeats:proj.repeats,seconds:proj.seconds};
 const before={entries:p.scenes,clicks:p.clicks,repeats:p.repeats,seconds:p.timing.modeledGesturePlusKilnSec[1]};
 const executed=executeActions(w,proj.actions),got=diff(w.start,executed.s);
 const replay=executeActions({...w,principal:executed.s},proj.actions,executed.receiptSet).s;
 assert.deepEqual(wallet(executed.s),wallet(replay));assert.equal(replay.worldBoss?.tickets,executed.s.worldBoss?.tickets);
 const growth=coverage(w.ref,got,c.minBase);assert(growth.passes);
 const oldSweeps=p.trace.filter(x=>x.control==='sweep').length;
 const beforeGrowth=coverage(w.ref,diff(w.start,spend(w.principal,w.now,oldSweeps,'sweep').x),c.minBase);
 const noConsent=coverage(w.ref,diff(w.start,executeActions(w,proj.actions.filter(x=>x.id!=='authorize-two')).s),c.minBase);
 const manualCeiling=coverage(w.manualRef,w.vanillaSweepRef,c.minBase);
 const legacy=executeActions(w,proj.actions,new Set(),w.history.ids.slice(0,1)),legacyCoverage=coverage(w.ref,diff(w.start,legacy.s),c.minBase);
 if(w.represented) {assert(!legacyCoverage.passes);const old=spend(w.principal,w.now,2,'sweep').x;
 assert.deepEqual(executed.s.worldBoss!.records,old.worldBoss!.records);assert.equal(executed.s.worldBoss!.tickets,old.worldBoss!.tickets);}

 assert(after.entries<=c.entries&&after.clicks<=c.clicks&&after.repeats<=c.repeats&&after.seconds<c.seconds);
 return {stageId:p.stageId,realm:p.stageName,minutes:p.minutes,fixture:f,before,after,cap:c,actions:proj.actions,
 sameIntents:sameIntents(p),surfaceConventions:{originalAutomatic:p.automaticSurfaces??[],candidateAutomatic:proj.automaticSurfaces,candidate:proj.surfaceConvention},beforeIntents:p.route.map(x=>x.id),selectedBaselineTrace:p.trace.map(x=>[x.control,x.operation]),growth,
 beforeGrowthAtEntry:beforeGrowth,declinedTicketConsent:noConsent,legacySingleProof:legacyCoverage,vanillaVsConditionalManual:manualCeiling,
 beforeTimeBand:p.timing.modeledGesturePlusKilnSec,afterTimeBand:[.5,1.5,3].map(x=>round(after.clicks*x)),fullSessionSeconds:null,guaranteedWithinWindow:false,
 optionalPlayedBelowBudget:p.minutes>5,grantsExtraBaseFor45:false,
 baseFixture:{periodHours:24,eligibleTicketsPaid:w.spentTickets,escrowLots:w.sealCount,offlineCapHours:w.offlineCapH},
 note:'同一进度和时间、不同自选目的。基线动作包括自愿消费，不能把动作差全归为加速；原样同目标另列。'};
});

// Boundary lab: checked clocks, with and without 1★ World Bell. Qualification, storage, and monetary reward are distinct.
const times=[2,8,24,72,168],boundaryCases=[];
for(const bell of [false,true])for(const initialKind of ['empty','six','cap'] as const){
 let q=fixture(115,3,1);if(bell)q={...q,reincarnationArtifacts:{owned:{world_bell:1},pendingChoices:[]}};
 const cap=worldBossTicketCap(q),initial=initialKind==='cap'?cap:initialKind==='six'?6:0;
 q={...q,worldBoss:{...readWorldBossState(q,clock),tickets:initial}};
 const daily=(bell?WORLD_BOSS_DAILY_TICKETS+1:WORLD_BOSS_DAILY_TICKETS),period=(WORLD_BOSS_TICKET_REGEN_MS/1000)*WORLD_BOSS_DAILY_TICKETS/daily;
 for(const h of times){const now=clock+h*hour*1000,v=readWorldBossState(q,now),generated=Math.floor(h*hour/period),expected=Math.min(cap,initial+generated);
 assert.equal(v.tickets,expected);
 const stamped={...q,worldBoss:v},dedup=readWorldBossState(stamped,now);assert.deepEqual(v,dedup);
 boundaryCases.push({channel:'bossTickets',bell,initialKind,initial,hours:h,possibleGenerated:generated,stored:v.tickets,capacity:cap,lostToSaturation:Math.max(0,initial+generated-cap),extraCrystalsFromClock:v.crystals-q.worldBoss!.crystals});}
}
const offlineBoundaries=times.map(h=>{const s=fixture(115,3,1),z=settle(s,h);const f=z.facts,d=f.duration;assert(d&&d.effective!==null&&d.overflow!==null);
 assert.equal(d.effective+d.overflow,h*hour);assert.equal(f.tower.manualVictoriesDuringAbsence,null);
 return {hours:h,effectiveHours:round(d.effective/hour),overflowHours:round(d.overflow/hour),settledDiff:diff(s,z.post),frontier:s.bestTowerWave,afterFrontier:z.post.bestTowerWave,threeMinuteWinGuaranteed:false};});
let beforeNoProof=fixture(115,3,1,0);beforeNoProof={...beforeNoProof,worldBoss:{...readWorldBossState(beforeNoProof,clock),tickets:2}};
assert.equal(sweepWorldBossPatch(beforeNoProof,boss,clock),null);
let none=fixture(115,3,1),n=readWorldBossState(none,clock);none={...none,worldBoss:{...n,tickets:0}};assert.equal(sweepWorldBossPatch(none,boss,clock),null);
const caseLate=rows.find(r=>r.stageId==='day7'&&r.minutes===5);assert(caseLate&&!caseLate.declinedTicketConsent.passes&&caseLate.growth.passes);
const worstBars=[...WORLD_BOSS_BAR_MILESTONES].map(bars=>{
 let x=fixture(115,3,1,bars);x={...x,worldBoss:{...readWorldBossState(x,clock),tickets:WORLD_BOSS_DAILY_TICKETS}};
 const quick=spend(x,clock,WORLD_BOSS_DAILY_TICKETS,'sweep').x,manual=spend(x,clock,WORLD_BOSS_DAILY_TICKETS,'known-manual').x;
 const qc=quick.worldBoss!.crystals-x.worldBoss!.crystals,mc=manual.worldBoss!.crystals-x.worldBoss!.crystals;
 assert.equal(quick.worldBoss!.records[boss]!.lifeSlain,false);return {bars,quickCrystals:qc,conditionalManualBestCrystals:mc,ratio:mc?round(qc/mc):null};});
const withBell=fixture(115,3,1);const bfull={...withBell,worldBoss:{...readWorldBossState(withBell,clock),tickets:2}};
const docs=witnessPack(bfull,[8,8,8]),wd=witnessPack(bfull,[8,5,1]),legacyOne=spend(bfull,clock,1,'sweep').x;
const worse=useOne(bfull,clock,wd.ids,wd);assert.equal(worse.worldBoss?.crystals,legacyOne.worldBoss?.crystals);
const baseScope=proofScope(bfull), replayProofs=[
 {id:'duplicate-battle-key',refs:[docs.ids[0],docs.ids[0],docs.ids[0]],book:docs,ctx:baseScope},
 {id:'fabricated-receipt-id',refs:['old-unissued',docs.ids[1],docs.ids[2]],book:docs,ctx:baseScope},
 ...[{id:'trial-not-proof',patch:{kind:'trial'}},{id:'non-debited-battle',patch:{ticketAfter:1}},{id:'includes-first-prize',patch:{firstMilestone:true}},{id:'foreign-owner',patch:{owner:'not-my-profile'}},{id:'different-life',patch:{life:9}},{id:'different-ascension',patch:{ascension:1}},{id:'stale-configuration',patch:{configuration:'old-setup'}},{id:'stale-economy',patch:{economy:'old-reward-tariff'}},{id:'different-opponent',patch:{enemy:'other-boss'}},{id:'different-difficulty',patch:{difficulty:'trial-grade'}}].map(({id,patch})=>{const byId=new Map(docs.byId),old=byId.get(docs.ids[0])!;byId.set(docs.ids[0],{...old,...patch} as Witness);return {id,refs:docs.ids,book:{...docs,byId},ctx:baseScope};})];
const grown:GameState={...bfull,reincarnationArtifacts:{owned:{world_bell:5},pendingChoices:[]}};
const currentEngineOnly=spend(grown,clock,1,'sweep').x,newBellWithOldProof=useOne(grown,clock,docs.ids,docs);
assert.equal(currentEngineOnly.worldBoss?.crystals,newBellWithOldProof.worldBoss?.crystals);
// Keep the same eligibility metadata; replacing a captured historical delivery by a *smaller original receipt* must bound its floor.
// This counterfactual exposes accidental recalculation from present-day bar counts.
const cheaper=new Map(docs.byId);for(const id of docs.ids){const z=cheaper.get(id)!;cheaper.set(id,{...z,received:{...z.received,crystals:1}});}
const cappedHistorical=useOne(bfull,clock,docs.ids,{...docs,byId:cheaper});
const sixWorld=workday(115,3,1),sixBudget={...sixWorld,principal:{...sixWorld.principal,worldBoss:{...sixWorld.principal.worldBoss!,tickets:6}}};
const instruction=[{id:'mature'},{id:'authorize-two'}],created=executeActions(sixBudget,instruction,new Set(),sixWorld.history.ids,6);
const restoreSnapshot={...sixBudget,principal:structuredClone(created.s)};
const restored=executeActions(restoreSnapshot,instruction,new Set(JSON.parse(JSON.stringify([...created.receiptSet]))),sixWorld.history.ids,6);
const lostBook=executeActions(restoreSnapshot,instruction,null,sixWorld.history.ids,6);
const staleVersion=executeActions(restoreSnapshot,instruction,new Set(),sixWorld.history.ids,6);
const originalQuote=quoteTwo(sixBudget.principal,sixWorld.now,sixWorld.history.ids,sixWorld.history)!.stamp;
const oneBudget={...sixBudget,principal:{...sixBudget.principal,worldBoss:{...sixBudget.principal.worldBoss!,tickets:1}}};
const changedBudget={...sixBudget,principal:{...sixBudget.principal,reincarnationArtifacts:{owned:{world_bell:5},pendingChoices:[]}}};
const failPurchase=(bundle:typeof sixBudget,price:string|null,who=actor)=>{const r=executeActions(bundle,instruction,new Set(),sixWorld.history.ids,bundle.principal.worldBoss!.tickets,price,who),end=r.s.worldBoss!,before=bundle.principal.worldBoss!;
 return end.tickets===before.tickets&&end.crystals===before.crystals&&![...r.receiptSet].some(id=>id.endsWith('|authorize-two'));};
const smallActuals={...sixBudget,history:{ids:sixWorld.history.ids,byId:new Map([...sixWorld.history.byId].map(([k,v])=>[k,{...v,received:{...v.received,crystals:1}}]))}};
const contradictory={...bfull,worldBoss:{...bfull.worldBoss,records:{...bfull.worldBoss.records,[boss]:{...bfull.worldBoss.records[boss]!,totalRaids:1}}}};
const inconsistent=useOne(contradictory,clock,docs.ids,docs),oneHistory=witnessPack(contradictory,[8,8,8]);
const negativeControls=[
 {id:'history-count-contradiction',pass:oneHistory.ids.length===0&&inconsistent.worldBoss?.crystals===legacyOne.worldBoss?.crystals,observed:'累计只打一场却供应三张账：原证据生成器不给新账，结算器也不抬旧价。三证正例为首场之后三笔按时回令、逐笔真实扣票结算的连贯记录。'},
 {id:'one-ticket-no-partial',pass:failPurchase(oneBudget,null),observed:'只剩一令时拒绝整笔两令，不花一令、不标为已办。'},
 {id:'same-balance-changed-quote',pass:failPurchase(changedBudget,originalQuote),observed:'仍有六令但换5星钟，原预览许可不能按新报酬自动扣两令。'},
 {id:'changed-operator-no-debit',pass:failPurchase(sixBudget,originalQuote,'other-owner'),observed:'余额和配装不变，换自己以外的主体，不代扣。'},
 {id:'changed-original-receipts-no-debit',pass:failPurchase(smallActuals,originalQuote),observed:'仍有六令但三证原元账回报已改变，即使配置不变也要重新展示报价。'},
 {id:'stale-time-no-debit',pass:failPurchase({...sixBudget,now:sixBudget.now+1},originalQuote),observed:'旧时刻的许可不能跨新的审阅步骤自动扣。'},
 {id:'six-ticket-reload',pass:created.s.worldBoss?.tickets===4&&restored.s.worldBoss?.tickets===4&&restored.s.worldBoss?.crystals===created.s.worldBoss?.crystals,observed:'起始六令只准二次。状态与凭据共同序列化后重载同一批，仍四令、魂晶不增长。'},
 {id:'missing-receipt-book',pass:lostBook.s.worldBoss?.tickets===4&&lostBook.s.worldBoss?.crystals===created.s.worldBoss?.crystals,observed:'恢复时无可验证操作簿：只读，不补扣。'},
 {id:'stale-expected-ticket-balance',pass:staleVersion.s.worldBoss?.tickets===4,observed:'丢掉凭据却错误传空簿，原许可预期6、当前4：拒绝再次动令。'},

 ...replayProofs.map(t=>({id:t.id,pass:useOne(bfull,clock,t.refs,t.book,t.ctx).worldBoss?.crystals===legacyOne.worldBoss?.crystals,observed:'来源簿/身份/实扣票/收益版本或战果语境不合，不发追补；维持原可用扫荡。'})),
 {id:'new-artifact-no-retroclaim',pass:currentEngineOnly.worldBoss?.crystals===newBellWithOldProof.worldBoss?.crystals,observed:'今日新装5星镇魂钟，用昨天无钟凭据不追补。原版当日本该有的倍率维持。'},
 {id:'original-receipt-vector-not-bars',pass:cappedHistorical.worldBoss?.crystals===legacyOne.worldBoss?.crystals,observed:'同为8管但三份已收晶仅1：只取原实收；不能用今日8管回算3晶。'},
 {id:'three-witness-floor',pass:worse.worldBoss?.crystals===legacyOne.worldBoss?.crystals,observed:'三场实绩仅8/5/1管，取收益最小值；不得用最好一次把2晶抬成3晶。'},
 {id:'legacy-single-proof',pass:!caseLate.legacySingleProof.passes&&caseLate.legacySingleProof.payout.crystals===4,observed:'老档只有最高8管，不倒推另外两场：保留原2令4晶，低于对照6晶。'},
 {id:'no-history',pass:sweepWorldBossPatch(beforeNoProof,boss,clock)===null,observed:'已有2令但无战绩：拒绝扫；不得在日常完成率中补一个虚构首胜。'},
 {id:'empty-ticket',pass:sweepWorldBossPatch(none,boss,clock)===null,observed:'有历史、0票、同刻：不扣、不付。'},
 {id:'decline',pass:!caseLate.declinedTicketConsent.passes,observed:'主动不花票则魂晶轴为0；不能继续宣称全轴80%。'},
 {id:'withhold-chest',pass:rows.some(p=>p.beforeGrowthAtEntry.payout.stones<p.growth.reference.stones),observed:'漏领封存红利，维度实付下降；不把未兑余额报为已入库。'},
 {id:'zero-denominator',pass:!coverage({stones:0,crystals:0},{stones:0,crystals:0},.8).passes,observed:'全部门未开或没有已到期权益时报告N/A，不得写达标。'},
 {id:'no-offset',pass:!coverage({stones:100,crystals:10},{stones:10000,crystals:7},.8).passes,observed:'灵石增加百倍不能掩护魂晶只拿到70%。'},
 {id:'one-claim',pass:rows.every(r=>r.growth.passes),observed:'每格重复领取已用相同执行标记实跑，钱包/票余额保持原值；标记是方案接口，不宣称生产已有。'}];
const herb='green_spirit_grass',careState=fixture(115,3,1);
const art={...careState,unlockedSystems:[...new Set([...careState.unlockedSystems,'cave'])],caveCare:{...caveCareOf(careState),autoGather:false},
 caveGrid:careState.caveGrid.map((row,i)=>row.map((x,j)=>i===0&&j===0?{...x,buildingId:'herb_plot',farm:{herbId:herb,progressSec:99999,keptSec:0}}:x))} as GameState;
const protectedOnly=tendCave(art,{type:'gather'},0,seedFor());assert(!protectedOnly);
const kiln={...careState.alchemy,selectedRecipeId:'qi_gathering_pill',fireMode:'gentle' as const,autoCraft:true,reserve:5};
const bill=herbBill(PILL_MAP.qi_gathering_pill,{[herb]:5});assert(bill.some(r=>r.cost>0));
const reserveStop=furnaceReserveStop(kiln,{[herb]:5});
assert(reserveStop);
// Proposed allowlist stops decisions before reaching existing buy/debit APIs. It grants no inventory itself.
type Service='farm'|'kiln'|'sect'|'market';
type Mandate={service:Service;enabled:boolean;operation:string;maximum:number;spent:number;dueVersion:number;reserve:number;proof:boolean};
const allowed={farm:['gather-mature'],kiln:['brew-approved'],sect:['receive-confirmed'],market:['notify-saved-offer']};
function authorize(m:Mandate,a:{operation:string;cost:number;funds:number;version:number;protected:boolean}){
 if(!m.enabled||!m.proof||m.dueVersion!==a.version||a.protected||!allowed[m.service].includes(a.operation)||a.operation!==m.operation)return false;
 if(![m.maximum,m.spent,m.reserve,a.cost,a.funds].every(x=>Number.isSafeInteger(x)&&x>=0))return false;
 if(m.service!=='kiln'&&a.cost!==0)return false;
 return a.cost<=m.maximum-m.spent&&a.funds-a.cost>=m.reserve;
}
function mcase(service:Service,operation:string,description:string,overrides:Partial<Mandate>,change,expected:boolean) {
 const m={service,enabled:true,operation,maximum:6,spent:0,dueVersion:3,reserve:3,proof:true,...overrides};
 const req={operation,cost:0,funds:12,version:3,protected:false,...change};
 const actual=authorize(m,req);assert.equal(actual,expected,description);return {service,description,expected,actual};}
const guardCases=[
 mcase('farm','gather-mature','成熟普通草既有委托',{}, {},true),
 mcase('farm','gather-mature','珍株有保留标记',{}, {protected:true},false),
 mcase('farm','gather-mature','关掉后回来，不偷偷开',{enabled:false},{},false),
 mcase('kiln','brew-approved','已授权旧方、逐种留足',{}, {cost:3},true),
 mcase('kiln','brew-approved','耗材会踩留量',{}, {funds:5,cost:3},false),
 mcase('kiln','brew-approved','次数/已用量超限',{spent:5}, {cost:3},false),
 mcase('kiln','brew-approved','未亲手验证的新方',{proof:false},{cost:3},false),
 mcase('sect','receive-confirmed','只读已确认堂口收益，无支出',{}, {},true),
 mcase('sect','receive-confirmed','私库借给公库垫料',{}, {cost:1},false),
 mcase('sect','receive-confirmed','换掌门/世次导致委托版本过时',{}, {version:4},false),
 mcase('market','notify-saved-offer','匹配到条件只提示，不购买',{}, {},true),
 mcase('market','notify-saved-offer','普通黑市灵石重掷',{}, {operation:'reroll-paid',cost:1},false),
 mcase('market','notify-saved-offer','免费重掷也改变货架，不代选',{}, {operation:'reroll-free'},false),
 mcase('market','notify-saved-offer','命中货物不代买',{}, {operation:'buy',cost:1},false)];
const servicePolicy=[
 {id:'farm',bank:'未授权时保留既有生产设置，不为候选方案改现有默认；普通成熟物按实际田格/原 cap，建议可归拢≤72h已兑现批次，不补未来产物',proof:'留养珍株排除；农人可另设手动档',anchor:'src/engine/farmEngine.ts:tendCave'},
 {id:'kiln',bank:'旧方逐炉最多24h或库存/委托上限，三者先到者停；2/8/24h按已经成丹数，不承诺睡醒全炼',proof:'未授权本轮不启炉；材料逐项留线、额度、版本与炉况每炉重读。稀材默认禁用。',anchor:'src/engine/alchemyEngine.ts:herbBill/furnaceReserveStop'},
 {id:'sect',bank:'只归拢已发生且已判归属的普通堂口收益；建议72h可回看，不把三个整天当三份虚拟派遣',proof:'队伍、人名席位、征战、借私产一律留给本人；不再派岗则既有履历照常',anchor:'src/engine/sectEngine.ts:advanceSect'},
 {id:'market',bank:'可选置顶一件目标，按实际已发生的货架变动留最近一次匹配；提示保留≤72h，旧货不复生',proof:'不自动用免费券、买物、锁价或付石刷货；若货已售只报错过，不制造补偿',anchor:'src/engine/bazaarEngine.ts:bazaarRerollCost'}];
const marketQuote=bazaarRerollCost(careState.bazaar,'stones',careState);
const out={schemaVersion:1,metadata:{base,seed,epoch:clock,stageClock:'W1-B 条件进度截面，不代表自然到达日历',before:'真实可达控件树+条件输入；不是玩家遥测',after:'提案动作＋生产经济函数；没有新宿主与人类真机验证',input:w1Path,inputSha256:createHash('sha256').update(raw).digest('hex'),
 secondsUnit:'按键与已知等待模型秒；cap.seconds 是可离开墙钟上限，完成整场时间未知',blackout:'不衡量真人留存、不保证领奖后上关、未获授权不耗资源',
 denominator:'同档同24h、同养成与旧敌实证，冻结前沿。正值的逐资源基线重复可兑现值(灵石、器魄、修为、神识、请星令、日讨魂晶、护道人材料及待开匣)，各轴独立取最差；所有未到期/未开放项列 N/A。首破、刷新追货、概率抽新、买装、真杀和排名不记基本日收。取得同配置三份旧敌证据的固定夹具，用按旧挡成功手打的确定性常规收益为对照；另列只有最高纪录、拒花票、三证不一致及旧扫荡的缺口。数值为条件结算，非真人必胜。'},
 axes:axisNames,caps,rows,boundaryCases,offlineBoundaries,guardCases,servicePolicy,worstBars,negativeControls,
 sourceProbes:{boss:{daily:WORLD_BOSS_DAILY_TICKETS,cap:WORLD_BOSS_TICKET_CAP,basePeriodH:WORLD_BOSS_TICKET_REGEN_MS/(3600*1e3),sweepRatio:WORLD_BOSS_SWEEP_RATIO},protectedPlotRefused:protectedOnly===null,reserveStop,herbBill:bill,marketQuote,w1eRules:futureRules.rules.map(r=>r.id)},
 limitations:['模型待验证的总会话耗时/流失和长期留存率均为空。','合法收入分母只含正的、已证重复可兑现回报；未批准的施药和选装仍属于玩家。','同目标按键对照只合并连续纯导航，不跳付款/选择/战果。']};
assert(negativeControls.every(x=>x.pass));assert(rows.every(r=>r.sameIntents.clicks<=r.before.clicks));
console.log(JSON.stringify(out,null,2));
