import { IMMORTAL_TALENTS } from '../../data/ascension';
import { TECHNIQUE_TREASURE_RARITIES } from '../../data/gacha';
import { ODDITY_SLOT_INDEX, TECHNIQUE_SCROLLS_REQUIRED, BAZAAR_PRODUCT_MAP } from '../../data/bazaar';
import { DAO_UPGRADES, daoUpgradeCost } from '../../data/destinies';
import { SYNTHESIS_RECIPES } from '../../data/curios';
import { ALL_MERIDIANS } from '../../data/meridians';
import { LAWS } from '../../data/laws';
import { DISCIPLE_TRAITS } from '../../data/sect';
import { TALENT_NODES } from '../../data/talents';
import { singularityActive } from '../../data/singularities';
import { CRAFTABLE_PILLS, PILL_MAP } from '../../data/pills';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { getItemAvailability } from '../itemAvailability';
import type { GameState } from '../../types/game';
import { recheckItemSequence, type ItemAvailability, type ItemUse } from '../itemAvailability';
import { getMarketItemIdentity, type ItemRef } from '../itemCatalog';
import { buyImmortalTalent } from '../ascensionEngine';
import { bazaarClue, marketSlot } from '../bazaarEngine';
import { exchangeTravelMemoirs, canForgeFragmentRelic, memoirExchangeCost } from '../cloneEngine';
import { FRAGMENTS_PER_RELIC, FRAGMENT_RELIC } from '../../data/clones';
import { synthesizeRecipe, codexMilestones } from '../curioEngine';
import { applyDiscipleTraitReroll } from '../sectEngine';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { canLearnLaw } from '../lawEngine';
import { meridianUnlockStatus } from '../meridianEngine';
import { convertDeductionToTalentPoint, deductionTalentCost, unlockTalent } from '../talentEngine';
import { buySinkLevels, combinePills, refinePills } from '../sinkEngine';
import { alchemyPrivileges, canExperiment, evaluatePillConsume } from '../alchemyEngine';
import { alchemyExperimentsUnlocked, curioSynthesisUnlocked, gearReforgeUnlocked } from '../progressionUnlocks';
import { deduceTechniqueMastery, reforgeCost, upgradeNatalWeapon } from '../gearDepthEngine';
import { treasureDrawUnitCost, exchangeHeavenShards, grantTreasure } from '../gachaEngine';
import { previewCuratedOption } from '../treasurePreview';
import { planCaveRestoration } from '../caveBlueprint';
import { actLives } from '../chronicle/lives';
import { genuineRelicOwners } from './owners';
import { keyOf, ref } from './routes';
import { gatheringMoves } from './gathering';

type Arg = string|boolean|number;
export type Line={ item:ItemRef; current:number; required:number; deficit:number };
export type Move={action:string; args:readonly Arg[]; ready:boolean; blockers:string[]; steps:number;
  phase:'use'|'obtain'; consequence:string; detail:unknown; bill:Line[]; dangerous:boolean; sequence?:ItemUse; };
export type UseContext={ now?:number; battleActive?:boolean; allowReplaceCrop?:boolean };
function line(item:ItemRef,current:number,required:number):Line {return {item,current,required,deficit:Math.max(0,required-current)};}
function move(action:string,args:readonly Arg[],ready:boolean,reason:string,consequence:string,detail:unknown=null,bill:Line[]=[],dangerous=false,phase:Move['phase']='use'):Move {
  return {action,args,phase,ready,blockers:ready?[]:[reason],steps:1,consequence,detail,bill,dangerous};
}
const resource=(id:string)=>ref('resource',id);
type Wallet='spiritStones'|'spirit'|'immortalSeekTokens'|'relicEssence'|'deductionPoints';
export function shopQuotes(s:GameState,product:string,c:UseContext):Move[] {
  const spec=BAZAAR_PRODUCT_MAP[product], delivery=getMarketItemIdentity(product);
  if (!delivery) return [];
  const now=c.now;
  const indices=s.bazaar.slots.flatMap((slot,i)=>slot.productId===product?[i]:[]);
  if(s.bazaar.oddity?.slot.productId===product) indices.push(ODDITY_SLOT_INDEX);
  const shop:Move[]=[];
  for(const i of indices) {
    if(i===ODDITY_SLOT_INDEX && (now===undefined||!Number.isSafeInteger(now)||now<0)){shop.push(move('buyBazaarSlot',[i],false,'clock-required','unquoted',{product},[],true,'obtain')); continue;}
    const clue=i===ODDITY_SLOT_INDEX?bazaarClue(s):undefined;
    const slot=marketSlot(s.bazaar,i,now??0,!!clue||singularityActive(s,'market_tycoon'));
    const locked=(!clue&&spec.category==='curio'&&s.ownedCurios.some(k=>k===spec.targetId)) ||
      (spec.category==='star-core'&&s.ownedStarCores.some(k=>k===spec.targetId)) ||
      (spec.category==='spirit-fire'&&s.spiritFires.some(k=>k===spec.targetId));
    const reason=!s.unlockedSystems.includes('market')?'system-closed':!slot?'offer-expired':slot.sold?'offer-sold':
      clue&&!clue.verified?'clue-unverified':locked?'already-owned':s.spiritStones<slot.price?'not-enough':null;
    const receipt=delivery.receipt?ref(delivery.receipt.kind,delivery.receipt.id):resource('pendingCuratedPicks');
    const qty=spec.amount*(slot?.bonusCopy?2:1);
    const scrollCount=spec.category==='scroll'?(s.bazaar.scrolls[spec.targetId]??0)+qty:null;
    const makesTechnique=spec.category==='technique' || scrollCount!==null&&scrollCount>=TECHNIQUE_SCROLLS_REQUIRED;
    const weapon=slot&&spec.category==='relic-blank'
      ? grantTreasure(s,{kind:'relic',itemId:spec.targetId,rarity:slot.rarity})
      : makesTechnique ? grantTreasure(s,{kind:'technique',itemId:spec.targetId,rarity:TECHNIQUE_TREASURE_RARITIES[spec.targetId]}) : null;
    const gains=weapon?{...weapon.result,essenceGained:(weapon.nextState.relicEssence??s.relicEssence)-s.relicEssence,
      trueHoldingGained:weapon.result.isNew||weapon.result.brokePhantom,
      affixesAreRandom:spec.category==='relic-blank'&&!s.relicAffixes[spec.targetId]}:null;
    shop.push(move('buyBazaarSlot',[i],reason===null,reason??'',delivery.queuesChoice?'queue-choice-not-named-item':
      scrollCount!==null&&scrollCount>=TECHNIQUE_SCROLLS_REQUIRED?'grant-technique-and-retain-remainder':
      gains && !gains.trueHoldingGained?'duplicate-training-or-overflow-not-new-holding':'grant-by-entity',
      {product,receipt,quantity:qty,grant:gains,price:slot?.price??null,expiresAt:i===ODDITY_SLOT_INDEX&&!slot?.locked?s.bazaar.oddity!.expiresAt:null,
        scrollRemainder:scrollCount===null?null:scrollCount%TECHNIQUE_SCROLLS_REQUIRED},
      slot?[line(resource('spiritStones'),s.spiritStones,slot.price)]:[],true,'obtain'));
  }
  return shop;
}
function material(r:typeof SYNTHESIS_RECIPES[number]['materials'][number],s:GameState) {
  const [k,id,count]=r;
  if(k==='herb')return line(ref(k,id),s.herbs[id]??0,count);
  if(k==='blueprint')return line(ref(k,id),s.bazaar.blueprints[id]??0,count+1); // engine reserves one master copy
  const wallet=k==='tokens'?'immortalSeekTokens':k==='stones'?'spiritStones':k==='star-shards'?'starCoreShards':k;
  return line(resource(wallet),wallet==='fragments'?s.clones.fragments:s[wallet],id);
}
function walletCost(s:GameState,p:Partial<GameState>|null,k:Wallet) {
  return p?.[k]!==undefined && p[k]!==s[k]? [line(resource(k),s[k],Math.max(0,s[k]-p[k]!))]:[];
}
function actualDirect(s:GameState,a:ItemUse,availability:ItemAvailability,c:UseContext):Move{
  const id=availability.identity.id;
  const uses=move(a.action,a.args,a.ready,a.blockers[0]??'requirement','store-rechecks',null,[],
    ['dissolveIdleRelic','drawTreasurePool','exchangeHeavenShards','openLongevityChest','setNatalWeapon','upgradeNatalWeapon'].includes(a.action));
  if(a.mode==='sequence'){
    const reason=recheckItemSequence(s,a,{beforeSelection:true,allowReplaceCrop:c.allowReplaceCrop});
    uses.ready=!reason;uses.blockers=reason?[reason]:[];uses.steps=a.steps.length;uses.sequence=a;
    if(a.action==='plant'){
      uses.detail=a.guard;uses.dangerous=a.guard.previousHerb!==null;uses.consequence='plant-not-harvest';
      uses.bill=a.guard.payWith==='stones'?[line(resource('spiritStones'),s.spiritStones,a.guard.price)]:
        a.guard.payWith==='seed'?[line(ref('seed',id),s.bazaar.seeds[id]??0,1)]:[];
    }else{
      const stopsEntrustment=!!s.alchemy.entrusted && s.alchemy.selectedRecipeId!==a.args[0];
      uses.detail=stopsEntrustment?{stopsEntrustment,previous:s.alchemy.selectedRecipeId}:null;
      if(stopsEntrustment) {uses.ready=false;uses.blockers=['entrustment-consent'];}
      const materials=availability.materialBills.find(b=>b.recipeId===a.args[0]);
      uses.bill=(materials?.materials??[]).map(m=>line(ref('herb',m.id),m.owned,m.need));uses.consequence='paid-batch-not-guaranteed-pill';
    }
    return uses;
  }
  switch(a.action){
    case 'consumePill':uses.consequence='consume-actual-dose';uses.detail=uses.ready?evaluatePillConsume(s,id,1):null;break;
    case 'combineBasePills':case 'refineBasePills':{
      const p=a.action==='combineBasePills'?combinePills(s,id,a.args[1]):refinePills(s,id);
      uses.consequence=a.action==='combineBasePills'?'convert-pills':'permanent-refinement';uses.dangerous=true;
      uses.detail=p?{remaining:p.pills[id],output:a.action==='combineBasePills'?a.args[1]??id+'_fine':null,spirit:p.spirit-s.spirit}:null;break;
    }
    case 'drawTreasurePool': {
      const [n,cur]=a.args;uses.consequence='random-award';uses.bill=[line(resource(id),s[cur==='stones'?'spiritStones':'immortalSeekTokens'],treasureDrawUnitCost(s,cur)*n)];break;
    }
    case 'exchangeHeavenShards':{
      const p=exchangeHeavenShards(s,...a.args);uses.consequence='grant-selected-equipment';uses.detail=p?.result??null;
      if(p?.nextState.gacha)uses.bill=[line(resource(id),s.gacha.heavenShards,s.gacha.heavenShards-p.nextState.gacha.heavenShards)];break;
    }
    case 'placeCaveBuilding':uses.consequence='place-build-keep-master-blueprint';
      uses.bill=[line(resource('spiritStones'),s.spiritStones,availability.needed.buildStones??0)];break;
    case 'setBattlePill':uses.consequence='equip-only-consumed-at-first-battle-frame';break;
    case 'setSpiritFire':uses.consequence='select-alchemy-fire';break;
    case 'unlockTechnique':uses.phase='obtain';uses.consequence='learn-if-approved';break;
    case 'deduceTechniqueMastery':{
      const p=deduceTechniqueMastery(s,...a.args);uses.bill=walletCost(s,p,a.args[1]==='spirit'?'spirit':'deductionPoints');break;
    }
    case 'upgradeNatalWeapon':uses.detail=availability.equip?.forgeCost;break;
    case 'dissolveIdleRelic':uses.detail={removed:id,essence:availability.equip?.dissolveEssence};break;
  }
  return uses;
}
export function options(s:GameState,v:ItemAvailability,c:UseContext,tea=gatheringMoves(s,c.now)): Move[] {
  const {kind,id}=v.identity, me=ref(kind,id), candidates=v.use.map(a=>actualDirect(s,a,v,c));
  if(v.equip) {
    for(const seat of [v.equip.native,v.equip.natal]) {
      const identical=v.equip.wornSlot===seat.slot;
      const m=move('equipRelicSlot',seat.args,seat.canEquip&&!identical,identical?'already-equipped':seat.blockers[0]??'requirement','replace-slot',
        {from:seat.movedFrom,replaces:seat.wouldReplace,slot:seat.slot,form:v.equip.form});
      candidates.unshift(m);
    }
  }
  if(kind==='herb'){
    const protect=alchemyPrivileges(s).protectMainHerb;
    for(const herb of HERBS) {
      if(!canExperiment(s.herbs,herb.id,id,protect))continue;
      const output=CRAFTABLE_PILLS.find(p=>Object.values(p.ingredients).reduce((sum,n)=>sum+n,0)===2&&
        p.ingredients[herb.id]===(herb.id===id?2:1)&&(herb.id===id||p.ingredients[id]===1))?.id??null;
      const reason=!alchemyExperimentsUnlocked(s)?'experiment-closed':s.alchemy.batch?'furnace-busy':null;
      candidates.push(move('experimentPill',[herb.id,id],!reason,reason??'',output?'experiment-not-guaranteed-pill':'unmatched-experiment-waste',
        {candidate:output,protectFirst:protect},herb.id===id?[line(me,s.herbs[id]??0,protect?1:2)]:[
          line(ref('herb',herb.id),s.herbs[herb.id]??0,1),line(me,s.herbs[id]??0,1)],true));
    }
    const mature=s.caveGrid.flat().filter(cell=>cell.buildingId==='herb_plot'&&cell.farm?.herbId&&cell.farm.keptSec===undefined&&
      cell.farm.progressSec>=HERB_MAP[cell.farm.herbId].growthSec).map(c=>[c.row,c.col,c.farm!.herbId]);
    if(mature.some(x=>x[2]===id)&&s.unlockedSystems.includes('cave')&&s.caveCare?.autoGather===false)
      candidates.push(move('tendCave',['gather'],true,'','gather-all-mature-not-just-this-herb',{mature},[],false,'obtain'));
  }
  if(kind==='pill'&&!PILL_MAP[id].basePillId&&!PILL_MAP[id].isWaste) {
    const first=Object.keys(PILL_MAP[id].ingredients)[0];
    const av=first?getItemAvailability(s,'herb',first):null, seq=av?.use.find(a=>a.action==='brew'&&a.args[0]===id);
    if(av&&seq){const m=actualDirect(s,seq,av,c);m.phase='obtain';candidates.push(m);}
  }
  if(kind==='relic'&&v.quantity) {
    // Giving away the original is distinct from lending a sect lesson, and never an automatic recommendation.
    for(const student of s.lives?.students??[]) {
      if(student.gift)continue;
      const action={type:'gift' as const,id:student.id,item:id};
      const patch=actLives(s,action);if(!patch)continue;
      candidates.push(move('chronicleAction:gift',[student.id,id],!c.battleActive,c.battleActive?'battle-active':'','transfer-original-to-disciple',
        {removed:id,previousSlot:v.equip?.wornSlot,forge:s.weaponForgeTier[id]??0,stars:v.equip?.stars,refinement:v.equip?.refine,recipient:student.id},
        [],true));
    }
  }
  if(kind==='offer') candidates.push(...shopQuotes(s,id,c));
  else for(const sku of v.identity.marketOffers)candidates.push(...shopQuotes(s,sku,c));
  if(kind==='resource' && id==='pendingCuratedPicks' || v.condition.pendingChoice) {
    const ids=kind==='resource'?(s.pendingCuratedPick?.optionIds??[]):[v.identity.curatedOptionId!];
    for(const optionId of ids) {
      const p=previewCuratedOption(s,optionId);if(!p)continue;
      candidates.push(move('resolveCuratedPick',[optionId],true,'','choose-one-lose-siblings',
        {head:[...s.pendingCuratedPick!.optionIds],after:p.stockAfter,before:p.stockBefore,resources:p.resources,canEquipIfClaimed:p.availabilityIfClaimed?.canEquipNow??null},
        [],true,kind==='resource'?'use':'obtain'));
    }
  }
  for(const recipe of SYNTHESIS_RECIPES) {
    const bill=recipe.materials.map(m=>material(m,s));
    const result=recipe.output[0]==='reforge'?resource('reforgeStones'):ref(recipe.output[0]==='core'?'star-core':recipe.output[0],recipe.output[1]);
    const consumes=bill.some(m=>keyOf(m.item)===keyOf(me));
    if(!consumes&&keyOf(result)!==keyOf(me))continue;
    const p=synthesizeRecipe(s,recipe.id);
    const reason=!curioSynthesisUnlocked(s)?'synthesis-closed':s.realmIndex<recipe.realm?'realm-gate':bill.some(m=>m.deficit>0)?'not-enough':'duplicate-or-cap';
    candidates.push(move('synthesizeRecipe',[recipe.id],!!p,reason,'consume-materials-and-grant',{result,quantity:recipe.output[0]==='reforge'?recipe.output[1]:1,
      reserveMasterBlueprint:bill.some(m=>m.item.kind==='blueprint'),realm:recipe.realm},bill,true,consumes?'use':'obtain'));
  }
  if(kind==='blueprint' && s.caveBlueprint) {
    const p=planCaveRestoration(s);
    if(p.placements.some(x=>x.buildingId===id)) candidates.push(move('rebuildCaveBlueprint',[],true,'','restore-listed-cells-only',p,[line(resource('spiritStones'),s.spiritStones,p.cost)],true));
  }
  if(kind==='codex')for(const m of codexMilestones(s)) if(v.quantity&&m.reached&&!m.claimed)candidates.push(move('claimCodexMilestone',[m.entries],true,'','one-time-collection-milestone',m));
  if(kind==='resource'){
    if(id==='qi') for(const n of ALL_MERIDIANS.filter(n=>!s.unlockedMeridians.includes(n.id))) {
      const ready=!!meridianUnlockStatus(s,n.id);candidates.push(move('unlockMeridian',[n.id],ready,'node-or-prerequisite','open-node',{parents:n.parents},[line(me,s.qi,n.qiCost)]));
    }
    if(id==='starDust'||id==='relicEssence'||id==='spiritStones') {
      const sink=id==='starDust'?'starDust':id==='relicEssence'?'swordVault':'leyline';
      const p=buySinkLevels(s,sink);
      candidates.push(move('investSink',[sink],!!p,'realm-or-balance','raise-level',p));
    }
    if(id==='talentPoints') {
      for(const n of TALENT_NODES){const p=unlockTalent(s,n.id); if(p) candidates.push(move('unlockTalent',[n.id],true,'','increase-talent-rank',{id:n.id}));}
    }
    if(id==='daoEssence') for(const l of LAWS.filter(x=>!s.learnedLaws.includes(x.id))) candidates.push(move('comprehendLaw',[l.id],canLearnLaw(s,l),'law-slots-or-funds','learn-law',null,[line(me,s.daoEssence,l.cost)]));
    if(id==='daoFruits') for(const d of DAO_UPGRADES){const level=s.daoUpgrades[d.id]??0,cost=daoUpgradeCost(d,level); if(level<d.maxLevel)candidates.push(move('buyDaoUpgrade',[d.id],s.daoFruits>=cost,'not-enough','permanent-rank',{was:level},[line(me,s.daoFruits,cost)]));}
    if(id==='deductionPoints')candidates.push(move('convertDeductionToTalentPoint',[],!!convertDeductionToTalentPoint(s),'cap-or-funds','grant-talent-point',null,[line(me,s.deductionPoints,deductionTalentCost(s))]));
    if(id==='spirit')for(const id of s.unlockedTechniques){const p=deduceTechniqueMastery(s,id,'spirit');
      candidates.push(move('deduceTechniqueMastery',[id,'spirit'],!!p,'requirement','train-technique',null,walletCost(s,p,'spirit')));}
    if(id==='immortalSource')for(const t of IMMORTAL_TALENTS){const p=buyImmortalTalent(s,t.id);candidates.push(move('learnImmortalTalent',[t.id],!!p,'ascension-or-cap-or-funds','permanent-rank',p));}
    if(id==='fragments')candidates.push(move('forgeAncientRelic',[],canForgeFragmentRelic(s),'clone-slots-or-held-or-funds','grant-relic',FRAGMENT_RELIC,[line(me,s.clones.fragments,FRAGMENTS_PER_RELIC)],true));
    if(id==='memoirs')for(const r of ['herbs','refresh'] as const)candidates.push(move('exchangeMemoirs',[r],!!exchangeTravelMemoirs(s,r),'not-enough',r==='herbs'?'grant-lotus':'grant-reroll',null,[line(me,s.clones.memoirs,memoirExchangeCost(s))]));
    if(id==='relicEssence'&&s.natalWeaponId){const p=upgradeNatalWeapon(s,s.natalWeaponId);candidates.push(move('upgradeNatalWeapon',[s.natalWeaponId],!!p,'requirement','natal-forge',p?.weaponForgeTier??null,walletCost(s,p,'relicEssence'),true));}
    if(id==='reforgeStones')for(const r of s.ownedRelics){
      const cost=reforgeCost(r,s);
      const ready=!isSectRelicGifted(s,r)&&gearReforgeUnlocked(s,r)&&!s.pendingRelicRoll&&s.reforgeStones>=1&&s.spirit>=cost.spirit&&s.spiritStones>=cost.stones;
      candidates.push(move('rollRelicReforge',[r,true],ready,'reforge-gate-or-bill','roll-pending-not-accepted',null,
        [line(me,s.reforgeStones,1),line(resource('spirit'),s.spirit,cost.spirit),line(resource('spiritStones'),s.spiritStones,cost.stones)],true));
    }
    if(id==='faith'&&!c.battleActive)for(const d of s.sect.disciples){
      const trait=Object.keys(DISCIPLE_TRAITS).find(t=>t!==d.trait);
      if(trait){const p=applyDiscipleTraitReroll(s,d.id,trait);
        candidates.push(move('rerollSectDiscipleTrait',[d.id,trait],!!p,'sect-gate-or-bill','replace-trait',{old:d.trait,new:trait},p?.sect?[line(me,s.sect.faith,s.sect.faith-p.sect.faith)]:[],true));}
    }
    // In particular, never turn an automatically consumed boss stack or a derived prestige figure into a burn button.
  }
  if(kind==='relic') {
    const owners=genuineRelicOwners(s,id);
    if(owners.disciples.length && !v.quantity)candidates.forEach(m=>{if(m.action==='equipRelicSlot'){m.ready=false;m.blockers=['other-holder'];}});
  }
  return [...candidates,...(tea.get(keyOf(me))??[]).map(x=>({...x,blockers:[...x.blockers]}))];
}
