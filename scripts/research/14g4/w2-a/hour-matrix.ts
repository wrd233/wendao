// Synthetic inputs only. Never opens save files or browser storage.
import assert from 'node:assert/strict'
import {createGrandInitialState} from '../../../../src/engine/saveEngine'
import {GRAND_DOMAINS, grandIdleStonesPerMin, grandIdleEssencePerMin} from '../../../../src/data/grandTower'
import {REALMS, realmForState, realmSpiritReference} from '../../../../src/data/realms'
import {calculateOfflineProgress, offlineEfficiencyCap, redeemLongevityChests} from '../../../../src/engine/offlineEngine'
import {claimIdleChestPatch, previewIdleChest} from '../../../../src/engine/idleChestEngine'
import {createStarterCaveGrid} from '../../../../src/engine/caveGrid'
import {computeDerivedStats} from '../../../../src/engine/modifierEngine'
import {cultivationRate,TIME_DEW_CAP} from '../../../../src/engine/progressionEngine'
import {readStarGuardians,starPoolUnlocked,towerGuardianMilestoneRewards,offlineGuardianYield,claimFirstStarCallGiftPatch} from '../../../../src/engine/starGuardians/engine'
import {isResourceSinkUnlocked} from '../../../../src/engine/resourceDisclosure'
import {SPIRIT_VEINS, FAITH_CAP} from '../../../../src/data/sect'
import {assignClone,cloneCapacity,memoirExchangeCost} from '../../../../src/engine/cloneEngine'
import {sectFoundingCost, foundSect, sectFaithRate,recruitRefreshCost} from '../../../../src/engine/sectEngine'
import {WORLD_BOSS_SPECS,WORLD_BOSS_MAX_BARS,WORLD_BOSS_RAID_DURATION_SEC} from '../../../../src/data/playerLoopContract'
import {readWorldBossState,getWorldBossAvailability,settleWorldBossBattlePatch,WORLD_BOSS_SHOP_ITEMS} from '../../../../src/engine/worldBossMetaEngine'
import {sinkLevelCost,leylineBonuses,swordVaultBonuses,starDustBonuses} from '../../../../src/engine/sinkEngine'
import {HERB_MAP} from '../../../../src/data/herbs'
import {herbSeedPrice,canPlantHerb} from '../../../../src/engine/farmEngine'
import {SINK_CURVES} from '../../../../src/data/balance'
import {prestigeBreakdown,canReincarnate,canReturnToMortalRealm,DESTINY_REROLL_COST} from '../../../../src/engine/prestigeEngine'
import {recordAbyssProgress,immortalTalentCost} from '../../../../src/engine/ascensionEngine'
import {IMMORTAL_TALENTS} from '../../../../src/data/ascension'
import {LAWS} from '../../../../src/data/laws'
import {starIdleStatus,advanceStarIdle} from '../../../../src/engine/talentEngine'
import {talentPointLimit} from '../../../../src/engine/constellationEngine'
import {treasureDrawUnitCost} from '../../../../src/engine/gachaEngine'
import {HEAVEN_EXCHANGE_COST} from '../../../../src/data/gacha'
import {getEffectiveCapsWithDao} from '../../../../src/engine/realmCapEngine'
import {seededRandom} from '../../../../src/utils/random'
import type {GameState} from '../../../../src/types/game'

const SEED=1404021, EPOCH=1767571200000, H=3600, N=8
const marks=[{id:'early',label:'前期 1–2 域',stage:65,domain:2},{id:'mid',label:'中期 3–5 域',stage:225,domain:5},
 {id:'late',label:'后期 6–10 域',stage:465,domain:10},{id:'end',label:'终局多世（上界锚点）',stage:651,domain:13}]
const round=(x:number)=>Number(x.toFixed(8))
function fixture(m:typeof marks[number]){
 const d=GRAND_DOMAINS[m.domain-1],r=d?.realmIndex??11
 // Deliberately no unsourced inventory/learned talents, no trial receipts; only a conditional reached frontier.
 const base=createGrandInitialState(EPOCH)
 const state:GameState={...base,realmIndex:r,domainSegment:d?.domainSegment??0,minorSubStage:2,realmSubStage:1,
  bestTowerWave:m.stage,towerPeakWave:m.stage,heartDemonFrontier:m.stage,lifeManualTowerWave:m.stage,
  unlockedSystems:[...REALMS[r].unlocksSystems],qi:0,spirit:0,spiritStones:0,
  relicEssence:0,immortalSeekTokens:0,reforgeStones:0,daoEssence:0,starDust:0,timeDew:0,
  daoTiers:{},starterGuardianPicked:false,ascensionCount:Number(!d),reincarnationCount:!d?2:0,
  ascensionMirrorCleared:!d,abyssBestWave:!d?m.stage:0,
  caveGrid:r>=2?createStarterCaveGrid(5,EPOCH):base.caveGrid,alchemy:{...base.alchemy,autoCraft:false,batch:null},
  imprintedSweepWave:0}
 const gift=claimFirstStarCallGiftPatch(state)
 assert.ok(gift);Object.assign(state,gift) // keep gift in opening balance; the rate is post-minus-pre, never counts it
 return state
}
const capState=(s:GameState)=>getEffectiveCapsWithDao(s)
const balance=(s:GameState):Record<string,number>=>{
 const a=readStarGuardians(s).materials
 return {qi:s.qi,spirit:s.spirit,spiritStones:s.spiritStones,relicEssence:s.relicEssence,
  tokens:s.immortalSeekTokens,crystals:s.worldBoss?.crystals??0,timeDew:s.timeDew,starDust:s.starDust,
  reforge:s.reforgeStones,daoFruits:s.daoFruits,daoEssence:s.daoEssence,immortalSource:s.immortalSource,
  talentPoints:s.talentPoints,deduction:s.deductionPoints,heavenShards:s.gacha.heavenShards,starCoreShards:s.starCoreShards,
  faith:s.sect.faith,memoirs:s.clones.memoirs,fragments:s.clones.fragments,
  grass:s.herbs.green_spirit_grass??0,ginseng:s.herbs.crimson_ginseng??0,snowbell:s.herbs.snowbell??0,
  orchid:s.herbs.jade_dew_orchid??0,lotus:s.herbs.ancient_star_lotus??0,
  guMortal:a.guMortal,guImmortal:a.guImmortal,guVenerable:a.guVenerable,aperture:a.apertureMat,
  sandCyan:a.sandCyan,sandViolet:a.sandViolet,starShards:a.starShards,factionTickets:a.factionTickets,starJade:a.starJade,
  apertureScrolls:a.apertureSelectScrolls,traces:Object.values(a.traces).reduce((x,y)=>x+y,0),
  longevity:Object.values(s.longevityChests).reduce<number>((x,y)=>x+(y??0),0),body:s.bodyTemperExp,
  bossTickets:s.worldBoss?.tickets??0}
}
const increment=(s:GameState,n:GameState)=>Object.fromEntries(Object.entries(balance(n)).map(([k,v])=>[k,round(v-balance(s)[k])]))
const merge=(s:GameState,p:Partial<GameState>|null)=>({...s,...p})
function run(s:GameState,n:number){
 const pre=calculateOfflineProgress(s,n*H,seededRandom(SEED),true)
 const earned=merge(s,pre.nextState)
 const bank=previewIdleChest(earned)
 const claimed=merge(earned,claimIdleChestPatch(earned))
 const redeemed=redeemLongevityChests(claimed,true,'balanced')
 return {state:claimed,delta:increment(s,earned),claimedDelta:increment(s,claimed),summary:{effectiveSec:pre.summary.effectiveSec,
   principal:pre.summary.spiritStonesBreakdown,body:pre.summary.bodyTemperGained,herbsHarvested:pre.summary.herbsHarvested,
   boxes:bank.boxes.length,dividend:bank.dividend,critBonus:bank.bonusStones,
   longevityReached:pre.summary.longevityChestsGained,
   longevityRedeem: redeemed?increment(claimed,merge(claimed,redeemed.nextState)):null}}
}
function raid(s:GameState){
 const available=WORLD_BOSS_SPECS.filter(b=>getWorldBossAvailability(s,b.id,EPOCH).raidUnlocked).at(-1)
 if(!available)return null
 const output=(bars:number,first:boolean)=>{
   const initial=readWorldBossState({...s,worldBoss:undefined},EPOCH)
   const attempt={...s,worldBoss:{...initial,tickets:2,crystals:0,...(!first?{records:{[available.id]:{
   bestBarsBroken:30,totalRaids:1,lifeSlain:false,everSlain:false,claimedBarMilestones:[1,3,5,8,12,18,25,30]}}}:{})}}
   const patch=settleWorldBossBattlePatch(attempt,
    {bossId:available.id,mode:'daily_raid',victory:bars>0,barsBroken:bars,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,
      starCoreBlasts:0,durationSec:WORLD_BOSS_RAID_DURATION_SEC,usedManual:true},EPOCH)
   assert.ok(patch?.worldBoss);assert.equal(patch!.worldBoss!.tickets,1)
   return increment(attempt,merge(attempt,patch))
 }
 const start=readWorldBossState({...s,worldBoss:undefined},EPOCH)
 const depleted={...s,worldBoss:{...start,tickets:0}}
 return {boss:available.id,bars1:output(1,false),bars12:output(12,false),bars30:output(WORLD_BOSS_MAX_BARS,false),first30:output(WORLD_BOSS_MAX_BARS,true),
  ticketsPerDay:readWorldBossState(depleted,EPOCH+24*3600_000).tickets,storedAfter72h:readWorldBossState(depleted,EPOCH+72*3600_000).tickets,
  failedZeroBars:output(0,false),inBattleSeconds:WORLD_BOSS_RAID_DURATION_SEC}
}
const snapshot=marks.map(m=>{
 const s=fixture(m),stats=computeDerivedStats(s),one=run(s,1),eight=run(s,N),long=run(s,32)
 // Conditional proven economic setup: actual sect T3 (already proven), four first-clear veins, all travel jobs.
 let side=structuredClone(s)
 const nslots=cloneCapacity(side)
 for(let i=0;i<nslots;i++)side.clones=assignClone(side,i,'travel')!
 if(s.realmIndex>=6){
   side={...side,daoTiers:{sect_court:3},spiritStones:sectFoundingCost(side)}
   const opened=foundSect(side,'归山')!;assert.ok(opened);side=merge(side,opened)
   const ids=SPIRIT_VEINS.slice(0,4).map(v=>v.id)
   side.sect={...side.sect,controlledVeins:ids}
   side.sectRts={...side.sectRts,firstClearedVeins:ids}
 }
 const extended=run(side,N)
 const prices={treasureDraw:treasureDrawUnitCost(s,'stones'),realmBreak:realmForState(s).breakthroughReq.spiritStones,
  spiritReference:realmSpiritReference(s.realmIndex,s),qiCap:realmForState(s).qiCap,
  seeds:Object.fromEntries(['green_spirit_grass','crimson_ginseng','snowbell','jade_dew_orchid','ancient_star_lotus'].map(id=>{const herb=HERB_MAP[id];return [id,{buy:herbSeedPrice(herb,s),sell:herb.sellValue,canPlant:canPlantHerb(herb,s)}]})),
  sink:Object.fromEntries((['leyline','swordVault','starDust']as const).map(id=>[id,{realm:SINK_CURVES[id].realm,first:sinkLevelCost(id,0),next16:sinkLevelCost(id,16),next32:sinkLevelCost(id,32)}]))}
 const upper=(canReincarnate(s)||canReturnToMortalRealm(s))?prestigeBreakdown(s).fruits:null
 const abyss=s.ascensionCount?recordAbyssProgress(s,s.bestTowerWave+50).immortalSource-s.immortalSource:null
 const pulse=towerGuardianMilestoneRewards(m.stage-5,m.stage)
 return {mark:m,realmIndex:s.realmIndex,realm:REALMS[s.realmIndex].name,priorLives:s.reincarnationCount,
  unlockedSystems:s.unlockedSystems,caps:capState(s),shadowStonesRate:grandIdleStonesPerMin(m.stage)*60,
  shadowEssenceRate:grandIdleEssencePerMin(s,m.stage)*60,qiMarginalH:cultivationRate(s,stats.qiPerSec)*H,spiritMarginalH:stats.spiritPerSec*H,
  actual: {one:one.claimedDelta,eight:eight.claimedDelta,unclaimed8:eight.delta,over32:long.claimedDelta,
    eightLedger:eight.summary,longLedger:long.summary},conditional:{delta8:extended.claimedDelta,summary8:extended.summary,slots:nslots,veins:side.sect.controlledVeins.length,
      recruitCost:s.realmIndex>=6?recruitRefreshCost(side):null,sectFaithH:sectFaithRate(side)*H,memoirFirstCost:memoirExchangeCost(side)},
  guardian:{one:offlineGuardianYield(s,H),eight:offlineGuardianYield(s,N*H),pulseFiveStages:pulse,
    standard:starPoolUnlocked(s,'standard'),faction:starPoolUnlocked(s,'faction'),venerable:starPoolUnlocked(s,'venerable')},
  raid:raid(s),stock:{starIdle:starIdleStatus(s),talentLimit:talentPointLimit(s),faithCap:FAITH_CAP,timeDewCap:TIME_DEW_CAP,offlineH:offlineEfficiencyCap(s)/H},
  matureStarDustSample8hRate:((advanceStarIdle({...s,starIdlePointsEarned:s.realmIndex*2},N*H).starDust??s.starDust)-s.starDust)/N,
  price:prices,gate:{reforge:isResourceSinkUnlocked(s,'reforgeStones'),tokens:isResourceSinkUnlocked(s,'immortalSeekTokens'),
    fruits:upper,specificLifeRewardNotH:prestigeBreakdown(s),essence:isResourceSinkUnlocked(s,'relicEssence'),dao:isResourceSinkUnlocked(s,'daoEssence'),abyssNext50:abyss}}
})

// Rate is a local acquisition coordinate, NOT a cash conversion or unconditional daily income.
type Health='healthy'|'watch'|'saturates'|'conditional'|'locked'|'isolated'
type Row={id:string,name:string,unit:string,source:string,sink:string,stockPolicy:string,value:string,kind?:'passive'|'side'|'raid'|'event'|'local'|'overflow',
  open:(x:typeof snapshot[number])=>boolean,conditionalValue?:(x:typeof snapshot[number])=>number|null,health?:Health}
const rr:Row[]=[
 {id:'spiritStones',name:'灵石',unit:'枚',source:'大塔随进度生产；五分钟红利待领；洞府另产；溢出改道',sink:'破境、灵脉、市场、建造；客卿3600灵石（有准入）',stockPolicy:'先保 1 次破境费；不预许多币重复花同一石',value:'next realmBreak / stone rate；抽宝石付是单向选择',open:()=>true},
 {id:'qi',name:'灵气',unit:'点',source:'自然吐纳/洞府/丹药；满后入炼体',sink:'小境、贯脉、运转、炼体',stockPolicy:'距当前小境阈值；接近上限看炼体而非无限囤气',value:'最早可用下一小时产率；到门槛后还需战/神识/石',open:()=>true,health:'saturates'},
 {id:'spirit',name:'神识',unit:'点',source:'神识恢复；持有至 2.5 参考后回复仅四分一',sink:'破境压炉/贯脉超载/演法',stockPolicy:'先留破境和本次压炉所需；初始零余额敏感',value:'演法扣满 100 点；价值不等于灵气',open:()=>true,health:'watch'},
 {id:'relicEssence',name:'器魄',unit:'点',source:'大塔缓产、造化鼎、分解、首通，世界讨伐另计',sink:'兵养/强化/剑匣旧槽与雅集',stockPolicy:'储下一次路线养成；保留实物物权；非装备通兑',value:'当前价/真实流量；高阶强化并非无限同率',open:x=>x.gate.essence},
 {id:'tokens',name:'请星令',unit:'张',source:'首礼、锁妖塔首奖、造化鼎与离线星材；魂晶商店限单向',sink:'宝物抽取与普通请星共用',stockPolicy:'偏好池 10 张为一个决策篮；两池不可各花十张同一库存',value:'宝物可用灵石另付 300 或宗门折扣；不等于任意请星令皆能购回',open:x=>x.gate.tokens,health:'watch'},
 {id:'crystals',name:'镇世魂晶',unit:'枚',kind:'raid',source:'讨伐碎管（券）/首杀/首破',sink:'轮回信物、请星令、星玉、护道人',stockPolicy:'先保轮回信物所需（当前门槛才可买）',value:'表取12管重复讨伐的 2 券/日；1管/满管敏感性同账',open:x=>!!x.raid,health:'watch'},
 {id:'bossTickets',name:'讨伐令',unit:'枚',kind:'event',source:'每12小时恢复1，基础封顶6',sink:'75秒讨伐/有历史可扫',stockPolicy:'封顶前 3 天处理即可，不要求日清',value:'时间配额，自身不能套石',open:x=>!!x.raid,conditionalValue:x=>x.raid?x.raid.ticketsPerDay/24:null,health:'saturates'},
 {id:'grass',name:'青灵草',unit:'株',source:'固定灵田、采集',sink:'常用丹方/卖出',stockPolicy:'2–4炉之量；无图纸/配自动炼丹不要无限补种',value:'买种成本≠现成草价格；卖价是单向回收',open:x=>x.unlockedSystems.includes('cave'),health:'watch'},
 {id:'ginseng',name:'赤血参',unit:'株',kind:'side',source:'外门药圃/分身游历等',sink:'丹方、合成洗练石',stockPolicy:'按丹方材料瓶颈留2–4炉；外门帧损失另修',value:'旅行与雪铃花共产品，不各收全部等待成本',open:x=>x.conditional.slots>0||x.realmIndex>=6,health:'conditional'},
 {id:'snowbell',name:'冰霜铃花',unit:'株',kind:'side',source:'分身游历与奇遇',sink:'丹方',stockPolicy:'2–4炉，非所有流派必需',value:'和赤血参共享游历时钟',open:x=>x.conditional.slots>0,health:'conditional'},
 {id:'orchid',name:'凝露玉兰',unit:'株',source:'青灵草变异；奇遇/长生匣',sink:'高阶丹方/奇珍',stockPolicy:'按真方留材；不把稀有单种当通货',value:'固定种单次收获不是稀有掉落均值',open:x=>x.unlockedSystems.includes('cave'),health:'conditional'},
 {id:'lotus',name:'上古星莲',unit:'株',kind:'event',source:'游记兑换/拍卖/法则',sink:'高阶炼丹/锻造',stockPolicy:'以当前配方为上限，稀有培养不自动转卖',value:'4游记初换2株→后期60本换2，不是固定比价',open:x=>x.conditional.slots>0,health:'conditional'},
 {id:'reforge',name:'洗练石',unit:'枚',source:'造化鼎、合成、资源回收',sink:'器物词条重铸',stockPolicy:'保可接受一组试值的材料；多余改可选收藏',value:'W1-F 独立概率实证；本表不把一个重铸等于确定毕业',open:x=>x.gate.reforge,health:'watch'},
 {id:'timeDew',name:'岁月凝露',unit:'滴',source:'吐纳盈余转化/超时长生匣/部分里程碑与法则',sink:'时间加速',stockPolicy:'下一段确有意义的加速容量；不能兑换现实离线时长',value:'有效静修溢出取得；自然库存上限120（长生匣提领另计）',open:()=>true,health:'watch'},
 {id:'starDust',name:'星尘',unit:'点',source:'静观天赋点产满后的余时',sink:'星尘层养成',stockPolicy:'到下一档可买星尘层即停，永久槽边际递减',value:'未满天赋池时尘产率为零，不能倒推出停滞',open:x=>x.unlockedSystems.includes('talents'),health:'saturates'},
 {id:'faith',name:'宗门香火',unit:'点',kind:'side',source:'持有灵脉/护山弟子',sink:'宗门门槛、洗性情/灌顶；后期溢转道韵',stockPolicy:'36,000封顶，保下一门槛 500/3000/12000/28000，门槛不消费',value:'占脉条件性产率，承证后无需每天重打',open:x=>x.realmIndex>=6,health:'saturates'},
 {id:'daoFruits',name:'道果',unit:'枚',kind:'event',source:'符合资格的兵解、图鉴等一次性',sink:'跨世设施与先天命格；天赋传承',stockPolicy:'先留想选的下一世功能；不把全部兑换成早期推演',value:'结算以一世为单位；没有已通证明不得年化',open:x=>x.realmIndex>=5,health:'conditional'},
 {id:'daoEssence',name:'道韵',unit:'点',kind:'passive',source:'法则、洞天、香火后期转化、上界 divination',sink:'法则逐项学习',stockPolicy:'保未学目标的成本；学全后不该另叠无限攻乘区',value:'单向解锁、世界状态决定稀缺性',open:x=>x.gate.dao,health:'saturates'},
 {id:'immortalSource',name:'仙源',unit:'点',kind:'event',source:'飞升结算、渊增量、上界讨伐',sink:'仙源天赋',stockPolicy:'留关键永久天赋，跨世保留；无连续刷渊假设',value:'只给新进50层证据或条件上界券；非循环刷收益',open:x=>x.realmIndex>=11,health:'conditional'},
 {id:'talentPoints',name:'天赋点',unit:'点',source:'层奖/前若干静观周期',sink:'点星与星宿',stockPolicy:'当世有效上限；满后星尘，不挤压无穷增长',value:'日率在未满静观额度才成立',open:x=>x.unlockedSystems.includes('talents'),health:'saturates'},
 {id:'deduction',name:'推演点',unit:'点',kind:'event',source:'主动 100 神识/点（天赋另增）',sink:'推演属性/天赋互换',stockPolicy:'下一项真实要研究的幅度，别为刷经验清空神识',value:'100 / 神识净有效产率（成本替代，不是同时产出）',open:x=>x.realmIndex>=1,health:'watch'},
 {id:'heavenShards',name:'天机碎片（旧宝池）',unit:'片',kind:'event',source:'宝物已满5星后的重复出货（保底本身不发）',sink:'固定12片指定兑换',stockPolicy:'保12片为整单；满图鉴时成本转有效成长或退出',value:'与护道人天机碎玉不同，不能混兑',open:x=>x.unlockedSystems.includes('market'),health:'saturates'},
 {id:'starCoreShards',name:'星核碎片',unit:'片',kind:'event',source:'特殊塔层/里程碑',sink:'星核合成',stockPolicy:'保一个当前装配核；非每日随机掉落率',value:'有限证明，不同于印记/星砂',open:x=>x.realmIndex>=5,health:'conditional'},
 {id:'memoirs',name:'游记',unit:'本',kind:'side',source:'普通远游溢出、侧产超额',sink:'免费招募刷新或星莲',stockPolicy:'自4到60+递增报价；处理边际异常，不日清来信',value:'与草、石联产；兑换价非可逆市场',open:x=>x.conditional.slots>0,health:'watch'},
 {id:'fragments',name:'古宝碎片',unit:'枚',kind:'event',source:'真实拓印分身塔岗、合成边料',sink:'12碎片铸游印；多种其他合成',stockPolicy:'按下一件合成物保留 4–12，不必重复铸成同物',value:'600大塔默认拓印0故本样本无产；不能套旧塔时率',open:x=>x.conditional.slots>0,health:'watch'},
 {id:'guMortal',name:'凡阶仙蛊精粹',unit:'份',source:'造化礼、离线、讨伐；魂晶8→60',sink:'护道人命蛊',stockPolicy:'现阶段命蛊可升档数；达上限显式暂停投料',value:'独享资源，换养成不等于共鸣免付',open:x=>x.caps.guardianGuCap>0,health:'watch'},
 {id:'guImmortal',name:'仙阶仙蛊精粹',unit:'份',source:'离线、进阶讨伐条件',sink:'高级命蛊',stockPolicy:'下段命蛊需要时分配；低境可能获得但暂不能消耗',value:'不可与凡阶精粹按数量互换',open:x=>x.caps.guardianGuCap>=20,health:'watch'},
 {id:'guVenerable',name:'尊阶仙蛊精粹',unit:'份',source:'高层首奖、离线、后续讨伐',sink:'命蛊最高段',stockPolicy:'未开上限就暂存，终局才计算消费',value:'禁止拿早期库存判已毕业',open:x=>x.caps.guardianGuCap>=30,health:'watch'},
 {id:'aperture',name:'仙窍灵材',unit:'份',source:'离线、讨伐、魂晶12→30',sink:'仙窍组合',stockPolicy:'留目标9窍及试错预算，不主张重复抽到满',value:'30次自选、10份造窍，W1-A 核',open:x=>x.caps.guardianApertureCap>0,health:'watch'},
 {id:'sandCyan',name:'青星砂',unit:'份',source:'离线、讨伐、首奖',sink:'低阶铭刻',stockPolicy:'真实可升铭刻档后按目标储备',value:'铭刻1–30用青砂，31–60用紫砂；不可通兑',open:x=>x.caps.guardianEngraveCap>0,health:'watch'},
 {id:'sandViolet',name:'紫星砂',unit:'份',kind:'event',source:'高层首奖/铭刻深养成',sink:'高级铭刻',stockPolicy:'留待可支付高级档；不能强升早期',value:'本参考时钟未入账；事件限',open:x=>x.caps.guardianEngraveCap>0,health:'watch'},
 {id:'starShards',name:'天机碎玉（护道人）',unit:'枚',kind:'event',source:'满转溢出等',sink:'定向兑换',stockPolicy:'足额60/90方向换；客卿另付灵石，不消耗此余额',value:'满转溢出一体30，W1-A实证，非固定小时工资',open:x=>x.guardian.standard,health:'watch'},
 {id:'factionTickets',name:'阵营星帖',unit:'张',kind:'event',source:'每段里程碑/配置活动',sink:'阵营池',stockPolicy:'目标角色10抽预算',value:'过层脉冲，不可挂机续领',open:x=>x.guardian.faction,health:'conditional'},
 {id:'starJade',name:'尊者星陨玉',unit:'枚',kind:'event',source:'首层脉冲/部分讨伐、魂晶12→3',sink:'尊者占星',stockPolicy:'目标保底前分批；不要假定和普通令通兑',value:'转出魂晶的机会成本是其它商店物品',open:x=>x.guardian.venerable,health:'conditional'},
 {id:'apertureScrolls',name:'仙窍自选秘卷',unit:'卷',kind:'event',source:'每30次制窍保底',sink:'定向选窍',stockPolicy:'留到缺的槽位；不新造软货币',value:'保底是条件计数，不是固定现金兑换',open:x=>x.caps.guardianApertureCap>0,health:'conditional'},
 {id:'traces',name:'阵营道痕（合计展示）',unit:'份',kind:'event',source:'抽卡材料盘产生，各阵营独立',sink:'本阵营升转',stockPolicy:'逐阵营单独看缺口，不可跨阵营净额抵扣',value:'合计只作库存预警，不可兑换；W1-A 概率另表',open:x=>x.guardian.standard,health:'watch'},
 {id:'longevity',name:'长生匣',unit:'匣',kind:'overflow',source:'超过离线有效期的每4小时发1匣',sink:'选择偏草/器魄/道韵或均衡领',stockPolicy:'回归补偿非主线挂机，不激励故意不回',value:'32h检测以24h有效为前提；三种替代奖励互斥',open:()=>true,health:'conditional'},
 {id:'body',name:'炼体经验',unit:'点',source:'溢出气力按境界转化',sink:'根骨的非交易累计',stockPolicy:'不是可花币，不无限式归并灵气',value:'仅列气血来源，不把反应按键当生产',open:()=>true,health:'isolated'},
 {id:'ghostCurrency',name:'夜渡 / 雅集',unit:'无独立钱包',kind:'local',source:'真实使用石、草、器魄；关系/余烬独立，余烬三片合火',sink:'单次货单、故事准入',stockPolicy:'保单次成交支付；不造“鬼市币”',value:'不新造跨市场汇率；W1-D查真实支付',open:x=>x.unlockedSystems.includes('market'),health:'isolated'},
 {id:'pokerCurrency',name:'牌局局内钱',unit:'局内单位',kind:'local',source:'局内得分、利息、卖出',sink:'本局购买/刷新/升牌；回主线只首次里程碑',stockPolicy:'一局内有效；不可提主线现金',value:'结算一次性资源与 XP，不可按筹码兑现',open:x=>x.unlockedSystems.includes('market'),health:'isolated'}
]
const rows=rr.map(row=>{
 const {open,conditionalValue,kind,health,...r}=row
 return {...r,cells:snapshot.map(x=>{
   const given=x.actual.eight[row.id],sided=x.conditional.delta8[row.id],o=open(x)
   let rate:number|null=null,rateBasis='event_only/no_reference',stock8h:number|null=null
   if(kind==='raid'&&x.raid){
      rate=x.raid.bars12.crystals*x.raid.ticketsPerDay/24;rateBasis='conditional_repeat_12bars_2tickets_daily'
   }else if(conditionalValue&&o){rate=conditionalValue(x);rateBasis='conditional_clock'}
   else if(kind==='side'&&o){rate=round(sided/N);rateBasis='conditional_owned_veins_all_travel';stock8h=sided}
   else if(kind==='overflow'){rateBasis='32h_return_overflow_not_regular';stock8h=x.actual.longLedger.longevityReached}
   else if(!kind||kind==='passive'){
     if(o){rate=round(given/N);rateBasis='8h_rest_claim_dividend';stock8h=given}
   }
   const availability=o?'open':(given>0?'sink_locked_but_accruing':'locked')
   if(!o&&given>0)stock8h=given
   const risk:Health=!o?(given>0?'watch':'locked'):health??(rate&&rate>0?'healthy':'conditional')
   const healthReason=!o?(given>0?'已获库存但当前消费门关闭':'未过此基准档位消耗门'):kind==='event'||kind==='local'?r.value:
     health==='saturates'?r.stockPolicy:kind==='side'?r.value:rate===0?'参考八码无入账；不是免费，也不是全游戏零流量':r.stockPolicy
   const bill=row.id==='spiritStones'?{id:'oneBreakthrough',cost:x.price.realmBreak}:
    row.id==='relicEssence'?{id:'swordVaultFirst',cost:x.price.sink.swordVault.first,consumerOpen:x.realmIndex>=x.price.sink.swordVault.realm}:
    row.id==='tokens'?{id:'tenCallReserve',cost:10}:
    row.id==='crystals'?{id:'tenStandardCallsViaShop',cost:10}:
    row.id==='grass'?{id:'fourBasicBrews2each',cost:8}:
    row.id==='starDust'?{id:'firstDustSink',cost:x.price.sink.starDust.first}:
    row.id==='faith'?{id:'oneRecruitBoard',cost:x.conditional.recruitCost?.faith??45}:
    row.id==='memoirs'?{id:'firstExchangeTwoLotus',cost:x.conditional.memoirFirstCost}:null
   return {stage:x.mark.id,availability,rate,rateBasis,hoursPerUnit:rate&&rate>0?Number((1/rate).toPrecision(8)):null,
     bill:bill&&bill.cost>0?{...bill,hours:rate&&rate>0&&(!Object.hasOwn(bill,'consumerOpen')||bill.consumerOpen)?Number((bill.cost/rate).toPrecision(8)):null}:null,stock8h,
     netBase1h:given===undefined?null:x.actual.one[row.id],netBase8h:given??null,netConditional8h:sided??null,health:risk,healthReason}
 })}
})
assert.ok(rows.length>25&&rows.every(r=>r.cells.length===4))
console.log(JSON.stringify({schema:'14g4.w2-a.hour-matrix.v1',baseline:'14891402409462bacffde61cc5507634e59dd128',seed:SEED,
 scopes:{netBase8h:'one fixed seed/zero tracked starting resources except first gift/base starter inventory/tower frozen/one starter plot/auto brew off/return with fixed principal plus all sealed cash dividends (unopened fortune boxes excluded)',
  netConditional8h:'same + reachable travel slots; realm6+ assumes previously proved T3 and four veins',hoursPerUnit:'reciprocal conditional acquisition rate; never an exchange or global value',
  bill:'one specified nonmandatory use, hours only when measured acquisition rate is positive; NULL means undefined not free',stock8h:'observed acquisition before spend, not measured real user inventory; overflow rows refer to 32h return; stockPolicy fields are candidate stock-control heuristics',clock:'wall clock/effective 8h except 32h over-cap; event minutes quoted separate'},
 stages:snapshot.map(x=>({...x.mark,realm:x.realm,realmIndex:x.realmIndex,priorLives:x.priorLives,mainStoneH:x.shadowStonesRate})),
 rows,benchmarks:snapshot,
 exchanges:{worldShop:WORLD_BOSS_SHOP_ITEMS.filter(x=>!x.guardian),sinks:[0,4,15,31,60].map(n=>({level:n,costs:Object.fromEntries((['leyline','swordVault','starDust']as const).map(id=>[id,sinkLevelCost(id,n)])),
  leyline:leylineBonuses(n),vault:swordVaultBonuses(n),dust:starDustBonuses(n)})),
  heavenShards:HEAVEN_EXCHANGE_COST,destinyReroll:DESTINY_REROLL_COST,lawCosts:LAWS.map(x=>({id:x.id,cost:x.cost})),
  immortalTalentExamples:IMMORTAL_TALENTS.slice(0,3).map(x=>({id:x.id,cost:immortalTalentCost(x,0)}))}},null,2))
