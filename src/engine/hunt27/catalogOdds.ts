import type { GameState } from '../../types/game';
import type { MarketRarity } from '../../types/market';
import { TREASURE_RARITIES as tiers, TREASURE_BASE_WEIGHTS, TREASURE_POOL, TREASURE_UP_RATE, type TreasureItem } from '../../data/gacha';
import { schoolRankScale } from '../../data/schools';
import { hasTalent } from '../talentEngine';
import { marketFortune, treasurePityLimits, treasureUpStatus, wishWeight } from '../gachaEngine';

/** Exact measure of the public decision intervals of ONE paid draw, not the next random
 * value. A tracked miss redistributes only among the same kind. No sampler is called. */
export function drawDistribution27(s:GameState) {
  const limits=treasurePityLimits(s), fortune=marketFortune(s);
  const bump=hasTalent(s,'fortune_embodied')||hasTalent(s,'fortune_weapon')?Math.min(1,.24*fortune):0;
  const weights={...TREASURE_BASE_WEIGHTS,epic:TREASURE_BASE_WEIGHTS.epic+4*fortune,mythic:TREASURE_BASE_WEIGHTS.mythic+fortune};
  const mass:Record<MarketRarity,number>={common:0,rare:0,epic:0,mythic:0};
  if(s.gacha.pityMythic+1>=limits.mythic)mass.mythic=1;
  else {
    const available:readonly MarketRarity[]=s.gacha.pityEpic+1>=limits.epic?tiers.slice(2):tiers;
    const total=available.reduce((n,k)=>n+weights[k],0);
    for(const k of available){
      const p=weights[k]/total, upgrade=k==='mythic'?0:bump;
      mass[k]+=p*(1-upgrade);
      if(upgrade)mass[tiers[tiers.indexOf(k)+1]]+=p*upgrade;
    }
  }
  const result=new Map<string,number>();
  const add=(id:string,p:number)=>result.set(id,(result.get(id)??0)+p);
  const weight=(c:TreasureItem)=>wishWeight(c.archetype,s.wishArchetype)*
    (s.activeSchoolId==='qingyun'&&c.archetype==='sword'?1+.45*schoolRankScale(s.schoolRank):1);
  for(const tier of tiers){
    if(!mass[tier])continue;
    const pool=TREASURE_POOL.filter(c=>c.rarity===tier&&(!c.upperRealm||s.ascensionCount>0));
    const sum=pool.reduce((n,c)=>n+weight(c),0);
    for(const c of pool){
      const p=mass[tier]*weight(c)/sum;
      const a=treasureUpStatus(s,c.kind),b=treasureUpStatus(s,c.kind==='relic'?'technique':'relic');
      const preferred=a?.rarity===tier?a:null, alt=b?.rarity===tier?b:null;
      const track=preferred?.missed?preferred:alt?.missed?alt:preferred??alt;
      if(!track){add(c.itemId,p);continue;}
      const hit=track.missed>=1?1:TREASURE_UP_RATE;
      add(track.itemId,p*hit);
      if(hit===1)continue;
      if(c.itemId!==track.itemId){add(c.itemId,p*(1-hit));continue;}
      const others=pool.filter(x=>x.kind===track.kind&&x.itemId!==track.itemId),den=others.reduce((n,x)=>n+weight(x),0);
      for(const x of others)add(x.itemId,p*(1-hit)*weight(x)/den);
    }
  }
  // All branches can converge on one tracked species. Summing their binary
  // fractions can otherwise expose 1.0000000000000002 as an impossible rate.
  for(const [id,probability] of result)result.set(id,Math.max(0,Math.min(1,probability)));
  return result;
}
