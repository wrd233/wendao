/** Actual paid gacha, duplicate, protected disassembly and shard redemption; synthetic catalogue maturity. */
declare const process:{argv:readonly string[]};
function assert(value:unknown,why:string):asserts value { if(!value)throw Error(why); }
function equal<A,B>(a:A,b:B,why:string){if(!Object.is(a,b))throw Error(why+': '+JSON.stringify([a,b]));}
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { TREASURE_POOL,MAX_ITEM_STARS,HEAVEN_EXCHANGE_COST } from '../../../../src/data/gacha';
import { drawTreasurePool,grantTreasure,treasureDrawUnitCost,treasurePityLimits,exchangeHeavenShards } from '../../../../src/engine/gachaEngine';
import { dissolveIdleRelic } from '../../../../src/engine/gearDepthEngine';
import { applyGrowth } from '../../../../src/engine/natalCraft/growth';
import { projectLifetime,readLifetime } from '../../../../src/engine/natalCraft/lifetime/core';
import { REALMS } from '../../../../src/data/realms';
import { seededRandom } from '../../../../src/utils/random';
import type { GameState } from '../../../../src/types/game';
import matrix from '../../../../docs/design/14g4/w2-a/matrix.json';
// Nearest-rank quantiles, like the Wave 1 arms, but no other research entry point is needed.
function describe(values:readonly number[]){
  assert(values.length>0&&values.every(Number.isFinite),'finite nonempty sample');
  const a=[...values].sort((x,y)=>x-y),n=a.length,mean=a.reduce((s,x)=>s+x,0)/n,k=Math.max(1,Math.ceil(n/100));
  const round=(v:number)=>Number(v.toFixed(5));
  return {n,min:a[0],...Object.fromEntries([1,10,25,50,75,90,99].map(p=>['p'+String(p).padStart(2,'0'),a[Math.ceil(n*p/100)-1]])),
    max:a[n-1],mean:round(mean),variance:round(a.reduce((s,v)=>s+(v-mean)**2,0)/n),
    low1Mean:round(a.slice(0,k).reduce((s,v)=>s+v,0)/k),high1Mean:round(a.slice(-k).reduce((s,v)=>s+v,0)/k)};
}
const T=1800000000000,SEED=0x14d40b18;
function blank(ascended:boolean):GameState{
  const r=ascended?11:8,s=createGrandInitialState(T);
  return {...s,ascensionCount:ascended?1:0,realmIndex:r,bestTowerWave:ascended?651:465,
    unlockedSystems:[...new Set([...REALMS[r].unlocksSystems,'market' as const])],spiritStones:3000,
    immortalSeekTokens:0,relicEssence:0};
}
function ready(s:GameState,omit?:string){
  let v=s;for(const item of TREASURE_POOL.filter(it=>(!it.upperRealm||s.ascensionCount>0)&&it.itemId!==omit)){
    for(let i=0;i<MAX_ITEM_STARS+2;i++){
      const held=item.kind==='relic'?v.ownedRelics:v.unlockedTechniques,stars=item.kind==='relic'?v.relicStars:v.techniqueStars;
      if(held.includes(item.itemId)&&(stars[item.itemId]??1)>=MAX_ITEM_STARS&&!v.starterReplicaIds.includes(item.itemId))break;
      const g=grantTreasure(v,item);v={...v,...g.nextState};
    }
    equal((item.kind==='relic'?v.relicStars:v.techniqueStars)[item.itemId],MAX_ITEM_STARS,'saturate real catalogue');
  }
  return {...v,gacha:{...s.gacha,heavenShards:0},spiritStones:3000,relicEssence:0};
}
function ten(s:GameState,i:number){const rng=seededRandom((SEED^Math.imul(i+1,0x9e3779b9))>>>0);
  const z=drawTreasurePool(s,10,'stones',rng);assert(z,'prefunded real ten-draw');return {result:z.items,state:{...s,...z.nextState}};}
function distribution(n:number,start:GameState){
  const essence=[],shards=[],newItems=[];let epicAtDraw10=0,mythicInBatch=0,abovePassive=0;
  const cost=treasureDrawUnitCost(start,'stones')*10;
  const pass=matrix.rows.find(r=>r.id==='relicEssence')!.cells.find(c=>c.stage===(start.ascensionCount?'end':'late'))!.stock8h;
  for(let i=0;i<n;i++){
    const {result,state}=ten(start,i);equal(start.spiritStones-state.spiritStones,cost,'exact fee');
    essence.push(state.relicEssence-start.relicEssence);shards.push(state.gacha.heavenShards-start.gacha.heavenShards);
    newItems.push(result.filter(x=>x.isNew).length);abovePassive+=Number(state.relicEssence-start.relicEssence>pass!);
    epicAtDraw10+=Number(result.slice(0,9).every(x=>x.rarity!=='mythic'&&x.rarity!=='epic'));
    mythicInBatch+=Number(result.some(x=>x.rarity==='mythic'));
  }
  return {n,cost,essence:describe(essence),shards:describe(shards),newItems:describe(newItems),
    passive8hReference:pass,probExceed8h:abovePassive/n,hardEpicOrBetterOnDraw10:epicAtDraw10/n,
    hardMythicOnDraw50InThisFreshTen:0,anyMythic:mythicInBatch/n};
}
function gatesAndRedemption(){
  const base=blank(false),cost=treasureDrawUnitCost(base,'stones')*10;
  const target=TREASURE_POOL.find(x=>x.kind==='relic'&&x.rarity==='mythic'&&!x.upperRealm)!;
  const upperOnly=TREASURE_POOL.find(x=>x.kind==='relic'&&x.upperRealm&&x.rarity==='mythic')!;
  const near=ready(base,target.itemId);const current=ready(base);const reopen=[];
  for(const track of [false,true]){const src=track?{...near,...projectLifetime(near,readLifetime(near))}:near;
  for(let i=0;i<1000;i++){
    const {result,state}=ten(src,i);if(state.ownedRelics.includes(target.itemId)||state.gacha.heavenShards<HEAVEN_EXCHANGE_COST)continue;
    const pay=exchangeHeavenShards(state,'relic',target.itemId);assert(pay?.result.isNew,'shards buy the missing actual body');
    const got={...state,...pay.nextState},o=readLifetime(got).items.find(x=>x.species===target.itemId&&x.phase==='body'&&x.owner==='self');
    assert(o,'new body exists');const reclaim=applyGrowth(got,{kind:'reclaim',objectId:o.id});
    const eligible=exchangeHeavenShards({...got,gacha:{...got.gacha,heavenShards:HEAVEN_EXCHANGE_COST}},upperOnly.kind,upperOnly.itemId);
    const split=dissolveIdleRelic(got,target.itemId);const afterSplit=split?{...got,...split}:got;
    reopen.push({account:i,trackedBeforeDraw:!!src.relicLifetime,paid:src.spiritStones-state.spiritStones,batchNew:result.filter(x=>x.isNew).length,shards:state.gacha.heavenShards,
      duplicateEssence:state.relicEssence-near.relicEssence,exchange:{id:target.itemId,isNew:pay.result.isNew,
        shardsPaid:state.gacha.heavenShards-got.gacha.heavenShards,stonesAfterBoth:got.spiritStones,
        directEssenceOnNew:got.relicEssence-state.relicEssence,speciesDissolveDenied:!split,essenceAfterDissolve:afterSplit.relicEssence-got.relicEssence,secondSpeciesDissolveDenied:!dissolveIdleRelic(afterSplit,target.itemId),
        namedReclaimDenied:!reclaim.ok},upperBeforeAscensionRejected:!eligible});
    break;
  }
  }
  equal(reopen.length,2,'deterministic missing-target branches');
  const saved={...current,gacha:{...current.gacha,heavenShards:HEAVEN_EXCHANGE_COST}};
  return {marketClosed:!drawTreasurePool({...base,unlockedSystems:base.unlockedSystems.filter(x=>x!=='market')},10,'stones',seededRandom(SEED)),
    oneStoneShort:!drawTreasurePool({...base,spiritStones:cost-1},10,'stones',seededRandom(SEED)),completeTargetRefused:!exchangeHeavenShards(saved,target.kind,target.itemId),reopen};
}
export function legacyGold(n:number){
  assert(Number.isInteger(n)&&n>0&&n<=10000,'sample size');const arms=[];
  for(const upper of [false,true]){const fresh=blank(upper),cap=ready(fresh);const stage=upper?'end':'late';
    const stones=matrix.rows.find(x=>x.id==='spiritStones')!.cells.find(c=>c.stage===stage)!;const price=10*treasureDrawUnitCost(fresh,'stones');
    arms.push({stage,upper,availableSKUs:TREASURE_POOL.filter(x=>!x.upperRealm||upper).length,
      input: {price,stoneRate:stones.rate,secondsToFund:price/stones.rate!*3600,pity:treasurePityLimits(fresh)},
      fresh:distribution(n,fresh),fiveStars:distribution(n,cap)});
  }
  return {seed:SEED,n,scope:'Four paired fixture arms, first ten from zero pity, ordinary stone price, no fortune-pity talent or renewal, 8h passive R8/late and R11/end anchors; true production transfers.',arms,controls:gatesAndRedemption()};
}

const take=process.argv[2]===undefined?10000:Number(process.argv[2]);
const now=Date.now,originalRandom=Math.random;try {Date.now=()=>T;Math.random=seededRandom(SEED);console.log(JSON.stringify(legacyGold(take),null,2));} finally{Date.now=now;Math.random=originalRandom;}
