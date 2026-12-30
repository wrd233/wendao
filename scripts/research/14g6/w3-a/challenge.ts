// Independent red-team harness; stdout only. --core for staged collaboration; final release requires full mode.
import {strict as a} from 'node:assert';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {readWorldBossState,getWorldBossAvailability,sweepWorldBossPatch} from '../../../../src/engine/worldBossMetaEngine';
import {evaluateReincarnationGate} from '../../../../src/engine/reincarnationArtifactEngine';
import {createStarGuardiansState,completeStarChessStage,grantGuardianCopy,claimFirstStarCallGiftPatch,performStarCall} from '../../../../src/engine/starGuardians/engine';
import {STAR_CHESS_STAGES} from '../../../../src/data/starGuardians';
import {WORLD_BOSS_SPECS,WORLD_BOSS_DAILY_TICKETS,WORLD_BOSS_TICKET_CAP} from '../../../../src/data/playerLoopContract';
import {DISCLOSURE_REGISTRY} from '../../../../src/data/fiveDomainsContract';
import {STRONG_TUTORIALS,mainWeapon,scriptFor} from '../../../../src/data/strongTutorials';
import {evaluateDisclosureNode} from '../../../../src/engine/disclosureEngine';
import {initializeTutorials,nextTutorial,starterGrant,markTutorialBeat,lessonComplete} from '../../../../src/engine/tutorialDirector';
import {applyGrowth} from '../../../../src/engine/natalCraft/growth';
import {offlineReturnFacts} from '../../../../src/engine/offlineReturnEngine';
import {seededRandom} from '../../../../src/utils/random';
const seed=1463001,stamp=Date.UTC(2026,11,30,4),day=864e5;Date.now=()=>stamp;Math.random=seededRandom(seed);
const sha='14891402409462bacffde61cc5507634e59dd128',g4='d2314518422fb958b5a606eda9936bc9508a5b9f',root='docs/design/14g6/';
const core=process.argv.includes('--core'),read=(f:string)=>fs.readFileSync(root+f,'utf8'),json=(f:string)=>JSON.parse(read(f));
const dig=(str:string)=>createHash('sha256').update(str).digest('hex');
const sourceFile=(f:string)=>fs.readFileSync(f,'utf8');
const relic=json('w2-a/decisions.json'),bud=json('w2-c/budget.json'),aut=json('w2-d/automation.json'),cost=json('w1-b/friction.json'),rt=json('w1-d/return.json');
const upstream=JSON.parse(execFileSync('git',['show',g4+':docs/design/14g4/w2-b/summary.json'],{encoding:'utf8',maxBuffer:32e6}));
const actualBase=createGrandInitialState(stamp),initial={...actualBase,...initializeTutorials(actualBase)};
const at=(n:number,realm:number)=>({...initial,bestTowerWave:n,realmIndex:realm,towerPeakWave:n,lifeManualTowerWave:n});
const paid={...at(10,1),storyJournal:{...initial.storyJournal!,seenBeats:[...(initial.storyJournal?.seenBeats??[]),'tut_grant:star_call_altar']}};
const first=nextTutorial(initial),prior=nextTutorial(paid);
a.equal(prior,'star_call_altar');a.equal(starterGrant(paid,'star_call_altar',stamp),null);
// A second, independent probe of the new D1 conflict. The tutorial gift queue
// is not the same as the directly mounted first-star gift. Keep both source routes.
const ten={...at(10,1),storyJournal:{...initial.storyJournal!,seenBeats:[...(initial.storyJournal?.seenBeats??[]),'tut_done:core_tower_cultivation']}};
a.equal(nextTutorial(ten),'gear_enhance_main');
a.equal(starterGrant(ten,'star_call_altar',stamp),null);
const direct=claimFirstStarCallGiftPatch(ten);a(direct&&direct.starterGuardianPicked);
const directTen={...ten,...direct};
a.equal(directTen.immortalSeekTokens-ten.immortalSeekTokens,10);
a.equal(claimFirstStarCallGiftPatch(directTen),null);
a.equal(starterGrant(directTen,'star_call_altar',stamp),null);
a.equal(nextTutorial(directTen),'gear_enhance_main');
const gear=starterGrant(directTen,'gear_enhance_main',stamp);a(gear);
const prepared={...directTen,...gear};
a(prepared.spiritStones>directTen.spiritStones);a.equal(starterGrant(prepared,'gear_enhance_main',stamp),null);
const training=applyGrowth(prepared,{kind:'enhance',objectId:mainWeapon(prepared)!.id});a(training.ok);
const grown={...prepared,...training.patch};a(scriptFor('gear_enhance_main').mastered(grown));a(lessonComplete(grown,'gear_enhance_main',{view:'gear',section:'gear'}));
const done=markTutorialBeat(grown,'tut_done:gear_enhance_main');a(done);
const afterGear={...grown,...done};a.equal(nextTutorial(afterGear),'star_call_altar');
const starNext=starterGrant(afterGear,'star_call_altar',stamp);a(starNext);
const afterStar={...afterGear,...starNext};
a.equal(afterStar.immortalSeekTokens,afterGear.immortalSeekTokens);a.equal(starterGrant(afterStar,'star_call_altar',stamp),null);
const usedGift=performStarCall(directTen,'standard',10,seededRandom(seed));a(usedGift);
const afterDraw={...directTen,...usedGift.nextState};a.equal(nextTutorial(afterDraw),'gear_enhance_main');a.equal(claimFirstStarCallGiftPatch(afterDraw),null);
const independentD1={headAtTen:nextTutorial(ten),wrongLessonStarter:false,
 directGiftGranted:directTen.immortalSeekTokens-ten.immortalSeekTokens,directGiftReplayRejected:true,
 rawFirstTenPossible:true,firstTenDoesNotAdvanceLesson:true,
 mountedDirectPaths:['src/components/hub/HubMountain.tsx','src/components/panels/star/StarCallAltar.tsx'].map(p=>[p,sourceFile(p).includes('state.claimFirstStarCallGift()')]),
 initialEnhancementGrantStones:prepared.spiritStones-directTen.spiritStones,
 gearGiftReplayRejected:true,nextAfterRealTraining:nextTutorial(afterGear),secondStarGiftTokens:afterStar.immortalSeekTokens-afterGear.immortalSeekTokens,
 deploymentGate:'保留真实强化队首先，或拆分现有课堂领料合同与提示；独立首十连原路径始终保留。不凭虚构结课推进队首。'};
a(independentD1.mountedDirectPaths.every(p=>p[1]));
const granted=['star_call_altar','gear_enhance_main','meridian_small_cycle'].map(id=>[id,evaluateDisclosureNode(at(10,1),id as never).unlocked]);
a(granted.every(x=>x[1]));a.equal(evaluateDisclosureNode(at(200,4),'rebirth_gate_first').unlocked,false);
const unproved={...at(200,4),worldBoss:{...readWorldBossState(at(200,4),stamp),tickets:6}};
const gate=evaluateReincarnationGate(unproved);a(!gate.ready);a.equal(sweepWorldBossPatch(unproved,WORLD_BOSS_SPECS[0].id,stamp),null);
const noEvidence=offlineReturnFacts(unproved,null);a.equal(noEvidence.source,'unrecorded');a.equal(noEvidence.ledger,null);
const firstD=grantGuardianCopy(createStarGuardiansState(),'bo_qing').sg;
const chessState={...at(200,4),starGuardians:{...firstD,activeSquad:['bo_qing'] as typeof firstD.activeSquad}};
const beforeTokens=chessState.immortalSeekTokens;
const click=completeStarChessStage(chessState,1);a(click?.starGuardians);a.equal(click.starGuardians.chessCleared,1);
a.equal(completeStarChessStage({...chessState,...click},1),null);
const chess={recordedStage:click.starGuardians.chessCleared,tokens:(click.immortalSeekTokens??0)-beforeTokens,oldStageCount:STAR_CHESS_STAGES.length,newBattleInputs:0,
 mountedMarker:sourceFile('src/components/panels/star/StarReflectionHall.tsx').includes('state.completeStarChessStage(st.stage)')};
a(chess.mountedMarker&&chess.tokens===STAR_CHESS_STAGES[0].rewardTokens);a.equal(relic.protection.rejectUnknownLegacyAndChessAsVictory,true);
const born=at(115,3),boss=WORLD_BOSS_SPECS[0].id,ready={...born,worldBoss:{...readWorldBossState(born,stamp),tickets:0,records:{[boss]:{bestBarsBroken:8,totalRaids:3,lifeSlain:false,everSlain:false,claimedBarMilestones:[1,3,5,8]}}}};
const cap3=readWorldBossState(ready,stamp+3*day),cap7=readWorldBossState(ready,stamp+7*day);
a.equal(cap3.tickets,WORLD_BOSS_TICKET_CAP);a.equal(cap7.tickets,cap3.tickets);a.equal(cap7.crystals,0);
const weekNominal=7*WORLD_BOSS_DAILY_TICKETS;const beforeGate=getWorldBossAvailability(ready,boss,stamp);
a(!beforeGate.canSweep);const swept=sweepWorldBossPatch(ready,boss,stamp+day);a(swept?.worldBoss);a.equal(swept.worldBoss.records[boss]?.lifeSlain,false);
const q7=bud.rows.find(r=>r.stageId==='day7'&&r.minutes===5);const q3=bud.rows.find(r=>r.stageId==='life3'&&r.minutes===45);
a.equal(bud.metadata.inputSha256,dig(read(bud.metadata.input.replace(root,''))));a.equal(bud.rows.length,18);
a.equal(q7.growth.reference.crystals,6);a.equal(q7.legacySingleProof.payout.crystals,4);a.equal(q7.declinedTicketConsent.payout.crystals,0);
a.equal(q3.before.clicks,56);a.equal(q3.sameIntents.clicks,49);a.equal(q3.after.clicks,17);a.equal(q3.sameIntents.entries,20);a.equal(bud.rows[0].sameIntents.entries,bud.rows[0].before.entries);
a(bud.rows.every(r=>!r.guaranteedWithinWindow&&r.fullSessionSeconds===null));a(bud.guardCases.every(t=>t.actual===t.expected));
const box=cost.experiments.chest;a.equal(cost.witnesses.shippedUiClaims.length,0);a.equal(box.sealedAfterAutomatic,12);a(box.engineOnlyAdditionalStones>0);
const zeros=rt.rows.filter(x=>x.hours===8&&!x.arena.plain.won).map(x=>[x.profile,x.stage,x.arena.plain.stop]);a(zeros.length>=3);
const p=upstream.crossBook; a(p.nextLife.startThenLeaveNoSecondWin.stones>0);a.equal(p.firstLife.sameLifeSaveReloadRead.stones,0);
const old=aut.oldRoad.find(x=>x.peak===200&&x.star===0&&x.seconds===3);
a.equal(old.v13Fights,200);a.equal(old.v15Fights,72);a.equal(old.waivedImmediateStone,57921);a(old.remainingDomainKings>0);a(aut.controls.every(x=>x.passed));a(aut.gates.every(x=>x.missingRejected===4));
const g1=aut.stages[0],g5=aut.stages.find(x=>x.id==='life5');a.equal(g1.measured.saved,0);a(aut.operational.raid.livesSlain===false);
a.equal(relic.rows.filter(x=>x.kind==='game').length,7);a.equal(relic.rows.filter(x=>x.kind==='resource').length,40);a(relic.protection.pristineByteForByteUndo&&relic.protection.auxiliaryBookBytesUnchanged&&relic.protection.duplicateLifetimeReceiptRejected);
a.equal(relic.protection.nativeShardsRemainSeparate.join(','),'7,13');
const src={birth:{first,paidResume:prior,reissuedPaidGift:false,stage10Live:granted,teachingStarterConflict:independentD1},gate:{at200Realm4:gate.seals.map(x=>[x.id,x.met]),noEvidenceLedger:noEvidence.ledger},
 chess,week:{supplyWithoutCap:weekNominal,threeDays:cap3.tickets,sevenDays:cap7.tickets,spentBeforeClaim:0,sevenDaysCalendarCoverage:Math.round(cap7.tickets/weekNominal*1e4)/100,noInstantSoulCrystals:cap7.crystals},
 sky:{witnessFull:q7.growth.payout.crystals,wateredDown:q7.legacySingleProof.payout.crystals,declined:q7.declinedTicketConsent.payout.crystals,reference:q7.growth.reference.crystals},
 fatigue:{before:q3.before.clicks,afterDifferentGoal:q3.after.clicks,afterSameGoal:q3.sameIntents.clicks,propFirstDay45:bud.rows.find(r=>r.stageId==='day1'&&r.minutes===45).after.clicks},
 cash:{v13PerHourStones:box.autoStones,unmountedLegacyBonus:box.engineOnlyAdditionalStones,mountedClaimCallers:cost.witnesses.shippedUiClaims.length},
 sevenGames:relic.rows.filter(x=>x.kind==='game').map(x=>[x.id,x.class]),protectedAssets:relic.protection.nativeShardsRemainSeparate,threeMinuteZeroWinAtEightHours:zeros,
 knownDuplicate:{sameLife:p.firstLife.sameLifeSaveReloadRead.stones,noSecondVictoryNextLife:p.nextLife.startThenLeaveNoSecondWin},oldRoad:old};

const beats=json('w2-b/beats.json'),fb=json('w2-e/feedback.json');
a.equal(beats.beats.length,11);a.equal(beats.teaching.length,DISCLOSURE_REGISTRY.length);
const mapped=new Map(beats.teaching.map(x=>[x.id,x]));
for(const p of DISCLOSURE_REGISTRY){const d=mapped.get(p.id);a(d&&d.permissionUnchanged);a.equal(d.nominalStage,p.unlockStage);a.equal(d.unlockKind,p.unlockKind);a.equal(d.teachingTier,p.teachingTier);}
const slash13=mapped.get('gear_form_compare'),four=mapped.get('rebirth_gate_first');
a.equal(slash13.nominalStage,13);a.equal(slash13.v15Stage,15);a(evaluateDisclosureNode(at(13,1),'gear_form_compare').unlocked);
a.equal(four.v15Stage,null);a(beats.beforeActiveLesson.includes('优先'));a(beats.teaching.filter(x=>x.v15Stage===null).length>0);a(beats.beats.every(x=>x.hook&&x.fallback&&x.trial));
a.equal(fb.surfaces.length,3);for(const k of ['no-guardian','quick8-is7','unreachable-sealed','changed-loadout','wrong-enemy','missing','mismatched-receipt','horizon-no-eta','day-checkmark-not-income'])a(fb.checks.some(i=>i.id===k),k);
const noPayment=fb.examples.flatMap(s=>s.feedback?.primary?[s.feedback.primary]:[]);a(noPayment.length>=3);a(noPayment.every(s=>s.willSpend===false));
const path=fb.examples.find(x=>x.id==='64-8h-with-guard');
a.equal(relic.protection.rejectedDiscreteValues,8);a.equal(relic.protection.automatedSweep.malformedReserveMaxNoSpendCases,10);a.deepEqual(relic.protection.fractionalQiSpiritPreserved,[1.5,2.375]);
a(['six-ticket-reload','missing-receipt-book','stale-expected-ticket-balance','original-receipt-vector-not-bars','new-artifact-no-retroclaim','foreign-owner','different-ascension','non-debited-battle','one-ticket-no-partial','same-balance-changed-quote','changed-operator-no-debit','stale-time-no-debit','history-count-contradiction'].every(id=>bud.negativeControls.some(x=>x.id===id&&x.pass)));
a(beats.beats.some(b=>b.stage.includes('13关')||b.stage.includes('13 关')));
const productEvidence={firstLayer:{remainingStage10:granted.length,permittedAt13:true,invitedAt15:slash13.v15Stage,activeInvites:beats.teaching.filter(x=>x.mode==='主动邀约').length,
   locationOrSilent:beats.teaching.filter(x=>x.v15Stage===null).length,educationalCount:STRONG_TUTORIALS.length,wonVsPrompt:'13关可用；15关才邀约，有库存才教。'},
 perChance:{feedbackCases:fb.examples.length,checkCount:fb.checks.length,route:path.feedback.primary.id,expendsOnOpen:path.feedback.primary.willSpend,needFreshTime:true},
 rights:{unsafeCounterValuesRefused:relic.protection.rejectedDiscreteValues,illTypedMandatesNoSpend:relic.protection.automatedSweep.malformedReserveMaxNoSpendCases,continuousValuesUnaffected:relic.protection.fractionalQiSpiritPreserved,immutableAux:relic.protection.auxiliaryBookBytesUnchanged},
 artAndPlay:{firstLifeDefaultDelegation:g1.measured.saved,distinctLateChoices:aut.stages.every(l=>l.chooses?.length),playgrounds:relic.summary.games.playground,autoButPlayStillExists:relic.summary.games.automation,winNotEarnedByMarker:true},
 eligibleNotRetention:{matched18:bud.rows.filter(r=>r.growth.passes).length,purchaseNegatives:bud.negativeControls.length,singleProofPassingLate:bud.rows.filter(r=>r.growth.eligibleAxes.includes('crystals')&&r.legacySingleProof.passes).length,realRetentionMeasured:false,naturalUserClearTime:null}};
const issues=[
 ['R01','首次体验/强引导','领料队列实证：未拆前保原序','现有队首强化拒绝越级请星教学备料；直接星台首礼仍可领。改教学不得隐藏原队首造成无路领料，也不伪造结课重发。先保原领料链或改导演契约。'],
 ['R02','深玩家与低频玩家的选择','需真人','停在同敌试阵是新目标，不等于保留原欲望后的净节约；七个副玩法仍可亲手重进。'],
 ['R03','三日/七日容量与恢复','反例保留','7天空仓只有6/14次；周末不能跨系统凭空补足上周收益。'],
 ['R04','8管/18管扫荡与分母','需经济签字','原两令4/6、拒花0/6；三证同档只能另案默认关。'],
 ['R05','旧历/物权/授权','修正后通过','不可拆物和授权数量须安全整数；连续修为不强取整。'],
 ['R06','快读历史或试影不能发初赏','原版反例仍在','快照仅作纪念，不作首胜凭据；跨世须终身收据。'],
 ['R07','聚宝匣原入口未挂','原版阻塞','快照显示已封存≠已领取，只有生产接线和真实回执才能公布新入口。'],
 ['R08','普通熟路少战与底收','需经济签字','200→72战有机会损失，不得强取代旧有连推或镜子权益。'],
 ['R09','8h回来仍0胜与一步诊断','已分栏','同构型、终局、旧进度和实际净入都要匹配；预览不得代扣，0胜承认。'],
 ['R10','43节点/11时窗和单文件','发布门禁','资格、自然观测、拟议教学必须三列，事件型不能画成某一固定关。'],
 ['R11','天数/点击≠真实留存','需真人','三种画像不是3组遥测；只有真实受试与留存队列能判知效果。'],
 ['R12','提案重放、收益与实现责任','修正后通过','六令许可两次后刷新不能再扣；缺联合快照/身份不同只读。']
].map(([id,target,status,boundary])=>({id,target,status,boundary}));
let visual=null;
if(!core){
 const density=json('w1-a/density.json');const windowData=json('w1-a/continuous.json');
 a.equal(density.registry.length,DISCLOSURE_REGISTRY.length);a(windowData.windows.length>=7);
 const cycle=json('w2-b/pacing-evidence.json');
 const three=cycle.batching.find(x=>x.profile==='5分钟'&&x.hoursAway===72),one=cycle.batching.find(x=>x.profile==='5分钟'&&x.hoursAway===24);
 a(three&&one);a.deepEqual([one.originalDay,one.withConfirmedBatchDay,three.originalDay,three.withConfirmedBatchDay],[12,6,14,8]);a.equal(three.sameRealSweeps,12);a.equal(three.rejectNoRecord,null);
 a.equal(cycle.portfolio.length,24);a(cycle.portfolio.filter(x=>x.mode!=='normal').every(x=>x.doneDay===null));a.deepEqual(cycle.boundaries.precedence.map(x=>x.surface),['resume','requested','none','none','none']);
 a.equal(cycle.timeline.length,density.profiles.length);
 a.equal(cycle.starterConflict.headAtTen,independentD1.headAtTen);a.equal(cycle.starterConflict.canGetStarBeforeHead,false);a.equal(cycle.starterConflict.repeatGrantRejected,true);
 const html=read('wendao-pacing-simplification-workbench.html');
 const blocks=Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
 a.equal(blocks.filter(b=>/\bsrc\s*=/.test(b[1])).length,0);
 const data=JSON.parse(blocks.find(b=>b[1].includes('application/json'))![2]);a.equal(data.base,sha);
 const compiled=blocks.filter(b=>!b[1].includes('application/json'));for(const [,attrs,content] of compiled)new vm.Script(content);a(compiled.length>=1);
 a.equal(data.friction.length,18);a.equal(data.cuts.length,47);a.equal(data.beats.length,11);a.equal(data.lives.length,6);a.equal(data.artifacts.length,9);
 a(cycle.timeline.every(t=>t.firstHour[0]===7&&t.firstHour[1]===3&&t.gapOnlyComparator.firstHour===4&&t.rollingActive3600Maximum<=3&&t.d7Totals[0]===11&&t.d7Totals[1]===5));
 const d1Card=data.cards.find(x=>x.id==='D1');a(d1Card);
 const cardText=Object.values(d1Card).join(' ');
 a(/(队首|顺序)/.test(cardText)&&/(教学|强教)/.test(cardText)&&/(备料|领料|领礼)/.test(cardText)&&/(首礼|首十连)/.test(cardText),'D1 distinguishes real teaching dependency and direct gift');
 a(data.cards.length>=5&&data.cards.length<=8);a.equal(data.feedback.length,3);a.equal(data.density.floors.length,601);
 const html3=data.friction.find(r=>r.stageId==='life3'&&r.minutes===45);a.equal(html3.sameIntents.clicks,49);a.equal(html3.after.clicks,17);a.equal(html3.sameIntents.entries,20);a.equal(html3.growth.crystalsLegacy,4);a.equal(html3.growth.crystalsNew,6);a.equal(html3.growth.crystalsDeclined,0);
 const evt=beats.teaching.filter(x=>x.v15Stage===null).map(x=>x.id),proposals=data.density.floors.flatMap(x=>x.proposed);
 a(evt.every(id=>!proposals.includes(id)));a.equal(proposals.length,beats.teaching.filter(x=>x.v15Stage!==null&&x.v15Stage<=600).length);
 // Verify exact inputs rather than copying the workbench builder's own “ok” string.
 const tracked=data.sources??[];
 for(const row of tracked){a(row.path.startsWith(root));a.equal(dig(sourceFile(row.path)),row.sha256,row.path);}
 for(const f of ['w2-a/decisions.json','w2-b/beats.json','w2-c/budget.json','w2-d/automation.json','w2-e/feedback.json']){const s=tracked.find(x=>x.path.endsWith(f));a(s&&s.sha256===dig(read(f)),f);}
 visual={d1QueueContractChecked:true,admissionCandidatesNotPopups:cycle.timeline.map(t=>({strategy:t.strategy,firstHour:t.firstHour,gapOnly:t.gapOnlyComparator.firstHour,rollingActiveMaximum:t.rollingActive3600Maximum,sevenDays:t.d7Totals})),paidOfferProgression:{dailyFive:[one.originalDay,one.withConfirmedBatchDay],afterThreeDayAbsence:[three.originalDay,three.withConfirmedBatchDay],ticketsActuallySpent:three.sameRealSweeps,missingHistoricalSweep:three.rejectNoRecord,note:'只计已达200关且当世已杀的截面；不提高单位令价格，不从零预测首转日。'},standalone:true,externalScriptCount:0,parsedInline:compiled.length,profiles:data.friction.length,sourceFingerprintsMatched:tracked.length,excludedEventOnlyFromChart:evt.length,
  matchedGoalClicks:html3.sameIntents.clicks,differentGoalClicks:html3.after.clicks,decisionCards:data.cards.length,checksPassed:'结构+可执行脚本+嵌入数据独立核验；真实双端操作另见W2-F证据'};
}
console.log(JSON.stringify({schema:1,seed,baseline:sha,pinned14g4:g4,full:!core,production:src,crossChecks:productEvidence,issues,workbench:visual,limitations:['独立合成负控与文稿交叉审查，不是真人留存实验或经济部署许可。','同一研究员编制W2-C，W3对这一项用生产原函数和其它作者证据交叉复核，仍需主控独立重跑；没有两位独立真人。']},null,2));
