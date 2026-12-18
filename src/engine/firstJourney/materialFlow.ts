// Scene/report only. A trace of completed host actions, not a new wallet, writer or persistent save.
import type { GameState } from '../../types/game';
import { ITEM_RESOURCES } from '../itemCatalog';
import { readLifetime, body23 } from '../natalCraft/lifetime/core';

type Amounts = Record<string, number>;
export type FlowCause24 = 'production' | 'fixed' | 'gift' | 'compensation' | 'exchange' | 'spend' | 'surrender';
export interface FlowLine24 { key: string; cause: FlowCause24; amount: number; evidence: string }
export interface MaterialStep24 {
  id: string; atMs: number; before: Amounts; after: Amounts; lines: readonly FlowLine24[];
}
const counters = new Set(['arenaPrestige','bodyTemperExp','pillRefinedEssence','pendingCuratedPicks','bossBreakStacks','longevityChests']);
const quality = (v:number) => Number.isFinite(v) && v >= 0;
const tolerance = (x:number,y:number) => Math.max(1e-8,Number.EPSILON*16*Math.max(1,Math.abs(x),Math.abs(y)));
const near = (x:number,y:number) => Math.abs(x-y) <= tolerance(x,y);
const empty = ():Amounts => Object.create(null);
const total = (s:Amounts,k:string) => s[k] ?? 0;
const sign = (c:FlowCause24) => c==='spend'||c==='surrender' ? -1 : 1;
const causes:readonly FlowCause24[]=['production','fixed','gift','compensation','exchange','spend','surrender'];

/** Distinct forms and IDs are not flattened into purchasing power. In particular,
 * credit vouchers, raw herbs, seeds, blueprints, used hearths and merit are not exchangeable balances. */
export function readMaterialStock24(s:GameState):Amounts {
  const v=empty();
  for(const [id,spec] of Object.entries(ITEM_RESOURCES)){
    if(!counters.has(id)) v['wallet:'+id]=spec.read(s);
  }
  Object.assign(v,{
    'counter:arenaPrestige':ITEM_RESOURCES.arenaPrestige.read(s),'counter:bodyTemperExp':s.bodyTemperExp,
    'counter:pillRefinedEssence':s.pillRefinedEssence,'charge:bossBreakStacks':s.bossBreakStacks,
    'right:pendingCuratedPicks':Number(!!s.pendingCuratedPick)+s.queuedCuratedPicks.length,
    'charge:heartDemon':s.heartDemon, 'charge:pillToxicity':s.pillToxicity,
    'credit:freeRerolls':s.bazaar.freeRerolls,'credit:recruitRefreshes':s.sect.freeRecruitRefreshes??0,
    'fragment:gatheringEmbers':s.bazaar.gathering?.embers??0, 'charge:timeWarpRemainingSec':s.timeWarpRemainingSec,
    'remainder:caveStone':s.caveStoneCarry,'remainder:dispatchStone':s.dispatchStoneCarry,
    'reserved:alchemyBatch':Number(s.alchemy.batch!==null),
  });
  function group(name:string,record:Record<string,number|undefined>|undefined){
    for(const [id,n] of Object.entries(record??{})) if(n!==undefined)v[name+':'+id]=n;
  }
  group('remainder:tower',{...s.towerAuto.bankedLoot});group('origin:combinedFinePills',s.combinedFinePills);
  for(const [family,ids] of Object.entries({techniqueManuals:s.techniqueManuals,curio:s.ownedCurios,starCore:s.ownedStarCores,spiritFire:s.spiritFires})){
    for(const id of ids)v['entitlement:'+family+':'+id]=1;
  }
  group('herb',s.herbs); group('pill',s.pills); group('seed',s.bazaar.seeds); group('scroll',s.bazaar.scrolls);
  group('blueprint',s.bazaar.blueprints);group('chest',s.longevityChests);group('legacy',{...s.sectLegacySupplies});
  // These are relationship scores / per-temple rights, never smeltable currency.
  group('favor',s.bazaar.gathering?.favor);
  const b=readLifetime(s);group('credit:legacyStar',b.legacyStars);group('credit:legacyRefine',b.legacyRefine);
  for(const o of b.items) if(body23(o)) v['original:'+o.id]=1;
  for(const o of s.pocketCores) v['core:'+o.id]=1;
  return v;
}

function verifyBalances(v:Amounts,label:string){
  for(const [k,n] of Object.entries(v)) if(!k.trim()||!quality(n)) throw Error('material.balance:'+label+':'+k);
}

/** Input lines describe independently observed gross payers/payees. A net-only change is
 * deliberately left unknown, even if positive. Same-bucket debits and credits can offset exactly.
 * after always comes from a fresh read of the actual owner after the accepted action. */
export function reconcileMaterialTrace24(initial:Amounts,startMs:number,steps:readonly MaterialStep24[]) {
  verifyBalances(initial,'opening');
  if(!Number.isSafeInteger(startMs))throw Error('material.start');
  const rows=new Map<string,{key:string;opening:number;ending:number;production:number;fixed:number;gift:number;compensation:number;
    exchange:number;spend:number;surrender:number;unknownNet:number;unknownSteps:number;firstReceivedMs:number|null;firstUseMs:number|null;firstClassifiedCreditMs:number|null;firstSeenHeldByMs:number|null;unclassifiedEarlierGain:boolean}>();
  const row=(k:string)=>{
    let a=rows.get(k);if(!a){a={key:k,opening:total(initial,k),ending:total(initial,k),production:0,fixed:0,gift:0,compensation:0,
      exchange:0,spend:0,surrender:0,unknownNet:0,unknownSteps:0,firstReceivedMs:total(initial,k)>0?startMs:null,firstUseMs:null,firstClassifiedCreditMs:null,firstSeenHeldByMs:total(initial,k)>0?startMs:null,unclassifiedEarlierGain:false};rows.set(k,a);}
    return a;
  };
  Object.keys(initial).forEach(row);
  const seen=new Set<string>(); let last=initial,clock=startMs;
  for(const step of steps){
    if(!step.id.trim()||seen.has(step.id))throw Error('material.duplicate:'+step.id);
    if(!Number.isSafeInteger(step.atMs)||step.atMs<clock)throw Error('material.time:'+step.id);
    seen.add(step.id);clock=step.atMs;verifyBalances(step.before,step.id);verifyBalances(step.after,step.id);
    for(const k of new Set([...Object.keys(last),...Object.keys(step.before)]))
      if(!near(total(last,k),total(step.before,k)))throw Error('material.chain:'+step.id+':'+k);
    const gross=empty();
    for(const line of step.lines){
      if(!line.key.trim()||!line.evidence.trim()||!quality(line.amount)||line.amount===0||!causes.includes(line.cause))throw Error('material.invalid-line:'+step.id);
      const k=line.key;gross[k]=total(gross,k)+sign(line.cause)*line.amount;
      const a=row(k);a[line.cause]+=line.amount;
      if(sign(line.cause)>0){
        if(a.firstClassifiedCreditMs===null)a.firstClassifiedCreditMs=clock;
        if(a.firstReceivedMs===null&&!a.unclassifiedEarlierGain)a.firstReceivedMs=clock;
      }
      if(line.cause==='spend'&&a.firstUseMs===null)a.firstUseMs=clock;
    }
    for(const k of new Set([...Object.keys(step.before),...Object.keys(step.after),...Object.keys(gross)])){
      const delta=total(step.after,k)-total(step.before,k),a=row(k);
      if(Object.hasOwn(gross,k)){if(!near(delta,gross[k]))throw Error('material.conservation:'+step.id+':'+k);}
      else if(!near(delta,0)){a.unknownNet+=delta;a.unknownSteps++;if(delta>0&&a.firstReceivedMs===null)a.unclassifiedEarlierGain=true;}
      a.ending=total(step.after,k);
      if(a.ending>0&&a.firstSeenHeldByMs===null)a.firstSeenHeldByMs=clock;
    }
    last=step.after;
  }
  return [...rows.values()].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0).map(a=>{
    const available=a.opening+a.production+a.gift+a.compensation+a.fixed+a.exchange;
    const accounted=available+a.unknownNet-a.spend-a.surrender;
    if(!near(accounted,a.ending))throw Error('material.total:'+a.key);
    return {...a,useShare:a.unknownSteps||!available?null:a.spend/available,
      firstToUseMs:a.firstReceivedMs!==null && a.firstUseMs!==null?a.firstUseMs-a.firstReceivedMs:null,
      unspentAtCutoff:a.ending,neverSpentInWindow:a.spend===0&&a.unknownSteps===0};
  });
}
