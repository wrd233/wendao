// Candidate models are receipt reroutes, not production implementation. No save or network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGULAR_FACTIONS, STAR_CALL_POOLS, STAR_GUARDIAN_MAP, MAX_GUARDIAN_RANK, OVERFLOW_COPY_SHARDS, type GuardianId } from '../../../../src/data/starGuardians';
import { performStarCall, setGuardianWishlist, readStarGuardians, grantGuardianCopy } from '../../../../src/engine/starGuardians/engine';
import type { StarGuardiansState, StarCallOutcome } from '../../../../src/engine/starGuardians/types';
import { accountRng, costs, describe, effectiveLowHours, fixture, N, PARTNER, profileBudgets, RANKS, round, SEED, STREAM, TARGET } from '../w1-a/lib';
import { trialStudy } from './trial';

type Metric = 'firstTarget'|'firstPair'|'r3'|'r5'|'r8'|'r11';
const ks:Metric[]=['firstTarget','firstPair','r3','r5','r8','r11'];
type Id = 'smart'|'A'|'B';
const ids:Id[]=['smart','A','B'];
const policy={
 smart:{name:'原版双人极简愿单',label:'影宗薄青、五域陆畏因各保留一席，其余两派愿单空；非愿单阵营仍随机。',targetPolicy:'none'},
 A:{name:'A · 初见双人定向',label:'未齐两位时，每次普通大能命中优先保留自然缺席者，否则改发一位缺席者；齐备后完全恢复原版。',targetPolicy:'first-two-only'},
 B:{name:'B · 缺席 + 三次定向',label:'同 A；另在两人齐备后，指定薄青每第3个连续落空的普通大能机会转正，满本体结束。',targetPolicy:'first-two-then-third-ordinary'},
} as const;
const maxBodies=costs(TARGET,MAX_GUARDIAN_RANK).bodies;
const thresholds=Object.fromEntries(RANKS.map(rank=>[rank,costs(TARGET,rank)]));
const bodies=(sg:StarGuardiansState,id:GuardianId)=> sg.owned[id] ? 1+sg.owned[id]!.copies : 0; // all study entries at base rank
type Acc={sg:StarGuardiansState; times:Partial<Record<Metric,number>>; waitTargetMiss:number; forced:number; firstForced:number; longForced:number; targetTraces:number};
function empty(sg:StarGuardiansState):Acc {return {sg,times:{},waitTargetMiss:0,forced:0,firstForced:0,longForced:0,targetTraces:0};}
function settle(a:Acc,raw:StarCallOutcome,id:Id,draw:number) {
 if(raw.kind==='guardian'){
  assert(raw.guardianId);let result:GuardianId=raw.guardianId;
  if(id!=='smart' && STAR_GUARDIAN_MAP[result].rarity==='elite') {
   const missing=[TARGET,PARTNER].filter(g=>!a.sg.owned[g]);
   if(missing.length){
    // Never replace a naturally-drawn missing desired person with a different one.
    if(!missing.includes(result)){result=missing[0];a.firstForced++;}
   } else if(id==='B' && bodies(a.sg,TARGET)<maxBodies){
    if(result===TARGET) a.waitTargetMiss=0;
    else if(++a.waitTargetMiss===3){result=TARGET;a.waitTargetMiss=0;a.longForced++;}
   }
  }
  if(result!==raw.guardianId)a.forced++;
  const before=a.sg.materials.starShards;
  const grant=grantGuardianCopy(a.sg,result);a.sg=grant.sg;
  assert.equal(a.sg.materials.starShards-before,grant.convertedShards);
  assert(grant.convertedShards===0||grant.convertedShards===OVERFLOW_COPY_SHARDS);
  // Alter identity of one original elite receipt, never its rarity or count.
  assert.equal(STAR_GUARDIAN_MAP[result].rarity,STAR_GUARDIAN_MAP[raw.guardianId].rarity);
 } else if(raw.tracesFaction===STAR_GUARDIAN_MAP[TARGET].faction) a.targetTraces+=raw.tracesAmount??0;
 if(a.sg.owned[TARGET]&&!a.times.firstTarget)a.times.firstTarget=draw;
 if(a.sg.owned[TARGET]&&a.sg.owned[PARTNER]&&!a.times.firstPair)a.times.firstPair=draw;
 for(const rank of RANKS){const k=('r'+rank) as Metric,c=thresholds[rank];
  if(!a.times[k]&&bodies(a.sg,TARGET)>=c.bodies&&a.targetTraces>=c.traces)a.times[k]=draw;
 }
}
type Samples=Record<string,number[]>;
const keep=(p:Samples,k:string,v:number)=>(p[k]??=[]).push(v);
const list=(p:Samples)=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,describe(v)]));
const mean=(p:number[])=>round(p.reduce((a,b)=>a+b,0)/p.length);
function study(){
 const stats=Object.fromEntries(ids.map(id=>[id,{wait:{} as Samples,career:{} as Samples,prefix:{} as Samples,calendar:{} as Record<string,Samples>,hard:0,forced:0,firstForced:0,longForced:0,elites:0,draws:0,examples:{} as Record<string,{account:number,draw:number}>}])) as Record<Id,{wait:Samples;career:Samples;prefix:Samples;calendar:Record<string,Samples>;hard:number;forced:number;firstForced:number;longForced:number;elites:number;draws:number;examples:Record<string,{account:number,draw:number}>}>;
 for(let i=0;i<N;i++){
  const st=fixture(), rng=accountRng(i,STREAM.standard), budgets=profileBudgets(i);
  st.bestTowerWave=164;st.realmIndex=3;st.immortalSeekTokens=100000;
  for(const f of REGULAR_FACTIONS)Object.assign(st,setGuardianWishlist(st,f,f==='shadow'?[TARGET]:f==='domains'?[PARTNER]:[]));
  const acc=Object.fromEntries(ids.map(id=>[id,empty(readStarGuardians(st))])) as Record<Id,Acc>;
  const byDraw:Record<number,string[]>={};for(const [k,n]of Object.entries(budgets))(byDraw[n]??=[]).push(k);
  const limit=Math.max(300,...Object.values(budgets));
  let draw=0, gap=0, hard=0, elites=0, guardians=0, venerables=0, firstGuardian=0;
  do {
   const paid=st.immortalSeekTokens, batch=performStarCall(st,'standard',10,rng);assert(batch);
   Object.assign(st,batch.nextState);assert.equal(paid-st.immortalSeekTokens,10);
   for(const out of batch.outcomes){
    draw++;
    if(out.kind==='guardian'){guardians++;if(out.isVenerable)venerables++;else elites++;if(!firstGuardian)firstGuardian=draw;}
    if(gap+1===STAR_CALL_POOLS.standard.pity){assert.equal(out.kind,'guardian');hard++;}
    gap=out.kind==='guardian'?0:gap+1;
    for(const id of ids){
     const a=acc[id];settle(a,out,id,draw);
     const g=stats[id];
     for(const k of byDraw[draw]??[]){
      const c=g.calendar[k]??={};keep(c,'draws',draw);keep(c,'firstGuardianReady',+!!firstGuardian);
      keep(c,'targetReady',+!!a.times.firstTarget);keep(c,'pairReady',+!!a.times.firstPair);
      keep(c,'distinct',Object.keys(a.sg.owned).length);keep(c,'targetBodies',bodies(a.sg,TARGET));
      keep(c,'targetTraces',a.targetTraces);keep(c,'overflowShards',a.sg.materials.starShards);
      for(const rank of RANKS)keep(c,'rank'+rank+'Ready',+!!a.times[('r'+rank) as Metric]);
     }
     if(draw===300){g.draws+=300;g.hard+=hard;g.elites+=elites;g.forced+=a.forced;g.firstForced+=a.firstForced;g.longForced+=a.longForced;
      for(const [k,v] of Object.entries({guardians,venerables,distinct:Object.keys(a.sg.owned).length,targetBodies:bodies(a.sg,TARGET),
       partnerBodies:bodies(a.sg,PARTNER),targetTraces:a.targetTraces,overflowShards:a.sg.materials.starShards,forced:a.forced}))keep(g.prefix,k,v);}
    }
   }
   assert.deepEqual(acc.smart.sg.owned,st.starGuardians!.owned);
   assert.equal(acc.smart.sg.materials.starShards,st.starGuardians!.materials.starShards);
   assert.equal(acc.smart.targetTraces,st.starGuardians!.materials.traces.shadow);
   assert(draw<100000,'no censored paths');
  }while(draw<limit||ids.some(id=>ks.some(k=>!acc[id].times[k])));
  for(const id of ids){
   const a=acc[id],g=stats[id];
   for(const k of ks){const x=a.times[k]!;keep(g.wait,k,x); if(!g.examples[k]||x>g.examples[k].draw)g.examples[k]={account:i,draw:x};
    if(id!=='smart')keep(g.career,k,acc.smart.times[k]!-x);}
  }
 }
 const out=ids.map(id=>{const g=stats[id];return {id,name:policy[id].name,params:{pool:'standard',...policy[id]},quantiles:list(g.wait),pairedSavingsVsSmart:id==='smart'?{}:list(g.career),
  pity:{guardianHardShare:round(g.hard/g.draws),hardAmongGuardians:round(g.hard/(g.prefix.guardians.reduce((a,b)=>a+b,0))),targetForcedShare:round(g.forced/g.draws),targetForcedPerElite:round(g.forced/g.elites),
   prefix300ForcedReceipts:g.forced,firstForced:g.firstForced,longForced:g.longForced},
  prefix300:list(g.prefix),calendar:Object.fromEntries(Object.entries(g.calendar).map(([w,c])=>[w,Object.fromEntries(Object.entries(c).map(([k,v])=>[k,k.endsWith('Ready')?mean(v):describe(v)]))])),extremes:g.examples};});
 const base=JSON.parse(readFileSync('docs/design/14g4/w1-a/star-summary.json','utf8'));
 assert.equal(base.n,N);assert.equal(base.seed,SEED);
 const std=base.pools.standard;
 const d={id:'default',name:'原版默认八人愿单',params:{pool:'standard',label:'W1-A 同一原生抽取函数、固定种子和日预算实测，非拟合。',targetPolicy:'none'},quantiles:std.waitInUnitDraws,pity:{guardianHardShare:round(std.prefix300.hardPity/std.prefix300.draws),targetForcedShare:0,hardAmongGuardians:std.capShareAmongGuardians},
 calendar:Object.fromEntries(Object.entries(base.calendar).map(([w,c])=>[w,Object.fromEntries(Object.entries(c as Samples).map(([k,v])=>[k,k.endsWith('Ready')?(v as unknown as {mean:number}).mean:v]))])),extremes:std.extremeExamples,prefix300Raw:std.prefix300};
 // Independent W1-A entry sample checks not just an arbitrary smart baseline.
 const entry=JSON.parse(readFileSync('docs/design/14g4/w1-a/entry-summary.json','utf8'));
 assert.equal(entry.n,N);assert.equal(entry.seed,SEED);assert.equal(out[0].calendar.gift.targetReady,entry.policies.pairedThin.unconditionalSuccessFractions['10_target']);
 assert.equal(out[0].calendar.gift.pairReady,entry.policies.pairedThin.unconditionalSuccessFractions['10_pair']);
 return [d,...out];
}
const cases=study();
console.log(JSON.stringify({schema:'14g4/w2-c/1',seed:SEED,n:N,target:TARGET,partner:PARTNER,baseW1A:'docs/design/14g4/w1-a/star-summary.json',smartControl:'pairedThin matches W1-A entry gift',
 budgetLowCapHours:effectiveLowHours(),thresholds,prefixLength:300,cases,trial:trialStudy()},null,2));
