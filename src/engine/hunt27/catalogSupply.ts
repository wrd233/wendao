import type { GameState } from '../../types/game';
import { BAZAAR_PRODUCT_MAP, ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { FRAGMENT_RELIC, FRAGMENTS_PER_RELIC, JOURNEY_EVENTS } from '../../data/clones';
import { SYNTHESIS_RECIPES } from '../../data/curios';
import { TREASURE_POOL, HEAVEN_EXCHANGE_COST } from '../../data/gacha';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { singularityActive } from '../../data/singularities';
import { canForgeFragmentRelic, resolveJourney, rivalBid } from '../cloneEngine';
import { bazaarClue, marketSlot } from '../bazaarEngine';
import { synthesizeRecipe } from '../curioEngine';
import { CURATED_OPTION_MAP } from '../curatedPickEngine';
import { exchangeHeavenShards, treasureDrawUnitCost } from '../gachaEngine';
import { smithPrice24 } from '../natalCraft/growth/training';
import { readLifetime } from '../natalCraft/lifetime/core';
import { sideQuestView } from '../questEngine';
import type { CatalogContext27, RelicRoute27 } from './catalogTypes';

export function supplyCatalog27(s:GameState,k:string,context:CatalogContext27,odds:ReadonlyMap<string,number>) {
  const rows:RelicRoute27[]=[],shop=s.unlockedSystems.includes('market');
  const item=TREASURE_POOL.find(x=>x.itemId===k&&x.kind==='relic'),p=odds.get(k)??0;
  const known=s.historicalRelics.includes(k)||s.ownedRelics.includes(k);
  const payout='native grant: new body, rematerialize one identified carry, or duplicate star/refine/essence; not always a new original';
  if(k==='relic_wooden_sword')rows.push({channel:'birth',action:'createInitialState',stage:'first life creation',state:'paid',probability:1,
    basis:'starting endowment, not a repeatable command in the current life',limit:'one starter; reincarnation echoes distinct',destination:'starting weapon'});
  // A legal observed species may be set as a target by historical ownership even if
  // its untracked entry is not in the base pool: expose current tracked law, never a pseudo listing.
  if(item||p>0){
    const stones=treasureDrawUnitCost(s,'stones'),tokens=treasureDrawUnitCost(s,'token');
    const can=shop&&(s.spiritStones>=stones||s.immortalSeekTokens>=tokens)&&p>0;
    rows.push({channel:'market-draw',action:'drawTreasurePool',state:can?'opportunity':'closed',stage:'market open; upper pool after first ascension',
      probability:can?p:0,basis:'one fully paid independent market draw; rarity, fortune, pity, kind, track, misses, wish and school weighted',
      limit:'paid each time; opening catalogue cannot reroll',destination:payout,cost:{stones,tokens},gate:{conditionalProbability:p,costAlternatives:[{stones},{tokens}]}});
    if(item?.rarity==='mythic'){
      const buy=exchangeHeavenShards(s,'relic',k);
      rows.push({channel:'shard-exchange',action:'exchangeHeavenShards',stage:'market; mythic in actual exchange pool; upper rank if specified',
        state:buy?'available':'closed',probability:buy?1:0,basis:'native quote rejects a duplicate which only yields shards',
        limit:'12 shards each success; saturated duplicate blocked',destination:payout,cost:{heavenShards:HEAVEN_EXCHANGE_COST}});
    }
  }
  const option='relic:'+k;
  if(Object.hasOwn(CURATED_OPTION_MAP,option)){
    const head=s.pendingCuratedPick?.optionIds.includes(option)??false;
    rows.push({channel:'old-choice',action:'resolveCuratedPick',stage:'this exact option displayed at head of a live right',
      state:head?'available':'closed',probability:head?1:0,basis:'choose displayed option; never samples deferred queue or asserts item in future box',
      limit:'one consumption of head right; other offered items forfeited',destination:payout,gate:{optionId:option,visible:head}});
  }
  for(const product of Object.values(BAZAAR_PRODUCT_MAP).filter(x=>x.category==='relic-blank'&&x.targetId===k)){
    const now=context.nowMs,openNow=now!==undefined&&Number.isSafeInteger(now)&&now>=0;
    const indexes=s.bazaar.slots.flatMap((x,i)=>x.productId===product.id?[i]:[]);
    if(s.bazaar.oddity?.slot.productId===product.id&&openNow)indexes.push(ODDITY_SLOT_INDEX);
    const offers=indexes.flatMap(index=>{
      const clue=index===ODDITY_SLOT_INDEX?bazaarClue(s):undefined;
      const slot=marketSlot(s.bazaar,index,openNow?now:0,!!clue||singularityActive(s,'market_tycoon'));
      return slot&&!slot.sold?[{index,price:slot.price,available:shop&&(!clue||clue.verified)&&s.spiritStones>=slot.price}]:[];
    });
    const stocked=offers.find(x=>x.available);
    rows.push({channel:'bazaar-stock',action:'buyBazaarSlot',stage:'market; actual listed rare wares',state:stocked?'available':'closed',probability:stocked?1:0,
      basis:'only quoted unsold slots; an unlocked oddity requires caller wall clock and verified clue; restock chance not promised',limit:'once per unsold slot',
      destination:payout,cost:stocked?{stones:stocked.price}:undefined,gate:{sku:product.id,offers,oddityTimeKnown:openNow}});
  }
  for(const recipe of SYNTHESIS_RECIPES.filter(x=>x.output[0]==='relic'&&x.output[1]===k)){
    const ok=!!synthesizeRecipe(s,recipe.id);
    const cost=Object.fromEntries(recipe.materials.map(([kind,id,n])=>typeof id==='number'?[kind,id]:[kind+':'+id,n??0]));
    rows.push({channel:'synthesis',action:'synthesizeRecipe',stage:'market dao 2, realm '+Math.max(3,recipe.realm),state:ok?'available':'closed',probability:ok?1:0,
      basis:'actual unmodified synthesis reads all resource lines, realm and prior holding',limit:'while lacking true species; no repeat while held',
      destination:'collected relic or rematerialized original; NOT an extra smith blank',cost,gate:{recipeId:recipe.id,realm:recipe.realm}});
  }
  if(k===FRAGMENT_RELIC){
    const ok=canForgeFragmentRelic(s);
    rows.push({channel:'clone-fragments',action:'forgeFragmentRelic',stage:'realm 5, clone slot opens',state:ok?'available':'closed',probability:ok?1:0,
      basis:'real fragments and no true seal held',limit:'does not mint a second while held',cost:{fragments:FRAGMENTS_PER_RELIC},
      destination:'collected seal or rematerialized original'});
  }
  for(const e of JOURNEY_EVENTS){
    if(e.kind!=='auction'||e.reward.relicId!==k)continue;
    const notices=[...s.clones.notices,...(s.clones.urgentNotice?[s.clones.urgentNotice]:[])].filter(n=>n.eventId===e.id);
    const terms=notices.flatMap(n=>{
      const bid=rivalBid(e,n.serial)+e.increment;
      return [{decision:{bid},price:bid},{decision:{pressure:true as const},price:Math.ceil(e.reserve/2)}]
        .flatMap(({decision,price})=>resolveJourney(s,n.serial,decision)?[{serial:n.serial,decision,price}]:[]);
    });
    rows.push({channel:'clone-auction',action:'settleJourney',stage:'realm 5, travel produces persisted '+e.id+' letter',state:terms.length?'available':'closed',
      probability:terms.length?1:0,basis:'only already present valid serial, real bid or pressure; unopened letters are not rolled by this view',
      limit:'one settlement of that serial; true copies block repeated purchase',destination:'original; pressure also adds heart demon',gate:{eventId:e.id,terms}});
  }
  for(const q of sideQuestView(s).filter(q=>q.reward[0]==='relic'&&q.reward[1]===k)){
    const next=q.claimed===q.goals.length-1&&q.ready,paid=q.claimed>=q.goals.length;
    rows.push({channel:'side-quest',action:'claimSideQuestStage',stage:q.metric+':'+q.goals.join('/'),state:paid?'paid':next?'available':'closed',
      probability:next?1:0,basis:'only last ready stage, not first or middle wallet reward',limit:'one final reward per eligible quest chain',destination:payout,
      gate:{questId:q.id,current:q.current,claimed:q.claimed,goals:q.goals}});
  }
  if(isStock(k)){
    const book=readLifetime(s),material=ore[k];
    for(const method of ['field','directed'] as const){
      const price=smithPrice24(method);
      const eligible=(known||k==='relic_wooden_sword')&&(method!=='directed'||s.realmIndex>=2)&&s.spiritStones>=price.stones&&
        (s.herbs[material]??0)>=price.units&&!s.pendingDestinyChoices.length&&!s.tribulation&&!s.refiningTrial&&!s.ascensionTrial&&
        !s.tribulationResult&&!s.refiningResult&&!s.ascensionResult&&s.pendingRelicRoll?.relicId!==k&&
        book.items.length<384&&book.seq<1e9&&(book.smith?.n??0)<1e9;
      rows.push({channel:'smith-'+method,action:'previewOriginalAction23 / commitOriginalAction23',stage:method==='directed'?'known pattern, realm 2':'known pattern; bamboo from birth',
        state:eligible?'available':'closed',probability:eligible?1:0,basis:'valid native target for directed, keep=all: species only; no next innate/target result disclosed',
        limit:'each attempt consumes current recipe; keep=special may reserve material instead; cap and ritual guards rechecked on commit',
        destination:'distinct paid smith original when keep=all; never an automatically granted first clear',cost:{stones:price.stones,[material]:price.units},
        gate:{material,method,known,keep:'all'}});
    }
  }
  return rows;
}
