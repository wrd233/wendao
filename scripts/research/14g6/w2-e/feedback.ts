// Research projection only. No UI, persistent save, player storage, provider or network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createGrandInitialState, resumeCultivation } from '../../../../src/engine/saveEngine';
import { offlineReturnFacts } from '../../../../src/engine/offlineReturnEngine';
import { evaluateDisclosureNode } from '../../../../src/engine/disclosureEngine';
import { readFrontierRushView, frontierRushPatch } from '../../../../src/engine/frontierRushEngine';
import { diagnosePrimaryBottleneck } from '../../../../src/engine/bottleneckDiagnosis';
import { pickSmartNextAction } from '../../../../src/engine/smartNextAction';
import { grandCultivationGoal, beginGrandBreakthroughPatch, spiritGuardCost } from '../../../../src/engine/tribulationEngine';
import { affordableMeridians } from '../../../../src/engine/meridianEngine';
import { MERIDIAN_NODES } from '../../../../src/data/meridians';
import { REALMS } from '../../../../src/data/realms';
import { readFutureHorizonStations } from '../../../../src/engine/futureHorizonEngine';
import { readDailyRoutineSummary, markDailyBeatPatch, readWorldBossState, getWorldBossAvailability } from '../../../../src/engine/worldBossMetaEngine';
import { createStarGuardiansState, grantGuardianCopy } from '../../../../src/engine/starGuardians/engine';
import { alchemyFireUnlocked } from '../../../../src/engine/progressionUnlocks';
import { seededRandom } from '../../../../src/utils/random';
import type { GameState } from '../../../../src/types/game';
const root='docs/design/14g6/', w1=JSON.parse(fs.readFileSync(root+'w1-d/return.json','utf8')), reach=JSON.parse(fs.readFileSync(root+'w1-b/friction.json','utf8'));
const G1='16ffa8c01428220c970376b94f568203072560a8',G3='01baad0bd137049e746b111cd912eb5243067d86',G4='d2314518422fb958b5a606eda9936bc9508a5b9f';
const upstream=(sha:string,file:string)=>execFileSync('git',['show',sha+':'+file],{encoding:'utf8',maxBuffer:25_000_000});
const contract=upstream(G1,'docs/design/14g/14g1-codex-a.md'), witnessCSV=upstream(G1,'docs/design/14g/v13-stage165.csv');
const g3=JSON.parse(upstream(G3,'docs/design/14g3/data/w2-d-lifecycle.json')),g4=JSON.parse(upstream(G4,'docs/design/14g4/w1-d/summary.json'));
assert(contract.includes('未能估算就说明条件'));assert.equal(witnessCSV.trim().split('\n').length-1,120);
const seed=14060604,stamp=Date.UTC(2026,0,5,0),hour=3600000;Date.now=()=>stamp;
const round=(n:number)=>Math.round(n*1e3)/1e3;
const num=(n:number)=>Math.round(n).toLocaleString('zh-CN',{useGrouping:true});
function snapshot(profile='crossWithGuard',hours=8){
 Math.random=seededRandom(seed);
 const s=createGrandInitialState(stamp), deep=profile==='crossWithGuard'||profile==='crossNoGuard', nine=profile==='before10';
 const floor=nine?9:deep?64:150,realm=nine?0:deep?1:3;
 let before:GameState={...s,bestTowerWave:floor,towerPeakWave:floor,lifeManualTowerWave:floor,towerRewardWave:floor,imprintedSweepWave:floor,heartDemonFrontier:floor,
 realmIndex:realm,domainSegment:0,minorSubStage:deep||realm===3?3:0,realmSubStage:deep||realm===3?2:0,
 unlockedSystems:[...new Set([...s.unlockedSystems,...REALMS[realm].unlocksSystems])],unlockedMeridians:realm>=3?MERIDIAN_NODES.map(x=>x.id):s.unlockedMeridians};
 if(profile==='unstarted')before=s;
 if(profile==='crossWithGuard'){const sg=grantGuardianCopy(createStarGuardiansState(),'bo_qing').sg;before={...before,starGuardians:{...sg,activeSquad:['bo_qing']},starterGuardianPicked:true};}
 const at=stamp+hours*hour,after=resumeCultivation(before,at),receipt=after.pendingOfflineSummary;
 const d=w1.rows.find(v=>v.profile===profile&&v.hours===hours);assert(d&&receipt);
 assert.deepEqual([after.spiritStones-before.spiritStones,after.qi-before.qi,after.relicEssence-before.relicEssence,after.immortalSeekTokens-before.immortalSeekTokens].map(round),d.offline.net);
 return {before,after,receipt,at,d};
}
const main=snapshot(),noGuard=snapshot('crossNoGuard'),early=snapshot('before10',2),late=snapshot('at150',24);
// Reject even unrelated changes rather than accidentally matching a different item, loadout or life.
function canonical(v:unknown):string {
 if(v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 const obj=v as Record<string,unknown>;
 return '{'+Object.keys(obj).filter(k=>obj[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(obj[k])).join(',')+'}';
}
const fingerprints=(s:GameState)=>canonical(s);
const classicMismatch=reach.witnesses.shippedUiClaims.length===0;assert(classicMismatch);
const inspect=(id:string,what:string)=>({id,button:what,route:id==='report'?'combat:lastRawReport':'return.currentRecord',kind:'read',willSpend:false});
type Bind={id:string,owner:string,observedOwner:string,receiptKey:string,ascension:number,epoch:number,life:number,revision:number,observedRevision:number,dayKey:string,status:'committed'|'pending'|'absent'};
const today=(s:GameState,at:number)=>readDailyRoutineSummary(s,at).dayKey;
function binding(s:GameState,id:string,at:number,receipt:Parameters<typeof offlineReturnFacts>[1]=s.pendingOfflineSummary):Bind{return {id,owner:'synthetic-main',observedOwner:'synthetic-main',receiptKey:canonical(receipt??null),ascension:s.ascensionCount,epoch:s.lastSavedAt,life:s.reincarnationCount,revision:7,observedRevision:7,dayKey:today(s,at),status:'committed'};}
function valid(b:Bind,s:GameState,now:number){
 if(!b.id||b.status!=='committed')return 'unsettled';
 if(!b.owner||b.owner!==b.observedOwner||b.ascension!==s.ascensionCount||b.epoch!==s.lastSavedAt||b.life!==s.reincarnationCount||b.revision!==b.observedRevision)return 'stale';
 if(b.dayKey!==today(s,now))return 'dayChanged';
 return 'ok';
}
const parents=new Set<string>();
(function add(id:string){if(parents.has(id))return;parents.add(id);for(const p of MERIDIAN_NODES.find(x=>x.id===id)?.parents??[])add(p);})('small_cycle');
function prospective(s:GameState){
 // Only a no-store affordability preview; each actual unlock and each thunder tap must go through existing commands.
 let p={...s};const route:{id:string,name:string,qi:number}[]=[];
 while(!p.unlockedMeridians.includes('small_cycle')){
   const node=affordableMeridians(p).find(x=>parents.has(x.id));if(!node)break;
   route.push({id:node.id,name:node.name,qi:node.qiCost});p={...p,qi:p.qi-node.qiCost,unlockedMeridians:[...p.unlockedMeridians,node.id]};
 }
 const goal=grandCultivationGoal(p),begin=goal.ready?beginGrandBreakthroughPatch(p):null;
 return {route,qi:route.reduce((n,x)=>n+x.qi,0),goal,begin,after:p};
}
function returnBrief(s:GameState,receipt:Parameters<typeof offlineReturnFacts>[1],b:Bind,now:number,prev?:GameState){
 let status=valid(b,s,now);
 if(status==='ok'&&receipt&&b.receiptKey!==canonical(receipt))status='receiptMismatch';
 if(status==='ok'&&prev&&receipt&&(
 prev.ascensionCount!==s.ascensionCount||prev.reincarnationCount!==s.reincarnationCount||prev.lastSavedAt>s.lastSavedAt||
 (receipt.spiritStonesGained!==undefined&&s.spiritStones-prev.spiritStones!==receipt.spiritStonesGained)||
 (receipt.qiGained!==undefined&&Math.abs(s.qi-prev.qi-receipt.qiGained)>1e-6)))status='snapshotMismatch';
 if(status!=='ok'||!receipt)return {status:!receipt?'noReceipt':status,title:status==='dayChanged'?'过了子时，先看看眼下的安排。':'先看看现在这一身。',line:'这次没有可核对的新收成。',primary:inspect('read','看当前修行'),secondary:[],claimed:[],extra:null};
 const facts=offlineReturnFacts(s,receipt,prev),net=facts.ledger?.net??[],unknown=facts.ledger?.unknownNet??[];
 const byId=(id:string)=>net.find(x=>x.field===id)?.delta??(unknown.includes(id)?null:0);
 const stone=byId('spiritStonesGained'),qi=byId('qiGained');
 const delta=(n:number|null,name:string)=>n===null?name+'未记':n===0?name+'无净增':(n>0?'入账 ':'净减 ')+num(Math.abs(n))+' '+name;
 const line=delta(stone,'灵石')+'，'+delta(qi,'灵气')+'。';
 const goal=grandCultivationGoal(s),pros=prospective(s),rush=readFrontierRushView(s);
 const shortages=goal.gates.filter(x=>x.current<x.required).map(x=>({id:x.id,missing:Math.ceil(x.required-x.current)}));
 const trial=pros.begin?.tribulation,rounds=trial?(REALMS[trial.targetRealmIndex]?.tribulation?.lightning?.length??0):0;
 const economic=trial?{stones:s.spiritStones-(pros.begin?.spiritStones??s.spiritStones),guardPerHit:spiritGuardCost(trial.targetRealmIndex,pros.after)}:null;
 const trained=shortages.length===1&&shortages[0].id==='cycle'&&pros.route.length>0&&pros.goal.ready&&!!trial;
 // Do not offer a training route if the snapshot cannot afford even a single guard.
 const front=trained&&economic&&s.spirit>=economic.guardPerHit*rounds?{id:'meridianPath',kind:'openGuide',button:'去走通小周天',route:'meridian:map',willSpend:false,
   reason:'不必再买一场重战；现有灵气够接通'+pros.route.length+'处穴位。',
   exact:{path:pros.route,qiForMeridians:pros.qi,entryStones:economic.stones,guardPerHit:economic.guardPerHit,
   guardCount:rounds,allGuards:economic.guardPerHit*rounds,otherGateCosts:pros.goal.gates.map(x=>({id:x.id,required:x.required})),
   resultingAction:'玩家确认每处冲穴后，若当下条件仍齐，可另行入劫。开导引不扣费、不自动渡劫。'}
 }:goal.ready?{id:'reviewGate',kind:'inspect',button:'看这一关所需',route:'meridian:breakthrough',willSpend:false,reason:'当前门槛已齐，不替你入劫。'}:
 shortages.some(x=>x.id==='tower')?{id:'towerAttempt',kind:'navigate',button:'去试眼前这一关',route:'combat:tower-enter',willSpend:false,reason:'尚欠旧关实证；再试不等于已经过关。'}:
 {...inspect('current','看修行所缺'),reason:'先看还差的条件，不用先花钱。'};
 const noPaidTactic=front.id==='meridianPath';
 return {status,title:front.id==='meridianPath'?'昨夜这口气，够走通小周天。':goal.ready?'眼下可以试破境。':'山中这一夜。',line,primary:front,secondary:[],claimed:net,
   extra:{unknown,shortages,rush:!rush.ready?{kind:'notReady',guard:rush.deployed,periodsLeft:rush.periodsLeft}:{kind:'optionalOpportunity',costStones:rush.stones,costQi:rush.qi,protectedStones:rush.reserve,notPromoted:noPaidTactic,hint:'花的是一次再闯的机会，不是胜场。'},
    otherDays:'昨日记录不重发，已得的东西不会因合卷消失。',sealed:'未接通的封袋不放进可领按钮；已到账本金不再算一次。'}};
}
type Loss={floor:number,plan:string,first:string,second?:string,hasTerminal:boolean}|null;
const alpha=main.d.arena, paired={key:fingerprints(main.after),floor:65,plan:alpha.plan,untreatedTicks:alpha.plain.ticks,treatedTicks:alpha.charged.ticks,
 untreatedWins:alpha.plain.won,treatedWins:alpha.charged.won,price:main.d.rush.price,qi:main.d.rush.qiPrice};
function afterDefeat(s:GameState,b:Bind,at:number,loss:Loss,pair:typeof paired|null,failureCount=1){
 const pass=valid(b,s,at)==='ok';const floor=s.bestTowerWave+1;
 if(!pass||!loss||loss.floor!==floor||(!loss.hasTerminal||!['slain','timeout'].includes(loss.first)))return {line:'这场战报还对不上眼下这一身，先看原战报。',primary:inspect('report','看原战报'),evidence:'unknown',details:null};
 const primary=returnBrief(s,s.pendingOfflineSummary,b,at);
 const bottleneck=diagnosePrimaryBottleneck(s,{blockedFloor:floor});
 const same=pair?.key===fingerprints(s)&&pair.floor===floor&&pair.plan===loss.plan;
 const didNotFlip=!!(same&&pair&&pair.untreatedWins===0&&pair.treatedWins===0);
 const proven=primary.primary.id==='meridianPath';
 if(didNotFlip&&proven) return {line:'这一身借势也没过第'+floor+'关，先走通小周天，比再花灵石重闯稳妥。',
  primary:{id:'meridianPath',button:'去走通小周天',route:'meridian:map',willSpend:false},evidence:'same-build paired replay',
  details:{unboostedSec:round(pair!.untreatedTicks/120),boostedSec:round(pair!.treatedTicks/120),survivedLongerSec:round((pair!.treatedTicks-pair!.untreatedTicks)/120),
  bothLost:true,price:pair!.price,qi:pair!.qi,modelChoice:bottleneck?.headline??null,mode:'仅已实测同种子、同敌、同构型，金石只是机会成本；不推测胜率。'}};
 if(failureCount>=2 && (!same||!proven))return {line:'已经在同一关受阻，不必再花一遍；先看这场是哪一刻失手。',primary:inspect('report','看上次战报'),evidence:'repeated attempts, no matched reversal',details:{floor,matched:!!same,reason:'没有能证明会翻盘的同条件比较。'}};
 return {line:proven?'眼下能接通小周天，先走这一步再试。':'这场尚无能证实的翻盘办法，先看原战报。',primary:proven?{id:'meridianPath',button:'去看经脉',route:'meridian:map',willSpend:false}:inspect('report','看原战报'),
 evidence:proven?'verified noncombat progress, no combat win':'unknown',details:{floor,matched:!!same,alternative:bottleneck?.headline??null,unknownEta:true}};
}
const stationMapping={
 talents:{disc:'star_call_altar',what:'去星台看首位护道人',needs:'有可用请星令或首见赠令，再问星；不是进页就有新大能。'},
 cave:{disc:'cave_formation',what:'看灵泉能润哪块田',needs:'真正筑基或已继承洞府；摆成相生再比较，不把预告当两倍已到账。'},
 world_boss:{disc:'world_boss_1',what:'亲见镇世碑的首领',needs:'达该首领关位且有讨伐令才可亲征；至少一条真实旧绩才可扫荡。'},
 alchemy:{disc:'alchemy_furnace',what:'亲手压第一炉',needs:'金丹入炉；普通聚气丹要两株青灵草、20神识可压；留20株是建议，不是入门扣费。'},
 prestige:{disc:'rebirth_gate_first',what:'看这一世的四枚印',needs:'验四印：境界、塔位、本世真杀、信物；已有晶不是已兑信物。'},
 clones:{disc:'nascent_clones',what:'遣一具分身游历',needs:'当世有可用席才可派，旧岗记忆不是当世已有差事。'}
} as const;
function horizons(s:GameState){
 const candidates=readFutureHorizonStations(s,99);
 const rows=candidates.filter(st=>!evaluateDisclosureNode(s,stationMapping[st.system]?.disc??'core_tower_cultivation').unlocked ||
 st.system==='world_boss'||st.system==='prestige').slice(0,3).map((st,i)=>{
 const map=stationMapping[st.system],gate=map&&evaluateDisclosureNode(s,map.disc);assert(map);
 const targetedBoss=st.system==='world_boss'?Object.entries(WORLD_IDS).find(([name])=>st.title.includes(name))?.[1]:null;
 const targetOpen=targetedBoss?getWorldBossAvailability(s,targetedBoss,s.lastSavedAt).raidUnlocked:st.system==='prestige'?evaluateReincarnationGate(s).ready:gate?.unlocked;
 return {window:['接下来二十分钟','今晚收手前','往后三天'][i],title:map.what,sourceId:st.id,productionCondition:st.unlockConditionText,
  targetDisclosureId:targetedBoss?('boss:'+targetedBoss):map.disc,conditionalOnly:true,estimatedMinutes:null,ready:!!targetOpen,
  routeReferenceGap:{stage:Math.max(0,st.unlockStage-s.bestTowerWave),realm:Math.max(0,st.unlockRealmIndex-s.realmIndex),note:'沿主线的差距不等于两个硬门槛；首领只看实际塔关，洞府丹房按真实境界/拥有史。'},
  unlockRule:targetedBoss?'specific-boss-raid-threshold':st.system==='prestige'?'four-current-life-seals':gate?.spec.unlockKind??null,entryCostHint:map.needs,button:{id:'readCondition',action:'只看条件',willSpend:false},fallback:'没有动作凭据则不挂“去领取”；今天没到也不会补罚。'};
 });return rows;
}
import { sweepWorldBossPatch, settleWorldBossBattlePatch } from '../../../../src/engine/worldBossMetaEngine';
import { evaluateReincarnationGate } from '../../../../src/engine/reincarnationArtifactEngine';
import { WORLD_BOSS_SPECS, WORLD_BOSS_BAR_MILESTONES, WORLD_BOSS_SWEEP_RATIO } from '../../../../src/data/playerLoopContract';
const WORLD_IDS=Object.fromEntries(WORLD_BOSS_SPECS.map(x=>[x.name,x.id]));
const b=binding(main.after,'days-64/8',main.at),clean=JSON.stringify(main.after);
const proof=returnBrief(main.after,main.receipt,b,main.at,main.before);
assert.equal(proof.primary.id,'meridianPath');const exact=proof.primary.exact!;assert.equal(exact.path.length,7);assert.equal(exact.guardCount,9);
assert.deepEqual(exact.path.map(x=>x.id),main.d.cultivation.opened);assert.equal(exact.allGuards,main.d.cultivation.guardCost);
assert.equal(main.d.cultivation.realmTo,2);assert.equal(main.d.cultivation.breakthroughCompleted,true);assert.equal(main.d.cultivation.logicSeconds,14.85);
const validLoss={floor:65,plan:main.d.arena.plan,first:'slain',hasTerminal:true} as const;
const defeat=afterDefeat(main.after,b,main.at,validLoss,paired);assert.equal(defeat.primary.id,'meridianPath');
const future=horizons(main.after);
const checks:{id:string,expect:string,actual:unknown}[]=[];
function check(id:string,expect:string,actual:unknown,predicate:boolean){assert(predicate,id+': '+JSON.stringify(actual));checks.push({id,expect,actual});}
check('success-vs-opportunity','两种互斥支路不能叠加；主卡1个动作、0自动消费',proof.primary.id,proof.secondary.length===0&&proof.primary.willSpend===false&&frontierRushPatch(main.after)!==null);
check('case-controlled-65','原局/借势同败，延命3.10秒，不作翻盘',defeat.details,defeat.details?.survivedLongerSec===3.1&&defeat.details?.bothLost===true);
const stale={...b,observedRevision:8},fail=(s,bb,at,receipt)=>returnBrief(s,receipt,bb,at);
check('stale','背包版过时只看当前状态',fail(main.after,stale,main.at,main.receipt),fail(main.after,stale,main.at,main.receipt).status==='stale');
const absent=fail(main.after,b,main.at,null);check('missing','无回归记录不是0收益',absent,absent.status==='noReceipt'&&absent.claimed.length===0);
const pending=fail(main.after,{...b,status:'pending'},main.at,main.receipt);check('pending','没有已入账证据不亮领赏',pending,pending.status==='unsettled'&&pending.primary.id==='read');
const partialReceipt={elapsedSec:28800,qiGained:0};const partial=fail(main.after,binding(main.after,'retained-partial',main.at,partialReceipt),main.at,partialReceipt);check('partial','真0与缺失字段分开',partial.line,partial.line.includes('灵石未记')&&partial.line.includes('灵气无净增'));
const changedDay=fail(main.after,b,main.at+24*hour,main.receipt);check('day-boundary','本地日不同先换读，不清掉已有魂晶或重领',changedDay,changedDay.status==='dayChanged'&&changedDay.primary.kind==='read');
const no=returnBrief(noGuard.after,noGuard.receipt,binding(noGuard.after,'ng',noGuard.at),noGuard.at);check('no-guardian','无部署不可付同价蓄势',no.extra?.rush,no.extra?.rush?.kind==='notReady'&&!frontierRushPatch(noGuard.after));
const poor={...main.after,spiritStones:0,qi:10};const ps=returnBrief(poor,main.receipt,binding(poor,'live-poor',main.at),main.at);
check('two-bottlenecks','两种资金都缺时只认一个下一步、不可自动花钱',{id:ps.primary.id,deficits:ps.extra?.shortages},ps.extra!.shortages.length>1&&ps.primary.id==='current'&&ps.secondary.length===0);
check('low-wallet','不足付款由引擎拒绝',readFrontierRushView(poor).ready,frontierRushPatch(poor)===null);
const mismatched=afterDefeat({...main.after,spirit:main.after.spirit-1},b,main.at,validLoss,paired,2);
check('wrong-build','同关不同构型的战报不拿来建议重买',mismatched,mismatched.evidence==='repeated attempts, no matched reversal'&&mismatched.primary.kind==='read');
const noLoss=afterDefeat(main.after,b,main.at,null,null,3);check('no-terminal','无终局不归因于玩家/武器',noLoss,noLoss.evidence==='unknown'&&noLoss.primary.id==='report');
const mismatchedFloor=afterDefeat(main.after,b,main.at,{...validLoss,floor:66},paired);check('wrong-enemy','65关记录不解释66',mismatchedFloor,mismatchedFloor.evidence==='unknown');
const zeroLoot={elapsedSec:2*3600,spiritStonesGained:0,qiGained:0};
const zero=returnBrief(main.after,zeroLoot,binding(main.after,'confirmed-zero',main.at,zeroLoot),main.at);check('zero','证实为0用无净增，不说“有宝可收”',zero.line,zero.line==='灵石无净增，灵气无净增。');
check('unreachable-sealed','没有按钮的旧开匣不挤进前三分钟',{uiClaims:reach.witnesses.shippedUiClaims,engineOnly:main.d.offline.claimDelta},classicMismatch&&proof.primary.id!=='claimChest');
const emptyTier={...late.after,bestTowerWave:163,realmIndex:4,daoTiers:{}};assert(evaluateDisclosureNode(emptyTier,'alchemy_fire_and_pills').unlocked);
check('opened-not-usable','163关可入丹火目录，丹道不足二重，不引向装异火',{nominal:true,zeroTier:alchemyFireUnlocked(emptyTier),daoTwo:alchemyFireUnlocked({...emptyTier,daoTiers:{alchemy_sage:2}})},!alchemyFireUnlocked(emptyTier)&&alchemyFireUnlocked({...emptyTier,daoTiers:{alchemy_sage:2}}));
const confirmedAgain=resumeCultivation(main.after,main.after.lastSavedAt);
check('replay','同刻重开净灵石/灵气为零，简报重绘无写入',{delta:[confirmedAgain.spiritStones-main.after.spiritStones,confirmedAgain.qi-main.after.qi],sameInput:JSON.stringify(main.after)===clean},confirmedAgain.spiritStones===main.after.spiritStones&&confirmedAgain.qi===main.after.qi&&JSON.stringify(main.after)===clean);
const oldLife=fail({...main.after,reincarnationCount:1},b,main.at,main.receipt);check('old-life','上世简报不可跨世结算',oldLife.status,oldLife.status==='stale');
check('horizon-no-eta','3个志向，均无伪精确解锁时间',future.map(x=>[x.window,x.sourceId,x.estimatedMinutes]),future.length===3&&future.every(x=>x.estimatedMinutes===null&&x.button.willSpend===false));
check('day-checkmark-not-income','真实0破条×2亦亮首领拍，额外0晶；四拍不可当成长百分比',reach.experiments.boss.zeroBarsTwiceCrystals,reach.experiments.boss.zeroBarsTwiceLightsBeat&&reach.experiments.boss.zeroBarsTwiceCrystals===0);

const unstarted=snapshot('unstarted',8);
const emptyBrief=returnBrief(unstarted.after,unstarted.receipt,binding(unstarted.after,'unstarted',unstarted.at),unstarted.at,unstarted.before);
check('no-tower-offline','未进塔只见实际灵气增长；没有“回来连过几关”的假战报',{before:unstarted.before.bestTowerWave,after:unstarted.after.bestTowerWave,button:emptyBrief.primary,line:emptyBrief.line},unstarted.after.bestTowerWave===0&&emptyBrief.primary.id==='towerAttempt'&&emptyBrief.line.includes('灵石无净增'));
const corrupt={...main.receipt,spiritStonesGained:main.receipt.spiritStonesGained+1};const unequal=returnBrief(main.after,corrupt,binding(main.after,'corrupt-ledger',main.at,corrupt),main.at,main.before);
check('mismatched-receipt','同批前后余额与据不符，不能称已入账',unequal.status,unequal.status==='snapshotMismatch'&&unequal.claimed.length===0);
const wonAsLoss=afterDefeat(main.after,b,main.at,{...validLoss,first:'won'},paired);check('not-a-loss','胜场不冒充败报',wonAsLoss.evidence,wonAsLoss.primary.id==='report');
const swapped=afterDefeat({...main.after,starGuardians:{...main.after.starGuardians!,activeSquad:[]}},b,main.at,validLoss,paired,2);
check('changed-loadout','阵容已换，旧战报不荐高价重战',swapped.evidence,swapped.primary.id==='report');
const lastMinute=Date.UTC(2026,0,5,23,59,59),midnight=lastMinute+1000;const near=binding(main.after,'last-second',lastMinute);
check('actual-midnight','23:59:59与00:00:00相差1秒，旧今日机会重读而非重复付/领',{before:today(main.after,lastMinute),after:today(main.after,midnight),status:valid(near,main.after,midnight)},valid(near,main.after,lastMinute)==='ok'&&valid(near,main.after,midnight)==='dayChanged');
const wrongOwner=returnBrief(main.after,main.receipt,{...b,observedOwner:'other-player'},main.at);
const otherAsc=returnBrief({...main.after,ascensionCount:main.after.ascensionCount+1},main.receipt,b,main.at);
const stray=returnBrief(main.after,{...main.receipt,elapsedSec:600},b,main.at);
check('identity-bound','同数字存量的他人/上界/换单不冒用同一已得回执',[wrongOwner.status,otherAsc.status,stray.status],[wrongOwner.status,otherAsc.status,stray.status].join(',')==='stale,stale,receiptMismatch');
const readOnly10=Array.from({length:10},()=>{const v=returnBrief(main.after,main.receipt,b,main.at);const d=afterDefeat(main.after,b,main.at,validLoss,paired);const h=horizons(main.after);return !v.primary.willSpend&&!d.primary.willSpend&&h.every(x=>!x.button.willSpend)}).every(Boolean);
check('empty-click-no-side-effects','连画十次三块面后原档不变且没有行动提交',{allReadOnly:readOnly10,sameBody:JSON.stringify(main.after)===clean},readOnly10&&JSON.stringify(main.after)===clean);
const costCSV=witnessCSV.trim().split('\n').map(line=>line.split(','));
const cells=costCSV.slice(1).map(r=>Object.fromEntries(costCSV[0].map((k,i)=>[k,r[i]])));
function rung(level:number){ const r=cells.find(x=>+x.level===level&&+x.realm===4&&x.guardians==='chen_yi+lu_weiyin'&&x.stance==='A');assert(r);return {level,cumulativeStones:+r.cost,cashBeforeWait:+r.cashBeforeWait,waitSeconds:+r.waitSeconds,fightSeconds:+r.seconds,outcome:r.outcome};}
const ladder=[70,75,76].map(rung);
const hurdle={floor:165,condition:'同一金丹样档，原始双人阵（护道人 ID 见下），固定甲式；金额是样档差额，绝非通价。',ids:'chen_yi+lu_weiyin',rungs:ladder,from70to75:{additionalStones:ladder[1].cumulativeStones-ladder[0].cumulativeStones,extraWait:ladder[1].waitSeconds-ladder[0].waitSeconds,fightGainSec:round(ladder[0].fightSeconds-ladder[1].fightSeconds)},from75to76:{additionalStones:ladder[2].cumulativeStones-ladder[1].cumulativeStones,extraWait:ladder[2].waitSeconds-ladder[1].waitSeconds,fightGainSec:round(ladder[1].fightSeconds-ladder[2].fightSeconds)}};
check('stage165-wait','70→75多付86135未缩短战斗；75→76换0.275秒，推迟破境318秒',hurdle,hurdle.from70to75.additionalStones===86135&&hurdle.from70to75.fightGainSec===0&&hurdle.from75to76.extraWait===318&&hurdle.from75to76.fightGainSec===.275);
const firstBoss=WORLD_BOSS_SPECS[0];let bossState={...late.after,bestTowerWave:115},world=readWorldBossState(bossState,late.at);
bossState={...bossState,worldBoss:{...world,tickets:2,records:{...world.records,[firstBoss.id]:{bestBarsBroken:8,totalRaids:1,everSlain:false,lifeSlain:false,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=8)}}}};
const swept=sweepWorldBossPatch(bossState,firstBoss.id,late.at);
const manual=settleWorldBossBattlePatch(bossState,{bossId:firstBoss.id,mode:'daily_raid',victory:true,barsBroken:8,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:30,usedManual:true},late.at);
const bossTerms={floor:115,history:8,quickBars:Math.max(1,Math.floor(8*WORLD_BOSS_SWEEP_RATIO)),quickCrystals:swept!.worldBoss!.crystals-bossState.worldBoss!.crystals,manualIfEqual:manual!.worldBoss!.crystals-bossState.worldBoss!.crystals,ticketCost:1,claim:'再亲手打满8管才有对照收益，不能承诺。'};
check('quick8-is7','旧绩8管扫荡取7管；本次2晶，亲打若仍8管3晶；不是全额托管',bossTerms,bossTerms.quickBars===7&&bossTerms.quickCrystals===2&&bossTerms.manualIfEqual===3);
const reqB=upstream(G1,'docs/design/14g/14g2-codex-b.md');assert(reqB.includes('quoteCombatInvestment')&&reqB.includes('结果要与同状态'));
const opt=g4.market.black[0],gachaTax=opt.totalCostIncludingTarget;
const grain={n:gachaTax.n,metric:'黑市拿到指定货物的总花费（含买下），首盘提供货物、付费重掷不是维持进度义务。',stage:opt.stage,min:gachaTax.min,P10:gachaTax.p10,P25:gachaTax.p25,P50:gachaTax.p50,P75:gachaTax.p75,P90:gachaTax.p90,P99:gachaTax.p99,max:gachaTax.max,worst1Mean:gachaTax.hi1Avg};
check('market-tail-not-time','确认购买/重掷由本人，10000局P50与P99并非同一当日门槛',grain,grain.n===10000&&grain.P50===491&&grain.P99===4237);
check('three-profiles-not-one-income','14G3原参照是5/15/30分钟；本轮45分钟需另设，不能移植上轮日期',Object.keys(g3.profiles).map(k=>g3.profiles[k].activeMinutes),Object.values(g3.profiles).map((v:unknown)=>(v as {activeMinutes:number}).activeMinutes).sort((a,b)=>a-b).join('/')==='5/15/30');
const journey=(v:ReturnType<typeof snapshot>)=>returnBrief(v.after,v.receipt,binding(v.after,v.d.profile+':'+v.d.hours,v.at),v.at,v.before);
const surfaces=[
 {id:'return',title:'昨夜这口气，够走通小周天。',fields:[
 {label:'已到账',value:proof.line},{label:'先做一件',value:'接七处经脉共2,730灵气；先看路线，不会花钱。'},
 {label:'下一境',value:'走通小周天后可另行入劫：961灵石，九次护身共90神识。开卷不会替你应劫。'}]},
 {id:'defeat',title:'这一身借势也没过第65关，先走通小周天。',fields:[
 {label:'下一步',value:'去看经脉，不花钱。'},{label:'展开才见',value:'同敌同阵：16.05秒倒下；借势19.15秒仍倒下。省下47,991灵石与4,293灵气。'},
 {label:'不许诺',value:'七穴通后可破境；还没再打，不写成“必过65”。'}]},
 {id:'horizon',title:'路上还有什么',fields:future.map(st=>({label:st.window,value:st.title+'。条件：'+st.productionCondition+'；是愿望，不是到点派送。'}))}];
const out={schemaVersion:1,baseline:'14891402409462bacffde61cc5507634e59dd128',experiment:{seed,sourceEpochMs:stamp,timeZone:'UTC（仅固定实验日界，正式页遵从既有游戏日）',base:'逐次重建合成快照，再用生产函数读取/预演；候选卡只导航、不落盘。',references:{w1d:'../w1-d/return.json',w1b:'../w1-b/friction.json',G1G2:G1,G3,G4},statements:'3分钟是界面的操作预算，不是保证过关或真实玩家读完用时；未接入正式页。'},surfaces,
 examples:[
 {id:'64-8h-with-guard',kind:'return',input:{floor:64,realm:main.before.realmIndex,hours:8,squad:main.after.starGuardians?.activeSquad},feedback:proof,actualAlternative:main.d.cultivation,actualPaidAttempt:main.d.rush},
 {id:'64-8h-no-guard',kind:'return',feedback:no,unboosted: noGuard.d.arena.plain,charged:noGuard.d.arena.charged??null},
 {id:'9-2h',kind:'return',feedback:journey(early)},{id:'150-24h',kind:'return',feedback:journey(late)},
 {id:'no-tower-8h',kind:'return',feedback:emptyBrief},{id:'65-same-condition',kind:'defeat',feedback:defeat},
 {id:'165-no-purchase',kind:'defeat',line:'再升五级，还是那一拍收剑；这笔灵石先留给破境。',primary:{id:'hold',route:'meridian:breakthrough',willSpend:false},hurdle},
 {id:'unknown-or-repeat',kind:'defeat',feedback:mismatched},{id:'unknown-single',kind:'defeat',feedback:noLoss},
 {id:'115-weaker-quick-return',kind:'defeat',terms:bossTerms},{id:'64-ahead',kind:'horizon',stations:future},
 {id:'conflict',kind:'return',feedback:ps},{id:'old-day',kind:'return',feedback:changedDay}
 ],checks};
console.log(JSON.stringify(out,null,2));
