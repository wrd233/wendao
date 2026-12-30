import assert from 'node:assert/strict';
import {bridgeAudit} from './bridges';
import {readFileSync,writeFileSync} from 'node:fs';
import { DAO_IDS,PROFILES,REALM_START,simulatePath,type Profile,type RunRow } from '../w1-b/model';
import {daoNaturalTierCapForRealm, DAO_PRACTICE_XP_EVENTS as xp} from '../../../../src/engine/daoMasteryEngine';
import {DAO_MASTERY_EXP_THRESHOLDS as original} from '../../../../src/data/playerLoopContract';
import {DAO_LADDER} from '../../../../src/data/daoLadder';
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {getEffectiveCapsWithDao} from '../../../../src/engine/realmCapEngine';
import {thresholds,account,config,translateXp,migrateDiary,fairPlan,finiteClaims,finiteIds,passiveTransform,type Demand} from './policy';
import type {SingularityId as Dao} from '../../../../src/types/game';

const where='docs/design/14g4/w2-d/', write=process.argv.includes('--write');
function emit(name:string,value:string){if(write)writeFileSync(where+name,value);else assert.equal(readFileSync(where+name,'utf8'),value,'候选数据与交付不同：'+name);}
const cell=(x:unknown)=>x===null?'NA':String(x),csv=(r:unknown[][])=>r.map(a=>a.map(cell).join(',')).join('\n')+'\n';
let checks=0;function ok(x:boolean,m:string){assert.ok(x,m);checks++;}
const cache=JSON.parse(readFileSync('docs/design/14g4/w1-b/summary.json','utf8')) as {tiers:RunRow[]};
const unpack=(r:RunRow)=>({raw:r.raw,natural:r.natural,combined:r.combined,exam:r.examOnly,source:r.sources,day30Xp:r.day30Xp});
type Dist=ReturnType<typeof unpack>;
type Compare={profile:string;dao:Dao;before:Dist;middle:Dist;after:Dist};
const rows:Compare[]=[], sensitivity:Record<string,unknown>[]=[];
const details:unknown[][]=[['profile','dao','tier','baseNatural','baseProof','baseAny','A_natural','A_proof','A_any','B_xpRaw','B_natural','B_proof','B_any','B_input','B_totalPlayerMinutesAtAny','B_dedicatedProofMinutesThroughAny']];
const earliestRealm=Array.from({length:7},(_,i)=>REALM_START.find((_date,r)=>daoNaturalTierCapForRealm(r)>=i+1)!);
const inputs=PROFILES.flatMap(p=>(p.id==='focus'?DAO_IDS:[undefined]).map(focus=>({p,focus})));
const sameDay=(a:Map<string,number>|undefined,b:Map<string,number>)=>!!a&&a.size===b.size&&[...b].every(([k,v])=>a.get(k)===v);
function fairRun(p:Profile,focus:Dao|undefined,hours=24,refill=480){
 const led=account(refill);
 return simulatePath(p,focus,{thresholds,xp:led.grant,beforePrice:led.prepare,effectiveHours:hours});
}
for(const {p,focus} of inputs){
 const a=simulatePath(p,focus,{thresholds});
 const b=fairRun(p,focus);
 const estimate=(r:RunRow,attr:'natural'|'combined')=>r[attr][6];
 for(let i=0;i<b.length;i++){
 const r=b[i],old=cache.tiers.find(x=>x.profile===p.id&&x.dao===r.dao)!;
 ok(a[i].dao===r.dao&&!!old,'同一角色同一道');
 const x={profile:r.profile,dao:r.dao,before:unpack(old),middle:unpack(a[i]),after:unpack(r)};
 rows.push(x);
 for(let j=0;j<7;j++){
  const nat=r.natural[j],end=r.combined[j],proof=r.examOnly[j],raw=r.raw[j];
  ok(nat===null||nat>=earliestRealm[j],'自然阶不偷跨境');
  ok(raw===null||nat===null||raw<=nat,'经验早于或等于生效');
  ok(end===null||((nat===null||end<=nat)&&(proof===null||end<=proof)),'合流不倒退');
  ok(proof===old.examOnly[j]&&proof===a[i].examOnly[j],'不暗改源路的预算或所需证明');
  details.push([p.id,r.dao,j+1,old.natural[j],old.examOnly[j],old.combined[j],a[i].natural[j],a[i].examOnly[j],a[i].combined[j],raw,nat,proof,end,r.sources[j],
   end===null?null:p.minutes*end,end===null?null:Number((end*p.minutes*p.proofShare).toFixed(2))]);
 }
 }
 // 额外敏感性（同款7道）只跑常规：有效离开8 h，以及全局学习预算320/日、720/日。
 if(p.id==='regular'){
   for(const [name,h,refill] of [['8h',8,480],['学额320',24,320],['学额720',24,720],['无后台',0,480]] as const){
    const r=fairRun(p,focus,h,refill);
    sensitivity.push({case:name,effectiveHours:h,refillPerDay:refill,values:r.map(x=>({dao:x.dao,naturalT4:x.natural[3],naturalT7:estimate(x,'natural'),combinedT7:estimate(x,'combined'),day30Xp:x.day30Xp}))});
   }
 }
}
ok(rows.length===28,'4×7');
const pctx={day:1,realm:5,passive:true};
function directCase(id:Dao,kind:string,n:number,perDay:number,duration:number,perDaySplit=1){
 const led=account();let sum=0,units=0;for(let day=1;day<=duration;day++){
  let merged=0;for(let i=0;i<perDaySplit;i++)merged+=perDay/perDaySplit;
  const ev={dao:id,kind,count:merged,passive:true};assert(led.prepare(day,5,[ev]));
  sum+=led.grant(id,kind,merged,n,{...pctx,day});units+=Math.min(merged,id==='cave_world'?24:120)*(id==='cave_world'?15:3);
 }assert.equal(sum,passiveTransform(units));return sum;
}
const passive=Object.fromEntries([1,7,30,90,180,365].map(d=>[d,{
 array:directCase('cave_world','practiceHour',xp.cave_world.practiceHour,24,d),
 oneSeat:directCase('sect_court','dispatch',xp.sect_court.dispatch,120,d),
 threeSeat:directCase('sect_court','dispatch',xp.sect_court.dispatch,360,d)}]));
for(const v of Object.values(passive))ok(v.array===v.oneSeat&&v.oneSeat===v.threeSeat,'同一身多加席不能多复制授业时间');
ok(directCase('cave_world','practiceHour',450,24,180)===directCase('cave_world','practiceHour',450,24,180,16),'同一总时长分片同账');
ok(directCase('sect_court','dispatch',60,120,16,8)===directCase('sect_court','dispatch',60,120,16),'分片游历同账');
const spendingDemand:Demand=new Map();
for(const day of [1,8]){const amounts=new Map<string,number>();for(const id of DAO_IDS)for(const [k] of Object.entries(xp[id]))if(!(id+':'+k in finiteClaims))amounts.set(id+':'+k,(config.activePay[id] as Record<string,number>)[k]*500);spendingDemand.set(day,amounts);}
const shared=fairPlan(spendingDemand),n=[...shared].flatMap(([,v])=>[...v.values()]).reduce((a,b)=>a+b,0);
ok(n===config.openingBank+config.bankMaximum,'主动大刷不能每道各领一个池');
const reversed=fairPlan(new Map([...spendingDemand].reverse().map(([d,prices])=>[d,new Map([...prices].reverse())])));
ok([...shared].every(([d,v])=>sameDay(reversed.get(d),v)),'七道顺序反转逐事件同账');
// 经济指标按候选参数在同龄、同预算下验收，不把玩家真实偏好/玩了多少小时当已知数。
for(const id of DAO_IDS){
 const reg=rows.find(x=>x.profile==='regular'&&x.dao===id)!.after;
 const focus=rows.find(x=>x.profile==='focus'&&x.dao===id)!.after;
 const active=rows.find(x=>x.profile==='active'&&x.dao===id)!.after;
 const low=rows.find(x=>x.profile==='low'&&x.dao===id)!.after;
 ok(reg.combined[2]!==null&&reg.combined[2]!<=35&&reg.combined[3]!==null&&reg.combined[3]!<=70,'15分钟体验界限');
 ok(focus.combined[6]!==null&&focus.combined[6]!>=60&&focus.combined[6]!<=160,'单道专精上界和下界');
 ok(reg.combined[6]!/focus.combined[6]!<=6,'专精相对同日常分配不超过6倍');
 for(let i=0;i<7;i++)for(const key of ['raw','natural','exam','combined'] as const){
  const bound=(v:number|null)=>v??Infinity;
  ok(bound(active[key][i])<=bound(reg[key][i])&&bound(reg[key][i])<=bound(low[key][i]),'所有阶均衡画像不逆序 '+id+'/'+(i+1)+'/'+key+':'+[active[key][i],reg[key][i],low[key][i]]);
 }
}
const probes=DAO_IDS.flatMap(dao=>Object.keys(xp[dao]).filter(k=>k!=='practiceHour').map(kind=>{const ids=finiteIds[dao+':'+kind];return {dao,kind,count:ids?.length??500,passive:false,...(ids&&{evidenceIds:ids})};}));
function settleBatch(es:typeof probes){
 const w=account(),c={day:1,realm:5,passive:false};w.prepare(1,5,es);
 return new Map(es.map(e=>[e.dao+':'+e.kind,w.grant(e.dao,e.kind,e.count,(xp[e.dao] as Record<string,number>)[e.kind],c)]));
}
const front=settleBatch(probes),back=settleBatch([...probes].reverse());
ok(sameDay(front,back),'连含动作折分也按同一日权重结算，不抢先');
ok([...front.values()].reduce((a,b)=>a+b,0)===config.openingBank+config.activeEarnMaxPerDay+Object.entries(finiteClaims).reduce((z,[name,c])=>{const [id,k]=name.split(':');return z+c*(config.activePay[id as Dao] as Record<string,number>)[k];},0),'高强度当日总额与有限首证上界');
ok(passive[30].array<thresholds[5]&&passive[365].array<thresholds[7],'挂机不白送中后阶');
function storedFirst(claimDay:number){
 const ledger=account();const e={dao:'cave_world',kind:'defense',count:2,passive:false,evidenceIds:['chapter1','boss1']} as const;
 // 之前均练到当日学额用尽；真正首通由原始记录决定，与按键领取日期无关。
 for(let day=1;day<=claimDay;day++){
  const close={dao:'gear_soul',kind:'stage',count:900,passive:false} as const;
  ledger.prepare(day,5,day===claimDay?[close,e]:[close]);ledger.grant(close.dao,close.kind,close.count,12,{day,realm:5,passive:false});
 }
 return ledger.grant(e.dao,e.kind,e.count,450,{day:claimDay,realm:5,passive:false});
}
ok(storedFirst(1)===1240&&storedFirst(30)===1240,'真实新章新首领先晚提交不改变实证身价');
const atomic=account(),d1={day:1,realm:5,passive:false};const sword={dao:'gear_soul',kind:'stage',count:500,passive:false} as const;
ok(atomic.grant('gear_soul','stage',500,12,d1)===0,'未经整日批确认无收益');
ok(atomic.prepare(1,5,[sword]),'首次完整事实批');
ok(atomic.grant('gear_soul','stage',1,12,d1)===0&&atomic.grant('gear_soul','stage',500,12,{...d1,realm:4})===0,'错数量/境界不消费凭证');
ok(atomic.grant('gear_soul','stage',500,12,d1)===2700&&atomic.grant('gear_soul','stage',500,12,d1)===0,'同一事实只生效一次');
ok(!atomic.prepare(1,5,[{dao:'alchemy_sage',kind:'brew',count:500,passive:false}])&&atomic.grant('alchemy_sage','brew',500,20,d1)===0,'同日不能刷新已用的学习额度');
ok(!atomic.prepare(2,5,[sword,sword]),'重复来源不是另一份结算');
const genuine={dao:'cave_world',kind:'defense',count:2,passive:false,evidenceIds:['chapter1','boss1']} as const;
ok(!atomic.prepare(2,5,[{...genuine,evidenceIds:['chapter1','not-a-map']}])&&!atomic.prepare(2,5,[{...genuine,evidenceIds:[]}]),'未知或证量不符的实证整批拒绝');
const evidenceGain=(ledger:ReturnType<typeof account>,day:number)=>ledger.grant('cave_world','defense',2,450,{day,realm:5,passive:false});
ok(atomic.prepare(2,5,[genuine])&&evidenceGain(atomic,2)===1240&&atomic.prepare(3,5,[genuine])&&evidenceGain(atomic,3)===0,'真凭证跨日不复制首证');
const laterLife=account(480,JSON.parse(JSON.stringify(atomic.confirmedEvidence())));
ok(laterLife.prepare(1,5,[genuine])&&evidenceGain(laterLife,1)===0,'按历世拥有者持久化同证再交为零');
const mcheck=(threshold:number,tier:number)=>{const projected=translateXp(threshold);const oldNatural=original.filter(x=>x<=threshold).length-1,newNatural=thresholds.filter(x=>x<=projected.xp).length-1;
 ok(oldNatural===tier&&newNatural===tier,'迁移同阶');};
for(let j=0;j<8;j++){mcheck(original[j],j);if(j>0)mcheck(original[j]-1,j-1);}
for(const oldXp of [0,119,120,4800,89999,90000,125500]){
 const v13={version:13,xp:oldXp,evidenceTier:5,everTier:6,firstKeys:['cave_world:defense:chapter1']} as const;
 const before=JSON.stringify(v13),v15=migrateDiary(v13);const same=migrateDiary(JSON.parse(JSON.stringify(v15)));
 ok(JSON.stringify(v15)===JSON.stringify(same)&&JSON.stringify(v13)===before&&v15.evidenceTier===5&&v15.everTier===6&&v15.firstKeys[0]===v13.firstKeys[0],'迁移两次同字节、不动原始记录、永不重奖');
 if(oldXp>=90000)ok(v15.xp===40000&&v15.oldXp===oldXp&&v15.extraArchived===oldXp-90000,'满阶溢额原数保全');
}
const state=createGrandInitialState(1700000000000);
const allocations=DAO_IDS.map(id=>({dao:id,landmark:DAO_LADDER[id].tiers[6][0],r5ControlledPortal:getEffectiveCapsWithDao({...state,realmIndex:5,daoTiers:{[id]:7}}).lines}));
const checksRow={version:1,profiles:PROFILES.map(x=>x.id),rows,config,sensitivity,passive,
 checks,domainCount:allocations.length,cutoffDays:3650,assumption:'与 W1-B 同一预算和取证库存；不是线上天数。候选甲仅改门槛，候选乙同门槛并重定事件。可调学额/挂机时长只有 sensitivity 的离散格有真实复跑。'};
emit('bridges.json',JSON.stringify(bridgeAudit(),null,2)+'\n');
emit('proposal.json',JSON.stringify(checksRow)+'\n');
emit('days.csv',csv(details));
console.log(JSON.stringify({checks,rows:rows.length,cases:sensitivity.length,T7:rows.map(r=>[r.profile,r.dao,r.before.combined[6],r.middle.combined[6],r.after.combined[6]]),passive},null,2));
