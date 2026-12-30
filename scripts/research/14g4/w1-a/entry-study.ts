import assert from 'node:assert/strict'
import { REGULAR_FACTIONS, STAR_CALL_POOLS } from '../../../../src/data/starGuardians'
import { DAO_MASTERY_EXP_THRESHOLDS } from '../../../../src/data/playerLoopContract'
import { performStarCall,setFactionPoolConfig,setGuardianWishlist,starPoolUnlocked,towerGuardianMilestoneRewards,readStarGuardians } from '../../../../src/engine/starGuardians/engine'
import { buyWorldBossShopItemPatch,readWorldBossState,WORLD_BOSS_SHOP_ITEMS } from '../../../../src/engine/worldBossMetaEngine'
import { accountRng,describe,fixture,N,PARTNER,round,SEED,STREAM,TARGET } from './lib'

const n=process.argv[2]===undefined?N:Number(process.argv[2]);assert(Number.isSafeInteger(n)&&n>0&&n<=N)
const pulse=towerGuardianMilestoneRewards(0,164) // one-time ceiling at 4-14; not an hourly rate
const result:Record<string,unknown>={}
for(const policy of ['default','oneInShadow','onlyMarkedThin','pairedThin','savedFactionTickets'] as const){
 const count=policy==='savedFactionTickets'?pulse.factionTickets:30
 assert(count%10===0)
 const firstTarget:number[]=[],prefix:Record<string,number[]>={},stops=[10,30,count].filter((v,i,a)=>a.indexOf(v)===i)
 for(let i=0;i<n;i++){
  const s=fixture();s.realmIndex=3;s.bestTowerWave=164;s.immortalSeekTokens=count
  if(policy==='oneInShadow'){Object.assign(s,setGuardianWishlist(s,'shadow',[TARGET]))}
  if(policy==='onlyMarkedThin'||policy==='pairedThin'){
    for(const f of REGULAR_FACTIONS) Object.assign(s,setGuardianWishlist(s,f,f==='shadow'?[TARGET]:policy==='pairedThin'&&f==='domains'?[PARTNER]:[]))
  }
  if(policy==='savedFactionTickets'){
    // Star practice T2 actually earned before this counterfactual spend, not granted by reaching 4-14.
    s.daoMastery={exp:{talent_sovereign:DAO_MASTERY_EXP_THRESHOLDS[2]},naturalTier:{talent_sovereign:2}}
    assert(starPoolUnlocked(s,'faction'));Object.assign(s,setFactionPoolConfig(s,'shadow',TARGET))
    const sg=readStarGuardians(s);s.starGuardians={...sg,materials:{...sg.materials,factionTickets:count}}
  }
  const r=accountRng(i,policy==='savedFactionTickets'?STREAM.faction:STREAM.standard),seen=new Set<string>();let draws=0,first=0,goal=0
  while(draws<count){const q=performStarCall(s,policy==='savedFactionTickets'?'faction':'standard',10,r);assert(q);Object.assign(s,q.nextState)
    for(const o of q.outcomes){draws++;if(o.guardianId){seen.add(o.guardianId);if(!first)first=draws;if(o.guardianId===TARGET&&!goal)goal=draws}
      if(stops.includes(draws))for(const [k,value] of Object.entries({any:!!first,target:!!goal,pair:seen.has(TARGET)&&seen.has(PARTNER)}))
        (prefix[draws+'_'+k]??=[]).push(+value)
    }
  }
  if(goal)firstTarget.push(goal)
 }
 result[policy]={horizon:count,reached:firstTarget.length,notReached:n-firstTarget.length,
   observedFirstTargetAmongHits:firstTarget.length?describe(firstTarget):null,unconditionalSuccessFractions:Object.fromEntries(Object.entries(prefix).map(([k,values])=>[k,round(values.reduce((a,b)=>a+b,0)/n)]))}
}
const directional=Object.fromEntries(([TARGET,'xing_su'] as const).map(id=>{
  const s=fixture();s.realmIndex=5;s.bestTowerWave=164
  const item=WORLD_BOSS_SHOP_ITEMS.find(x=>x.id==='fragment_'+id)!;assert(item?.fragments)
  const amount=item.cost*item.fragments
  s.worldBoss={...readWorldBossState(s,1700000000000),crystals:amount}
  for(let k=0;k<item.fragments;k++){assert(!s.starGuardians?.owned[id]);const p=buyWorldBossShopItemPatch(s,item.id);assert(p);Object.assign(s,p)}
  assert(s.starGuardians?.owned[id]);assert.equal(s.worldBoss.crystals,0)
  return [id,{crystalsPerShard:item.cost,shardsPerBody:item.fragments,costPerBody:amount,firstBodyRank:s.starGuardians.owned[id]!.rank}]
}))
const bounds=Object.fromEntries(Object.entries(STAR_CALL_POOLS).map(([id,c])=>{
 const p=c.baseEliteRate+c.baseVenerableRate,t=c.pity
 return [id,{sourcePity:t,naturalAnyChance:p,noCapMeanSpacing:round(1/p),ordinaryRenewalMeanSpacing:round((1-(1-p)**t)/p),
  ordinaryCapSharePerRenewal:round((1-p)**(t-1)),noCapTailBeyondHard:round((1-p)**t)}]
}))
process.stdout.write(JSON.stringify({schema:'14g4/w1-a/entry/1',seed:SEED,n,threshold:164,uncappedFirstClearPulse:pulse,policies:result,
  directional,closedFormStationary:bounds,starterTenthGuaranteedProbability:round((1-STAR_CALL_POOLS.standard.baseEliteRate-STAR_CALL_POOLS.standard.baseVenerableRate)**9)},null,2)+'\n')
