// All states below are isolated fixtures; never open player saves. Compare the same
// eligibility inputs. Play time changes a visit budget, not the entitlement to a win.
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {calculateOfflineProgress} from '../../../../src/engine/offlineEngine';
import {grandCultivationGoal,beginGrandBreakthroughPatch} from '../../../../src/engine/tribulationEngine';
import {evaluateReincarnationGate} from '../../../../src/engine/reincarnationArtifactEngine';
import {readWorldBossState,sweepWorldBossPatch,buyWorldBossShopItemPatch,syncWorldBossTicketsPatch} from '../../../../src/engine/worldBossMetaEngine';
import {WORLD_BOSS_TICKET_CAP,REBIRTH_SEAL_CRYSTAL_COST,REINCARNATION_GATE_SPECS} from '../../../../src/data/playerLoopContract';
import {DISCLOSURE_REGISTRY, type DisclosureNodeId} from '../../../../src/data/fiveDomainsContract';
import {STRONG_TUTORIALS} from '../../../../src/data/strongTutorials';
import {REALMS} from '../../../../src/data/realms';
import {evaluateDisclosureNode} from '../../../../src/engine/disclosureEngine';
import {initializeTutorials,nextTutorial,starterGrant} from '../../../../src/engine/tutorialDirector';
import {seededRandom} from '../../../../src/utils/random';
import type {GameState} from '../../../../src/types/game';
import {currentStep} from '../../../../src/engine/questEngine';
import {cloneCapacity} from '../../../../src/engine/cloneEngine';
import {inspectPocketSeal} from '../../../../src/engine/pocketCosmosEngine';
import {grandIdleEssencePerMin} from '../../../../src/data/grandTower';
import {invites,beats} from './programme';
const epoch=Date.UTC(2026,0,5), dayMs=86400000,seed=14060622;Date.now=()=>epoch;
const pct=(n:number)=>+n.toFixed(4);
const g3='01baad0bd137049e746b111cd912eb5243067d86',g4='d2314518422fb958b5a606eda9936bc9508a5b9f';
const json=(f:string)=>JSON.parse(readFileSync(f,'utf8'));
const ref=(sha:string,p:string)=>JSON.parse(execFileSync('git',['show',sha+':'+p],{encoding:'utf8',maxBuffer:20e6}));
const base=createGrandInitialState(epoch);
const st=(f:number,r:number):GameState=>({...base,bestTowerWave:f,towerPeakWave:f,lifeManualTowerWave:f,towerRewardWave:f,imprintedSweepWave:f,heartDemonFrontier:f,realmIndex:r,unlockedSystems:[...new Set([...base.unlockedSystems,...REALMS[r].unlocksSystems])]});
const deficit=(s:GameState)=>grandCultivationGoal(s).gates.filter(g=>g.current<g.required).map(g=>({id:g.id,short:pct(g.required-g.current)}));
const localStates=[{id:'first-breath',s:st(0,0)},{id:'first-wall',s:st(9,0)},{id:'before-small-cycle',s:{...st(64,1),minorSubStage:3 as const,realmSubStage:2 as const}}];
const rest=localStates.flatMap(({id,s})=>[2,8,24,72].map(h=>{
  const next=calculateOfflineProgress(s,h*3600,seededRandom(seed));
  const after:GameState={...s,...next.nextState};
  a.equal(after.bestTowerWave,s.bestTowerWave);
  return {id,stage:s.bestTowerWave,h,before:deficit(s),after:deficit(after),offlineNewFloors:after.bestTowerWave-s.bestTowerWave,
    afterStones:Math.round(after.spiritStones),afterQi:Math.round(after.qi),canStartPass:!!beginGrandBreakthroughPatch(after)};
}));
a.deepEqual(rest.find(z=>z.id==='first-wall'&&z.h===72)!.after.map(g=>g.id),['tower']);
a.deepEqual(rest.find(z=>z.id==='before-small-cycle'&&z.h===8)!.after.map(g=>g.id),['cycle']);
const boss='red_furnace_lord' as const;
function firstGate(profile:string,slots:number,hoursAway:number,mode:'normal'|'no-history'|'old-kill'|'never-kill'){
 const stage=REINCARNATION_GATE_SPECS[0].requiredTowerStage,r=REINCARNATION_GATE_SPECS[0].requiredRealmIndex;
 // A synthetic prior matched record: real sweep requires a prior bar. We do not
 // grant that bar in the experiment and never substitute an auto-win for a true kill.
 let s:GameState={...st(stage,r),worldBoss:{tickets:2,lastTicketAt:epoch,crystals:0,lifeRebirthSeals:0,records:{
   [boss]:{everSlain:mode!=='never-kill',lifeSlain:mode!=='old-kill'&&mode!=='never-kill',bestBarsBroken:mode==='no-history'?0:3,claimedBarMilestones:mode==='no-history'?[]:[1,3],totalRaids:mode==='no-history'?0:1}
 }}};
 const frames=[];let done:number|null=null,totalSweeps=0;
 for(let d=1;d<=14;d++){
   if(d*24<hoursAway)continue;
   const t=epoch+d*dayMs;s={...s,...syncWorldBossTicketsPatch(s,t)};
   const onEntry=readWorldBossState(s,t);let n=0,bought=0;
   while(n<slots){const p=sweepWorldBossPatch(s,boss,t);if(!p)break;s={...s,...p};n++;}
   for(let i=0;i<3;i++){const p=buyWorldBossShopItemPatch(s,'rebirth_seal');if(!p)break;s={...s,...p};bought++;}
   const gate=evaluateReincarnationGate(s),after=readWorldBossState(s,t);totalSweeps+=n;
   const missing=gate.seals.filter(x=>!x.met).map(x=>x.id);
   frames.push({day:d,ticketsAtEntry:onEntry.tickets,sweeps:n,sealBought:bought,crystals:after.crystals,seals:after.lifeRebirthSeals,missing});
   if(gate.ready){done=d;break;}
 }
 return {profile,slotsPerVisit:slots,firstReturnAfterHours:hoursAway,mode,doneDay:done,totalSweeps,frames};
}
const profiles=[{name:'5分钟',slots:1},{name:'15分钟',slots:2},{name:'45分钟',slots:3}];
const portfolio=profiles.flatMap(p=>[24,72].flatMap(h=>(['normal','no-history','old-kill','never-kill'] as const).map(mode=>firstGate(p.name,p.slots,h,mode))));
for(const q of portfolio){
 if(q.mode==='normal')a.ok(q.doneDay!==null);else a.equal(q.doneDay,null);
 if(q.mode==='no-history')a.equal(q.totalSweeps,0);
 if(q.mode==='old-kill'||q.mode==='never-kill')a.deepEqual(q.frames.at(-1)!.missing,['world_boss']);
 if(q.firstReturnAfterHours===72)a.equal(q.frames[0].ticketsAtEntry,WORLD_BOSS_TICKET_CAP);
}
// Only a comparison on consenting mature archives, not an implementation of G05 or a paid assignment.
// Uses the existing, conservative sweep receipt unchanged. Three matching proofs are an explicit fixture.
type Receipt={key:string,life:number,build:string,enemy:string,tier:number,real:boolean};
const proofFixture:Receipt[]=Array.from({length:3},(_,i)=>({key:'previous-real-'+i,life:1,build:'same-ink-kit',enemy:boss,tier:3,real:true}));
function confirmedBatchCap(rows:Receipt[], permits:number, defaultSlots:number){
 const valid=rows.filter(r=>r.life===1&&r.build==='same-ink-kit'&&r.enemy===boss&&r.tier===3&&r.real);
 if(new Set(valid.map(r=>r.key)).size<3 || permits<2)return defaultSlots;
 return Math.max(defaultSlots,Math.min(permits,2));
}
const consentGuards={complete:confirmedBatchCap(proofFixture,2,1),onlyTwo:confirmedBatchCap(proofFixture.slice(1),2,1),
 noConsent:confirmedBatchCap(proofFixture,0,1),onePermission:confirmedBatchCap(proofFixture,1,1),
 duplicate:confirmedBatchCap([proofFixture[0],proofFixture[0],proofFixture[1]],2,1),
 staleOrPractice:confirmedBatchCap([proofFixture[0],proofFixture[1],{...proofFixture[2],real:false}],2,1),
 mixedBuild:confirmedBatchCap([proofFixture[0],proofFixture[1],{...proofFixture[2],build:'other'}],2,1)};
a.deepEqual(Object.values(consentGuards),[2,1,1,1,1,1,1]);
const batching=profiles.flatMap(p=>[24,72].map(h=>{
  const original=portfolio.find(q=>q.profile===p.name&&q.firstReturnAfterHours===h&&q.mode==='normal')!;
  const slots=confirmedBatchCap(proofFixture,2,p.slots);
  const candidate=firstGate(p.name,slots,h,'normal');
  const control=firstGate(p.name,Math.max(2,p.slots),h,'no-history');
  a.equal(original.totalSweeps,candidate.totalSweeps);a.equal(control.doneDay,null);
  return {profile:p.name,hoursAway:h,openingTickets:2,authorizedSweepCapPerVisit:slots,
    originalDay:original.doneDay,withConfirmedBatchDay:candidate.doneDay,sameRealSweeps:candidate.totalSweeps,rejectNoRecord:control.doneDay,
    note:'只在手里已有同敌同配置三份有效凭据并明确授权时，允许一次进入执行至多两次旧扫荡；45分仍可自愿用第三令。不提高单令产出，不补昨天的票。候选并未接进生产。'};
}));
const exemplar={forge65:[1,2].map(r=>({r,open:evaluateDisclosureNode(st(65,r),'gear_forge_star').unlocked,essencePerMin:grandIdleEssencePerMin(st(65,r),65)})),
 cloneSlotsAt250:[4,5].map(r=>({r,node:evaluateDisclosureNode(st(250,r),'nascent_clones').unlocked,slots:cloneCapacity(st(250,r))})),
 caveEmpty450:{r:8,node:evaluateDisclosureNode(st(450,8),'pocket_cosmos_seal').unlocked,why:inspectPocketSeal(st(450,8)).reason},
 noSect380:evaluateDisclosureNode(st(380,6),'sect_vein_rts').unlocked};
a.equal(exemplar.forge65[0].essencePerMin,0);a.ok(exemplar.forge65[1].essencePerMin>0);a.equal(exemplar.caveEmpty450.why,'cycle');
a.equal(exemplar.cloneSlotsAt250[0].slots,0);a.ok(exemplar.cloneSlotsAt250[1].slots>0);a.equal(exemplar.noSect380,false);
const continuous=json('docs/design/14g6/w1-a/continuous.json').windows.filter((w:{minute:number})=>w.minute>=120).map((w:{minute:number,floor:number,missing:string[],events:unknown})=>({minute:w.minute,floor:w.floor,missing:w.missing,events:w.events}));
a.deepEqual(continuous.map((w:{missing:string[]})=>w.missing),[['神识'],['灵气','神识','灵石'],['神识','灵石']]);
const aud=json('docs/design/14g6/w1-d/return.json');
const g64=aud.rows.filter((r:{profile:string,hours:number})=>r.profile==='crossWithGuard'&&r.hours===8)[0];
a.equal(g64.cultivation.breakthroughCompleted,true);a.equal(g64.rush.price,47991);a.deepEqual([g64.arena.plain.won,g64.arena.charged.won],[0,0]);
const stages=ref(g3,'docs/design/14g3/data/w1-c-realms.json');
const years=ref(g3,'docs/design/14g3/data/w2-d-lifecycle.json');
const economy=ref(g4,'docs/design/14g4/w2-a/matrix.json');a.equal(economy.rows.length,40);
const ledger=years.sandbox.filter((p:{mode:string})=>p.mode==='v13').map((q:{profile:string,seed:number,day30:unknown,lives:{elapsedDays:number}[],terminal:{ascendedDay:number}})=>({profile:q.profile,minutes:years.profiles[q.profile].activeMinutes,seed:q.seed,birthToFirstRebirth:q.lives[0].elapsedDays,day30:q.day30,ascension:q.terminal.ascendedDay}));
a.equal(ledger.length,3);a.equal(years.failures.unfunded.terminal.completedTurns,0);
const capacity={source:g4,stageAnchors:economy.stages.map((r:{stage:number})=>r.stage),selected:economy.rows.filter((r:{id:string})=>['qi','spiritStones','crystals','bossTickets'].includes(r.id)).map((r:{id:string,cells:{stage:string,rate:number|null,rateBasis:string}[]})=>({id:r.id,states:r.cells.map(c=>({stage:c.stage,rate:c.rate,basis:c.rateBasis}))})),note:'仅引用既有单位口径，不重算40资源价值；不可把小时率线性外推过离线上限。'};
const holdings=DISCLOSURE_REGISTRY.map(n=>{const s0=st(50,2),v13=evaluateDisclosureNode(s0,n.id);return [n.id,v13.unlocked,v13.reason];});
const marketFresh=evaluateDisclosureNode(st(50,2),'market_bazaar');
const marketOld=evaluateDisclosureNode({...st(50,2),sceneIntrosSeen:['market']},'market_bazaar');
a.ok(!marketFresh.unlocked&&marketOld.unlocked);a.equal(marketOld.reason,'legacy');
const old=st(100,3),guideOld=nextTutorial({...old,...initializeTutorials(old)});a.equal(guideOld,null);
const guideNew=nextTutorial({...base,...initializeTutorials(base)});a.equal(guideNew,'core_tower_cultivation');
const guidePaidState:GameState={...st(13,1),storyJournal:{...base.storyJournal,seenBeats:['tut_ready','tut_grant:gear_enhance_main']} as GameState['storyJournal']};
const guidePaid=nextTutorial(guidePaidState);a.equal(guidePaid,'gear_enhance_main');
// Hiding a spotlight is insufficient: current starterGrant is explicitly gated by
// the global head of the queue. Never 'advance' it by writing done/skip as a shortcut.
const firstTen:GameState={...st(10,1),storyJournal:{...base.storyJournal,seenBeats:['tut_ready','tut_done:core_tower_cultivation']} as GameState['storyJournal']};
const headAtTen=nextTutorial(firstTen);a.equal(headAtTen,'gear_enhance_main');
const starAgainstQueue=starterGrant(firstTen,'star_call_altar',epoch);a.equal(starAgainstQueue,null);
const prepared=starterGrant(firstTen,'gear_enhance_main',epoch);a.ok(prepared);
const once:GameState={...firstTen,...prepared};
a.equal(starterGrant(once,'gear_enhance_main',epoch),null);
const starterConflict={headAtTen,canGetStarBeforeHead:starAgainstQueue!==null,preservedAnySourceReceipt:!!prepared,
 repeatGrantRejected:true,source15:STRONG_TUTORIALS.map(v=>({id:v.id,starter:v.starter}))};
const gateAdvice=(s:GameState,id:DisclosureNodeId,localInterest:boolean)=>{
 const node=evaluateDisclosureNode(s,id);if(!node.unlocked)return '可以看前路，不可用';
 const policy=invites.find(x=>x[0]===id)!;
 if(node.reason==='legacy')return '旧有权限直达，不重教';
 if(id==='rebirth_gate_first'&&!evaluateReincarnationGate(s).ready)return '等真实四印';
 if(id==='pocket_cosmos_seal'&&inspectPocketSeal(s).reason)return '可看自己阵，不能宣称可封核';
 if(localInterest)return '本人主动直达，不等日历';
 return policy[3]==='主动邀约'?'只评估邀约，不代点':'已开放，不截走当前动作';
};
const inversions={lowDay14Stage9:gateAdvice(st(9,0),'world_boss_1',false),
 fastDay1Stage100:gateAdvice(st(100,3),'market_bazaar',true),
 legacyDay1:gateAdvice({...st(50,2),sceneIntrosSeen:['market']},'market_bazaar',false),
 rehearsal200:gateAdvice(st(200,4),'rebirth_gate_first',false),empty450:gateAdvice(st(450,8),'pocket_cosmos_seal',true)};
a.deepEqual(Object.values(inversions),['可以看前路，不可用','本人主动直达，不等日历','旧有权限直达，不重教','可以看前路，不可用','可看自己阵，不能宣称可封核']);
const introPolicy=(input:{paid?:string,explicit?:string,competing?:boolean,busy?:boolean,freshId?:string})=>{
 if(input.paid)return {surface:'resume',id:input.paid};if(input.explicit)return {surface:'requested',id:input.explicit};
 if(input.competing||input.busy||!input.freshId)return {surface:'none',id:null};
 return {surface:'eligible-for-ask',id:input.freshId};
};
const realMain=currentStep(st(13,1))?.id; a.ok(realMain);
const precedence=[introPolicy({paid:guidePaid!,freshId:'star_call_altar'}),introPolicy({explicit:realMain,freshId:'star_call_altar'}),
 introPolicy({competing:true,freshId:'star_call_altar'}),introPolicy({busy:true,freshId:'star_call_altar'}),introPolicy({})];
a.deepEqual(precedence.map(p=>p.surface),['resume','requested','none','none','none']);
const scheduleTrace=(p:Trace)=>{
 const wave=p.firstStage,events=p.firstUnlocks;
 const ready=p.T1readyFromEligible.flatMap(e=>{const history=events.find(h=>h.id===e.id)!;
  if(e.eligibleAt===null||history.reason==='legacy'||e.mastered)return [];
  return [{id:e.id,wallSec:e.eligibleAt}];}).sort((a,b)=>a.wallSec-b.wallSec);
 const activeAt=(t:number)=>p.activeVisits.reduce((a,v)=>a+Math.max(0,Math.min(t,v.wall[1])-v.wall[0]),0);
 const pickTime=(minWall:number,minActive:number)=>{for(const v of p.activeVisits){
   const t=Math.max(minWall,v.wall[0],v.wall[0]+minActive-v.active[0]);if(t<v.wall[1])return t;
  }return null;};
 const planned=ready.flatMap(e=>{const policy=invites.find(o=>o[0]===e.id)!;
  if(policy[3]!=='主动邀约'||policy[2]===null)return [];const floor=wave.find(f=>f.floor>=policy[2]!)?.wallSec;
  if(floor===undefined)return [];return [{id:e.id,wallSec:Math.max(e.wallSec,floor)}];}).sort((a,b)=>a.wallSec-b.wallSec);
 const stagger=(cap3:boolean)=>{
   let last=-Infinity;const scheduled:{id:DisclosureNodeId,wallSec:number,activeSec:number}[]=[];
   for(const x of planned){
     // [start,start+3600) in PLAYER ACTIVE time. Sleeping never creates a pile of old invites.
     const rolling=(cap3&&scheduled.length>=3)?scheduled[scheduled.length-3].activeSec+3600:-Infinity;
     const t=pickTime(x.wallSec,Math.max(last+900,rolling));if(t===null)continue;
     last=activeAt(t);scheduled.push({id:x.id,wallSec:+t.toFixed(2),activeSec:+last.toFixed(2)});
   }
   return scheduled;
 };
 const gapOnly=stagger(false),proposed=stagger(true);
 const counts=(list:{wallSec:number}[])=>Array.from({length:168},(_,i)=>list.filter(z=>Math.min(167,Math.floor(z.wallSec/3600))===i).length);
 const a0=counts(ready),a15=counts(gapOnly),a1=counts(proposed);
 a.ok(proposed.every((e,i)=>i===0||e.activeSec>=proposed[i-1].activeSec+899.99));
 a.ok(proposed.every(e=>proposed.filter(z=>z.activeSec>=e.activeSec&&z.activeSec<e.activeSec+3599.995).length<=3));
 a.ok(a15[0]>=4);a.ok(a1[0]<=3);
 return {strategy:p.strategy,v13UnfinishedNonlegacyReady:ready,gapOnly15minUpperBound:gapOnly,v15InvitationUpperBound:proposed,
    firstHour:[a0[0],a1[0]],peakFixedHour:[Math.max(...a0),Math.max(...a1)],d7Totals:[ready.length,proposed.length],
    gapOnlyComparator:{firstHour:a15[0],peakFixedHour:Math.max(...a15),d7Total:gapOnly.length},
    rollingActive3600Maximum:Math.max(0,...proposed.map(e=>proposed.filter(z=>z.activeSec>=e.activeSec&&z.activeSec<e.activeSec+3599.995).length))};
};
type Trace={strategy:string,firstStage:{floor:number,wallSec:number}[],firstUnlocks:{id:DisclosureNodeId,wallSec:number,reason:string}[],activeVisits:{wall:[number,number],active:[number,number]}[],T1readyFromEligible:{id:DisclosureNodeId,eligibleAt:number|null,mastered:boolean}[]};
if (!process.argv.includes('--without-timelines')){
 const trace=json('docs/design/14g6/w1-a/density.json');
 const timeline=trace.profiles.map(scheduleTrace);
 const visitRanges=trace.profiles.map((p:{strategy:string,snapshots:{label:string,floor:number,realm:number}[]})=>{
 const sample=(tag:string)=>tag==='start'?{floor:0,realm:0}:p.snapshots.find(x=>x.label===tag)!;
 return {profile:p.strategy,windows:[['B01','start','5m'],['B02','5m','15m'],['B03','15m','60m'],['B04','120m','醒后15m'],['B05','D1','D3'],['B06','D3','D7']].map(([beat,from,to])=>({beat,from,to,floors:[sample(from).floor,sample(to).floor],realms:[sample(from).realm,sample(to).realm]}))};
 });
 console.log(JSON.stringify({schema:'14g6-pacing-evidence/1',seed,sourceTree:execFileSync('git',['rev-parse','HEAD:src'],{encoding:'utf8'}).trim(),rest,continuousShortages:continuous,portfolio,batching,consentGuards,exemplar,starterConflict,
  boundaries:{sameStageBothPolicies:holdings,marketFresh:marketFresh.state,marketOld:marketOld.reason,guideNew,guideOld,guidePaid,precedence,productionStrongCount:STRONG_TUTORIALS.length,beats:beats.length},
  visitRanges,inversions,firstNightWitness:{source:'../w1-d/return.json',floor:64,after8h:g64.goals.after,plain:g64.arena.plain,charged:g64.arena.charged,rushPrice:[g64.rush.price,g64.rush.qiPrice],cultivation:g64.cultivation},
  upstream:{firstLife:g3,ledger,unfunded:years.failures.unfunded.terminal,missingMirror:years.failures.noMirrorProof.terminal.reason,realmStrata:stages.domainGates.map((r:{domain:number,realmIndex:number,next:number})=>({domain:r.domain,realm:r.realmIndex,next:r.next})),capacity},
  ticketPrice:REBIRTH_SEAL_CRYSTAL_COST,timeline},null,2));
}else console.log(JSON.stringify({rest,batching,exemplar,portfolio:portfolio.map(q=>[q.profile,q.firstReturnAfterHours,q.mode,q.doneDay,q.totalSweeps]),ledger,guidePaid,firstNightTrue:true},null,2));
