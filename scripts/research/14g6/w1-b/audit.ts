// W1-B: source-anchored scenario tree, not game telemetry. Run from repository root.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createGrandInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine';
import { FIVE_DOMAIN_TABS, MOUNTAIN_BUILDINGS } from '../../../../src/data/fiveDomainsContract';
import { WORLD_BOSS_SPECS, WORLD_BOSS_BAR_MILESTONES, WORLD_BOSS_DAILY_TICKETS } from '../../../../src/data/playerLoopContract';
import { getWorldBossAvailability, readDailyRoutineSummary, readWorldBossState, sweepWorldBossPatch, settleWorldBossBattlePatch } from '../../../../src/engine/worldBossMetaEngine';
import { evaluateDisclosureNode } from '../../../../src/engine/disclosureEngine';
import { marketDisclosure } from '../../../../src/engine/craftDisclosure';
import { trainingPrice24 } from '../../../../src/engine/natalCraft/growth/training';
import { startAlchemyBatch, canSuppress, suppressionCost, suppressedAlchemyResult, canAutoWarm } from '../../../../src/engine/alchemyEngine';
import { PILL_MAP } from '../../../../src/data/pills';
import { HERB_MAP } from '../../../../src/data/herbs';
import { evaluateGameCave } from '../../../../src/engine/caveGrid';
import { caveCareOf, tendCave } from '../../../../src/engine/farmEngine';
import { assignClone, advanceClones } from '../../../../src/engine/cloneEngine';
import { claimIdleChestPatch, accrueIdleChestPatch, previewIdleChest } from '../../../../src/engine/idleChestEngine';
import { seededRandom } from '../../../../src/utils/random';
const require = createRequire(path.join(process.cwd(),'package.json'));
const ts=require('typescript'), es=require('esbuild');
const G3='01baad0bd137049e746b111cd912eb5243067d86', G4='d2314518422fb958b5a606eda9936bc9508a5b9f', seed=140602;
const clock=Date.UTC(2026,11,30,4), state0=createGrandInitialState(clock);
function show(sha:string,file:string){return JSON.parse(execFileSync('git',['show',sha+':'+file],{encoding:'utf8',maxBuffer:50_000_000}));}
const prior=show(G4,'docs/design/14g4/w1-d/summary.json');
const life=show(G3,'docs/design/14g3/data/w2-d-lifecycle.json');
const rnd=(n:number)=>Math.round(n*1000)/1000;
const mod=(p:string)=>'src/components/'+p+'.tsx';
const locations={
 dock:mod('shell/FiveDomainDock'), building:mod('mountain/ImmortalMountainMap'), world:mod('world/WorldDomainHub'),
 tower:mod('panels/tower/TowerThreshold'), gear:mod('relic/Stage'), hall:mod('worldBoss/WorldBossHall'),
 report:mod('worldBoss/WorldBossReport'), cave:mod('panels/CavePanel'), alchemy:mod('panels/AlchemyPanel'),
 market:mod('panels/market/CommonMarket'), marketLobby:mod('panels/MarketPanel'), clone:mod('panels/ClonePanel'),
 stars:mod('panels/TalentsPanel'), altar:mod('panels/star/StarCallAltar'), reveal:mod('panels/star/StarCallRevealModal'),
 armory:mod('panels/ArmoryDomainHub'), sectDoors:mod('sect/sectDisclosureView'),sect:mod('panels/SectPanel'), outer:mod('panels/SectDiscipleSheets'),
 chess:mod('panels/star/StarReflectionHall'), back:mod('panels/tower/GrandTowerWidgets'), dismiss:mod('modals/InkDialog'),
 scene:mod('layout/SceneUi'),legacy:mod('hub/GatheringCoffer'), newCoffer:mod('panels/tower/CofferAndRushSheets')
};
type L=keyof typeof locations;
// Match genuine JSX event attributes, not button copy/comments. A changed handler fails rerun.
const defs:Record<string,[L,string,string,string]>={
 home:['scene','{onBack}','返回仙山','导航'],dock:['dock','onSelectDomain(spec.id)','切五域','导航'],building:['building','onEnterBuilding(spec.targetSystem','入仙山楼阁','导航'],
 worldCard:['world','card.action()','入山河玩法','导航'],enter:['tower','() => start(floor)','挑战眼前一关','操作'],
 returnTower:['back','{onReturn}','战果回塔前','导航'],forge:['gear','quickEnhance(1)','主器强化一级','资源决定'],
 forgeBatch:['gear','quickEnhance(batch)','一批连强','资源决定'],bossPick:['hall','handleSelectBoss(boss.id)','选旧敌','选择'],
 sweep:['hall','onSweep(activeSpec.id)','按旧战绩扫荡一令','资源决定'],reportClose:['report','{onReturnHome}','收起战报','导航'],
 bossStart:['hall','onStartRaid(activeSpec.id)','亲征一令','选择'],caveSeed:['cave',"openSheet('cave:seeds')",'开种匣','导航'],
 seedInfo:['cave','openSheet(`cave:seed:${herb.id}`)','看一种草','选择'],useSeed:['cave','chooseSeed(seedDetail.id)','选用种子','选择'],
 cell:['cave','actOnTile(cell)','落位一块田','操作'],gather:['cave',"tendCave({ type: 'gather' })",'一键收成熟田','操作'],
 autoFarm:['cave',"tendCave({ type: 'auto' })",'改自动收草','设置'],kiln:['alchemy','{tendKiln}','炉心开炉或金窗压炉','操作'],
 reroll:['market',"reroll('stones')",'再看一架','资源决定'],inspect:['market','openSheet(`market:slot:${index}`)','看目标商品','导航'],
 buy:['market','{buy}','买下目标','资源决定'],formation:['cave','setFormationOpen(true)','进护山大阵','导航'],
 cards:['marketLobby','setAppraising(true)','进鉴棋牌局','导航'],rts:['sect',"openSheet('sect:rts-drills')",'进宗门演武','导航'],
 sectDoor:['sectDoors',"open('sect:disciples')",'进弟子堂','导航'],contestDoor:['sectDoors',"open('sect:contest')",'进演武堂','导航'],reflTab:['stars',"setHallTab('reflection')",'观星战','导航'],outerTab:['outer',"setTab('outer')",'看外门','导航'],outerAssign:['outer','autoAssignSectOuter()','全体自动派岗','操作'],
 cloneSlot:['clone','openSheet(`clones:job:${index}`)','挑一具分身','选择'],cloneJob:['clone','assignCloneJob(jobIndex, id)','选游历岗位','选择'],
 stars:['armory',"onChangeSection('stars')",'器阵入星宫','导航'],callTab:['stars',"setHallTab('call')",'选请星台','导航'],
 oneStar:['altar','handleCall(1)','消耗一令请星','资源决定'],starLeave:['reveal','{onClose}','关闭请星结果','导航'],
 chess:['chess','completeStarChessStage(st.stage)','星战按关按钮（非战斗证明）','操作'],
 close:['dismiss','{onClose}','关闭详情框','导航'],
 cofferSheet:['tower','setCofferSheetOpen(true)','开聚宝盆信息','导航']
};
function matches(file:string,needle:string){
 const txt=fs.readFileSync(file,'utf8'), ast=ts.createSourceFile(file,txt,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const found:{line:number,tag:string}[]=[];
 (function visit(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){
 const attr=n.attributes.properties.find((a)=>ts.isJsxAttribute(a)&&a.name.getText(ast)==='onClick'&&a.initializer?.getText(ast).includes(needle));
 if(attr) found.push({line:ast.getLineAndCharacterOfPosition(attr.getStart(ast)).line+1,tag:n.tagName.getText(ast)});}
 ts.forEachChild(n,visit);})(ast); return found;
}
const actions=Object.fromEntries(Object.entries(defs).map(([id,[l,needle,label,kind]])=>{
 const file=locations[l],found=matches(file,needle);assert(found.length,id+' handler missing in '+file+' '+needle);
 return [id,{label,kind,file,needle,matches:found}];}));
function anchor(file:string,text:string){const lines=fs.readFileSync(file,'utf8').split('\n'), ix=lines.findIndex(x=>x.includes(text));assert(ix>=0,file+': '+text);return file+':'+(ix+1);}
const graph=es.buildSync({entryPoints:['src/main.tsx'],bundle:true,format:'esm',splitting:true,write:false,outdir:'/tmp/14g6-w1b-graph',packages:'external',metafile:true,loader:{'.md':'text','.css':'empty','.webp':'empty','.jpg':'empty','.png':'empty','.svg':'empty','.woff2':'empty'},logLevel:'silent'});
const nodes=new Set(Object.keys(graph.metafile.inputs));for(const a of Object.values(actions))assert(nodes.has(a.file),a.file+' not in shipped graph');
assert(!nodes.has(locations.legacy));assert(nodes.has(locations.newCoffer));assert(nodes.has(locations.building));
function walking(dir:string):string[]{return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walking(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const uiClaims=walking('src').filter(f=>f.endsWith('.tsx')&&!f.includes('.test.')&&/\.claimIdleChest\s*\(/.test(fs.readFileSync(f,'utf8')));assert.deepEqual(uiClaims,[locations.legacy]);
const witnesses={
 mountedMountain:anchor('src/App.tsx','return <ImmortalMountainMap'),manualClaim:anchor(locations.legacy,'state.claimIdleChest()'),
 currentInformation:anchor(locations.newCoffer,'state.claimCofferStarter()'),tick:anchor('src/engine/towerAutoEngine.ts','claimIdleChestPatch({ ...state, ...accrued }, true)'),
 ledgerOnly:anchor('src/store/worldStore.ts',"'coffer_harvest'"),sweepReport:anchor(mod('worldBoss/WorldBossStage'),'const handleSweep ='),
 marketBuy:anchor(locations.market,'function buy()'),floorChain:anchor(locations.back,'回塔前整备'),
 starsDefault:anchor(locations.stars,"return 'call';"),tabSpecCount:FIVE_DOMAIN_TABS.length,
 buildingIds:MOUNTAIN_BUILDINGS.map(x=>x.id),productionModules:[...nodes].filter(f=>f.startsWith('src/')).length,uiClaims,shippedUiClaims:uiClaims.filter(f=>nodes.has(f)),
 };
const fixedState=(wave:number,realm:number,count=0)=>({...state0,bestTowerWave:wave,realmIndex:realm,reincarnationCount:count,
 unlockedSystems:[...new Set([...state0.unlockedSystems,'combat',...(realm>=2?['cave']:[]),...(realm>=4?['alchemy']:[]),...(realm>=5?['clones']:[]),...(realm>=6?['sect']:[])])],
 spirit:10000,spiritStones:100000,grandTowerScale:600 as const});
const high=fixedState(405,7,2),acc=accrueIdleChestPatch(high,3600,1,0,false);
const principal={...high,...acc,...claimIdleChestPatch({...high,...acc},true)};
const full={...principal,...claimIdleChestPatch(principal,false)};
assert((principal.idleChestBank?.sealedUnits.length??0)>0);assert.equal(full.idleChestBank?.sealedUnits.length,0);
const chest={oneHourAtOneStonePerSecond:true,sealedAfterAutomatic:principal.idleChestBank?.sealedUnits.length,
 sealedAfterEngineOnlyClaim:full.idleChestBank?.sealedUnits.length,autoStones:principal.spiritStones-high.spiritStones,
 engineOnlyAdditionalStones:full.spiritStones-principal.spiritStones,engineOnlyPreview:previewIdleChest(principal).unitCount};
// Explicit passage factors. Distinguish actual resource receipts from choices/entry/failed battles.
const boss=WORLD_BOSS_SPECS[0].id;
function bossTest(w:number){
 const base={...fixedState(w,3),towerPeakWave:w,lifeManualTowerWave:w,towerRewardWave:w,imprintedSweepWave:w,heartDemonFrontier:w};let s={...base,worldBoss:readWorldBossState(base,clock)};
 s.worldBoss.records={[boss]:{bestBarsBroken:8,totalRaids:1,everSlain:false,lifeSlain:false,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=8)}};
 assert(parseSave(serializeSave(s,clock),clock), "8管对照须是能读回的合成存档");
 let lost=s;
 for(let i=0;i<2;i++){
 const patch=settleWorldBossBattlePatch(lost,{bossId:boss,mode:'daily_raid',victory:false,barsBroken:0,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:75,usedManual:false},clock);
 assert(patch); lost={...lost,...patch};}
 const receipts=[];let daily;
 for(let i=0;i<2;i++){
 const p=sweepWorldBossPatch(s,boss,clock);assert(p?.worldBoss);receipts.push(p.worldBoss.crystals-s.worldBoss.crystals);
 s={...s,...p};daily=readDailyRoutineSummary(s,clock);assert.equal(daily.beats.find(x=>x.id==='world_boss_raid')?.done,i===1);}
 assert(!sweepWorldBossPatch(s,boss,clock));
 assert(lost.dailyRoutine?.completedBeats.includes('world_boss_raid'));assert.equal(lost.worldBoss.crystals,0);
 return {id:boss,historicalBestBars:8,heldTickets:2,perSweepCrystals:receipts,spentTickets:2,afterSweepTickets:s.worldBoss.tickets,
 noTicketThirdSweep:false,zeroBarsTwiceLightsBeat:true,zeroBarsTwiceCrystals:lost.worldBoss.crystals,firstBreakBonus:false};
}
const bossProbe=bossTest(115);
const farmBase={...high,caveCare:{...caveCareOf(high),autoGather:false}};
farmBase.caveGrid=high.caveGrid.map((r,i)=>r.map((cell,j)=>i===0&&j<3?{...cell,buildingId:'herb_plot',farm:{herbId:'green_spirit_grass',progressSec:HERB_MAP.green_spirit_grass.growthSec}}:cell));
const f=tendCave(farmBase,{type:'gather'},0,seededRandom(seed));assert(f?.herbs);
assert.equal(f.herbs.green_spirit_grass-(high.herbs.green_spirit_grass??0),3);
assert.equal(tendCave({...farmBase,...f},{type:'gather'},0),null);
const farm={autoOnByDefault:caveCareOf(state0).autoGather,ripePlots:3,oneGatherHerbs:3,seedPersistsAfterHarvest:f.caveGrid[0].slice(0,3).every(x=>x.farm?.herbId==='green_spirit_grass'),secondEmptyGatherRejected:true};assert(farm.seedPersistsAfterHarvest);
const p=PILL_MAP.qi_gathering_pill;
const brew=startAlchemyBatch(p,'fierce',{green_spirit_grass:20},0,evaluateGameCave(high));
assert(brew);let ticks=0;while(ticks<Math.ceil(brew.batch.durationSec*120)&&!canSuppress({...brew.batch,elapsedSec:ticks/120},high.spirit))ticks++;
const hot={...brew.batch,elapsedSec:ticks/120};assert(canSuppress(hot,high.spirit));assert(!canSuppress(hot,0));
const good=suppressedAlchemyResult(hot,0,0,seededRandom(seed),1,1,true);
const kilnProbe={recipe:p.id,perBrewHerbsSpent:20-brew.herbs.green_spirit_grass,fire:'fierce',stocked:true,
 coldSuppressAllowed:canSuppress(brew.batch,high.spirit),firstValidSec:rnd(hot.elapsedSec),durationSec:brew.batch.durationSec,
 paidSpirit:suppressionCost(hot),fixedYield:good.count,pillId:good.pillId,defaultAutoCraft:state0.alchemy.autoCraft,defaultCanAutoWarm:canAutoWarm(state0.alchemy)};
const cm=assignClone(high,0,'travel');assert(cm);
const journey=advanceClones({...high,clones:cm},8*3600,1,seededRandom(seed));
assert.equal(assignClone({...high,clones:cm},0,'travel'),null);assert(journey.report.trips>0);
const clones={index:0,afterEightHoursTrips:journey.report.trips,stones:journey.report.stones,herbs:journey.report.herbs,
 repeatingSameAssignmentRejected:true,nextDayClicksToContinue:0};
const poker=prior.poker.profiles['牌面构筑'],black=prior.market.black;
const quant=(d)=>Object.fromEntries(['n','min','p10','p25','p50','p75','p90','p99','max'].map(k=>[k,d[k]]));
const tdLedger=show(G4,'docs/design/14g4/w1-c/ledger.json').towerDefense;
const sectLedger=show(G4,'docs/design/14g4/w1-e/summary.json').sect;
const swordLedger=show(G4,'docs/design/14g4/w1-f-evidence.json').activity;
const paths={
 sideEvidence:{arrayTower:tdLedger.verifiedFight,sectRTS:sectLedger.rtsRuns,outerAuto:sectLedger.autoAssign,swordPuzzles:swordLedger.puzzles,swordExams:swordLedger.examRows},

 cardSession:{source:G4+' docs/design/14g4/w1-d/summary.json',clicks:quant(poker.presses),validIntents:quant(poker.turns),
 minutesAt1_5sPerPress:quant(poker.minutesNormalOneAndHalfSecondPress),repeatReceipt:prior.poker.bridge.repeatWin,
 firstReceipt:prior.poker.bridge.first,sameReceipt:prior.poker.bridge.identicalPayload,seeds:poker.seeds,wins:poker.wins,
 worstInput:poker.worstStageWitness},
 market: black.map(x=>({realm:x.realm,target:x.target,refreshes:quant(x.waitRolls),n:x.waitRolls.n,description:x.source})),
 lifecycle:{source:G3+' docs/design/14g3/data/w2-d-lifecycle.json',
 profiles:Object.fromEntries(Object.entries(life.profiles).map(([k,v])=>[k,{minutes:v.activeMinutes,claimHours:v.claimHours,raidSlots:v.raidSlots}])),
 note:'G3 专精是 30 分，不用其天数替代 45 分用户；本表日标签采用条件截面，不声称到达概率。'},
};
const config=[
 ['day1','第1天',10,1,0],['day3','第3天',65,2,0],['day7','第7天',115,3,0],['day14','第14天',180,4,0],
 ['day30','第30天',285,5,0],['life3','第三世回升段',405,7,2]
] as const;
type Step={control:string,operation:string,to:string,selection:boolean,aside?:string};
function build(fx:typeof config[number],minutes:number){
 const [stageId,stageName,w,r,life]=fx,s=fixedState(w,r,life);let page='塔前';let waits=0;
 const trace:Step[]=[],tree:Record<string,unknown>[]=[],winsAssumed=false;
 const root='塔前', primary=[root,'器阵','星宫','山河','仙山'];
 function step(control:string,operation:string,to=page,selection=false,aside?:string){assert(actions[control]);trace.push({control,operation,to,selection,...(aside?{aside}:{})});page=to;}
 function dock(label:string){if(page===label)return;if(!primary.includes(page)){step('home','归山','仙山');}if(page!==label)step('dock','切至'+label,label);}
 function building(id:string){const b=MOUNTAIN_BUILDINGS.find(b=>b.id===id);assert(b&&evaluateDisclosureNode(s,b.disclosureId).unlocked,'building gate '+id);dock('仙山');step('building','入'+b.name,b.name);}
 function branch(id:string,label:string,run:()=>void){const start=trace.length;run();tree.push({id,label,from:start,toExclusive:trace.length,clicks:trace.length-start});}
 // Cohort policy is explicit; zero clicks remain legal for passive play. No hidden loops filled to consume the budget.
 branch('gear','已持有可写木剑且足额；从默认强化页调整一次',()=>{
   assert(evaluateDisclosureNode(s,'gear_enhance_main').unlocked);dock('器阵');step('forge','强化一次',page,true);
 });
 if(minutes>=15 && (stageId==='day1'||stageId==='day3'||minutes===45))branch('star','自选普通单抽，已有人、手中1～9令、无召回意图，少动效且本抽是资粮',()=>{
   assert(evaluateDisclosureNode(s,'star_call_altar').unlocked);step('stars','切至星宫','星宫');step('callTab','选请星台','请星台');
   step('oneStar','单抽请星','请星结果',true);step('starLeave','收下资粮','星宫');
 });
 // Perform a tower attempt. Receipt does not promise any clears. A first-time interruption is extra, never silently counted as a free win.
 branch('tower','托管试前沿；以条件战报为终点',()=>{
   dock(root);step('enter','试前沿','战场',true);step('returnTower','战报告退',root,false,'条件：已自然出战报；未覆盖教学或里程碑额外动作');
 });
 const caveUnlocked=evaluateDisclosureNode(s,'cave_formation').unlocked;
 const alch=evaluateDisclosureNode(s,'alchemy_furnace').unlocked;
 const mk=evaluateDisclosureNode(s,'market_bazaar').unlocked;
 if(minutes>=15 && caveUnlocked)branch('farm','主动选择手采的副线：三畦一键；保留自动档的人整枝免做',()=>{
  building('cave');step('gather','一次采三畦');});
 if(minutes>=45 && caveUnlocked)branch('sow','本次要把三块新田播同一草种；不是每天补种',()=>{
  step('caveSeed','打开种匣','种匣');step('seedInfo','看本草','种子详情',true);step('useSeed','选用本草','五方洞府');
  for(let j=0;j<3;j++)step('cell','落同种到新田','五方洞府',j===0,'三块不同落点；重复度按同一动作类型');
 });
 if(minutes>=15 && alch)branch('alchemy','愿意手压黄金窗才进（预选烈火，材料够，没挂温炉）',()=>{
  building('alchemy');
  for(let j=0;j<(minutes===45?3:1);j++){step('kiln','开始手压一炉',page,j===0);step('kiln','金窗压炉');waits+=hot.elapsedSec;}
 });
 if(minutes>=45 && mk && w>=115)branch('market','自选追货：以首轮独立采样的中位刷新数为一次条件路径',()=>{
   building('market');const mr=r>=5?1:0,n=black[mr].waitRolls.p50;
   for(let i=0;i<n;i++)step('reroll','刷新同一货架',page,i===0);
   step('inspect','看命中商品','商品页');step('buy','买下目标','万宝仙坊',true,'购买返回时未解锁奇货提示（如弹出另算）');
 });
 if(minutes>=45 && evaluateDisclosureNode(s,'nascent_clones').unlocked)branch('clone','首派闲置游历分身，翌日为零；不是每日派一次',()=>{
   building('clone_cliff');step('cloneSlot','看第一闲位','分身岗位');step('cloneJob','选游历','分身岗位',true);
   step('close','关闭岗位','化身崖');
 });
 if(minutes===45 && r>=6)branch('sect','既有山门、外门有需调岗者：仅换岗位时做，次日不反复重派',()=>{
   building('sect_hall');step('sectDoor','进弟子堂','弟子堂');step('outerTab','看外门名册','外门');
   step('outerAssign','自动派外门',page,true);step('close','关闭弟子堂','宗门大殿');
 });
 if(w>=100)branch('boss','若愿意花一令或两令，已有首领八条战绩，扫荡而不再打两场',()=>{
   dock('山河');assert(evaluateDisclosureNode(s,'world_boss_1').unlocked);step('worldCard','入镇世碑','镇世碑');
   if([...WORLD_BOSS_SPECS].reverse().find(x=>w>=x.raidUnlockStage)?.id!==boss)step('bossPick','选回第一首领','镇世碑',true);
   for(let j=0;j<(minutes===5?1:WORLD_BOSS_DAILY_TICKETS);j++){step('sweep','扫旧首领','战果卷轴',j===0);step('reportClose','合战报','镇世碑');}
 });
 const opFreq=new Map<string,number>();let transitions=0,prev=root;const all=new Set([root]);
 for(const x of trace){const key=x.control+'|'+x.operation;opFreq.set(key,(opFreq.get(key)||0)+1);if(prev!==x.to)transitions++;prev=x.to;all.add(x.to);}
 const activeSurfaceCount=all.size;all.add('塔战自动结算层');
 const repeats=[...opFreq.entries()].filter(([,v])=>v>1).map(([key,v])=>({key,count:v,repeats:v-1}));
 const nonNavigationRepeats=repeats.filter(x=>actions[x.key.split('|')[0]].kind!=='导航').reduce((sum,x)=>sum+x.repeats,0);
 const optionalRoots=['farm','sow','alchemy','market','clone','sect','boss'];
 const spent=Object.fromEntries(tree.map(x=>[x.id,x.clicks]));
 const assumedHolds=trace.filter(x=>x.selection).length;
 const addOn=(minutes===45&&mk&&marketDisclosure(s).appraisal)?{id:'optionalPoker',notRequired:true,extraBoardInputP50:poker.presses.p50,extraBoardInputP99:poker.presses.p99,extraModeledBoardMinutesP50:poker.minutesNormalOneAndHalfSecondPress.p50,extraModeledBoardMinutesP99:poker.minutesNormalOneAndHalfSecondPress.p99,excludes:'不含回市场、从鉴宝入口到开局的点击；不是所有45分玩家必须打'}:null;
 const timing={gestureSeconds:[.5,1.5,3],modeledGesturePlusKilnSec:[.5,1.5,3].map(k=>rnd(k*trace.length+waits)),
 includesOnly:'按键与已选手压窗；不含塔战、阅读、思考、滚动、加载，非整局耗时/完成率。其他时间未知，不为凑画像钟长而补操作。',
 guaranteedFits:false};
 return {stageId,stageName,minutes,fixture:{wave:w,realm:r,lives:life+1,startingScene:root,existingGuardian:true,seenTutorials:true,autoBattle:true},
 route:tree,optionalPlay:addOn,clicks:trace.length,scenes:all.size,sceneTransitions:transitions+1,activeSurfaceCount,automaticSurfaces:['塔战自动结算层'],sceneNames:[...all],decisions:assumedHolds,
 repeats:nonNavigationRepeats,repeatTriggers:repeats,mandatoryForGrowth:0,optionalBranches:optionalRoots.filter(k=>k in spent),
 ledger:readDailyRoutineSummary(s,clock).beats.map(x=>({id:x.id,estimated:x.estMinutes,unlocked:x.unlocked})),winsAssumed,timing,trace};
}
const profiles=config.flatMap(f=>[5,15,45].map(m=>build(f,m)));
assert.equal(profiles.length,18);assert(profiles.every(p=>p.route.reduce((n,b)=>n+b.clicks,0)===p.clicks&&p.trace.length===p.clicks));
const systems=[
 {id:'gear',name:'主器强化',controls:['dock','forge'],paid:'从所选可写真器 +0 起；下一级花 '+trainingPrice24('enhance',1).stones+' 灵石，保底 1 级，不预测剑伤或暴击',unit:'最低强化级',delta:1},
 {id:'boss',name:'两次已掌握首领',controls:['dock','worldCard','sweep','reportClose','sweep','reportClose'],paid:'同一首领旧绩8，无首破，2令/日；若默认选中其他首领加1点；不计真杀。',unit:'镇世晶',delta:bossProbe.perSweepCrystals.reduce((a,b)=>a+b,0)},
 {id:'alchemy',name:'手炼一炉',controls:['dock','building','kiln','kiln'],paid:'从塔前经仙山；材料就绪、已手选烈火、未入温炉。另候 '+kilnProbe.firstValidSec+' 秒；自动温炉不可等价当上品。',unit:p.name+'上品枚数',delta:kilnProbe.fixedYield,wait:kilnProbe.firstValidSec},
 {id:'farm',name:'关自动的三畦手采',controls:['dock','building','gather'],paid:'成熟三畦；下一茬仍是原草，默认自动档无此动作；不可重复领。',unit:'青灵草',delta:farm.oneGatherHerbs},
 {id:'sow',name:'首次或改种三田',controls:['dock','building','caveSeed','seedInfo','useSeed','cell','cell','cell'],paid:'已有空灵田且买得起同一种子；收益是三个生长位，不是今天立得三株。',unit:'种下生长位',delta:3},
 {id:'clone',name:'单个闲位首派游历',controls:['dock','building','cloneSlot','cloneJob','close'],paid:'8小时有效游历、常速无额外传承；灵草另列；已有排班不必每天重派。',unit:'八小时后灵石',delta:clones.stones,wait:28800},
 {id:'sect',name:'外门一键派岗',controls:['dock','building','sectDoor','outerTab','outerAssign'],paid:'只改适合岗位不同的非出征外门；已匹配时全表无新增资产。不把已有供奉归功于点击。',unit:'即时新增货币',delta:0},
 {id:'refresh',name:'找一份目标货',controls:['dock','building','reroll','inspect','buy'],paid:'这里是首刷即中的下限；上游万次采样的刷新分位另列。花费、占位和售罄额外约束，买到非白领。',unit:'命中商品购买份',delta:1},
 {id:'tower',name:'再推一段前沿',controls:['enter','returnTower'],paid:'托管实际出结算才返回；可零推进。未固定玩家攻击/敌人，不造每分钟层数。',unit:'保证新增关',delta:0,unknownTime:true},
 {id:'oldTower',name:'手动复演已走过路段',controls:['enter','returnTower'],paid:'从已选旧关起步，重打过程与自选收手另计。已获首过门槛不再产生首次解锁；加速/跳关并非任意旧关无条件通。',unit:'重复首通解锁',delta:0,unknownTime:true},
 {id:'star',name:'愿花一令才请星',controls:['dock','stars','callTab','oneStar','starLeave'],paid:'已有护道人&不足十令、普通资粮、减动，无 splash；满十或零护道人可能省一页。材料/重复印随机，未按一抽必出本体。',unit:'保证新增大能',delta:0,unknownTime:true},
 {id:'td',name:'阵道塔防',controls:['dock','building','formation'],paid:'只到护山玩法入口；不达成周目标可零次。14G4 实战第1关250逻辑秒/2星，首章前无直接货币桥，未记录完整操作流。',unit:'入口新增奖励',delta:0,entryOnly:true},
 {id:'poker',name:'鉴棋牌局',controls:['dock','building','cards'],paid:'只到入口；另有128局按键/动画真实策略回放分布，输入统计未含进出页。复胜奖励一次+420商道XP，复用同回执=0。',unit:'入口新增奖励',delta:0,entryOnly:true},
 {id:'rts',name:'宗门RTS',controls:['dock','building','contestDoor','rts'],paid:'已开宗且三级演武堂，仅到五试，之后选将/布阵/战斗非零。没有全流程输入流，不能杜撰每局时长。',unit:'入口新增奖励',delta:0,entryOnly:true},
 {id:'sword',name:'剑匣牌局',controls:['dock','worldCard'],paid:'已开剑匣，点山河剑匣牌局。进牌局不等于取胜，合法异牌序不共一个数字。',unit:'入口新增奖励',delta:0,entryOnly:true},
 {id:'chess',name:'星战',controls:['dock','stars','reflTab','chess'],paid:'队伍/反照存在且为下一关才可按；现行完成调用不需提交对战结果。一次性发奖不是掌握，不作每日训练或扫荡基数。',unit:'验证过的对战局数',delta:0,entryOnly:true},
].map(s=>{
 const n=s.controls.length;assert(s.controls.every(x=>actions[x]));
 const perMinute=(s.entryOnly||s.unknownTime)?null:rnd(s.delta*60/(n*1.5+(s.wait??0)));
 return {...s,clicks:n,unitsPerClick:rnd(s.delta/n),unitsPerMinuteAt1_5s:perMinute};
});
const holds=profiles.map(p=>({id:p.stageId+'/'+p.minutes,
  objectiveCompletionOnly:{clicks:p.clicks,screenChanges:p.sceneTransitions,chosenDecisions:p.decisions,repeatedNonNavigation:p.repeats},
  wins:'未保证',lowerBoundIsConditional:true}));
const result={schemaVersion:1,baseline:'14891402409462bacffde61cc5507634e59dd128',seed,clock,metadata:{
 scope:'源码路径定量＋受控纯函数实验；不是采集玩家点击，非UA，非日历实测，非视线/停留时间。',
 decision:'每条树中需要作实质选择的节点；同策略连续点同买/压炉不当作新策略；不是所有人的强制决定。',
 modeling:'0.5/1.5/3秒每次输入为敏感性假设；有效分钟额外计等待；未知战斗/抉择时长为 null。',
 sourceGate:'每个 control 来自实际 JSX onClick 且在产品 main.tsx 的 esbuild 可达图；route 是明确画像策略，不是 AST 自动判断人的行为。',
 edaily:'一至三世都可不点。手动任务树比较的是选择达成的目标成本；过关、付费和抽取不保证胜利。'
},actions,witnesses,paths,experiments:{boss:bossProbe,farm,kiln:kilnProbe,clones,chest},profiles,systems,holds};
console.log(JSON.stringify(result,null,2));
