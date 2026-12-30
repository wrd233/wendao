// 从仓库根的 esbuild 打包，stdout 是唯一产物；状态全部为固定时间创建的合成夹具，不读玩家存档。
import assert from 'node:assert/strict'
import { createGrandInitialState } from '../../../../src/engine/saveEngine'
import { GRAND_DOMAINS } from '../../../../src/data/grandTower'
import { REALMS, realmForState } from '../../../../src/data/realms'
import { CLONE_JOBS, MAX_JOURNEY_NOTICES } from '../../../../src/data/clones'
import { FAITH_CAP, SPIRIT_VEINS, RECRUIT_POOL_SIZE, rtsVeinIncome } from '../../../../src/data/sect'
import { assignClone, advanceClones, cloneCapacity, exchangeTravelMemoirs, memoirExchangeCost, resolveJourney } from '../../../../src/engine/cloneEngine'
import { advanceSect, autoAssignOuterDisciples, bestJobForDisciple, foundSect, generateRecruitPool, recruitFromPool, recruitRefreshCost, sectFaithRate, startExpedition, traitRerollCost, dismissDisciple, sectFormationBasis, innerDiscipleLimit,totalDiscipleLimit } from '../../../../src/engine/sectEngine'
import { SECT_RTS_FIRST_CLEAR, RTS_FAITH_THRESHOLD, buildSectRtsContext, settleSectRts } from '../../../../src/engine/sectRtsBridge'
import { RTS_STEP, createSectRts, dispatchTroops, stepSectRts, sectRtsOutcome, upgradeNode, castCommanderSkill } from '../../../../src/engine/sectRtsEngine'
import { sideStoneCap, settleSideIncome, calculateOfflineProgress, advanceIdleProduction } from '../../../../src/engine/offlineEngine'
import { DAO_PRACTICE_XP_EVENTS as events, grantDaoPracticeExpPatch } from '../../../../src/engine/daoMasteryEngine'
import { ALL_MERIDIANS, MERIDIAN_NODES, GREATER_MERIDIAN_ROUTES, type GreaterMeridianRoute } from '../../../../src/data/meridians'
import { setGreaterMeridianRoute, meridianUnlockStatus, meridianOverclockCost, overclockMeridian, meridianOverclockAttributes } from '../../../../src/engine/meridianEngine'
import { computeSixAttributes } from '../../../../src/engine/attributeEngine'
import { computeDerivedStats } from '../../../../src/engine/modifierEngine'
import { temperBody } from '../../../../src/engine/progressionEngine'
import { TRIALS, replayTrial, createTrial, advanceTrial } from '../../../../src/engine/meridianDao/trial'
import { STRATEGIES, FORCE } from '../../../../src/engine/meridianDao/strategies'
import { makeHordeSetup } from '../../../../src/engine/towerFusion'
import { ARENA_HZ, createArena, inkResult, stepArena } from '../../../../src/engine/towerInk'
import { seededRandom } from '../../../../src/utils/random'
import type { GameState } from '../../../../src/types/game'
import type { CloneJob, Disciple, DiscipleJob } from '../../../../src/types/longLife'

const EPOCH = 1767571200000, SEED = 1404005, H = 3600
const rnd = seededRandom(SEED)
const round = (v: number, n = 4) => Number(v.toFixed(n))
function state(realm: number): GameState {
  const d = GRAND_DOMAINS.find(v => v.realmIndex === realm)!
  const wave = GRAND_DOMAINS.indexOf(d) * 50 + 15
  return {...createGrandInitialState(EPOCH), realmIndex:realm, realmSubStage:1, domainSegment:d.domainSegment, minorSubStage:2,
    bestTowerWave:wave, towerPeakWave:wave, heartDemonFrontier:wave, unlockedSystems:[...REALMS[realm].unlocksSystems],
    daoTiers: {sect_court:3, meridian_innate:2}, spiritStones:5000000, qi:10000000, spirit:12000 }
}
const init = state(6)
const founder = {...init,...foundSect(init,'归山')}
assert.equal(founder.sect.name,'归山')
const pool = generateRecruitPool(founder,rnd)
const recruited = recruitFromPool({...founder,sect:{...founder.sect,recruitPool:pool}},pool[0].uid,rnd)!
const exemplar: Disciple = {...recruited.disciple,root:'metal',trait:'steady_hand',rank:3,progressSec:0}
const sect = {...founder, sect:{...recruited.nextState.sect,disciples:[exemplar],faith:0}}
const keys = SPIRIT_VEINS.map(v=>v.id)
const faithHourly = (s:GameState)=>round(sectFaithRate(s)*H)
const sum = (a:number[])=>a.reduce((x,y)=>x+y,0)

function veinSlate(n: number) {
  const ids=keys.slice(0,n)
  const s={...sect,sect:{...sect.sect,disciples:[],controlledVeins:ids}}
  const r=advanceSect(s,H,rnd), rates=rtsVeinIncome(ids), c=settleSideIncome(s,H,0,0,r.report.stones)
  return {veins:n,stonesGrossH:round(r.report.stones),stonesNetH:c.sectStones,excessMemoirsH:c.memoirs,
    faithH:round(r.report.faith),timeToCapH:rates.faith?round(FAITH_CAP/(rates.faith*H)):null,sectCombatBridge:round(sectFormationBasis({...s,sect:{...s.sect,faith:10000}},1).bridge)}
}
const veinSlates=[0,1,4,10,16].map(veinSlate)
assert.deepEqual({...veinSlates[3],veins:16},veinSlates[4])
function hall(testJob:DiscipleJob,outer:boolean,dt:number,sec:number) {
  let s={...sect,sect:{...sect.sect,disciples:[{...exemplar,tier:outer?'outer' as const:'inner' as const,job:testJob}]}} as GameState
  const amounts={stones:0,faith:0,herbs:0,fragments:0}
  for(let i=0;i<Math.round(sec/dt);i++){
    const x=advanceSect(s,dt,rnd); s={...s,...x.nextState}
    amounts.stones+=x.report.stones;amounts.faith+=x.report.faith
    amounts.herbs+=sum(Object.values(x.report.herbs));amounts.fragments+=x.report.fragments
  }
  return Object.fromEntries(Object.entries(amounts).map(([k,v])=>[k,round(v)]))
}
const jobs=(['mine','garden','expedition','guard'] as const).map(job=>({job,innerHour:hall(job,false,H,H),outerHour:hall(job,true,H,H),
  outerForegroundHour:hall(job,true,.1,H)}))
const garden=jobs.find(x=>x.job==='garden')!
assert.ok(garden.outerHour.herbs>0)
// Countercheck at the live foreground/offline production entry points, not only advanceSect.
// A short run removes browser throttling/clock jitter from the comparison. Same grade, identity and sector, at identical clocks.
const gardenFixture: GameState={...sect,sect:{...sect.sect,disciples:[{...exemplar,tier:'outer',job:'garden'}]}}
const controlFixture:GameState={...gardenFixture,sect:{...gardenFixture.sect,disciples:[]}}
function underClock(s:GameState,foreground:boolean){
 const want='crimson_ginseng',seconds=300,dt=.1
 const before=s.herbs[want]??0
 if(foreground)for(let i=0;i<seconds/dt;i++)s={...s,...advanceIdleProduction(s,dt,true)}
 else s={...s,...calculateOfflineProgress(s,seconds,seededRandom(SEED),true).nextState}
 return (s.herbs[want]??0)-before
}
const liveClock={seconds:300,stepSec:.1,frontGinseng:underClock(gardenFixture,true)-underClock(controlFixture,true),
  offlineGinseng:underClock(gardenFixture,false)-underClock(controlFixture,false)}
assert.ok(liveClock.offlineGinseng>0)
// Slicing equality is diagnostic, not an assertion that blocks a future repair.
const byJob = (job:CloneJob,wave=0,realm=6,sec=H,slots=1) => {
  let s=state(realm); s={...s,imprintedSweepWave:wave}
  for(let j=0;j<slots;j++) {const c=assignClone(s,j,job); if(c)s={...s,clones:c}}
  const x=advanceClones(s,sec,1,seededRandom(SEED))
  const pay=settleSideIncome(s,sec,0,x.report.stones,0)
  return {job,seconds:sec,slots,imprint:wave,trips:x.report.trips,runs:x.report.towerRuns,stoneGross:x.report.stones,stoneNet:pay.cloneStones,
    herbCount:sum(Object.values(x.report.herbs)),fragments:x.report.fragments,notices:x.nextState.clones?.notices.length??0,
    urgent:x.nextState.clones?.urgentNotice?.serial??null,memoirs:(x.nextState.clones?.memoirs??0)+pay.memoirs,overflowTrips:x.nextState.clones?.overflowTrips??0}
}
const cloneLedger=[byJob('idle'),byJob('furnace'),byJob('tower'),byJob('tower',12),byJob('tower',50),byJob('travel'),byJob('travel',0,5,8*H,2),byJob('travel',0,6,8*H,3)]
const long=cloneLedger.at(-1)!
assert.equal(long.notices,MAX_JOURNEY_NOTICES);assert.equal(long.trips,120)
const travelBase=state(6); travelBase.clones=assignClone(travelBase,0,'travel')!
const tour=advanceClones(travelBase,CLONE_JOBS.travel.seconds,1,()=>1)
const arrived={...travelBase,...tour.nextState}
const answer=resolveJourney(arrived,1,{choice:'escort'})!
assert.ok(answer);assert.equal(resolveJourney({...arrived,...answer.nextState},1,{choice:'escort'}),null)
const free=advanceSect({...sect,sect:{...sect.sect,freeRecruitRefreshes:0}},8*H,rnd).nextState.sect!.freeRecruitRefreshes
const longState={...state(6),clones:{...init.clones,memoirs:1000}}
const costs=[0,5,10,50,100].map(n=>({exchanges:n,memoirs:memoirExchangeCost({...longState,clones:{...longState.clones,memoirExchanges:n}})}))
const x=exchangeTravelMemoirs(longState,'herbs')!
assert.equal(x.herbs?.ancient_star_lotus,2+(longState.herbs.ancient_star_lotus??0))
const mixed={...sect,sect:{...sect.sect,controlledVeins:keys},clones:{...sect.clones,slots:sect.clones.slots.map(z=>({...z,job:'travel' as const}))}}
const realHour=calculateOfflineProgress(mixed,H,seededRandom(SEED))
const m=realHour.summary
const baseMemoir=m.clones.trips>MAX_JOURNEY_NOTICES?Math.floor((m.clones.trips-MAX_JOURNEY_NOTICES)/3):0
const blankHall={...sect,sect:{...sect.sect,disciples:[{...exemplar,tier:'outer' as const,root:'wood',trait:'plant_tender',job:'mine' as const}]}} as GameState
const auto=autoAssignOuterDisciples(blankHall)!
assert.equal(auto.disciples[0].job,bestJobForDisciple(blankHall.sect.disciples[0]))
assert.equal(autoAssignOuterDisciples({...blankHall,sect:auto}),null)
const old={...sect,sect:{...sect.sect,faith:FAITH_CAP,disciples:[{...exemplar,rank:7}]}}
const dismiss=dismissDisciple(old,exemplar.id)!
const rewards=Object.values(SECT_RTS_FIRST_CLEAR)
const oneTime={maps:rewards.length,faith:sum(rewards.map(v=>v.faith)),stones:sum(rewards.map(v=>v.stones??0)),points:sum(rewards.map(v=>v.points??0)),curios:rewards.flatMap(v=>v.curio?[v.curio]:[])}
const threshold=RTS_FAITH_THRESHOLD.map((threshold,i)=>{
  const v=SPIRIT_VEINS.find(v=>v.tier===i+1)!
  const gate=(faith:number)=>{const s={...sect,sect:{...sect.sect,faith,controlledVeins:[...v.prerequisite]}}
    const ctx=buildSectRtsContext(s,exemplar.id,v.id,'conquest')!
    return [ctx.startingHqBonus,ctx.faithIncomeBonus] }
  return {tier:i+1,map:v.id,threshold,below:gate(threshold-1),met:gate(threshold)}
})
const rctx=buildSectRtsContext(sect,exemplar.id,keys[0],'conquest')!
function battleRts(policy:'hands-off'|'expand'|'hold-and-secure'){
 const b=createSectRts(rctx.mapId,rctx.root,rctx.ai,rctx.attackBonus,rctx.trait,rctx)
 let commands=0
 for(let step=0;step<240/RTS_STEP+1&&!b.result;step++){
   if(policy!=='hands-off'&&step%100===0){
     // A documented, deterministic research policy, not an in-game auto-clear or a ranking.
     const nodes=Object.values(b.nodes)
     if(policy==='hold-and-secure'){
       for(const v of nodes.filter(n=>n.owner==='player'&&n.kind==='camp')){
         if(upgradeNode(b,v.id))commands++
       }
       if(castCommanderSkill(b,'major'))commands++
       const target=nodes.find(n=>n.hq&&n.owner==='enemy')
       if(target&&castCommanderSkill(b,'minor',target.id))commands++
     }
     for(const home of nodes.filter(z=>z.owner==='player'&&z.troops>=12)){
       const targets=nodes.filter(z=>z.owner!=='player'&&(policy!=='hold-and-secure'||(home.troops*.68>z.troops*1.10+2))).sort((a,c)=>{
         const score=(node:typeof a)=>(node.hq&&node.owner==='enemy'?-35:0)+Math.hypot(home.x-node.x,home.y-node.y)*.6+node.troops*.4
         return score(a)-score(c)
       })
       if(targets.some(t=>dispatchTroops(b,home.id,t.id,policy==='hold-and-secure'?.75:1)))commands++
     }
   }
   stepSectRts(b,RTS_STEP)
 }
 const o=sectRtsOutcome(b)!;assert.ok(o)
 const change=settleSectRts(sect,rctx,o)
 return {policy,won:o.won,timeSec:round(o.clearSec),commands,stoneDelta:(change?.spiritStones??sect.spiritStones)-sect.spiritStones}
}
const rtsRuns=[battleRts('hands-off'),battleRts('expand'),battleRts('hold-and-secure')]
// Reward boundary fixture, not evidence that an encounter was won. The three actual step runs are separate above.
const result={won:true,clearSec:90,flankTriggered:false,recaptureTriggered:false}
const first={...sect,...settleSectRts(sect,rctx,result)}
assert.equal(first.spiritStones-sect.spiritStones,SECT_RTS_FIRST_CLEAR.jade_spring.stones)
assert.equal(settleSectRts(first,rctx,result),null)
const ready={...sect,sect:{...sect.sect,disciples:[{...exemplar,rank:7,job:'guard' as const}]}}
function delegation(proved:boolean){
 const p={...ready,sectRts:{...ready.sectRts,firstClearedVeins:proved?[keys[0]]:[]}}
 const exp=startExpedition(p,keys[0],exemplar.id)!
 const r=advanceSect({...p,sect:exp},SPIRIT_VEINS[0].seconds,seededRandom(SEED))
 return {proved,seconds:SPIRIT_VEINS[0].seconds,contested:r.report.contestedVeinId,secured:r.report.securedVeinId,firstPrizeStones:r.report.stones}
}
const delegationRows=[delegation(false),delegation(true)]
assert.equal(delegationRows[1].secured,keys[0])

// 10,000 independent boards-to-target runs. Same stream roots; biased generation consumes a different draw count (no paired causal CI).
function distribution(xs:number[]) {
 const v=xs.toSorted((a,b)=>a-b),q=(p:number)=>v[Math.ceil(p*v.length)-1],avg=sum(v)/v.length
 return {n:v.length,min:v[0],p01:q(.01),p10:q(.10),p25:q(.25),p50:q(.5),p75:q(.75),p90:q(.90),p99:q(.99),max:v.at(-1),mean:round(avg),variance:round(sum(v.map(k=>(k-avg)**2))/v.length),worst1Mean:round(sum(v.slice(-100))/100)}
}
function hunt(bias:boolean){
 const counts:number[]=[]
 // Avalanche distinct trial IDs before seeding the repository LCG. Using successive outputs of that same
 // LCG as seeds would recycle overlapping adjacent substrings, especially on the long-search tail.
 for(let n=0;n<10000;n++){let word=(SEED+n)>>>0
   word=Math.imul(word^(word>>>16),0x7feb352d);word=Math.imul(word^(word>>>15),0x846ca68b)
   const r=seededRandom((word^(word>>>16))>>>0);let k=0
   do {k++;assert.ok(k<10000);if(generateRecruitPool(sect,r,bias?'metal':null).some(v=>v.root==='metal'&&v.trait==='blade_bone'))break} while(true)
   counts.push(k)
 }
 return {bias,boards:distribution(counts),faithIfRush:distribution(counts.map(k=>Math.max(0,k-1-(free??0))*recruitRefreshCost(sect).faith)),guarantee:'none'}
}
const recruit=[hunt(false),hunt(true)]
const merge=(s:GameState,p:Partial<GameState>|null|undefined)=>({...s,...p})
function meridianProbe(){
 const s=state(5)
 let flowing={...s,unlockedMeridians:[] as string[]}
 const stages:Record<string,unknown>[]=[]
 const sums:Record<string,number>={}
 for(const n of ALL_MERIDIANS){
   assert.ok(meridianUnlockStatus(flowing,n.id),n.id)
   flowing={...flowing,qi:flowing.qi-n.qiCost,unlockedMeridians:[...flowing.unlockedMeridians,n.id]}
   const group=n.group??'small'
   sums[group]=(sums[group]??0)+n.qiCost
   if(['small_cycle','mingmen','jueyin','great_cycle'].includes(n.id)){
     const a=computeSixAttributes(flowing),v=computeDerivedStats(flowing)
     stages.push({through:n.id,spent:s.qi-flowing.qi,physique:round(a.physique.value),swordSpeed:round(v.swordAttackSpeed),qiPerSec:round(v.qiPerSec),spiritPerSec:round(v.spiritPerSec)})
   }
 }
 const floor=s.bestTowerWave+1
 const routeRows=[null,...Object.keys(GREATER_MERIDIAN_ROUTES) as GreaterMeridianRoute[]].map(route=>{
   const p=merge(flowing,setGreaterMeridianRoute(flowing,route))
   const baseline=merge(p,setGreaterMeridianRoute(p,null));assert.equal(baseline.qi,flowing.qi);assert.equal(baseline.spirit,flowing.spirit)
   const stats=computeDerivedStats(p)
   const setup=makeHordeSetup(p,{form:'sword',stance:'A',auto:true,ecology:true},floor,stats)
   const a=createArena(setup);let firstCast:number|null=null,firstHit:number|null=null
   for(let i=0;i<ARENA_HZ*200&&a.status==='running';i++){
     const casts=a.tally.casts,oldhp=a.player.hp
     stepArena(a,1)
     if(firstCast===null&&a.tally.casts>casts)firstCast=a.tick
     if(firstHit===null&&a.player.hp<oldhp)firstHit=a.tick
   }
   const o=inkResult(a)
   return {route:route??'none',qiPerSec:round(stats.qiPerSec),spiritPerSec:round(stats.spiritPerSec),
     swordAttacksPerSec:round(stats.swordAttackSpeed),dr:round(stats.playerDamageReduction),healthMult:round(stats.playerHealthMultiplier),
     setupHp:round(setup.player.hp),targetEhp:round(setup.budget!.targetEhp),targetDps:round(setup.budget!.targetDps),
     cdr:round(setup.player.cdr),ticks:o.ticks,firstHpLossTick:firstHit,firstCastTick:firstCast,
     ending:o.reason,hp:round(o.hp),enemyHp:round(o.enemyHp)}
 })
 const over=[0,4,9,19].map(level=>{const before={...flowing,meridianOverclockLevel:level}
   const cost=meridianOverclockCost(level,before);const plus=overclockMeridian(before)
   assert.ok(plus);return {from:level,...cost,cumulativeQi:Array.from({length:level+1},(_,i)=>meridianOverclockCost(i,before).qi).reduce((a,b)=>a+b,0),
     focusQiDelta:round(meridianOverclockAttributes({...before,meridianFlowFocus:'qi',...plus}).qiPower-meridianOverclockAttributes({...before,meridianFlowFocus:'qi'}).qiPower)}
 })
 const cap=realmForState(s).qiCap
 const temper=[0,1,79,80,1000,100000].map(excess=>{const b={...flowing,qi:cap+excess},p=temperBody(b,1)
   if(!p)return {excess,paid:0,xp:0,bodyExp:0,physique:0}
   const next=merge(b,p),z=grantDaoPracticeExpPatch(next,'meridian_innate',events.meridian_innate.temper,'temper')
   return {excess,paid:b.qi-next.qi,xp:(z.daoMastery.exp.meridian_innate??0)-(b.daoMastery?.exp.meridian_innate??0),bodyExp:next.bodyTemperExp-b.bodyTemperExp,
     physique:round(computeSixAttributes(next).physique.value-computeSixAttributes(b).physique.value,6)}
 })
 const six=TRIALS.map(t=>{
   const p=replayTrial(t.id,STRATEGIES[t.id])!
   let n=createTrial(t.id)
   while(n.status==='playing')n=advanceTrial(n,{gate:'main',verb:'rest'})
   assert.equal(p.status,'won');assert.equal(n.status,'lost')
   return {id:t.id,name:t.title,unit:t.unit,steps:p.proof!.days,route:p.proof!.route,reroute:p.proof!.rerouteDay,blindLostAt:n.day}
 })
 const forced=replayTrial(3,FORCE)!.proof!;assert.equal(forced.route,'force')
 return {floor,requiredAndBranches:sums,coreCycleCost:MERIDIAN_NODES.filter(n=>n.id!=='mingmen').reduce((a,n)=>a+n.qiCost,0),stages,
   routes:routeRows,overclock:over,temper,six,trial3Force:{steps:forced.days,reroute:forced.rerouteDay},
   cannotSwitchEarly:setGreaterMeridianRoute({...flowing,realmIndex:4},'body')===null,
   cannotSwitchWithoutGreatCycle:setGreaterMeridianRoute({...flowing,unlockedMeridians:flowing.unlockedMeridians.filter(id=>id!=='great_cycle')},'body')===null}
}
const sp=meridianProbe()
const out={schema:'14g4.w1-e.1',baseline:'14891402409462bacffde61cc5507634e59dd128',seed:SEED,
  conditions:{synthetic:true,epochMs:EPOCH,hourSeconds:H,sectRealm:init.realmIndex,sectBestStage:init.bestTowerWave,imprint:0,
    coreStage:sp.floor,rtsStep:RTS_STEP,arenaHz:ARENA_HZ,recruitBoardSize:RECRUIT_POOL_SIZE},
  sect:{foundingStones:init.spiritStones-founder.spiritStones,rank3Sample:{root:exemplar.root,trait:exemplar.trait,rank:exemplar.rank},
    faithCap:FAITH_CAP,oneTime,threshold,veinSlates,jobs,autoAssign:{original:'mine',after:auto.disciples[0].job,secondIsNoOp:true},
    freeRefreshesAfter8h:free,sectCapacity:{inner:innerDiscipleLimit(sect),max16:totalDiscipleLimit({...sect,sect:{...sect.sect,controlledVeins:keys}})},
    rank7DismissAtCap:{stones:dismiss.refundStones,faith:dismiss.refundFaith},traitPrices:[0,1,2,3,4,5].map(n=>traitRerollCost({traitRerolls:n})),
    liveClock:{...liveClock,samePayout:liveClock.frontGinseng===liveClock.offlineGinseng},firstCanReplayForMoney:false,rtsRuns,delegationRows},
  clones:{capacityR4toR6:[4,5,6].map(r=>cloneCapacity({...init,realmIndex:r})),cloneLedger,memoirCosts:costs,
    mixedAt1h:{combinedCapH:round(sideStoneCap(mixed)*H),netClone:m.spiritStonesBreakdown.clones,netSect:m.spiritStonesBreakdown.sect,faith:round(m.sect.faith),trips:m.clones.trips,memoirs:m.travelMemoirsGained,mailMemoirs:baseMemoir,sectXp:(realHour.nextState.daoMastery?.exp.sect_court??0)-(mixed.daoMastery?.exp.sect_court??0)},
    offerOnceRewardStones:answer.nextState.spiritStones!-arrived.spiritStones},recruit,meridian:sp}
console.log(JSON.stringify(out,null,2))
