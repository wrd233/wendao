// 研究候选，不是正式存档/数值。三个方案用同一份真实事件流；原物、首次纪念与货币均不经过此账本。
import {DAO_PRACTICE_XP_EVENTS as current} from '../../../../src/engine/daoMasteryEngine';
import {DAO_MASTERY_EXP_THRESHOLDS as original,WORLD_BOSS_RAID_DURATION_SEC} from '../../../../src/data/playerLoopContract';
import {ALL_MERIDIANS} from '../../../../src/data/meridians';
import type {SingularityId as Dao} from '../../../../src/types/game';
import type {EventContext,EvidenceEvent} from '../w1-b/model';

export const thresholds=[0,120,400,1200,3000,7500,18000,40000] as const;
export const activePay={
 gear_soul:{stage:48,enhance:36,star:180,swordTrial:0,raid:160},
 talent_sovereign:{starter:0,call:12,promote:180,gu:60,aperture:150,engrave:0,lead:56,raid:160},
 cave_world:{formation:180,practiceHour:0,defense:620},
 alchemy_sage:{brew:50,suppress:140,consume:0,discover:300,battlePill:65},
 meridian_innate:{node:190,cycle:0,temper:80,tribulation:450},
 market_tycoon:{buy:72,sell:0,lockPurchase:72,appraisal:1500},
 sect_court:{disciple:120,dispatch:48,vein:280},
} as const satisfies {[D in Dao]:Record<keyof typeof current[D],number>};
// 单次「有效操作折分」不是在线时长，跨道同一笔塔/首领只在剑侧认一次。
// 来源像抽卡、购物、洗铭不能靠砸余额额外生时；数值为方案常数。
export const activeSeconds:Partial<Record<Dao,Record<string,number>>>={
 gear_soul:{stage:45,raid:WORLD_BOSS_RAID_DURATION_SEC},talent_sovereign:{},
 alchemy_sage:{brew:40},meridian_innate:{temper:25},
 market_tycoon:{appraisal:600},sect_court:{dispatch:25,vein:60}
};
export const config={
 thresholds,original,activePay,activeSeconds,xpPerActiveMinute:36,activeEarnMaxPerDay:1260,bankPerDay:480,bankMaximum:3360,openingBank:1440,
 passiveFirst:3200,passiveTail:0.20,perEffectiveHour:15,perTravelTrip:3,maxEligibleTrips24h:120,
 stageAnchors:[65,225,465,651],lastStage:'D13 R11，2次既往轮回、1次上界',
} as const;
export type Demand=Map<number,Map<string,number>>;
const eventKey=(id:Dao,kind:string)=>id+':'+kind;
// 一次性按已发生的同段事实分配。各道先拿相同绝对额度，吃不满的份额流向仍在练的道。
// 不看 JS 遍历先后；同一道内各事件按占比、余数高者优先，余数同分由稳定键裁决。
export function fairDay(events:Map<string,number>,bank:number){
  const totals=new Map<string,number>();
  for(const [key,n] of events){const dao=key.split(':')[0];totals.set(dao,(totals.get(dao)??0)+n);}
  const spent=Math.min([...totals.values()].reduce((a,b)=>a+b,0),bank);let remaining=spent;
  const fair=new Map<string,number>();const sorted=[...totals].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0],'en'));
  for(let i=0;i<sorted.length;i++){const [id,max]=sorted[i],amount=Math.min(max,Math.floor(remaining/(sorted.length-i)));fair.set(id,amount);remaining-=amount;}
  const values=new Map<string,number>();
  for(const [id,total] of totals){
   const entitlement=fair.get(id)??0,items=[...events].filter(([key])=>key.split(':')[0]===id&&total>0).map(([key,n])=>({key,part:Math.floor(n*entitlement/total),rem:n*entitlement%total}));
   let left=entitlement-items.reduce((a,x)=>a+x.part,0);
   items.sort((a,b)=>b.rem-a.rem||a.key.localeCompare(b.key,'en'));
   for(const x of items)values.set(x.key,x.part+(left-->0?1:0));
  }
  return {values,spent};
}
export function fairPlan(demand:Demand,refill=480):Demand{
 let bank:number=config.openingBank,last=1;const out:Demand=new Map();
 for(const [day,events] of [...demand].sort((a,b)=>a[0]-b[0])){
  bank=Math.min(refill*7,bank+(day-last)*refill);last=day;
  const {values,spent}=fairDay(events,bank);out.set(day,values);bank-=spent;
 }
 return out;
}
export const finiteIds:Record<string,readonly string[]>={
 'cave_world:defense':Array.from({length:5},(_,i)=>['chapter'+(i+1),'boss'+(i+1)]).flat(),
 'meridian_innate:node':ALL_MERIDIANS.map(n=>n.id),'meridian_innate:tribulation':Array.from({length:10},(_,i)=>'realm'+(i+2))
};
export const finiteClaims:Record<string,number>=Object.fromEntries(Object.entries(finiteIds).map(([k,ids])=>[k,ids.length-Number(k==='meridian_innate:node')]));
export const passiveTransform=(x:number)=>Math.floor(Math.min(x,config.passiveFirst))+Math.floor(Math.max(0,x-config.passiveFirst)*config.passiveTail+1e-8);
// 仅离线结算模拟器。prepare 必须收到某一有效日 *全部* 经上游认证且聚合的源事件；
// 在同一事务里先核输入、再提交一次、绑定逐项数量/来源/境界。grant 只能取出对应唯一结果一次。
export function account(refill=480,priorEvidence:readonly string[]=[]){
 const passiveUnits:Record<string,number>={},finiteSeen=new Set(['meridian_innate:node:dantian',...priorEvidence]);
 let activeBank:number=config.openingBank,last=1,preparedDay=0,preparedRealm=-1;
 let results=new Map<string,{count:number;base:number;gain:number}>();
 function prepare(day:number,realm:number,events:readonly EvidenceEvent[]){
  if(!Number.isSafeInteger(day)||day<1||day<=preparedDay||!Number.isInteger(realm)||realm<0||realm>11)return false;
  const wanted=new Map<string,number>(),seen=new Set<string>();
  for(const e of events){
   const k=eventKey(e.dao,e.kind),uk=k+':'+e.passive,base=(current[e.dao] as Record<string,number>|undefined)?.[e.kind];
   if(!Number.isFinite(base)||!Number.isFinite(e.count)||e.count<0||e.count>1e9||
      (e.dao==='sect_court'&&e.passive&&!Number.isSafeInteger(e.count))||
      (!e.passive&&!Number.isSafeInteger(e.count))||seen.has(uk)||
      e.passive&&!(e.dao==='cave_world'&&e.kind==='practiceHour'||e.dao==='sect_court'&&e.kind==='dispatch'))return false;
   if(!e.passive&&k in finiteIds){
    if(!e.evidenceIds||e.evidenceIds.length!==e.count||new Set(e.evidenceIds).size!==e.evidenceIds.length||e.evidenceIds.some(id=>!finiteIds[k].includes(id)))return false;
   }
   seen.add(uk);
   if(!e.passive&&!(k in finiteClaims))wanted.set(k,(activePay[e.dao] as Record<string,number>)[e.kind]*e.count);
  }
  const seconds=events.reduce((sum,e)=>sum+(e.passive||eventKey(e.dao,e.kind) in finiteClaims?0:(activeSeconds[e.dao]?.[e.kind]??0)*e.count),0);
  const earned=Math.min(config.activeEarnMaxPerDay,Math.floor(config.xpPerActiveMinute*seconds/60));
  const bank=Math.min(refill*7,activeBank+(day-last)*refill);
  const alloc=fairDay(wanted,bank+earned),confirmed=new Map<string,{count:number;base:number;gain:number}>();
  for(const e of events){
   const k=eventKey(e.dao,e.kind),base=(current[e.dao] as Record<string,number>)[e.kind];let g=0;
   if(e.passive){
    const cap=e.dao==='cave_world'?24:config.maxEligibleTrips24h,unit=e.dao==='cave_world'?config.perEffectiveHour:config.perTravelTrip;
    const old=passiveUnits[e.dao]??0;const next=old+Math.min(e.count,cap)*unit;
    passiveUnits[e.dao]=next;g=passiveTransform(next)-passiveTransform(old);
   }else if(k in finiteClaims){
    for(const id of e.evidenceIds??[]){const who=k+':'+id;if(!finiteSeen.has(who)){finiteSeen.add(who);g+=(activePay[e.dao] as Record<string,number>)[e.kind];}}
   }else g=alloc.values.get(k)??0;
   confirmed.set(k+':'+e.passive,{count:e.count,base,gain:g});
  }
  activeBank=bank-Math.max(0,alloc.spent-earned);last=day;preparedDay=day;preparedRealm=realm;results=confirmed;return true;
 }
 function grant(id:Dao,kind:string,n:number,base:number,c:EventContext):number{
  const k=eventKey(id,kind)+':'+c.passive,r=results.get(k);
  if(!r||c.day!==preparedDay||c.realm!==preparedRealm||r.count!==n||r.base!==base)return 0;
  results.delete(k);return r.gain;
 }
 return {grant,prepare,confirmedEvidence:()=>[...finiteSeen].sort()};
}
// 迁移：只把既有 XP 所处两阶之间的进度比映射到新门槛；大于满级锁顶，原始余额永存档。
// 持有的证书/物权单独保留，不可把已认定的 T7 当凭空多出的余额重复奖励。
export function translateXp(oldXp:number){
 if(!Number.isSafeInteger(oldXp)||oldXp<0)throw Error('旧 XP 无效');
 const last=original.length-1;
 if(oldXp>=original[last])return {oldXp,xp:thresholds[last],extraArchived:oldXp-original[last]};
 const i=original.findIndex(n=>n>oldXp)-1;
 const xp=thresholds[i]+Math.floor((oldXp-original[i])*(thresholds[i+1]-thresholds[i])/(original[i+1]-original[i]));
 return {oldXp,xp,extraArchived:0};
}
// 接入时由拥有者保存整个迁移记录，原经验、证阶/权柄、有限首证键和余量分开；
// 重入只读同一份已迁版，不能拿新余额当旧余额再压缩。
export type OldDiary={version:13;xp:number;evidenceTier:number;everTier:number;firstKeys:readonly string[]};
export type NewDiary={version:15;oldXp:number;xp:number;extraArchived:number;evidenceTier:number;everTier:number;firstKeys:readonly string[]};
export function migrateDiary(old:OldDiary|NewDiary):NewDiary{
 if(old.version===15)return old;
 if(![old.evidenceTier,old.everTier].every(x=>Number.isInteger(x)&&x>=0&&x<=7))throw Error('旧阶不明，保原记录');
 return {version:15,...translateXp(old.xp),evidenceTier:old.evidenceTier,everTier:old.everTier,firstKeys:[...old.firstKeys]};
}
