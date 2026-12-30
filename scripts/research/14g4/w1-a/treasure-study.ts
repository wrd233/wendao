import assert from 'node:assert/strict'
import { TREASURE_BASE_WEIGHTS,TREASURE_DRAW_COST,DUPLICATE_SHARDS,HEAVEN_EXCHANGE_COST,MAX_ITEM_STARS,TREASURE_POOL,TREASURE_UP_RATE,WISH_WEIGHT } from '../../../../src/data/gacha'
import { drawTreasurePool,grantTreasure,exchangeHeavenShards,setTreasureUp,treasurePityLimits,marketFortune } from '../../../../src/engine/gachaEngine'
import { accountRng,describe,fixture,N,profileBudgets,round,SEED,STREAM } from './lib'

const n=process.argv[2]===undefined?N:Number(process.argv[2]);assert(Number.isSafeInteger(n)&&n>0&&n<=N)
const base=fixture();base.realmIndex=3;base.bestTowerWave=164;base.unlockedSystems=[...new Set([...base.unlockedSystems,'market' as const])]
const typ = ['common','rare','epic','mythic'] as const
const target=TREASURE_POOL.find(x=>x.itemId==='tech_sword_rain_intent')!; assert(target?.rarity==='mythic'&&!target.upperRealm)
const hist={...base,...grantTreasure(base,target).nextState}
assert.equal(setTreasureUp(base,'technique',target.itemId),null)
const eligible=setTreasureUp(hist,'technique',target.itemId);assert(eligible)
const tracked={...hist,...eligible}
const limits=treasurePityLimits(base)
const totals={draws:0, common:0,rare:0,epic:0,mythic:0,epicGuarantee:0,mythicGuarantee:0,new:0,shards:0,swordNoWish:0,swordWithWish:0}
const extra={ onTargetFirst:0,onTargetAfterMiss:0, missesTested:0,escapesAfterMiss:0 }
const stats:Record<string,number[]>={}, calendar:Record<string,Record<string,number[]>>={}
function add(t:Record<string,number[]>,k:string,v:number){(t[k]??=[]).push(v)}
function summary(t:Record<string,number[]>){return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,describe(v)]))}
const poolMap=Object.fromEntries(TREASURE_POOL.map(x=>[x.itemId,x]))
const examples:Record<string,{account:number,draw:number}>={}
for(let i=0;i<n;i++){
  // First ten go to the documented first star call. After market unlock this alternative
  // allocates *subsequent* coffer/offline tokens to treasure instead of more guardians.
  const budget=profileBudgets(i), byDraw:Record<number,string[]>={}
  const held:Record<string,number>={}
  for(const [k,v] of Object.entries(budget))if(k!=='gift'){
    const purse=v-budget.gift,spent=10*Math.floor(purse/10)
    assert(spent>=10);held[k]=purse-spent;(byDraw[spent]??=[]).push(k)
  }
  const last=Math.max(...Object.keys(byDraw).map(Number))
  const s={...base,immortalSeekTokens:last},r=accountRng(i,STREAM.treasury)
  const metric={draws:0,common:0,rare:0,epic:0,mythic:0,new:0,shards:0,epicGuarantee:0,mythicGuarantee:0}, first={epic:0,mythic:0}
  let pe=0,pm=0
  for(let d=0;d<last;d+=10){
    const b=drawTreasurePool(s,10,'token',r);assert(b,'legal treasure purchase refused');Object.assign(s,b.nextState)
    assert.equal(s.immortalSeekTokens,last-d-10)
    for(const item of b.items){
      metric.draws++; const k=item.rarity, ep=k==='epic'||k==='mythic',my=k==='mythic'
      const epGate=pe+1>=limits.epic && pm+1<limits.mythic, myGate=pm+1>=limits.mythic
      assert(!epGate||ep);assert(!myGate||my)
      pe=ep?0:pe+1;pm=my?0:pm+1
      metric[k]++;metric.new+=+item.isNew;metric.shards+=item.shardsGained;metric.epicGuarantee+=+epGate;metric.mythicGuarantee+=+myGate
      if(ep&&!first.epic)first.epic=metric.draws;if(my&&!first.mythic)first.mythic=metric.draws
      if(metric.draws<=50){
        totals.draws++;totals[k]++;totals.epicGuarantee+=+epGate;totals.mythicGuarantee+=+myGate
        totals.new+=+item.isNew;totals.shards+=item.shardsGained
      }
      if(metric.draws<=10 && poolMap[item.itemId].archetype==='sword')totals.swordNoWish++
      for(const name of byDraw[metric.draws]??[]){ const section=calendar[name]??={}
        add(section,'unspentTokens',held[name])
        for(const k of ['draws','mythic','new','shards','mythicGuarantee','epicGuarantee'] as const)add(section,k,metric[k])
      }
      if(metric.draws===50){for(const k of ['epic','mythic','shards','new','mythicGuarantee'] as const)add(stats,'prefix50_'+k,metric[k])}
    }
    assert.equal(s.gacha.pityEpic,pe); assert.equal(s.gacha.pityMythic,pm)
  }
  assert(first.epic&&first.mythic)
  add(stats,'firstEpicOrBetter',first.epic);add(stats,'firstMythic',first.mythic)
  for(const [k,v] of Object.entries(first))if(!examples[k]||examples[k].draw<v)examples[k]={account:i,draw:v}
  // Paired 10 draws only: same sequence and inventory, changes only archetype weighting.
  const wished=drawTreasurePool({...base,wishArchetype:'sword'},10,'token',accountRng(i,STREAM.treasury)); assert(wished)
  totals.swordWithWish+=wished.items.filter(x=>poolMap[x.itemId].archetype==='sword').length
  // Conditions on a mythic occurrence. Starting at the hard boundary is not an estimate of natural mythic drop rate.
  const rt=accountRng(i,STREAM.treasureUp),atPity={...tracked,gacha:{...tracked.gacha,pityMythic:limits.mythic-1}}
  const trial=drawTreasurePool(atPity,1,'token',rt);assert(trial?.items[0].rarity==='mythic')
  if(trial.items[0].onTarget)extra.onTargetFirst++
  else {extra.missesTested++
    const s2={...atPity,...trial.nextState};s2.gacha={...s2.gacha,pityMythic:limits.mythic-1}
    const second=drawTreasurePool(s2,1,'token',rt);assert(second)
    if(second.items[0].onTarget)extra.onTargetAfterMiss++;else extra.escapesAfterMiss++
  }
}
assert.equal(extra.escapesAfterMiss,0)
const overflow=Object.fromEntries(typ.map(rarity=>{
  const item=TREASURE_POOL.find(x=>x.rarity===rarity&&!x.upperRealm && x.kind==='technique')!
  let s={...base}; const gains=[]
  for(let c=0;c<=MAX_ITEM_STARS;c++){const grant=grantTreasure(s,item);Object.assign(s,grant.nextState);gains.push(grant.result.shardsGained)}
  assert.equal(gains.at(-1),DUPLICATE_SHARDS[rarity]);return [rarity,{example:item.itemId,gains}]
}))
const exchanged=exchangeHeavenShards({...base,gacha:{...base.gacha,heavenShards:HEAVEN_EXCHANGE_COST}},target.kind,target.itemId)
assert(exchanged&&exchanged.nextState.gacha?.heavenShards===0)
const output={schema:'14g4/w1-a/treasure/2',seed:SEED,n,fixture:{fortuneAtEntry:marketFortune(base),calendarPolicy:'spend only funded ten-pulls; save remaining 0–9 tokens',wishes:null,activeSchool:base.activeSchoolId,limits,
    nonAscendedPool:TREASURE_POOL.filter(x=>!x.upperRealm).length,historyTarget:target.itemId},
  source:{baseWeights:TREASURE_BASE_WEIGHTS,unitCost:TREASURE_DRAW_COST,wish:WISH_WEIGHT,up:TREASURE_UP_RATE,duplicates:DUPLICATE_SHARDS,exchange:HEAVEN_EXCHANGE_COST},
  prefix50Totals:totals,expectedPer100:Object.fromEntries(Object.entries(totals).filter(([k])=>k!=='draws'&&!k.startsWith('sword')).map(([k,v])=>[k,round(v/totals.draws*100)])),
  swordShareFirst10:{noWish:round(totals.swordNoWish/(10*n)),withWish:round(totals.swordWithWish/(10*n))},
  atMythicBoundary:{...extra,hitShare:round(extra.onTargetFirst/n)},calendar:Object.fromEntries(Object.entries(calendar).map(([k,v])=>[k,summary(v)])),
  accountDistribution:summary(stats),examples,overflow,oneExchange:exchanged.result}
process.stdout.write(JSON.stringify(output,null,2)+'\n')
