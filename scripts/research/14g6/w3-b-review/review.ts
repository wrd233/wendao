// Independent re-counter, no production write, network access, source edits, or player storage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createGrandInitialState, parseSave, serializeSave} from '../../../../src/engine/saveEngine';
import {WORLD_BOSS_SPECS,WORLD_BOSS_BAR_MILESTONES,WORLD_BOSS_SWEEP_RATIO} from '../../../../src/data/playerLoopContract';
import {readWorldBossState,sweepWorldBossPatch,settleWorldBossBattlePatch,readDailyRoutineSummary} from '../../../../src/engine/worldBossMetaEngine';
import {seededRandom} from '../../../../src/utils/random';
import {claimFirstStarCallGiftPatch} from '../../../../src/engine/starGuardians/engine';
import {nextTutorial,starterGrant} from '../../../../src/engine/tutorialDirector';
import {STRONG_TUTORIALS} from '../../../../src/data/strongTutorials';
import {trainingPrice24} from '../../../../src/engine/natalCraft/growth/training';
import {REALMS} from '../../../../src/data/realms';
import type {GameState} from '../../../../src/types/game';
const root='docs/design/14g6/', read=(p:string)=>fs.readFileSync(root+p,'utf8'), j=(p:string)=>JSON.parse(read(p+'.json'));
const old=j('w1-b/friction'),budget=j('w2-c/budget'),cuts=j('w2-a/decisions'),fit=j('w2-e/feedback'),d=j('w1-d/return');
const results:{id:string,observed:unknown}[]=[];
function prove(id:string,observed:unknown,ok:boolean){assert(ok,id+': '+JSON.stringify(observed));results.push({id,observed});}
const keys=(o:Record<string,unknown>)=>Object.keys(o).sort();
const rnd=(n:number)=>Math.round(n*1000)/1000;
const countNew=(p)=>{const normal=new Set(['home','building','dock','worldCard']);
 const ks=[];let pending=null;
 for(const v of p.trace){if(normal.has(v.control)){pending=v;continue;}if(pending)ks.push(pending);pending=null;ks.push(v);}
 if(pending)ks.push(pending);
 const op=(xs)=>xs.filter(x=>!normal.has(x.control)).map(x=>[x.control,x.operation]);
 assert.deepEqual(op(ks),op(p.trace));assert(ks.some(x=>x.control==='enter')&&ks.some(x=>x.control==='returnTower'));
 const surfaces=new Set([p.fixture.startingScene,...ks.map(x=>x.to),...p.automaticSurfaces]);
 return {clicks:ks.length,entries:surfaces.size};};
const re=old.profiles.map(p=>{
 const n=budget.rows.find(c=>c.stageId===p.stageId&&c.minutes===p.minutes);assert(n);const re=countNew(p);
 assert.equal(n.before.clicks,p.trace.length);assert.equal(n.before.entries,new Set([p.fixture.startingScene,...p.trace.map(x=>x.to),...p.automaticSurfaces]).size);
 assert.equal(n.after.clicks,n.actions.length);assert.equal(n.sameIntents.clicks,re.clicks);
 assert.equal(n.sameIntents.entries,re.entries,'same-intent results still include the post-fight screen');
 assert(n.after.clicks<=n.cap.clicks&&n.after.entries<=n.cap.entries&&n.after.repeats<=n.cap.repeats);
 assert.deepEqual(n.selectedBaselineTrace,p.trace.map(x=>[x.control,x.operation]));
 assert.equal(n.fullSessionSeconds,null);assert.equal(n.guaranteedWithinWindow,false);
 return {stage:p.stageId,minutes:p.minutes,current:p.clicks,proposal:n.after.clicks,sameGoal:re.clicks,
   currentScreens:n.before.entries,sameGoalScreens:re.entries,fullWallSeconds:n.fullSessionSeconds};});
prove('same-destination-18-cells',re,re.length===18&&new Set(re.map(x=>x.stage+'/'+x.minutes)).size===18);
const last=re.find(x=>x.minutes===45&&x.stage==='life3'),early=re.find(x=>x.minutes===45&&x.stage==='day1');
prove('less-duty-not-pure-speedup',{life3:last,day1:early},!!last&&last.current===56&&last.proposal===17&&last.sameGoal===49&&last.sameGoalScreens===20&&early.current===9&&early.proposal===13&&early.sameGoal===9);
const clock=Date.UTC(2026,11,30,4),seed=14063062,boss=WORLD_BOSS_SPECS[0].id; Date.now=()=>clock;Math.random=seededRandom(seed);
function base(bars:number):GameState {
 const fresh=createGrandInitialState(clock),wave=115;
 const s={...fresh,realmIndex:3,bestTowerWave:wave,towerPeakWave:wave,towerRewardWave:wave,lifeManualTowerWave:wave,imprintedSweepWave:wave,heartDemonFrontier:wave,
 unlockedSystems:[...new Set([...fresh.unlockedSystems,...REALMS[3].unlocksSystems])]};
 const w=readWorldBossState(s,clock);
 const x={...s,worldBoss:{...w,tickets:6,records:{...w.records,[boss]:{bestBarsBroken:bars,totalRaids:1,everSlain:false,lifeSlain:false,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=bars)}}}};
 assert(parseSave(serializeSave(x,clock),clock));return x;
}
function pureOutcome(s:GameState,bars:number,method:'oldSweep'|'knownManual'){
 const p=method==='oldSweep'?sweepWorldBossPatch(s,boss,clock):settleWorldBossBattlePatch(s,{bossId:boss,mode:'daily_raid',victory:bars>0,barsBroken:bars,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:30,usedManual:true},clock);
 assert(p?.worldBoss);return {...s,...p};
}
const outcomes=[1,3,5,8,12,18,25,30].map(bars=>{const x=base(bars),a=pureOutcome(pureOutcome(x,bars,'oldSweep'),bars,'oldSweep'),b=pureOutcome(pureOutcome(x,bars,'knownManual'),bars,'knownManual');
 const r={bars,actualQuickBars:Math.max(1,Math.floor(bars*WORLD_BOSS_SWEEP_RATIO)),paid:6-a.worldBoss!.tickets,vanilla:a.worldBoss!.crystals-x.worldBoss!.crystals,conditionalManual:b.worldBoss!.crystals-x.worldBoss!.crystals};
 const c=budget.worstBars.find(y=>y.bars===bars);assert.equal(r.vanilla,c.quickCrystals);assert.equal(r.conditionalManual,c.conditionalManualBestCrystals);return r;});
prove('8-stable-vectors-not-8-guaranteed',outcomes,outcomes[3].actualQuickBars===7&&outcomes[3].vanilla===4&&outcomes[3].conditionalManual===6&&outcomes[5].vanilla===6&&outcomes[5].conditionalManual===8&&outcomes.every(x=>x.paid===2));
const w115=budget.rows.find(x=>x.stageId==='day7'&&x.minutes===5),vectors={singleExisting:w115.beforeGrowthAtEntry.ratios.crystals,oldSweepTwo:w115.vanillaVsConditionalManual.ratios.crystals,onlySingleEvidence:w115.legacySingleProof.ratios.crystals,tripleCandidate:w115.growth.ratios.crystals,refuses:w115.declinedTicketConsent.ratios.crystals};
prove('growth-conditional-not-shipped',vectors,vectors.singleExisting===.333&&vectors.oldSweepTwo===.667&&vectors.onlySingleEvidence===.667&&vectors.tripleCandidate===1&&vectors.refuses===0);
const z=base(8),empty=pureOutcome(pureOutcome(z,0,'knownManual'),0,'knownManual');
const beats=readDailyRoutineSummary(empty,clock).beats;
prove('zero-paid-completions',{spentTickets:6-empty.worldBoss!.tickets,crystals:empty.worldBoss!.crystals,checkbox:beats.find(b=>b.id==='world_boss_raid')?.done},empty.worldBoss!.tickets===4&&empty.worldBoss!.crystals===0&&beats.some(b=>b.id==='world_boss_raid'&&b.done));
const sourceTriplet=budget.negativeControls.map(x=>x.id);
const guardNames=['duplicate-battle-key','fabricated-receipt-id','trial-not-proof','non-debited-battle','includes-first-prize','foreign-owner','different-ascension','stale-configuration','stale-economy','different-opponent','new-artifact-no-retroclaim','original-receipt-vector-not-bars','legacy-single-proof','decline','zero-denominator','no-offset'];
prove('trusted-runs-are-not-bands',guardNames,guardNames.every(x=>sourceTriplet.includes(x))&&budget.negativeControls.every(x=>x.pass));
const mutableCases=['one-ticket-no-partial','same-balance-changed-quote','changed-operator-no-debit','changed-original-receipts-no-debit','stale-time-no-debit','six-ticket-reload'];
prove('two-tickets-is-not-up-to-two',mutableCases.map(id=>budget.negativeControls.find(x=>x.id===id)),mutableCases.every(id=>budget.negativeControls.find(x=>x.id===id)?.pass));
const continuous=j('w1-a/continuous'), played=continuous.windows.filter(x=>x.minute>=120);
prove('windows-are-not-appointments',played.map(x=>({minute:x.minute,floor:x.floor,newNodes:x.newNodes.length,events:x.events})),played[0].floor===164&&played.at(-2).floor===200&&played.at(-1).newNodes.length===0&&played.at(-1).events['斩赤炉主']===1&&played.at(-1).events['信物']===1);
const pool=cuts.rows.find(x=>x.id==='tokens'),h=cuts.rows.find(x=>x.id==='heavenShards'),k=cuts.rows.find(x=>x.id==='starCoreShards'),book=cuts.protection;
prove('one-wallet-distinct-ledgers',{core:cuts.summary.core,token:pool.ledger,holdings:book.nativeTokenInvariant,rawShardLedgers:[h.ledger,k.ledger],separateAmounts:book.nativeShardsRemainSeparate,factions:book.factionsKept,actualOldSpend:book.automatedSweep.approvedTwoOriginalReceipts},pool.class==='merge'&&pool.ledger==='immortalSeekTokens'&&h.ledger!==k.ledger&&book.nativeShardsRemainSeparate.join('/')==='7/13'&&keys(book.factionsKept).length===4&&book.pristineByteForByteUndo&&book.automatedSweep.offNoSpend&&book.automatedSweep.rollbackAfterActualSpendKeepsLatestBalance);
const first=fit.examples.find(x=>x.id==='64-8h-with-guard'), n=fit.examples.find(x=>x.id==='64-8h-no-guard'), diag=fit.examples.find(x=>x.id==='65-same-condition');
const raw=d.rows.find(x=>x.profile==='crossWithGuard'&&x.hours===8);const exact=first.feedback.primary.exact;
const data={pathCost:exact.path.reduce((sum:number,v)=>sum+v.qi,0),entry:exact.entryStones,guards:exact.guardCount,hitsReserve:exact.allGuards,actualRealm:raw.cultivation.realmTo,charged:raw.rush.price,delayed:rnd((raw.arena.charged.ticks-raw.arena.plain.ticks)/120),
 validatedPlainWins:raw.arena.plain.won,validatedPaidWins:raw.arena.charged.won,proposedListedWins:diag.feedback.details.bothLost,noGuardCharger:n.charged};
prove('return-is-not-spend-or-flip',data,data.pathCost===2730&&data.entry===961&&data.hitsReserve===90&&data.charged===47991&&data.delayed===3.1&&!data.validatedPlainWins&&!data.validatedPaidWins&&data.proposedListedWins&&data.noGuardCharger===null);
const f3=fit.checks.find(x=>x.id==='three-profiles-not-one-income');
assert.deepEqual(f3.actual,[5,15,30]);assert(f3.expect.includes('5/15/30')&&!f3.expect.includes('5/15/45'));
const noPayments=fit.checks.filter(x=>['identity-bound','absent','missing','pending','unreachable-sealed','empty-click-no-side-effects','wrong-enemy','actual-midnight'].includes(x.id));
prove('one-action-fail-closed',noPayments.map(x=>x.id),noPayments.length===7&&fit.examples.filter(x=>x.kind==='return'&&x.feedback).every(x=>x.feedback.primary.willSpend===false)&&fit.examples.filter(x=>x.kind==='horizon').every(x=>x.stations.every(v=>v.button.willSpend===false&&v.estimatedMinutes===null)));
const a0=fit.examples.find(x=>x.id==='165-no-purchase').hurdle;
prove('pricing-is-not-power',a0.from75to76,a0.from75to76.additionalStones===22433&&a0.from75to76.extraWait===318&&a0.from75to76.fightGainSec===.275);
const readme=read('README.md'),contract=read('V15_PACING_AND_SIMPLIFICATION_CONTRACT.md');
// Independent starter-policy negative control: suppressing a surface cannot suppress
// its concrete eligibility dependency. Refuse rewriting old completion/grant watermarks.
const bare=createGrandInitialState(clock),ten:GameState={...bare,bestTowerWave:10,towerPeakWave:10,lifeManualTowerWave:10,towerRewardWave:10,imprintedSweepWave:10,heartDemonFrontier:10,realmIndex:1,
 unlockedSystems:[...new Set([...bare.unlockedSystems,...REALMS[1].unlocksSystems])],
 storyJournal:{...bare.storyJournal,seenBeats:['tut_ready','tut_done:core_tower_cultivation']} as GameState['storyJournal']};
const pendingTutorial=nextTutorial(ten),starTooEarly=starterGrant(ten,'star_call_altar',clock);
const gearReceipt=starterGrant(ten,'gear_enhance_main',clock);assert(gearReceipt);
const gearPaid={...ten,...gearReceipt};
const giftSeen=gearPaid.storyJournal.seenBeats.includes('tut_grant:gear_enhance_main');
const paidStones=gearPaid.spiritStones-ten.spiritStones;
const replayedGrant=starterGrant(gearPaid,'gear_enhance_main',clock);
const starAfterOnlyPayment=starterGrant(gearPaid,'star_call_altar',clock);
const directGift=claimFirstStarCallGiftPatch(ten);assert(directGift);
const gifted={...ten,...directGift},directCount=gifted.immortalSeekTokens-ten.immortalSeekTokens;
const directGiftAgain=claimFirstStarCallGiftPatch(gifted);
const gearAfterDirectGift=starterGrant(gifted,'gear_enhance_main',clock);assert(gearAfterDirectGift);
const d1=readme.split('\n').find(x=>x.includes('| D1 |'))??'';
const lessonEvidence=j('w2-b/pacing-evidence'),ct=lessonEvidence.starterConflict;
const starterData={head:pendingTutorial,starBeforeGear:starTooEarly,actualExistingGrantStones:paidStones,grantMarkerExists:giftSeen,secondGrant:replayedGrant,starAfterOnlyPayment,stillHead:nextTutorial(gearPaid),source15:STRONG_TUTORIALS.map(x=>({id:x.id,starter:x.starter}))};
prove('starter-grant-is-not-a-spotlight',starterData,pendingTutorial==='gear_enhance_main'&&starTooEarly===null&&giftSeen&&paidStones===trainingPrice24('enhance',1).stones&&replayedGrant===null&&starAfterOnlyPayment===null&&starterData.stillHead===pendingTutorial&&ct.headAtTen===pendingTutorial&&!ct.canGetStarBeforeHead&&ct.repeatGrantRejected&&ct.source15.length===15&&JSON.stringify(ct.source15)===JSON.stringify(starterData.source15)&&d1.includes('10关')&&d1.includes('教学备料会被拒')&&d1.includes('保留两条原路')&&d1.includes('独立首礼仍可领10令')&&d1.includes('不假结课')&&d1.includes('不重发')&&contract.includes('starterGrant')&&contract.includes('额外令数为0')&&contract.includes('独立首礼'));
prove('direct-star-gift-exists-outside-tutorial-queue',{tokens:directCount,replay:directGiftAgain,headStillPending:nextTutorial(gifted),actualGearGrantStones:gearAfterDirectGift.spiritStones!-gifted.spiritStones},directCount===10&&directGiftAgain===null&&nextTutorial(gifted)===pendingTutorial&&gearAfterDirectGift.spiritStones!-gifted.spiritStones===paidStones);
const density=j('w1-a/density'),horizon=lessonEvidence.timeline.map(row=>{
 const rawTrace=density.profiles.find(x=>x.strategy===row.strategy);assert(rawTrace);
 const getPeak=seq=>Math.max(0,...seq.map(e=>seq.filter(z=>z.activeSec>=e.activeSec&&z.activeSec<e.activeSec+3600).length));
 const invites=row.v15InvitationUpperBound,old=row.v13UnfinishedNonlegacyReady,gap=row.gapOnly15minUpperBound;
 const firstHour=[old.filter(x=>x.wallSec<3600).length,gap.filter(x=>x.wallSec<3600).length,invites.filter(x=>x.wallSec<3600).length];
 assert.deepEqual(firstHour,[7,4,3]);assert.equal(getPeak(gap),4);assert.equal(getPeak(invites),3);assert.equal(row.rollingActive3600Maximum,3);
 for(const v of invites) {const active=rawTrace.activeVisits.reduce((n,x)=>n+Math.max(0,Math.min(v.wallSec,x.wall[1])-x.wall[0]),0);assert(Math.abs(active-v.activeSec)<.02); assert(rawTrace.activeVisits.some(x=>v.wallSec>=x.wall[0]&&v.wallSec<x.wall[1]));}
 return {strategy:row.strategy,firstHour,rollingActivePeaks:[getPeak(gap),getPeak(invites)],d7:[old.length,gap.length,invites.length],source:'same production timeline, candidate invitation upper bounds'};
});
prove('minimum-gap-alone-is-not-hourly-cap',horizon,horizon.length===2&&horizon.every(x=>x.d7.join('/')==='11/5/5'));
const d5=readme.split('\n').find(x=>x.includes('| D5 |'))??'',d4=readme.split('\n').find(x=>x.includes('| D4 |'))??'';
prove('no-blanket-signoff',{cards:[/先A|先 A/.test(d5),/默认关/.test(d5)],nonProduction:/真人/.test(contract)},/默认关/.test(d5)&&/旧扫/.test(d5)&&/若亲手复现/.test(d5)&&d4.includes('56')&&['14G1','14G2','真人'].every(s=>contract.includes(s)));
{const html=read('wendao-pacing-simplification-workbench.html');const chunk=html.match(/<script\b[^>]*\btype="application\/json"[^>]*>([\s\S]*?)<\/script>/);assert(chunk);
 const site=JSON.parse(chunk[1]);const startCard=site.cards.find(x=>x.id==='D1');assert(startCard);
 prove('published-D1-protects-payment-and-lessons',{impact:startCard.impact},d1.includes(startCard.impact)&&startCard.impact.includes('教学备料会被拒')&&startCard.impact.includes('独立首礼仍可领10令')&&startCard.impact.includes('不假结课')&&startCard.impact.includes('不重发'));
 for(const p of re){const match=site.friction.find(x=>x.stageId===p.stage&&x.minutes===p.minutes);assert(match);assert.equal(match.before.clicks,p.current);assert.equal(match.after.clicks,p.proposal);}
 const index=html.match(/const axisNames=\{([^{}]+)\}/)?.[1]??'';const labels={tickets:/guard:'请星令'/.test(index),crystals:/crystals:'镇世魂晶/.test(index),unopened:/boxes:'待开匣/.test(index),unknownTime:/不含|未实测|不是实测|不是真人/.test(html),conditional:site.friction.length===18&&site.feedback.length===3};
 prove('standalone-no-counterfeit-units',labels,Object.values(labels).every(Boolean)&&!html.includes("guard:'护道人'")&&!html.includes("crystals:'晶石'"));
}
const out={schemaVersion:1,base:'14891402409462bacffde61cc5507634e59dd128',seed,clock,scope:'研究证据与离线试算桌交叉审，不代表真实游戏新增功能、用户操作速度或留存。',results};console.log(JSON.stringify(out,null,2));
