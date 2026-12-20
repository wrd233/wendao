// Pull-only: choices are observations and native commands, not new rewards or a scheduler.
// Consumers import this module on intent. Never put it in the tick loop.
import type { GameState } from '../../types/game';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { REALMS,IMMORTAL_REALM_INDEX } from '../../data/realms';
import { canBuildCaveBuilding } from '../../data/buildings';
import { fixedRewardReady } from '../questEngine';
import { previewFixedReward } from '../chapterRewards';
import { nextAction } from '../nextAction';
import { affordableMeridians } from '../meridianEngine';
import { canPlantHerb,herbSeedPrice } from '../farmEngine';
import { caveBuildPayment } from '../caveGrid';
import { canPlaceFootprint } from '../caveFootprint';
import { alchemyPrivileges,herbBill,isKnownRecipe } from '../alchemyEngine';
import { alchemyFireUnlocked,sectFoundingUnlocked } from '../progressionUnlocks';
import { assignClone,cloneCapacity } from '../cloneEngine';
import { foundSect,sectFoundingCost } from '../sectEngine';
import { installedPocketIds,inspectPocketSeal,preserveFormationCost,placePocketCore } from '../pocketCosmosEngine';
import { activeLaws,lawSlots,nextWeavableLaw,verifiedActiveLaws } from '../lawEngine';
import { LAWS } from '../../data/laws';
import { readAscensionRecovery } from '../firstJourney/ascensionRecovery';
import { readLifetime,body23 } from '../natalCraft/lifetime/core';
import { validEpochInheritance } from '../ascensionEngine';
import { applyLifetime } from '../natalCraft/lifetime/actions';

export type Pace26='active'|'idle'|'mixed';
export type JourneyState26=GameState & {saveEpoch:number;saveStatus?:string};
export interface RealmQuery26 {pace:Pace26; sectName?:string; originalId?:string; skipClaim?:boolean}
type OriginalPreparation26={type:'life';action:{kind:'carry'|'epoch';id:string}};
export interface Opportunity26 {
  goal:string;reason:string;source:string;
  action:{method:string;args:readonly (string|number|boolean|OriginalPreparation26)[]};cost:Readonly<Record<string,number>>;
  gap:Readonly<Record<string,number>>;receipt:{field:string;expected:string|number|boolean;when:'action'|'later'|'review'};
  expiresOn:readonly string[];
}
const offer=(method:string,args:Opportunity26['action']['args'],goal:string,source:string,field:string,expected:string|number|boolean,
  cost:Opportunity26['cost']={},when:Opportunity26['receipt']['when']='action',gap:Opportunity26['gap']={}):Opportunity26=>
  ({goal,reason:goal,action:{method,args},source,receipt:{field,expected,when},cost,gap,expiresOn:['save/life/epoch','wallet/equipment','target/receipt','intent/host']});
const empty=(reason:string)=>({primary:null,reason});
const chosen=(primary:Opportunity26)=>({primary,reason:null});
const blocked=(s:JourneyState26)=>!!(s.saveStatus&&s.saveStatus!=='ready'||s.pendingDestinyChoices.length||s.tribulation||s.refiningTrial||
  s.ascensionTrial||s.tribulationResult||s.refiningResult||s.ascensionResult||s.realmCelebration||s.pendingOfflineSummary);
function cultivation(s:JourneyState26){
  const d=nextAction(s,{source:'chapter',target:{kind:'cultivation'}}).primary;
  if(!d||d.status==='complete'||d.status==='wait')return null;
  if(d.reason==='immortal-rank')return offer('inspect',[d.system??'prestige',d.anchor??'ascend-ranks'],d.reason,'rankGateWave','immortalRank',s.immortalRank+1,{},'review',d.progress?{wave:d.progress.gap}:{});
  return offer('inspect',[d.system??'meridian',d.anchor??''],d.reason,'cultivationRoute',d.requirement?.id??'realm',d.requirement?.progress.required??s.realmIndex+1,{},'review',
    d.requirement?{[d.requirement.id]:d.requirement.progress.gap}:{});
}
function imprint(s:JourneyState26){
  return s.bestTowerWave>s.imprintedSweepWave?offer('imprintBestWave',[],'record-earned-frontier','bestTowerWave','imprintedSweepWave',s.bestTowerWave):null;
}
function farm(s:JourneyState26){
  const cells=s.caveGrid.flat(),plots=cells.filter(c=>c.buildingId==='herb_plot'),plot=plots.find(c=>!c.farm?.herbId);
  if(!plot){
    if(plots.length)return null; // occupied plots have owners; no implicit replacement.
    const dest=cells.find(c=>canPlaceFootprint(s.caveGrid,'herb_plot',c)),bill=caveBuildPayment(s,'herb_plot');
    return dest&&canBuildCaveBuilding(s,'herb_plot')&&s.spiritStones>=bill.stones?
      offer('placeCaveBuilding',[dest.row,dest.col,'herb_plot'],'open-unused-plot','caveBuildPayment',
        'caveGrid.'+dest.row+'.'+dest.col+'.buildingId','herb_plot',{stones:bill.stones,boundStones:bill.bound}):null;
  }
  const herb=HERB_MAP[s.selectedSeedId];
  if(!canPlantHerb(herb,s))return null;
  const price=herbSeedPrice(herb,s);if(price>s.spiritStones)return null;
  // clickCaveCell in demolition mode removes a plot. Restore a harmless tool FIRST;
  // do not infer a sowing receipt from changing modes.
  if(!s.selectedBuildingId)return offer('selectBuilding',['herb_plot'],'leave-demolition','caveGrid','selectedBuildingId','herb_plot');
  return offer('clickCaveCell',[plot.row,plot.col],'sow-idle-plot','herbSeedPrice',
    'caveGrid.'+plot.row+'.'+plot.col+'.farm.herbId',herb.id,{stones:price,
      boundGrass:Number(herb.id==='green_spirit_grass'&&s.sectLegacySupplies.grass>0),seed:Number(price===0&&!(herb.id==='green_spirit_grass'&&s.sectLegacySupplies.grass>0))});
}
function furnace(s:JourneyState26){
  if(s.alchemy.batch||s.alchemy.entrusted)return null;
  const p=PILL_MAP[s.alchemy.selectedRecipeId],rights=alchemyPrivileges(s);
  if(!isKnownRecipe(p,s.learnedRecipes))return null;
  const bill=herbBill(p,s.herbs,rights.saveHerb,alchemyFireUnlocked(s)?s.spiritFire??undefined:undefined,rights.deepMaterials);
  if(bill.some(r=>r.owned<r.need||r.cost>0&&r.left<(s.alchemy.reserve??0)))return null;
  return offer('craftPillNow',[],'open-affordable-batch','herbBill','alchemy.batch.recipeId',p.id,Object.fromEntries(bill.map(r=>[r.id,r.cost])));
}
function assign(s:JourneyState26){
  const slots=s.clones.slots.slice(0,cloneCapacity(s)),idle=slots.findIndex(x=>x.job==='idle');
  if(idle===-1)return null;
  const job=slots.some(x=>x.job==='travel')?'tower':'travel';
  if(job==='tower'&&!s.imprintedSweepWave)return imprint(s);
  if(!assignClone(s,idle,job))return null;
  return offer('assignCloneJob',[idle,job],'employ-idle-seat','assignClone','clones.slots.'+idle+'.job',job);
}
function pocket(s:JourneyState26){
  const installed=installedPocketIds(s.caveGrid);
  const cores=s.pocketCores.filter(c=>!installed.has(c.id)).sort((a,b)=>b.generation-a.generation||a.id-b.id);
  for(const core of cores)for(const dest of s.caveGrid.flat()){
    if(placePocketCore(s,core.id,dest.row,dest.col))return offer('installPocket',[core.id,dest.row,dest.col],
      'use-owned-core','placePocketCore','caveGrid.'+dest.row+'.'+dest.col+'.pocketCoreId',core.id);
  }
  const draft=inspectPocketSeal(s),price=preserveFormationCost(s);
  if(!draft.reason&&!draft.absorbed.length&&!s.pocketCores.length&&s.spiritStones>=price)return offer('sealPocket',[draft.slots[0],true],
    'keep-working-formation','inspectPocketSeal','pocketCores.0.generation',draft.yield.generation,{stones:price});
  return null;
}
function law(s:JourneyState26){
  const equipped=activeLaws(s);
  if(equipped.length>=lawSlots(s))return null;
  const verified=s.daoEvidence.verifiedLaws??[],parked=LAWS.find(l=>verified.includes(l.id)&&s.learnedLaws.includes(l.id)&&!equipped.some(x=>x.id===l.id));
  const l=parked??nextWeavableLaw(s);
  if(!l)return null;
  const known=s.learnedLaws.includes(l.id);
  return offer(known?'changeLaw':'comprehendLaw',[l.id],known?'fit-known-in-free-slot':'learn-in-free-slot','nextWeavableLaw','equippedLaws.includes',l.id,
    known?{lawSlots:1}:{daoEssence:l.cost,lawSlots:1});
}
/** Current payability, not an instruction to run every available activity. Free action before cost;
 * realm and unlocked capability must BOTH hold. Dormant knowledge isn't instant evidence of use. */
export function readRealmChoice26(s:JourneyState26,q:RealmQuery26) {
  if(s.tracking==='off'||blocked(s))return empty('local-owner');
  const n=s.realmIndex;
  if(!REALMS[n])return empty('unknown-realm');
  if(n<2){
    const d=nextAction(s,{source:'home',onboarding:{firstOpening:!s.reincarnationCount&&!s.ascensionCount}}).primary;
    if(d?.target.kind==='opening'){
      if(d.reason==='first-breath')return chosen(offer('manualMeditate',[],'first-breath','onboardingProgress','mainQuest.meditate','complete'));
      if(d.reason==='open-node'){
        const node=affordableMeridians(s).find(x=>x.id===d.entityId);
        if(node)return chosen(offer('unlockMeridian',[node.id],'open-node','affordableMeridians','unlockedMeridians.includes',node.id,{qi:node.qiCost}));
      }
      return chosen(offer('inspect',[d.system??'combat',d.anchor??''],d.reason,'onboardingProgress','opening',d.entityId??d.target.id,{},'review'));
    }
  }
  if(!q.skipClaim){
    const step=fixedRewardReady(s);
    if(step&&previewFixedReward(s,step.id).ok)return chosen(offer('claimMainQuest',[step.id],'receive-earned-only','previewFixedReward','mainQuest.'+step.id,'claimed'));
  }
  let x:Opportunity26|null=null;
  if(n===2||n===3){if(s.unlockedSystems.includes('cave'))x=farm(s)}
  if(n===4){if(q.pace!=='active')x=imprint(s);if(!x&&s.unlockedSystems.includes('alchemy'))x=furnace(s)}
  if(n===5&&s.unlockedSystems.includes('clones'))x=assign(s);
  if((n===6||n===7)&&s.unlockedSystems.includes('sect')){
    if(!s.sect.name&&sectFoundingUnlocked(s)&&q.sectName&&foundSect(s,q.sectName))
      x=offer('establishSect',[q.sectName],'found-chosen-sect','foundSect','sect.name',q.sectName.trim(),{stones:sectFoundingCost(s)});
    else if(s.sect.name&&!s.sect.disciples.length&&!s.sect.recruitPool?.length)
      x=offer('ensureSectRecruitPool',[],'inspect-free-candidates','recruit-pool','sect.recruitPool.nonempty',true);
    if(!x&&s.unlockedSystems.includes('clones'))x=assign(s);
  }
  if(q.originalId&&n>=8&&n<IMMORTAL_REALM_INDEX){
    const b=readLifetime(s),o=b.items.find(o=>o.id===q.originalId),facts=readOriginalReturn26(s,q.originalId);
    if(!o||!facts.sameBody)return empty('original-not-in-hand');
    // A free era slot is a choice as well: never silently displace a different named body/core.
    const k=!facts.carried?(!b.carry?.[o.species]&&!s.inheritedRelicIds.includes(o.species)?'carry':null):
      !facts.epoch&&!s.epochInheritance?'epoch':null;
    if(k&&applyLifetime(s,{kind:k,id:o.id}).ok){
      const cmd:OriginalPreparation26={type:'life',action:{kind:k,id:o.id}};
      return chosen(offer('previewOriginalAction23',[cmd],'prepare-same-original','applyLifetime',k==='carry'?'relicLifetime.carry.'+o.species:'relicLifetime.epochOriginal',o.id,k==='carry'?{carrySlots:1}:{epochSlots:1},'review'));
    }
    return empty(facts.carried&&facts.epoch?'original-reserved':'selection-blocked');
  }
  if(n===8&&s.unlockedSystems.includes('cave'))x=pocket(s);
  if((n===9||n===10)&&s.unlockedSystems.includes('laws')){
    x=n===9||activeLaws(s).length<2?law(s):null;
    if(!x&&n===10){
      const a=readAscensionRecovery(s,s.lastSavedAt),g=a?.facts;
      if(a?.step?.action==='install-owned-core')x=pocket(s);
      if(!x&&g&&g.installedGeneration>=2&&verifiedActiveLaws(s).length<2){
        const pending=activeLaws(s).find(l=>!g.verifiedEquipped.includes(l.id));
        if(pending)x=offer('inspect',['laws','law-weave-'+pending.id],'witness-equipped-law','readAscensionRecovery',
          'daoEvidence.verifiedLaws.includes',pending.id,{},'later');
      }
    }
  }
  if(n===IMMORTAL_REALM_INDEX)x=cultivation(s);
  x??=cultivation(s);return x?chosen(x):empty('quiet');
}
export function readOriginalReturn26(s:GameState,objectId:string){
  const b=readLifetime(s),o=b.items.find(x=>x.id===objectId);
  if(!o)return {objectId,phase:'unknown',sameBody:false,carried:false,epoch:false};
  return {objectId,phase:o.phase,sameBody:body23(o),carried:b.carry?.[o.species]===o.id&&s.inheritedRelicIds.includes(o.species),
    epoch:b.epochOriginal===objectId&&s.epochInheritance?.kind==='relic'&&s.epochInheritance.id===o.species&&!!validEpochInheritance(s,s.epochInheritance,objectId)};
}
