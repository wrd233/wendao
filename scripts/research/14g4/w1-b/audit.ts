import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {DAO_IDS,PROFILES,simulatePath,T,XP,budgetParameters,REALM_START} from './model';
import {proofFixture} from './proof-fixture';
import {DAO_LADDER,DAO_MIN_REALMS,type DaoTargetTier} from '../../../../src/data/daoLadder';
import {DAO_CAP_OVERRIDE_TABLE as L,REALM_CAP_TABLE} from '../../../../src/data/playerLoopContract';
import {createGrandInitialState} from '../../../../src/engine/saveEngine';
import {daoTierStatus,advanceDaoTier,daoTierDetail,daoExamTerms} from '../../../../src/engine/daoLadderEngine';
import {daoNaturalTierCapForRealm,effectiveDaoTier,grantDaoPracticeExpPatch,daoExpToTier} from '../../../../src/engine/daoMasteryEngine';
import {getEffectiveCapsWithDao} from '../../../../src/engine/realmCapEngine';
import {DuelEngine,DUEL_STEP} from '../../../../src/engine/combat/DuelEngine';
import {duelPlayerStats} from '../../../../src/engine/arenaRules';
import {closedDaoTrial,settleClosedDaoTrial} from '../../../../src/engine/daoExamEngine';
import {createStarterCaveGrid,createEmptyCaveGrid} from '../../../../src/engine/caveGrid';
import {assignClone,cloneCapacity} from '../../../../src/engine/cloneEngine';
import {innerDiscipleLimit} from '../../../../src/engine/sectEngine';
import {calculateOfflineProgress,offlineEfficiencyCap} from '../../../../src/engine/offlineEngine';
import {temperBody} from '../../../../src/engine/progressionEngine';
import {realmForState} from '../../../../src/data/realms';
import {claimFirstStarCallGiftPatch} from '../../../../src/engine/starGuardians/engine';
import {isBazaarProductEligible} from '../../../../src/engine/bazaarEngine';
import {BAZAAR_PRODUCT_MAP} from '../../../../src/data/bazaar';
import {effectiveWeaponEnhanceCap} from '../../../../src/engine/natalCraft/growth/training';
import type {GameState,SingularityId as Dao} from '../../../../src/types/game';

const seed=0x14b004, rng=(seed:number)=>{let x=seed>>>0;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};};
const start=createGrandInitialState(1700000000000);
let checks=0;
const check=(ok:boolean,note:string)=>{assert.ok(ok,note);checks++;};
function output(name:string,data:string){
 const path='docs/design/14g4/w1-b/'+name;
 if(process.argv.includes('--write'))writeFileSync(path,data);
 else assert.equal(readFileSync(path,'utf8'),data,'统计已变化：'+name+'；请核对，勿自动刷新。');
}
type Cell=string|number|boolean|null;
const csv=(rows:Cell[][])=>rows.map(r=>r.map(v=>{const s=v===null?'NA':String(v);return /[,\n"]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;}).join(',')).join('\n')+'\n';
check(daoExpToTier(T[7]-1)===6&&daoExpToTier(T[7])===7,'90,000 边界');
const joined:ReturnType<typeof simulatePath>=[];
for(const p of PROFILES)for(const focus of (p.id==='focus'?DAO_IDS:[undefined]))joined.push(...simulatePath(p,focus));
check(joined.length===28,'四画像七道');
const days:Cell[][]=[['profile','dao','tier','rawXpDay','effectiveNaturalDay','proofOnlyDay','earliestCombinedDay','combinedSource','xpAtDay30']];
for(const row of joined){
 for(const a of [row.natural,row.raw,row.combined,row.examOnly])check(a.length===7&&a.every((x,i)=>x===null||i===0||a[i-1]!==null&&x>=a[i-1]!), '各路径单调');
 for(let j=0;j<7;j++)days.push([row.profile,row.dao,j+1,row.raw[j],row.natural[j],row.examOnly[j],row.combined[j],row.sources[j],row.day30Xp]);
}
output('days.csv',csv(days));
let resolved=0,refused=0,defeatRefusals=0;const missing:string[]=[];
const exams:Cell[][]=[['dao','tier','minimumRealm','recommendedRealm','naturalRealmNeeded','firstEligibleAllProof','dateGivenAllProof','needsClosedExamHere','checklistAtFirstEligible','unprovenReady','actualAdvanceTier']];
for(const id of DAO_IDS)for(let n=1;n<=7;n++){
 const t=n as DaoTargetTier,min=DAO_MIN_REALMS[id][n-1],reg=DAO_LADDER[id].tiers[n-1][1],nat=REALM_CAP_TABLE.find(x=>daoNaturalTierCapForRealm(x.realmIndex)>=n)!.realmIndex;
 let first:number|null=null,detail='',exam=false,out:number|null=null;
 for(let realm=min;realm<=11;realm++){
   const s=proofFixture(id,realm,false);s.daoTiers={[id]:t-1};s.everDaoTiers={};
   if(id==='talent_sovereign'&&t===6&&realm<9)continue;
   const p=daoTierStatus(s,id);
   if(!p.canExam&&!p.ready){detail=p.detail?.checklist.filter(x=>!x.met).map(x=>x.label+':'+x.current+'/'+x.required).join('|')??'';continue;}
   const req={kind:'exam',dao:id} as const,ticket=closedDaoTrial(s,req);
   if(ticket){
     check(advanceDaoTier(s,id)===null,'无凭证拒绝');check(settleClosedDaoTrial(s,req,ticket,'defeat')===null,'败不入档');defeatRefusals++;
     const receipt=settleClosedDaoTrial(s,req,ticket,'victory');check(receipt!==null,'胜场入档');Object.assign(s,receipt);
   }
   out=advanceDaoTier(s,id)?.daoTiers?.[id]??null;check(out===t,'通过应得对应阶数');
   first=realm;exam=!!ticket;detail=p.detail!.checklist.map(x=>x.label+' ≥ '+x.required).join('；');break;
 }
 const empty=daoTierStatus({...start,realmIndex:10,unlockedSystems:proofFixture(id,10,false).unlockedSystems,daoTiers:{[id]:t-1},everDaoTiers:{}},id);
 const blank=empty.ready||empty.canExam;if(!blank)refused++;
 if(first!==null)resolved++;else missing.push(id+'/T'+n+':'+detail);
 exams.push([id,n,min,reg,nat,first,first===null?null:REALM_START[first],exam,detail,blank,out]);
}
output('exams.csv',csv(exams));
const caps:Cell[][]=[['realm','dao','tier','rawOverrideKeyValues','effectiveFields','consumerProbe','sameConsumerAsPreviousTier']];
const stock=(s:GameState)=>Object.values(BAZAAR_PRODUCT_MAP).filter(p=>isBazaarProductEligible(p,s)).map(p=>p.id).sort();
const keys:Record<Dao,readonly (keyof typeof L)[]>={gear_soul:['swordWeaponLevelLift','swordSealDecayRelief'],talent_sovereign:['starGuardianRankLift','starGuardianPowerCapBonus'],cave_world:['formationPracticeCapBonus'],alchemy_sage:['alchemyPillTierLift','alchemyDoseCapMult'],meridian_innate:['meridianCapBonus'],sect_court:['sectSlotLift'],market_tycoon:['marketRealmLift']};
for(const realm of REALM_CAP_TABLE)for(const id of DAO_IDS){
 let prior='';
 for(let t=0;t<=7;t++){
 const s={...start,realmIndex:realm.realmIndex,daoTiers:{[id]:t},bestTowerWave:180,unlockedSystems:[...new Set([...start.unlockedSystems,'cave','gear','market','codex','alchemy'] as const)]};
 const c=getEffectiveCapsWithDao(s);
 const fields=id==='gear_soul'?[c.weaponLevelCap,c.weaponSealDecayRelief]:id==='talent_sovereign'?[c.guardianRankCap,c.guardianSlots,c.guardianGuCap,c.guardianApertureCap,c.guardianEngraveCap,c.guardianPowerCapBonus]:id==='cave_world'?[c.formationPracticeCap,c.caveGridCap]:id==='alchemy_sage'?[c.pillTierCap,c.alchemyDoseCapMult]:id==='meridian_innate'?[c.meridianCapBonus]:id==='sect_court'?[c.sectSlotLift]:[c.marketRealmLift,c.lines.market.effectiveValue];
 const consumer=id==='sect_court'?'分身 '+cloneCapacity(s)+' / 内门 '+innerDiscipleLimit(s):id==='market_tycoon'?'同境/同解锁/同关位货品 '+stock(s).length:id==='gear_soul'?'一星可训 '+effectiveWeaponEnhanceCap(s,1)+' / 五星可训 '+effectiveWeaponEnhanceCap(s,5):'—';
 caps.push([realm.realmIndex,id,t,keys[id].map(k=>k+':'+L[k][t]).join('|'),fields.map(x=>Number(x.toFixed(5))).join('|'),consumer,t>0&&consumer!=='—'&&prior===consumer]);prior=consumer;
 }}
output('caps.csv',csv(caps));
const full={...start,realmIndex:5,caveGrid:createStarterCaveGrid(5,0)};
full.clones=assignClone(full,0,'travel')!;
const empty={...full,caveGrid:createEmptyCaveGrid(5),clones:start.clones};
function night(s:GameState,sec:number){
 const x=calculateOfflineProgress(s,sec,rng(seed),true),xp=x.nextState.daoMastery?.exp??{};
 return {seconds:sec,effectiveSec:x.summary.effectiveSec,formationXp:xp.cave_world??0,sectXp:xp.sect_court??0,trips:x.summary.clones.trips};
}
const idle=[3600,43200,86400,90000].map(sec=>night(full,sec)),noArray=night(empty,86400);
check(offlineEfficiencyCap(full)>=86400,'满效24h');
check(noArray.formationXp===0&&noArray.sectXp===0,'无阵无游历位不得产经验');
check(idle[0].formationXp===XP.cave_world.practiceHour&&idle[0].trips===5,'1h');
check(idle[2].formationXp===10800&&idle[2].sectXp===7200,'24h真实入账');
check(idle[3].formationXp===idle[2].formationXp&&idle[3].sectXp===idle[2].sectXp,'溢出不重复');
const trio={...full,realmIndex:6};for(let i=1;i<3;i++)trio.clones=assignClone(trio,i,'travel')!;
const trioResult=night(trio,86400);
const gift=claimFirstStarCallGiftPatch({...start,realmIndex:1,bestTowerWave:20});
check(!!gift&&!gift.daoMastery,'600关首礼送令不发 starter XP');
const bodyState={...start,realmIndex:4},capQi=realmForState(bodyState).qiCap;
const b=new Float64Array([capQi]);new BigUint64Array(b.buffer)[0]+=1n;
const nearly={...bodyState,qi:b[0]},quarter=temperBody(nearly,.25),whole=temperBody(nearly,1);
check(!!quarter&&quarter.qi===nearly.qi&&quarter.bodyTemperExp===nearly.bodyTemperExp,'四分之一浮点残量');
check(!!whole&&whole.qi===capQi&&whole.bodyTemperExp===nearly.bodyTemperExp,'整额收完');
const overflow:Record<string,unknown>={};
for(const [name,portion] of [['quarter',.25],['whole',1]] as const){
 let s:GameState={...nearly},accepted=0;
 for(let i=0;i<8;i++){const d=temperBody(s,portion);if(!d)continue;accepted++;Object.assign(s,d,grantDaoPracticeExpPatch(s,'meridian_innate',XP.meridian_innate.temper));}
 overflow[name]={accepted,bodyDelta:s.bodyTemperExp-nearly.bodyTemperExp,qiDelta:s.qi-nearly.qi,xp:s.daoMastery?.exp.meridian_innate??0};
}
const stocked={...full,unlockedSystems:[...new Set([...full.unlockedSystems,'gear','market','cave','alchemy','codex'] as const)]};
const advanced={...stocked,daoTiers:{market_tycoon:7,sect_court:7}};
const marketStock=(tier:number)=>stock({...stocked,daoTiers:{market_tycoon:tier}});
check(JSON.stringify(marketStock(2))===JSON.stringify(marketStock(3))&&JSON.stringify(marketStock(5))===JSON.stringify(marketStock(6)),'商道两档越境增量对实际货品资格为零；其他合法权限单列');
check(cloneCapacity(advanced)===cloneCapacity(stocked),'分身席位不变');
const cutoffAt=joined.filter(row=>row.raw[6]===null||row.examOnly[6]===null).map(x=>x.profile+':'+x.dao);
const N=10000, rand=rng(seed),attempts:number[]=[];
for(let i=0;i<N;i++){let wins=0,k=0;while(wins<7){k++;if(rand()<.5)wins++;}attempts.push(k);}
attempts.sort((a,b)=>a-b);
const p=(q:number)=>attempts[Math.ceil(q*N)-1],mean=attempts.reduce((a,b)=>a+b,0)/N;
const controls={idle,noArray,trioResult,starterGiftTokens:gift?.immortalSeekTokens,starterGiftXp:gift?.daoMastery?.exp.talent_sovereign??0,
 minuteOverflow:{qiCap:capQi,epsilon:nearly.qi-capQi,...overflow},earlyHintVsConsumer:{declaredSectLift:getEffectiveCapsWithDao(advanced).sectSlotLift,actualClones:[cloneCapacity(stocked),cloneCapacity(advanced)],actualInner:[innerDiscipleLimit(stocked),innerDiscipleLimit(advanced)],declaredMarketLift:getEffectiveCapsWithDao(advanced).marketRealmLift,eligibleSkusT0ToT7:Array.from({length:8},(_,i)=>marketStock(i).length)}};
// 一次实证齐全不等于能打赢；另以真实考官、派生玩家属性和 120 Hz 对局校准这个不确定量。
const bouts:Cell[][]=[['dao','tier','realm','gap','input','seed','ticks','elapsedSeconds','outcome','playerHp','opponentHp','earnedCertificate']];
for (const dao of DAO_IDS) for(const input of ['不出招','接近出招'] as const){
 const s=proofFixture(dao,10,false);s.daoTiers={[dao]:6};
 const request={kind:'exam',dao} as const, ticket=closedDaoTrial(s,request);
 check(!!ticket,'七阶有具体对手');
 if(!ticket)throw Error('没有考官');
 const stele='ancestral'in ticket?ticket.ancestral:undefined,stats=duelPlayerStats(s);
 if(stele)stats.chief={name:stele.name,interval:4,force:.65+.15*stele.art.score,style:stele.root==='water'||stele.root==='wood'?'ward':stele.root==='fire'?'thunder':'sword'};
 const old=Math.random;Math.random=rng(seed);
 try{
 const duel=new DuelEngine(ticket.opponent,stats,{manualOnly:true,closedExam:{...ticket.terms,peer:ticket.ruler}});let ticks=0;
 for(;ticks<120/DUEL_STEP&&!duel.getHud().result;ticks++){
  if(input==='接近出招'&&ticks%6===0){const to=duel.getView().opponent;duel.setPointerTarget({x:to.x,y:to.y});duel.castStyleSkill();duel.castUltimate();duel.triggerParry();}
  duel.step();
 }
 const h=duel.getHud(),result=h.result,ack=result&&settleClosedDaoTrial(s,request,ticket,result);
 check(!(input==='不出招'&&ack),'无手动输入不授证');
 bouts.push([dao,7,10,ticket.terms.gap,input,seed,ticks,Number((ticks*DUEL_STEP).toFixed(4)),result??'120秒未决',Number(h.playerHp.toFixed(3)),Number(h.opponentHp.toFixed(3)),!!ack]);
 duel.stop();
 }finally{Math.random=old;}
}
output('bouts.csv',csv(bouts));
const summary={seed,parameters:budgetParameters,thresholds:T,realmCaps:REALM_CAP_TABLE.map(r=>daoNaturalTierCapForRealm(r.realmIndex)),checks,
 gate:{resolved,unprovenRefusals:refused,defeatRefusals,missing},cutoffAt,controls,
 examSensitivity:{n:N,seed,assumption:'独立胜率0.5时取得七次合格胜场的总尝试数；不是所有阶都要考也不是估计真实胜率',guaranteed:false,p01:p(.01),p10:p(.1),p25:p(.25),p50:p(.5),p75:p(.75),p90:p(.9),p99:p(.99),mean,variance:attempts.reduce((sum,n)=>sum+(n-mean)**2,0)/N,min:attempts[0],max:attempts[N-1],worstOnePercentMean:attempts.slice(-100).reduce((a,b)=>a+b,0)/100,pityTriggerRate:null},
 tiers:joined.map(({profile,dao,natural,raw,examOnly,combined,sources,day30Xp})=>({profile,dao,natural,raw,examOnly,combined,sources,day30Xp})),
};
output('summary.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({checks,days:days.length-1,caps:caps.length-1,resolved,defeatRefusals,unprovenRefusals:refused,cutoffAt,missing,controls,sample:summary.tiers.filter(x=>x.profile==='regular').map(x=>[x.dao,x.natural,x.combined])},null,2));
