// 14G4 W1-B: 受控日历实验。行为/时间不是线上统计；效率、阈值、自然/考官合流由生产代码裁决。
import { DAO_IDS, type DaoTargetTier } from '../../../../src/data/daoLadder';
import { DAO_MASTERY_EXP_THRESHOLDS as T, WORLD_BOSS_DAILY_TICKETS, WORLD_BOSS_RAID_DURATION_SEC, WORLD_BOSS_SPECS } from '../../../../src/data/playerLoopContract';
import { grandDomainIndex } from '../../../../src/data/grandTower';
import { STAGES_PER_DOMAIN } from '../../../../src/data/grandTowerContract';
import { ALL_MERIDIANS } from '../../../../src/data/meridians';
import { CLONE_JOBS } from '../../../../src/data/clones';
import { PILL_MAP } from '../../../../src/data/pills';
import { OFFLINE_BASE_HOURS } from '../../../../src/data/balance';
import { DAO_PRACTICE_XP_EVENTS as XP, daoExpToTier, daoNaturalTierCapForRealm, effectiveDaoTier, grantDaoPracticeExpPatch } from '../../../../src/engine/daoMasteryEngine';
import { daoTierStatus, advanceDaoTier } from '../../../../src/engine/daoLadderEngine';
import { closedDaoTrial, settleClosedDaoTrial } from '../../../../src/engine/daoExamEngine';
import { effectiveWeaponEnhanceCap } from '../../../../src/engine/natalCraft/growth/training';
import { getEffectiveCapsWithDao } from '../../../../src/engine/realmCapEngine';
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { proofFixture } from './proof-fixture';
import type { GameState, SingularityId as Dao } from '../../../../src/types/game';

export { DAO_IDS, T, XP };
// 共同外生境界日历：控制变量，非游戏测出的破境日期，不把 A/C 线的主线速度偷算进横向价值。
export const REALM_START = [1,2,3,5,8,12,17,22,32,45,60,90];
export const PROFILES = [
  {id:'low',name:'低频',minutes:5,proofShare:.15},
  {id:'regular',name:'常规',minutes:15,proofShare:.15},
  {id:'active',name:'活跃',minutes:45,proofShare:.15},
  {id:'focus',name:'单道专精',minutes:15,proofShare:.32},
] as const;
export type Profile = (typeof PROFILES)[number];
const weights:Record<Dao,number> = {gear_soul:.24,talent_sovereign:.12,cave_world:.08,alchemy_sage:.18,meridian_innate:.12,market_tycoon:.16,sect_court:.10};
// 累计主动实证分钟：自证路线的定价假设，非生产数据/实测真人时长。可用 proofCostScale 放宽或收紧。
export const PROOF_MIN: Record<Dao,readonly number[]> = {
 gear_soul:[5,18,35,70,130,220,360],talent_sovereign:[3,18,40,80,160,260,400],cave_world:[4,18,42,76,140,210,310],
 alchemy_sage:[3,15,38,68,90,140,200],meridian_innate:[3,14,30,95,115,155,230],market_tycoon:[12,36,80,165,245,370,520],
 sect_court:[8,35,70,125,210,330,470],
};
export type EvidenceEvent = Readonly<{dao:Dao; kind:string; count:number; passive:boolean; readonly evidenceIds?: readonly string[]}>;
type Event = EvidenceEvent;
export type EventContext = Readonly<{day:number;realm:number;passive:boolean}>;
type Vector = Record<Dao,number>;
function map<T>(f:(id:Dao)=>T):Record<Dao,T> {return Object.fromEntries(DAO_IDS.map(id=>[id,f(id)])) as Record<Dao,T>;}
export type Experiment = {
  // 候选模型可调换事件权重或阈值。基线不传，走生产 grant 与 effectiveDaoTier。
  xp?: (id:Dao, kind:string, count:number, baseUnit:number,context:EventContext)=>number;
  beforePrice?: (day:number,realm:number,events:readonly EvidenceEvent[])=>void;
  thresholds?: readonly number[];
  proofCostScale?:number;
  realmStart?:readonly number[];
  effectiveHours?:number;
};
const maxDays=3650;
export const budgetParameters = {
 realmStart:REALM_START,weights,proofMinutes:PROOF_MIN,maxDays,mainAndNavigationShare:.20,
 effectiveHours:Math.min(24,OFFLINE_BASE_HOURS), dailyVisits:1, focusedWeight:.70,
 minutes:'择一专精观察七个互斥存档。日历相同，不把七次集中投入加在同一人身上。',
 serviceSeconds:{towerClear:45,raid:WORLD_BOSS_RAID_DURATION_SEC,forge:30,call:15,brew:40,temperOrNode:25,marketPurchase:35,marketFullRun:600,letter:25,firstDefenseChapter:750},
 supplyLimits:'固定可支付行动，无跨日借料：抽最多2令/日+首礼10；买最多4件/日；每日16草、每炉按真实基本丹方；打熔炼熟路重试无额外购入；满武器只升一把；溢灵最多4次有真增量/日；有前后新增战绩才计塔防。详细见 README。'
};
export type RunRow = {
 profile:string; dao:Dao; raw:(number|null)[];natural:(number|null)[];combined:(number|null)[];
 sources:(string|null)[];examOnly:(number|null)[];day30Xp:number; lastDay:number; earned:Record<string,number>;
};
export function simulatePath(profile:Profile,focus:Dao|undefined=undefined, opts:Experiment={}):RunRow[] {
 if ((profile.id==='focus') !== !!focus) throw Error('专精须指定一条大道；普通画像不得拿七份全日分钟');
 const realmDays=opts.realmStart??REALM_START, th=opts.thresholds??T;
 const base = createGrandInitialState(14040002);
 const shares=map(id=>!focus?weights[id]:id===focus?.70:.30*weights[id]/(1-weights[focus]));
 const result = map<RunRow>(id=>({profile:profile.id,dao:id,raw:Array(7).fill(null),natural:Array(7).fill(null),combined:Array(7).fill(null),
   sources:Array(7).fill(null),examOnly:Array(7).fill(null),day30Xp:0,lastDay:0,earned:{}}));
 let s={...base,daoMastery:{exp:{},naturalTier:{}}} as GameState;
 const spentProof=map(()=>0), banks:Record<string,number>={}, counts:Record<string,number>={};
 const proofCache=new Map<string,GameState>();
 let blades=0, tokens=0, nodes=0, raised=0,prevRealm=-1;
 const certificate=map(()=>0), examOnly=map(()=>0);
 const observed=focus?[focus]:DAO_IDS;
 const seedDay=(days:(number|null)[],effective:number,day:number)=>{for(let k=0;k<effective;k++)if(days[k]===null)days[k]=day;};
 function collect(key:string,seconds:number,cost:number,max=1e9) {
   // 余秒代表可跨日推进的操作；到限额的完整行动作废，不把它们积成明天的免费行动。
   const funded=(banks[key]??0)+seconds,n=Math.floor((funded+1e-8)/cost);banks[key]=funded-n*cost;
   return Math.max(0,Math.min(max,n));
 }
 function certificateResult(id:Dao,current:number,target:DaoTargetTier,r:number,day:number) {
   if(spentProof[id]+1e-9 < PROOF_MIN[id][target-1]*(opts.proofCostScale??1)) return false;
   // 全条件清单是显式输入，不把缺失的物件、棋局或境界当作凭时间自动产生。
   // 除了生产的硬门，星 T6 的「亲证真法」从合体才可成立。
   if(id==='talent_sovereign'&&target===6&&r<9) return false;
   const k=id+':'+r+':'+Boolean(focus);
   if(!proofCache.has(k))proofCache.set(k,proofFixture(id,r,!!focus&&id===focus));
   const fixture=proofCache.get(k)!;
   let a:GameState={...fixture,daoTiers:{[id]:current},everDaoTiers:{},daoMastery:{exp:{},naturalTier:{}}};
   const status=daoTierStatus(a,id);
   if(status.canExam) {
     const req={kind:'exam',dao:id} as const, ticket=closedDaoTrial(a,req);
     if(!ticket||ticket.tier!==target||settleClosedDaoTrial(a,req,ticket,'defeat')!==null||advanceDaoTier(a,id)!==null) throw Error('考场边界失真');
     const receipt=settleClosedDaoTrial(a,req,ticket,'victory'); // 明示条件：已交齐实证、一次实战取胜；非战斗模拟。
     if(!receipt)throw Error('合法胜场未获凭证');
     a={...a,...receipt};
   }
   const next=advanceDaoTier(a,id);
   return next?.daoTiers?.[id]===target;
 }
 for(let day=1;day<=maxDays;day++) {
   const r=Math.max(0,realmDays.filter(x=>x<=day).length-1);s.realmIndex=r;
   // 共用境界日历条件下至少已过往各域末关；不凭模拟跳关多奖 XP。R1按当世第10关揭示。
   s.bestTowerWave=Math.max(s.bestTowerWave,grandDomainIndex(s)*STAGES_PER_DOMAIN,r>=1?10:0);
   const events:Event[]=[];
   const add=(dao:Dao,kind:string,n:number,passive=false,evidenceIds?:readonly string[])=>{if(n>0)events.push({dao,kind,count:n,passive,...(evidenceIds&&{evidenceIds})});};
   // 当天固定预算：20% 实修/导航，15%（专精32%）取证及挑战，余下分给成功结算事件。
   // 无权使用的份额不转借；派生的双道回报来自同一动作，不重复计时、计票。
   const seconds=profile.minutes*60*(.80-profile.proofShare);
   const beginRealm:Record<Dao,number>={gear_soul:0,talent_sovereign:1,cave_world:2,alchemy_sage:4,meridian_innate:0,market_tycoon:3,sect_court:5};
   for(const id of DAO_IDS)if(r>=beginRealm[id])spentProof[id]+=profile.minutes*profile.proofShare*shares[id];
   if(day>1&&prevRealm>=2) add('cave_world','practiceHour',Math.min(24,opts.effectiveHours??OFFLINE_BASE_HOURS),true);
   if(day>1&&prevRealm>=5) {
     const hours=Math.min(24,opts.effectiveHours??OFFLINE_BASE_HOURS);
     const trips=collect('travel',hours*3600,CLONE_JOBS.travel.seconds);
     add('sect_court','dispatch',trips,true);
   }
   const sw=seconds*shares.gear_soul,st=seconds*shares.talent_sovereign;
   const raids=s.bestTowerWave>=WORLD_BOSS_SPECS[0].raidUnlockStage?collect('raid',sw*.30,WORLD_BOSS_RAID_DURATION_SEC,WORLD_BOSS_DAILY_TICKETS):0;
   const clears=collect('stage',sw*.58,45);
   add('gear_soul','stage',clears);add('gear_soul','raid',raids);
   if((counts.draws??0)>0)add('talent_sovereign','lead',clears);
   add('talent_sovereign','raid',raids);
   const forge=r>=1?collect('enhance',sw*.12,30):0;
   const cap=getEffectiveCapsWithDao(s);
   const bought=Math.min(forge,Math.max(0,effectiveWeaponEnhanceCap(s,raised+1)-blades));blades+=bought;
   add('gear_soul','enhance',bought);
   // 一件主兵，各星级一次，境界允许且每攒足日程才执行；不伪造无限升星。
   const newStars=Math.max(0,cap.weaponStarCap-1-raised);
   if(newStars>0&&forge>0&&blades>=20*(raised+1)){add('gear_soul','star',1);raised++;}
   if(r>=1) {
     tokens+=2+Number(prevRealm<1)*10;const draws=collect('call',st,15,tokens);add('talent_sovereign','call',draws);tokens-=draws;counts.draws=(counts.draws??0)+draws;
   }
   if(r>=2) {const n=collect('td',seconds*shares.cave_world,750);const before=counts.td??0,after=Math.min(5,before+n);counts.td=after;add('cave_world','defense',2*(after-before),false,Array.from({length:after-before},(_,i)=>['chapter'+(before+i+1),'boss'+(before+i+1)]).flat());}
   if(r>=4) {
     const brews=collect('brew',seconds*shares.alchemy_sage,40,Math.floor(16/PILL_MAP.qi_gathering_pill.ingredients.green_spirit_grass));
     const before=counts.brew??0; counts.brew=before+brews;
     add('alchemy_sage','brew',brews);add('alchemy_sage','suppress',Math.floor(counts.brew/4)-Math.floor(before/4));
   }
   const activities=collect('body',seconds*shares.meridian_innate,25);
   const eligibleNodes=ALL_MERIDIANS.filter(node=>(node.realm??0)<=r).length;
   const newNodes=Math.min(activities,Math.max(0,eligibleNodes-nodes));const nodeIds=ALL_MERIDIANS.filter(node=>(node.realm??0)<=r).slice().sort((a,b)=>(a.realm??0)-(b.realm??0)).slice(nodes,nodes+newNodes).map(node=>node.id);nodes+=newNodes;add('meridian_innate','node',newNodes,false,nodeIds);
   if(r>=2){add('meridian_innate','temper',Math.min(activities-newNodes,4));}
   if(r>=2&&r!==prevRealm)add('meridian_innate','tribulation',1,false,['realm'+r]);
   if(r>=3) {
     const shopTime=seconds*shares.market_tycoon;
     const buys=collect('buy',shopTime*.33,35,4), before=counts.buy??0;counts.buy=before+buys;
     const locked=Math.floor(counts.buy/3)-Math.floor(before/3);
     add('market_tycoon','lockPurchase',locked);add('market_tycoon','buy',buys-locked);
     // 不把「下注一手」冒充整局胜。每两场完整结算赢一场；不假设随机胜率/免费筹码兑换。
     const games=collect('poker',shopTime*.67,600), old=counts.poker??0;counts.poker=old+games;
     add('market_tycoon','appraisal',Math.floor(counts.poker/2)-Math.floor(old/2));
   }
   if(r>=5){
     // 游历信真实额外计分；受 MAX_JOURNEY_NOTICES/积压限制，这里只读至多3封。
     const replies=collect('letters',seconds*shares.sect_court,25,Math.min(3,events.find(e=>e.dao==='sect_court'&&e.kind==='dispatch')?.count??0));
     add('sect_court','dispatch',replies);
   }
   opts.beforePrice?.(day,r,events);
   const packet=map(()=>0);
   for(const e of events){
     const unit=(XP[e.dao] as Record<string,number>)[e.kind];
     const earned=opts.xp?opts.xp(e.dao,e.kind,e.count,unit,{day,realm:r,passive:e.passive}):unit*e.count;
     if(!Number.isFinite(earned)||earned<0)throw Error('非法经验');
     packet[e.dao]+=earned; const d=result[e.dao].earned;d[e.kind]=(d[e.kind]??0)+e.count;
   }
   for(const id of DAO_IDS) if(packet[id]>0) Object.assign(s,grantDaoPracticeExpPatch(s,id,packet[id]));
   for(const id of observed){
     const row=result[id],exp=s.daoMastery!.exp[id]??0;
     const raw=opts.thresholds?Math.max(0,th.filter(n=>n<=exp).length-1):daoExpToTier(exp);
     const natural=opts.thresholds?Math.min(raw,daoNaturalTierCapForRealm(r)):effectiveDaoTier(s,id);
     if(day===30)row.day30Xp=exp;
     seedDay(row.raw,raw,day);seedDay(row.natural,natural,day);
     // 单日最多办理一阶证；实证累计时间与境界都不能用 XP 代替。
     const attained=Math.max(natural,certificate[id]);
     if(attained<7&&certificateResult(id,attained,attained+1 as DaoTargetTier,r,day))certificate[id]=attained+1;
     const only=examOnly[id];
     if(only<7&&certificateResult(id,only,only+1 as DaoTargetTier,r,day))examOnly[id]=only+1;
     seedDay(row.examOnly,examOnly[id],day);
     const merged=Math.max(natural,certificate[id]);
     for(let j=0;j<merged;j++)if(row.combined[j]===null){row.combined[j]=day;row.sources[j]=j<natural?'自然':'实证';}
     row.lastDay=day;
   }
   prevRealm=r;
   if(day>=30&&observed.every(id=>result[id].raw[6]&&result[id].natural[6]&&result[id].examOnly[6]))break;
 }
 return observed.map(id=>result[id]);
}
