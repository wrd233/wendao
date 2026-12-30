// A policy experiment; never writes or mounts a save. All dates, resources and event proofs are synthetic.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createGrandInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine'
import { readArtifactAggregateBonuses, evaluateReincarnationGate } from '../../../../src/engine/reincarnationArtifactEngine'
import { REINCARNATION_ARTIFACTS, REINCARNATION_GATE_SPECS, WORLD_BOSS_MAX_BARS, WORLD_BOSS_BAR_MILESTONES } from '../../../../src/data/playerLoopContract'
import { STAGES_PER_DOMAIN, MORTAL_GRAND_CAP, GRAND_ABYSS_START, toGrandStageRef } from '../../../../src/data/grandTowerContract'
import { grandIdleStonesPerMin } from '../../../../src/data/grandTower'
import { REALMS } from '../../../../src/data/realms'
import { planOldDomainSpeedSkip } from '../../../../src/engine/towerInk/artifactCombat'
import { assignClone, cloneCapacity } from '../../../../src/engine/cloneEngine'
import { buildCaveCell, restoreCaveBlueprint } from '../../../../src/engine/caveBlueprint'
import { advanceFurnace, setEntrusted } from '../../../../src/engine/alchemyEngine'
import { evaluateCaveGrid } from '../../../../src/engine/caveGrid'
import { PILL_MAP } from '../../../../src/data/pills'
import { towerRewardUpdate } from '../../../../src/engine/towerAutoEngine'
import { readVault28 } from '../../../../src/engine/natalCraft/vault28'
import { sweepWorldBossPatch } from '../../../../src/engine/worldBossMetaEngine'
import { seededRandom } from '../../../../src/utils/random'
import type { GameState } from '../../../../src/types/game'

const seed=14062604,epoch=Date.UTC(2026,0,5),gc3='01baad0bd137049e746b111cd912eb5243067d86',gc4='d2314518422fb958b5a606eda9936bc9508a5b9f'
Date.now=()=>epoch; Math.random=seededRandom(seed)
const base=createGrandInitialState(epoch),local=(p:string)=>JSON.parse(readFileSync('docs/design/14g6/'+p,'utf8'))
const upstream=(ref:string,path:string)=>JSON.parse(execFileSync('git',['show',ref+':'+path],{encoding:'utf8'}))
const actual=local('w1-d/return.json'), principles=local('w1-f/rules.json'), previous=upstream(gc3,'docs/design/14g3/data/w1-e-lifecycle.json'), red=upstream(gc4,'docs/design/14g4/w2-b/summary.json')
assert(principles.rules.some((r:{id:string})=>r.id==='R5'));assert.equal(actual.rows.length,15)
const checked:{id:string,passed:true,reason:string}[]=[]
function check(id:string,why:string,condition:unknown){assert(condition,id+' '+why);checked.push({id,passed:true,reason:why})}
type Obj={s:GameState,applied:readonly string[]};type Permit={mastery:boolean,approved:boolean,revision:number,life:number,era:number,stop:boolean}
const consent=(s:GameState):Permit=>({mastery:true,approved:true,revision:1,life:s.reincarnationCount+1,era:s.ascensionCount,stop:false})
function transact(t:Obj,p:Permit,intent:string,logicalLife:number,produce:(s:GameState)=>GameState|null):Obj{
  if(!p.approved||!p.mastery||p.revision!==1||p.life!==t.s.reincarnationCount+1||p.era!==t.s.ascensionCount||p.stop||p.life<logicalLife)return t
  const key=[p.life,p.era,p.revision,intent].join('/')
  if(t.applied.includes(key))return t
  const s=produce(t.s)
  return !s?t:{s,applied:[...t.applied,key]}
}
// V13 fast-mirror is untouched, including old saves without our hypothetical per-formation proofs.
// New V15 ability takes at most two *additional candidates per win*, not two on top of the mirror.
function route(peak:number,star:number,winSeconds:number,policy:boolean,life:number,recorded:ReadonlySet<number>,end=peak,paidThrough=peak){
 const s={...base,reincarnationCount:life-1,towerPeakWave:peak,reincarnationArtifacts:{owned:star?{spring_autumn_mirror:star}:{},pendingChoices:[]}}
 let i=1,fights=0;const taken:number[]=[],paidOldSkip:number[]=[],manualBoss:number[]=[],personal:number[]=[]
 while(i<=end){
  const def=toGrandStageRef(i);fights++;personal.push(i);if(def.isDomainBoss)manualBoss.push(i)
  const old=def.isDomainBoss?{nextStage:i+1,skippedStages:[] as number[]}:planOldDomainSpeedSkip(s,i,winSeconds)
  paidOldSkip.push(...old.skippedStages.filter(k=>k<=end));let nx=old.nextStage
  if(policy&&life>=2&&i<peak&&!def.isDomainBoss&&recorded.has(i)){
    for(let n=i+1;n<=Math.min(i+2,peak,end);n++){
      if(n>paidThrough||!recorded.has(n)||toGrandStageRef(n).isDomainBoss)break
      nx=Math.max(nx,n+1)
    }
  }
  for(let j=i+1;j<nx&&j<=end;j++)taken.push(j)
  i=nx
 }
 assert(taken.every(j=>j<=peak&&!toGrandStageRef(j).isDomainBoss));assert.equal(taken.length+fights,end)
 const ordinaryStone=(stage:number)=>{const tag=toGrandStageRef(stage);return Math.floor(grandIdleStonesPerMin(stage)*(tag.isDomainBoss?.9:(tag.isMiniBoss||tag.isHardWall)?.45:.22))}
 const foughtStone=personal.reduce((total,stage)=>total+ordinaryStone(stage),0),mirrorStone=paidOldSkip.reduce((total,stage)=>total+Math.floor(grandIdleStonesPerMin(stage)*.22),0)
 return {fights,skipped:taken.length,bosses:manualBoss.length,personal,taken,foughtStone,mirrorStone,newSkipStone:0,fixedTerminalRate:grandIdleStonesPerMin(end),
   // Route only: terminal production watermark is shared. Not claiming equal earnings over equal civil time.
   regularStageStone:foughtStone+mirrorStone}
}
const allOld=new Set(Array.from({length:MORTAL_GRAND_CAP},(_,i)=>i+1))
const matrix=[200,600].flatMap(peak=>[0,1,5].flatMap(star=>[3,3.001].map(seconds=>{
 const v13=route(peak,star,seconds,false,2,allOld),v15=route(peak,star,seconds,true,2,allOld)
 const g3=previous.mirror.find((r:{frontier:number;stars:number;clearSec:number})=>r.frontier===peak&&r.stars===star&&r.clearSec===seconds)
 assert(v13.fights===g3.fights&&v13.skipped===g3.skipped&&v15.fights<=v13.fights)
 assert(v13.mirrorStone===v15.mirrorStone&&v15.regularStageStone<=v13.regularStageStone&&v13.fixedTerminalRate===v15.fixedTerminalRate)
 return {peak,star,seconds,v13OrdinaryStone:v13.regularStageStone,v15OrdinaryStone:v15.regularStageStone,existingMirrorStone:v15.mirrorStone,basicSkipStone:v15.newSkipStone,
   waivedImmediateStone:v13.regularStageStone-v15.regularStageStone,terminalBaseStonePerMinute:v15.fixedTerminalRate,v13Fights:v13.fights,v15Fights:v15.fights,remainingDomainKings:v15.bosses,provenAvoided:v13.fights-v15.fights}
})))
check('D01','首次亲手、无履历仍需真打；旧峰以外与逢50域王不能被新便利跳过',route(200,0,3,true,1,allOld).fights===200&&route(200,0,3,true,2,new Set()).fights===200&&route(200,0,3,true,2,allOld,201).personal.includes(201)&&matrix.every(r=>r.remainingDomainKings===r.peak/STAGES_PER_DOMAIN))
const hole=new Set(allOld);hole.delete(2)
check('D02','即使知道旧峰，跳过范围内无亲证的第2关仍须打；不是读取最大峰就替补历史',route(200,0,3,true,2,hole).personal.includes(2))
check('D03','3.000/3.001阈值两侧均保留既有镜权；无镜且具备熟路证据也得到便利',matrix.every(r=>r.v15Fights<=r.v13Fights)&&matrix.some(r=>r.star===0&&r.provenAvoided>0)&&matrix.some(r=>r.star===1&&r.seconds===3.001&&r.provenAvoided>0))
check('D04','老镜用户资料不完整，已有3秒快通不因新证明要求被收回',route(200,1,3,true,2,new Set()).fights===40)
const firstChoices=REINCARNATION_ARTIFACTS.filter(a=>a.minRebirthIndex===1).map(a=>{
 const mirror=readArtifactAggregateBonuses({reincarnationArtifacts:{owned:{[a.id]:1},pendingChoices:[]}}).oldStageStride>1?1:0
 return {artifact:a.name,at3:route(200,mirror,3,true,2,allOld).fights,at3001:route(200,mirror,3.001,true,2,allOld).fights,revoked:route(200,mirror,3,false,2,allOld).fights}
})
check('D16','同一证据首转三器均获普惠；撤回后恢复原引擎，不撤已购快镜',firstChoices.every(x=>x.at3001===72)&&firstChoices.every(x=>x.revoked===(x.artifact==='春秋轮回镜'?40:200)))
check('D17','同峰同条件：已有镜额保留；新增普惠跳过不加石，终点每分基础相同；不同抵达时刻不可说总收益相同',matrix.every(x=>x.basicSkipStone===0&&x.waivedImmediateStone>=0)&&matrix.some(x=>x.waivedImmediateStone>0))
const paid={...base,realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],bestTowerWave:200,towerPeakWave:200,towerRewardWave:200}
const noPay=towerRewardUpdate(paid,200),owed=towerRewardUpdate({...paid,towerRewardWave:0},200)
const notSettled=route(200,0,3,true,2,allOld,200,0)
check('D18','实测镇妖碑：旧200已付再次读无新赏；同高但历史领奖未结清有应给项，普惠不能跳过或自作已付',!noPay&&!!owed&&notSettled.fights===200)
const alternatives={
  ordinary:'默认保留现行连推：原战斗一场场结算，有代价与战败；不为免重复操作而少发该得的底收。',
  haste:'主动选择赶路：每次真胜最多额外通过已经实胜、已核首赏的两段，每段新增普惠不产石和物；可撤回，保原镜补石与经验。',
  blocked:'奖励旧账不明、关纪录仅峰值/仅跳过、阵型物权不符、新关或域王时，通用赶路即止；仍可正常实打，原镜旧权不撤。',
  equalClock:'终点同一基础分产不是整个路段总收益相等，抵达时刻不同；无外部遥测与自然通关时长，不能据此许诺收益。'
}
const gates=Array.from({length:5},(_,i)=>{
 const k=REINCARNATION_GATE_SPECS[Math.min(i,3)],boss=k.requiredWorldBossId
 const mk={...base,reincarnationCount:i,realmIndex:k.requiredRealmIndex,bestTowerWave:k.requiredTowerStage,towerPeakWave:700,worldBoss:{tickets:2,lastTicketAt:epoch,crystals:0,lifeRebirthSeals:k.requiredRebirthSeals,records:{[boss]:{bestBarsBroken:4,totalRaids:1,lifeSlain:true,everSlain:true,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=4)}}}}
 const bad=[{...mk,realmIndex:k.requiredRealmIndex-1},{...mk,bestTowerWave:k.requiredTowerStage-1},{...mk,worldBoss:{...mk.worldBoss,records:{[boss]:{...mk.worldBoss.records[boss],lifeSlain:false}}}},{...mk,worldBoss:{...mk.worldBoss,lifeRebirthSeals:k.requiredRebirthSeals-1}}]
 const reread=parseSave(serializeSave(mk,epoch),epoch);assert(reread,'四印合成档未通过V21');assert(evaluateReincarnationGate(reread).ready);
 const ok=evaluateReincarnationGate(mk);assert(ok.ready&&bad.every(s=>!evaluateReincarnationGate(s).ready&&evaluateReincarnationGate(s).metCount===3))
 return {life:i+1,realm:k.requiredRealmIndex,tower:k.requiredTowerStage,boss,marks:k.requiredRebirthSeals,missingRejected:bad.length}
})
check('D05','五种世次各移走四印之一共二十例，历史峰与历史真杀均不可替',gates.reduce((n,g)=>n+g.missingRejected,0)===20)
const roster=['travel','tower','furnace'] as const
const ready:GameState={...base,reincarnationCount:3,realmIndex:6,unlockedSystems:[...REALMS[6].unlocksSystems],imprintedSweepWave:80,towerPeakWave:350,bestTowerWave:200}
function staff(s:GameState){
 if(cloneCapacity(s)<roster.length||s.clones.slots.some(x=>x.job!=='idle'))return null// never interrupt new jobs
 let p=s
 for(const [i,job] of roster.entries()){
   const x=assignClone(p,i,job);if(!x)return null;p={...p,clones:x}
 }
 return p
}
const before:Obj={s:ready,applied:[]},permission=consent(ready)
const assigned=transact(before,permission,'分身旧岗',4,staff);assert(assigned!==before)
check('D06','未重开元婴、只有两席、已安排新岗，均不抢席；授权撤回、权限版本旧、无确证、换世后旧请求均零写',
 !staff({...ready,realmIndex:4})&&!staff({...ready,realmIndex:5})&&!staff(assigned.s)&&
 [{approved:false},{stop:true},{revision:0},{mastery:false},{life:2},{era:77}].every(p=>transact(before,{...permission,...p},'分身旧岗',4,staff)===before))
check('D07','同一委托号重放不会跑第二次；记住三岗不会凭空带来新人物、丹药或器物',transact(assigned,permission,'分身旧岗',4,staff)===assigned&&assigned.s.ownedRelics===ready.ownedRelics&&assigned.s.pills===ready.pills&&assigned.s.sect===ready.sect)
const plan=ready.caveGrid.map(row=>row.map(()=>null as string|null));plan[0][0]='herb_plot';plan[0][1]='spirit_spring'
const caveBase={...ready,reincarnationCount:2,daoUpgrades:{...ready.daoUpgrades,dao_cave_blueprint:1},caveBlueprint:plan,spiritStones:350}
function caveRestore(s:GameState){
 const r=restoreCaveBlueprint(s,epoch);if(!r||r.restored!==2||r.spiritStones<20)return null
 return {...s,caveGrid:r.caveGrid,spiritStones:r.spiritStones,...(r.daoEvidence?{daoEvidence:r.daoEvidence}:{})}
}
const rebuilt=caveRestore(caveBase);assert(rebuilt);const conflictGrid=caveBase.caveGrid.map(r=>r.slice());conflictGrid[0][0]=buildCaveCell(0,0,'spirit_spring',epoch)
check('D08','原蓝图两格付330石；留底20，缺一石、已有占格冲突或再次执行均不部分拆建',caveBase.spiritStones-rebuilt.spiritStones===330&&!caveRestore({...caveBase,spiritStones:349})&&!caveRestore({...caveBase,caveGrid:conflictGrid})&&!caveRestore(rebuilt))
const recipe=PILL_MAP.qi_gathering_pill,flower='green_spirit_grass',rare='ancient_star_lotus'
function kiln(known:boolean,stock:number,protect:boolean=false){
 const clear={...base.alchemy,batch:null,selectedRecipeId:recipe.id,autoCraft:false,entrusted:false,reserve:20 as const,mastered:known?{[recipe.id]:'gentle' as const}:{}}
 const result=setEntrusted(clear,true)
 if(!result.entrusted||protect)return {batches:0,left:stock,rare:1,used:0}
 const s={...ready,alchemy:result,herbs:{[flower]:stock,[rare]:1},learnedRecipes:[recipe.id]}
 const r=advanceFurnace(s,{enabled:true,autoGuard:false,seconds:600,spiritRate:0,spiritReference:30,quality:0,cave:evaluateCaveGrid(s.caveGrid)},seededRandom(seed))
 return {batches:r.produced.length,left:r.state.herbs[flower],rare:r.state.herbs[rare],used:r.usedHerbs}
}
const factory=kiln(true,26)
check('D09','六株可用草实际只出三炉，留底20、珍株1不变；缺实付、未收证或保种都不代煮',factory.batches===3&&factory.used===6&&factory.left===20&&factory.rare===1&&kiln(false,26).batches===0&&kiln(true,1).batches===0&&kiln(true,26,true).batches===0)
const bossId=REINCARNATION_GATE_SPECS[0].requiredWorldBossId
const raider:GameState={...ready,reincarnationCount:4,worldBoss:{tickets:6,lastTicketAt:epoch,crystals:0,lifeRebirthSeals:0,records:{[bossId]:{lifeSlain:false,everSlain:true,bestBarsBroken:WORLD_BOSS_MAX_BARS,totalRaids:1,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=WORLD_BOSS_MAX_BARS)}}}}
function bulk(s:GameState){
 if(!s.worldBoss||!Number.isSafeInteger(s.worldBoss.crystals)||s.worldBoss.crystals<0)return null
 let now=s,n=0
 while(now.worldBoss!.tickets>2&&n<4){
  const patch=sweepWorldBossPatch(now,bossId,epoch);if(!patch)break
  if(!Number.isSafeInteger(patch.worldBoss!.crystals)||patch.worldBoss!.crystals<now.worldBoss!.crystals)return null
  now={...now,...patch};n++
 }
 return n?now:null
}
const v21=parseSave(serializeSave(raider,epoch),epoch);assert(v21,'扫荡夹具不是可解析V21');assert.deepEqual(v21.worldBoss,raider.worldBoss);
const after=bulk(raider);assert(after);assert.equal(after.worldBoss!.tickets,2)
let one=raider;for(let i=0;i<4;i++){const p=sweepWorldBossPatch(one,bossId,epoch);assert(p);one={...one,...p}}
assert.deepEqual(after,one)
assert.deepEqual(parseSave(serializeSave(after,epoch),epoch)?.worldBoss,after.worldBoss);
const limited={...raider,worldBoss:{...raider.worldBoss!,tickets:2}}
check('D10','六令请留二：四笔按原扫荡结算，不给本世真杀/四印，没首破实证、留够或容量超安全整数均停',
 !after.worldBoss!.records[bossId]!.lifeSlain&&!after.worldBoss!.lifeRebirthSeals&&!bulk(limited)&&!bulk({...raider,worldBoss:{...raider.worldBoss!,records:{}}})&&!bulk({...raider,worldBoss:{...raider.worldBoss!,crystals:Number.MAX_SAFE_INTEGER}}))
const batchBefore:Obj={s:raider,applied:[]},batch=transact(batchBefore,consent(raider),'第1次领用',5,bulk)
check('D11','批量只免重复确认，不少扣、不多收；同一意向再派零回报',batch!==batchBefore&&batch.s.worldBoss!.crystals===one.worldBoss!.crystals&&transact(batch,consent(raider),'第1次领用',5,bulk)===batch)
const oldleg=JSON.stringify(raider),projection={life:raider.reincarnationCount+1,peak:raider.towerPeakWave,oldJobs:raider.clones.slots.map(x=>x.job),everSlain:raider.worldBoss!.records[bossId]?.everSlain,protected:readVault28(raider).protectedCount,permissions:[]}
check('D12','迁移试读不写原状态，保管只读，不从峰值、已领奖或神器倒填可代做，更不销毁实物',JSON.stringify(raider)===oldleg&&projection.permissions.length===0)
check('D13','九霄入口不绑第五世或九神器：上轮实测零轮回、九雷实护、601首发3复发0',!previous.upper.needFourSeals&&previous.upper.preRebirths===0&&previous.upper.noCoreNoLawsNoFourSealsAscends&&previous.upper.bolts.length===9&&previous.upper.first===GRAND_ABYSS_START&&previous.upper.sourceAwardRepeat===0&&previous.upper.sourceAwardFirst===3)
check('D14','封住旧牌局跨世冒领类：权限不是首胜；本方案不调用任何牌局首胜派发，其反例仍是原版风险、未修线上',red.findings.some((r:{id:string;signal:string})=>r.id==='B01'&&r.signal.includes('500石'))&&batch.s.spiritStones===raider.spiritStones)
const transitioned={...raider,ascensionCount:1,reincarnationCount:0},empty=consent(transitioned)
const inherited=transact({s:transitioned,applied:[]},{...empty,mastery:false},'凡间旧务',1,bulk)
check('D15','可零转先飞升，若无相应掌握记录则不上岗；仙凡九雷、上界第一战仍由人决定',inherited.s===transitioned&&inherited.applied.length===0)
const readyUp={...raider,realmIndex:11,ascensionCount:1},outUp:Obj={s:readyUp,applied:[]}
const wrap=(s:GameState)=>{const a=staff(s);if(!a)return null;return bulk(a)}
const hand=bulk(staff(readyUp)!),joint=transact(outUp,consent(readyUp),'凡间两件旧务',1,wrap);assert(hand);assert.deepEqual(joint.s,hand)
const counter=(unit:string,manual:number,assisted:number,denominator:string,caveat:string)=>({unit,manual,assisted,saved:manual-assisted,denominator,caveat})
const g=matrix.find(r=>r.star===0&&r.seconds===3.001&&r.peak===200)!
const stages=[
 {id:'life1',label:'第一世·一招是自己学的',mastery:'亲手出剑、开穴、亲守九雷；首次做成再记作已会，看到过不算。',delegates:['第一次不代做；已有的常温炼丹、托管和旧权益照常可用'],chooses:['挑第一柄兵与一次愿意再试的打法','自己的首劫、未来想留下的器'],artifacts:[],control:'当前就能开拓的四印分别判定，四缺一不可转。',measured:counter('轮回资格条件',4,4,'第一世4印','少做0项；认可玩家首见，不虚造开场减负。')},
 {id:'life2',label:'第二世·不重抄走过的山路',mastery:'同域逐关亲胜记录，当前先赢一场；旧基础穴已亲开，同步留气线。',delegates:['旧域非王每次真胜最多续过两段已有实证的路；老镜按更优原权益','已证基础冲穴按原价、原顺序与留底预授权；记住两至三名分身的已有分工意向，重开席位前不运行'],chooses:['尝试新兵形或亲打域王','修为留给破境，还是先开旧穴'],artifacts:['万剑归宗匣','春秋轮回镜','星宿万灵印'],control:'新关、缺记录、断档处亲打；四印/本世真杀不自动。',measured:counter('需实战场数',g.v13Fights,g.v15Fights,'旧峰200，每场条件胜3.001秒、无镜、证据齐','模拟路由不是人手点击；当世首次遇敌不计入便利。')},
 {id:'life3',label:'第三世·留下炉方与阵图',mastery:'上世亲建两格蓝图、明示最多330石且留20石；旧方确有手炼记录，新世仍具备配方与材料。',delegates:['洞府重开且阵图匹配时复建旧布局','同一旧方、普通库存和相同火候才续炉；有旧战绩可委托一轮资源讨伐，不代真杀'],chooses:['是否为新阵挪格','首炉试一种新火或留珍株待用'],artifacts:['掌天青瓶','噬魔血葫芦','昆仑锻神砧'],control:'无草、珍株、冲突/少一石都停。早已付费的一键复建仍在；无预授权须亲自确认。',measured:counter('再次下达复建指令',1,0,'一个两格旧阵、已授权；现有一键本来就只需一次','省1个复建命令，不是2次摆格；本来就可自动的三炉不重复算省。')},
 {id:'life4',label:'第四世·让山门自己开门',mastery:'三个非具名分身旧岗有履历，新世席位开满而且空闲。',delegates:['原三岗在开席后恢复，外门仅沿用已批准的岗位方针','普通词条只按已设目标分组供看，不替人洗、卖、熔；亲传、器主与借物不在规则内'],chooses:['让哪一支道在此世领头','亲传去留、危急来信和旧器归属亲断'],artifacts:['鸿蒙悟道碑','镇世镇魂钟','轮回长生录'],control:'少一席、已有新岗、在外人物或身份不明一律暂停；不凭名字认人。',measured:counter('须重发的分身岗位指令',roster.length,0,'三条已证分身旧岗、重开后均闲','不计真实人物的意向。三次真实assignClone结果与按意向恢复相同。')},
 {id:'life5',label:'第五世·只定轻重缓急',mastery:'同一世界首领已有破管，已授权该首领、一次四令封顶，身上留二令。',delegates:['批处理已证旧讨伐，不补票不碰本世真杀','只提超出偏好的例外：满箱、未见词缀、稀有物、首次席位；不按总战力擅换装'],chooses:['两令花在新首领还是改用别的路攻坚','定本周主修、支援与一条宁可不做的支线'],artifacts:['镇世镇魂钟','鸿蒙悟道碑'],control:'白注旧赏不再发、首领真身必须本人；自动扫荡仍只认原版的历史破管比例，不按满管发。',measured:counter('下达普通扫荡指令',4,1,'六令留二，四笔真实奇功录结算','省3次重复下令，不省4张令；无余令/无旧成绩时0次执行。')},
 {id:'ascended',label:'飞升·在上界决定上界的事',mastery:'升仙须真实渡九雷；五世不是硬门槛。旧务只有确证且已明确携带的意向才可合并重启。',delegates:['凡间已证的稳定旧务合成一条可关的委托','新上界词缀、携核/携器与首战都不预测；三条流派作业只显示可选的试演入口'],chooses:['携带哪个核或器、如何对付新词缀','推新段、研究打法，或安心离开'],artifacts:['轮回长生录','春秋轮回镜'],control:'零转上界缺托管履历也能飞升；不从飞升反推所有凡间微操皆已掌握。',measured:counter('重下凡间旧务指令',roster.length+4,1,'分别下三岗、四讨伐 vs 一个两类已授权委托','与V13同初态差6；与候选五世在两类均已托管后绝不再把6算一遍。首登九雷9→9。')},
]
const boundary:Record<string,[string,string,string]>={
 ten_thousand_swords_box:['昔日敌人承受剑域，基础旧关伤害1★×2.5','保留剑域斩杂兵、旧域伤害与满星剑雨；安全熟路后可随时亲自出剑。','旧域基本接管'],
 spring_autumn_mirror:['旧关3秒内1★跳至多5个中间关、5★至多10个','保留原曲线、放置石与修为；慢于3秒也有人人可得的较短熟路，不抢镜主快路。','旧域基本接管'],
 star_myriad_seal:['已有护道人解阶与属性提高','已同意的旧阵按拥有者本人实物重配；缺人留空，不生出另一名护道人。','旧域基本接管'],
 heaven_palm_bottle:['阵草1★×2.2，成丹份数×2','依法在丹阵产出端加成；手炼新方与主动品质仍有价值，跨在线离线差异待同账。','已证旧方续炉'],
 demon_blood_gourd:['相遇倍率×2、心魔池与损失率改变','保留心魔取舍；只将异事列为例外，不自动受劫、代领未触发的奖励。','普通阵图恢复'],
 kunlun_forge_anvil:['1★强化上限+25、淬锋/回收加成','按旧上限与已得实物留优，锻造/回收仍由主人；不把自动化当成拆老器授权。','普通器物分组'],
 primordial_dao_stele:['1★大道自然经验×2，满星有副道共享','修行回报仍归对应有效大道；托管只代做已证步骤，不将进度条变为新实证。','恢复旧分工'],
 world_bell:['讨伐令容量+2、每24h多1、首领机制独立倍率','按钟主真实票仓与阈值计划；只用历史破管扫荡，不发真杀、不超储。','已授权的普通讨伐'],
 eternal_chronicle:['额外命格席，联动按其他神器计','保留席位与联动；可以多看一种人生目标，但不能替玩家做跨世托付。','凡间旧务重启'],
}
const artifacts=REINCARNATION_ARTIFACTS.map(a=>{
 const zero=readArtifactAggregateBonuses({}),one=readArtifactAggregateBonuses({reincarnationArtifacts:{owned:{[a.id]:1},pendingChoices:[]}})
 const gains=Object.fromEntries(Object.entries(one).filter(([k,v])=>k!=='count'&&typeof v!=='object'&&v!==zero[k as keyof typeof zero]))
 const old=actual.artifactEvidence.find((r:{id:string})=>r.id===a.id);assert.deepEqual(gains,old.firstStarChanged)
 const [existing,extra,notRequiredFor]=boundary[a.id];return {id:a.id,title:a.name,minRebirthIndex:a.minRebirthIndex,existing,extra,notRequiredFor,gains}
})
assert.equal(artifacts.length,9);assert.equal(stages.length,6);assert.equal(checked.length,18)
const out={schema:'14G6-W2D-automation-v1',base:actual.base,seed,epoch,scope:'V13真函数+授权候选策略的受控对照；胜时与逐关亲证是输入，不是观测的自然耗时/胜率。不是点击、留存或已发布功能。',
stages,artifacts,controls:checked,oldRoad:matrix,firstChoices,alternatives,gates,operational:{kiln:factory,blueprint:{restored:2,cost:caveBase.spiritStones-rebuilt.spiritStones,reserve:20},clones:assigned.s.clones.slots.map(x=>x.job),raid:{ticketFrom:6,ticketTo:after.worldBoss!.tickets,crystalDelta:after.worldBoss!.crystals-raider.worldBoss!.crystals,livesSlain:after.worldBoss!.records[bossId]!.lifeSlain},legacy:projection,preAscend:{rebirths:previous.upper.preRebirths,newFirst:previous.upper.sourceAwardFirst,repeat:previous.upper.sourceAwardRepeat}},savePolicy:{default:'只读迁移偏好与证据；推断或缺证不给新执行权限',identity:'精确物/方/岗位/关，规则组版本+世+纪元+操作号',grant:'已证、当世已开、明确选择、数量/保留下限/所有人相符',stop:'撤回、断料、过期、同一操作重放、奖励已领、容量不足或身份不明均不写',never:'新方、珍株、具名人物裁决、赠剑、换器、强卖、手炼首证、首通、真杀、四印、九雷与飞升确认'},references:{upstreamG3:gc3,upstreamG4:gc4,precedents:principles.rules.filter((r:{id:string})=>['R3','R4','R5','R6'].includes(r.id)).map((r:{id:string})=>r.id),redTeam:red.findings.filter((r:{id:string})=>['B01','B05','B06'].includes(r.id)).map((r:{id:string})=>r.id)}}
process.stdout.write(JSON.stringify(out,null,2)+'\n')
