// Read on the cave / arena / final-pass sheet, not at boot. No purchases, rewards or writes.
import type { GameState } from '../../types/game';
import { ARENA_MASTER_MAP } from '../../data/arena';
import { CAVE_BUILDING_MAP, type WONDER_SOURCES } from '../../data/buildings';
import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { VOID_REALM_INDEX, IMMORTAL_REALM_INDEX } from '../../data/realms';
import { caveBuildCost, evaluateGameCave, type GridPosition } from '../caveGrid';
import { caveOccupants, cavePositionKey, footprintAt } from '../caveFootprint';
import { daoTier, daoTierStatus } from '../daoLadderEngine';
import { arenaMasterUnlocked, arenaVictoryTerms } from '../arenaRules';
import { GARDEN_YEAR_SEC } from '../farmEngine';
import { gatheringView } from '../gatheringEngine';
import { singularityActive } from '../../data/singularities';
import { marketSlot } from '../bazaarEngine';
import { installedPocketIds, inspectPocketSeal, preserveFormationCost } from '../pocketCosmosEngine';
import { activeLaws, toggleLaw, verifiedActiveLaws } from '../lawEngine';
import { greaterBreakthroughGates } from '../tribulationEngine';
import { carriesUnusedProof } from '../daoInheritanceEngine';

export type CrossingWonder = keyof typeof WONDER_SOURCES;
const options: readonly CrossingWonder[] = ['sword_corridor', 'taiji_pool', 'thunder_hall'];
const master = 'mo_xuanji';
const offset = (p: GridPosition, row: number, col: number, building: string) => ({row:p.row+row,col:p.col+col,building});

/** A small, actual pattern. The caller shows the cells affected before the player changes anything.
 * An occupied or kept plot is NOT an instruction to demolish it. No implicit edits or estimated refunds. */
export function crossingPlan(s: GameState, wonder: CrossingWonder) {
  const p=s.daoClues.find(c=>c.dao==='cave_world')?.anchor;
  if(!p || !s.bazaar.blueprints[wonder] && !carriesUnusedProof(s,'cave_world'))return null;
  const support = wonder==='taiji_pool'
    ? [offset(p,-1,0,'herb_plot'),offset(p,-1,1,'herb_plot')]
    : wonder==='sword_corridor' ? [offset(p,-1,0,'spirit_spring'),offset(p,-1,1,'sword_pool')]
    : [offset(p,-1,0,'sword_pool'),offset(p,0,-1,'sword_pool')];
  const placements=[{...p,building:wonder},...support];
  const owners=caveOccupants(s.caveGrid), footprint=placements.flatMap(c=>footprintAt(c.building,c));
  if(footprint.some(c=>!s.caveGrid[c.row]?.[c.col]))return null;
  // Re-use exactly matching origins only. A different multi-cell building may overhang the plan.
  const build=placements.filter(c=>s.caveGrid[c.row][c.col].buildingId!==c.building);
  const disturbed=new Map<string,{row:number;col:number;id:string;protected:boolean}>();
  for(const c of build)for(const square of footprintAt(c.building,c)){
    const prior=owners.get(cavePositionKey(square));
    if(prior?.buildingId)disturbed.set(cavePositionKey(prior),{row:prior.row,col:prior.col,
      id:prior.buildingId,protected:prior.farm?.keptSec!==undefined||prior.pocketCoreId!==undefined});
  }
  // One account for all base-build cash credits, not the same balance applied to two buildings.
  let earmarked=s.sectLegacySupplies.stones, price=0;
  for(const b of build){
    const amount=caveBuildCost(s,b.building);
    if(CAVE_BUILDING_MAP[b.building].footprint && carriesUnusedProof(s,'cave_world'))continue;
    const credit=CAVE_BUILDING_MAP[b.building].category==='base' ? Math.min(earmarked,amount) : 0;
    price+=amount-credit;earmarked-=credit;
  }
  return {wonder,anchor:p,formation:wonder==='taiji_pool'?'water_wood':'yin_yang_swords',
    placements,build,occupied:[...disturbed.values()],grossCash:price,shortfall:Math.max(0,price-s.spiritStones),
    needsExplicitLayoutChoice:disturbed.size>0};
}

/** Return the FIRST still-actionable part of the generation-two / verified-law route.
 * Materials, probabilities and historical collection NEVER substitute for the live final checks.
 * An offer is advisory: use the named existing action and re-read after its authentic receipt. */
export interface AscensionRecoveryPreferences {
  /** Session intent only: a loss is not a loss of first-win eligibility. Never persist this as progress. */
  avoidArena?: boolean;
}
export function readAscensionRecovery(s: GameState, now: number, preferences: AscensionRecoveryPreferences = {}) {
  if(!Number.isSafeInteger(now)||s.realmIndex<VOID_REALM_INDEX||s.realmIndex>=IMMORTAL_REALM_INDEX)return null;
  const installed=installedPocketIds(s.caveGrid), used=verifiedActiveLaws(s);
  const generation=s.pocketCores.reduce((v,c)=>installed.has(c.id)?Math.max(v,c.generation):v,0);
  const facts={installedGeneration:generation,verifiedEquipped:used.map(x=>x.id),known:[...s.learnedLaws],
    missingGates:greaterBreakthroughGates(s).filter(g=>g.current<g.required).map(({id,current,required})=>({id,current,required}))};
  if(s.tribulation||s.refiningTrial||s.ascensionTrial||s.tribulationResult||s.refiningResult||s.ascensionResult||s.pendingDestinyChoices.length)
    return {facts,step:{action:'finish-pending',system:null} as const};
  if(generation>=2){
    if(used.length>=2)return {facts,step:null};
    const learned=activeLaws(s).map(l=>l.id), verified=s.daoEvidence.verifiedLaws??[];
    const parked=verified.find(id=>s.learnedLaws.includes(id)&&!learned.includes(id));
    // Returning lives can retain knowledge but lose the active slot and its local witness.
    // Offer one free-slot action, never a forced replacement or a claim that equipping proves use.
    const next = !parked && learned.length < 2 ? s.learnedLaws.find(id =>
      !learned.includes(id) && toggleLaw(s,id)?.equippedLaws.includes(id)) : undefined;
    return {facts,step: parked ? {action:'equip-verified-law',system:'laws',id:parked,
      ...(!toggleLaw(s,parked) && {requiresChosenReplacement:true as const})} as const
      : {action:'witness-active-laws',system:'laws',active:learned,verified:[...verified],
        ...(next && {equipBeforeWitness:{action:'changeLaw' as const,id:next,requiresNewWitness:true as const}})} as const};
  }
  const core=s.pocketCores.find(c=>c.generation>=2&&!installed.has(c.id));
  if(core)return {facts,step:{action:'install-owned-core',system:'cave',id:core.id,generation:core.generation} as const};
  const tier=daoTierStatus(s,'cave_world');
  if(tier.ready)return {facts,step:{action:'advance-dao',system:'cave',tier:tier.tier,target:'cave_world'} as const};
  if(tier.tier===0)return {facts,step:{action:'demonstrate-formations',system:'cave',known:[...(s.daoEvidence.formations??[])]} as const};
  if(tier.tier===1&&!s.daoEvidence.placedWonder){
    const anchor=s.daoClues.find(q=>q.dao==='cave_world')?.anchor;
    if(!anchor)return {facts,step:{action:'earn-crossing-clue',system:'cave'} as const};
    const plan=options.map(id=>crossingPlan(s,id)).filter(x=>x!==null).sort((a,b)=>
      Number(a.occupied.some(q=>q.protected))-Number(b.occupied.some(q=>q.protected)) ||
      a.shortfall-b.shortfall || a.occupied.length-b.occupied.length || a.grossCash-b.grossCash)[0];
    if(plan)return {facts,step:{action:plan.occupied.some(o=>o.protected)?'preserve-and-rearrange':'plan-crossing',system:'cave',plan} as const};
    const arenaEligible=s.unlockedSystems.includes('arena') && arenaMasterUnlocked(s,master) && arenaVictoryTerms(s,master,0).firstPrize &&
      ARENA_MASTER_MAP[master].reward.bonusBlueprint==='sword_corridor';
    if(arenaEligible&&!preferences.avoidArena)return {facts,step:{action:'challenge-for-fixed-plan',system:'arena',masterId:master,
      blueprint:'sword_corridor',conditional:'first-ever-victory',entryStones:0,buildStones:caveBuildCost(s,'sword_corridor')} as const};
    // Unlike a reroll, an existing visible offer can be priced before the player spends anything.
    const odd=marketSlot(s.bazaar,ODDITY_SLOT_INDEX,now);
    const stockId=options.find(id=>odd?.productId==='blueprint:'+id);
    const clue=s.bazaar.oddity?.clueSource;
    if(s.unlockedSystems.includes('market') && odd && !odd.sold && stockId &&
        (!clue||s.daoClues.some(c=>c.dao==='market_tycoon'&&c.source===clue&&c.verified))){
      const half=!!clue||singularityActive(s,'market_tycoon');
      const price=marketSlot(s.bazaar,ODDITY_SLOT_INDEX,now,half)!.price;
      return {facts,step:{action:'review-visible-offer',system:'market',id:stockId,index:ODDITY_SLOT_INDEX,price,shortfall:Math.max(0,price-s.spiritStones)} as const};
    }
    if(s.rescueEvent)return {facts,step:{action:'review-rescue',system:s.rescueEvent.source,source:s.rescueEvent.source} as const};
    // Repeatable, priced-in-time path for a legacy archive with its first-win already spent.
    // Do not sell the living root, spend a gathering turn twice, or secretly advance its age.
    if(s.unlockedSystems.includes('market')){
      const market=gatheringView(s,now), host=market.merchants.find(m=>m.id==='herbalist');
      const harvest=host?.offers.find(o=>o.id.startsWith('aged:')&&!o.disabled&&!o.receipt);
      if(harvest)return {facts,step:{action:'exchange-grown-herb',system:'market',session:market.session,
        merchantId:'herbalist',offerId:harvest.id,blueprint:'taiji_pool'} as const};
      const plants=s.caveGrid.flat().filter(c=>c.buildingId==='herb_plot'&&c.farm?.herbId);
      const oldest=plants.filter(c=>c.farm?.keptSec!==undefined).sort((a,b)=>(b.farm?.keptSec??0)-(a.farm?.keptSec??0))[0];
      if(oldest||plants[0]){
        const cell=oldest??plants[0], age=cell.farm?.keptSec;
        return {facts,step:{action:age===undefined?'review-keep-plant':'await-grown-plot',system:'cave',row:cell.row,col:cell.col,
          eligibleGrowthSeconds:Math.max(0,1000*GARDEN_YEAR_SEC-(age??0)),needLiveOffer:true} as const};
      }
    }
    return {facts,step:{action:'prepare-living-plot',system:'cave',reason:'no-guaranteed-offer',fixedPrizeSpent:s.defeatedMasters.includes(master)} as const};
  }
  const seal=inspectPocketSeal(s), occupied=s.pocketCores.find(c=>c.generation===1&&!installed.has(c.id));
  if(occupied)return {facts,step:{action:'install-owned-core',system:'cave',id:occupied.id,generation:1} as const};
  if(seal.reason)return {facts,step:{action:'prepare-seal',system:'cave',reason:seal.reason,
    cycle:evaluateGameCave(s).hasFiveElementCycle,tier:daoTier(s,'cave_world')} as const};
  return {facts,step:{action:'review-pocket-seal',system:'cave',generation:seal.yield.generation,
    preserveCost:preserveFormationCost(s),nonPreservingChangesGrid:true} as const};
}
