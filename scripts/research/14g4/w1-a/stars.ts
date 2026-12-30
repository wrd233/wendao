import assert from 'node:assert/strict'
import { ELITE_GUARDIAN_IDS, MAX_GUARDIAN_RANK, STAR_CALL_POOLS, STAR_GUARDIAN_MAP, SHARD_EXCHANGE_COST, type GuardianId } from '../../../../src/data/starGuardians'
import { performStarCall, promoteGuardianRank, setFactionPoolConfig, setVenerableTarget } from '../../../../src/engine/starGuardians/engine'
import { accountRng, costs, describe, effectiveLowHours, fixture, N, PARTNER, profileBudgets, RANKS, round, SEED, STREAM, TARGET } from './lib'

type Samples=Record<string,number[]>
const keep=(rec:Samples,k:string,x:number)=>{(rec[k]??=[]).push(x)}
const summarize=(rec:Samples)=>Object.fromEntries(Object.entries(rec).map(([k,v])=>[k,describe(v)]))

export function starStudy(n=N) {
  const pools = {} as Record<string,unknown>, calendar:Record<string,Samples>={}, mixes:Samples={}, allBudgets=Array.from({length:n},(_,i)=>profileBudgets(i))
  for(const pool of ['standard','faction','venerable'] as const){
    const target:GuardianId=pool==='venerable'?'xing_su':TARGET, tg=STAR_GUARDIAN_MAP[target], gate=STAR_CALL_POOLS[pool].pity
    const stat:Samples={}, rates:Samples={}, totals={ draws:0, guardians:0, elites:0, venerables:0, targets:0, firstForced:0, hardPity:0, tenTracePity:0, targetSoft:0, targetHard:0, traces:0, targetTraces:0, guImmortal:0,guVenerable:0,apertureMat:0,sandCyan:0,sandViolet:0,bonusStones:0 }
    const receipts: Record<string,number>={}, examples:Record<string,{account:number,draw:number}>={}
    for(let i=0;i<n;i++){
      const s=fixture()
      s.realmIndex=pool==='standard'?3:5
      s.bestTowerWave=164
      s.immortalSeekTokens=100000
      if(pool!=='standard'){
        if(pool==='faction')Object.assign(s,setFactionPoolConfig(s,'shadow',target))
        else Object.assign(s,setVenerableTarget(s,target)!)
        const sg=s.starGuardians!
        s.starGuardians={...sg,materials:{...sg.materials,factionTickets:100000,starJade:100000}}
      }
      const r=accountRng(i,STREAM[pool]), budget=allBudgets[i], byDraw:Record<number,string[]>={}
      if(pool==='standard')for(const [k,v] of Object.entries(budget))(byDraw[v]??=[]).push(k)
      const need=Object.fromEntries(RANKS.map(rank=>[rank,costs(target,rank)]))
      const ranks:Record<string,number>={}, seen=new Set<GuardianId>(), lastProfile=Math.max(...Object.values(budget))
      let draw=0,bodies=0,traces=0,otherOverflow=0,wait=0,smallWait=0,factionMiss=0,at300hits=0,at300forced=0,at300target=0
      let first=0,firstAny=0,both=0
      while(draw<300 || pool==='standard' && draw<lastProfile || !ranks['r'+MAX_GUARDIAN_RANK]){
        if(draw>=100000)throw Error('simulation bound reached; no censoring or invented completion')
        const batch=performStarCall(s,pool,10,r); assert(batch); Object.assign(s,batch.nextState)
        for(const o of batch.outcomes){
          draw++
          const counted=draw<=300, hit=o.kind==='guardian', firstForced=pool==='standard'&&draw===10&&seen.size===0
          const hard=wait+1===gate, traceHard=pool==='standard'&&smallWait+1>=10&&!hit
          if(counted){
            totals.draws++;totals.guardians+=+hit; totals.elites+=+(hit&&!o.isVenerable); totals.venerables+=+!!o.isVenerable
            totals.targets+=+(o.guardianId===target);totals.firstForced+=+firstForced;totals.hardPity+=+hard;totals.tenTracePity+=+traceHard
            totals.targetHard+=+(hit&&pool==='faction'&&factionMiss>0)
            totals.targetSoft+=+(hit&&pool==='faction'&&!factionMiss&&o.guardianId===target)
            totals.traces+=o.tracesAmount??0; if(o.tracesFaction===tg.faction)totals.targetTraces+=o.tracesAmount??0
            at300hits+=+hit;at300forced+=+hard;at300target+=+(o.guardianId===target)
          }
          if(hard)assert(hit,'hard pity failed')
          if(traceHard)assert((o.tracesAmount??0)>=20)
          if(pool==='faction'&&hit)factionMiss=+(o.guardianId!==target)
          wait=hit?0:wait+1
          smallWait=hit||(o.tracesAmount??0)>=20?0:smallWait+1
          if(hit){seen.add(o.guardianId!); if(!firstAny)firstAny=draw;if(o.guardianId===target){if(!first)first=draw;if(!o.convertedShards)bodies++}else otherOverflow+=o.convertedShards??0}
          if(o.tracesFaction===tg.faction)traces+=o.tracesAmount??0
          if(!both&&seen.has(TARGET)&&seen.has(PARTNER))both=draw
          for(const rank of RANKS){
            const c=need[rank]
            if(!ranks['r'+rank]&&bodies>=c.bodies&&traces>=c.traces)ranks['r'+rank]=draw
            // Optional route: exchange only *other* units’ overflows, never spend the same shard twice.
            if(!ranks['r'+rank+'WithExchange']&&bodies+Math.floor(otherOverflow/SHARD_EXCHANGE_COST[tg.rarity])>=c.bodies&&traces>=c.traces)
              ranks['r'+rank+'WithExchange']=draw
          }
          for(const k of byDraw[draw]??[]){
            const q=calendar[k]??={}
            keep(q,'draws',draw);keep(q,'distinct',seen.size);keep(q,'targetReady',+!!first);keep(q,'pairReady',+!!both);keep(q,'targetBodies',bodies)
            keep(q,'targetTraces',traces);keep(q,'otherOverflowShards',otherOverflow)
            for(const rank of RANKS)keep(q,'rank'+rank+'Ready',+!!ranks['r'+rank])
          }
          if(draw===300){
            keep(rates,'guardianHitsPer300',at300hits);keep(rates,'hardPityPer300',at300forced);keep(rates,'targetPer300',at300target)
            const m=s.starGuardians!.materials
            for(const k of ['guImmortal','guVenerable','apertureMat','sandCyan','sandViolet'] as const)totals[k]+=m[k]
            totals.bonusStones+=s.spiritStones-fixture().spiritStones
          }
        }
      }
      keep(stat,'firstTarget',first);keep(stat,'firstGuardian',firstAny)
      if(pool==='standard'){
        // Do not censor waits after a fast target-max path; carry the exact production stream forward.
        while(!both){const batch=performStarCall(s,pool,10,r);assert(batch);Object.assign(s,batch.nextState);
          for(const o of batch.outcomes){draw++;if(o.guardianId)seen.add(o.guardianId);if(!both&&seen.has(TARGET)&&seen.has(PARTNER))both=draw}
          assert(draw<100000)
        }keep(stat,'firstPair',both)
      }
      for(const [k,v] of Object.entries(ranks))keep(stat,k,v)
      for(const [k,v] of Object.entries({firstTarget:first,r11:ranks['r'+MAX_GUARDIAN_RANK]})){
        if(!examples[k+'Min']||v<examples[k+'Min'].draw)examples[k+'Min']={account:i,draw:v}
        if(!examples[k+'Max']||v>examples[k+'Max'].draw)examples[k+'Max']={account:i,draw:v}
      }
      // Consumed rank costs include actual traces; re-run all pure promotion transactions on real inventories.
      if(i<24){for(let rank=s.starGuardians!.owned[target]!.rank+1;rank<=MAX_GUARDIAN_RANK;rank++){const patch=promoteGuardianRank(s,target);assert(patch);Object.assign(s,patch)}
        assert.equal(s.starGuardians!.owned[target]!.rank,MAX_GUARDIAN_RANK);receipts.verifiedMax=(receipts.verifiedMax??0)+1}
    }
    pools[pool]={target,currency:STAR_CALL_POOLS[pool].currencyName,thresholds:Object.fromEntries(RANKS.map(k=>[k,costs(target,k)])),prefix300:totals,
      expectedPer100:Object.fromEntries(Object.entries(totals).filter(([k])=>k!=='draws').map(([k,v])=>[k,round(v/totals.draws*100)])),
      capShareAmongGuardians:round(totals.hardPity/totals.guardians),prefix300AccountDistribution:summarize(rates),waitInUnitDraws:summarize(stat),extremeExamples:examples,receipts}
  }
  for(const b of allBudgets)for(const [k,v] of Object.entries(b))keep(mixes,k,v)
  return {schema:'14g4/w1-a/stars/1',seed:SEED,n,defaultWishlistCount:8,allElites:ELITE_GUARDIAN_IDS.length,
    lowEffectiveHours:effectiveLowHours(),budget:summarize(mixes),calendar:Object.fromEntries(Object.entries(calendar).map(([k,v])=>[k,summarize(v)])),pools}
}
