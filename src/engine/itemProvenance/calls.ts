import type {GameState} from '../../types/game';
import {actLives} from '../chronicle/lives';
import type {useWorldStore} from '../../store/worldStore';
import type {Move} from './options';
type World=ReturnType<typeof useWorldStore.getState>;
type WorldStoreCall={readonly store:'worldStore';readonly name:Extract<keyof World,string>;readonly args:readonly unknown[];readonly check:'before-selection'|'before-dispatch'};
type MarketCall={readonly store:'marketActions';readonly name:'actGathering';readonly args:readonly [{session:number;merchantId:string;offerId:string}];readonly check:'before-dispatch'};
export type WorldCall=WorldStoreCall|MarketCall;
/** A read returns real argument shapes, including the typed chronicle resolver, never a product button.
 * The host must obtain the original ticket, then call recheckItemAction on a fresh Store state
 * at both sequence boundaries. Do not run these automatically or retry after a write failure. */
export function itemStoreCalls(m:Move): readonly WorldCall[] {
  if(!m.ready)return [];
  const call=(name:Extract<keyof World,string>,args:readonly unknown[],check:WorldCall['check']='before-dispatch'):WorldCall=>({store:'worldStore',name,args,check});
  if(m.action==='actGathering') {
    const [session,merchantId,offerId]=m.args;
    if(typeof session!=='number'||typeof merchantId!=='string'||typeof offerId!=='string')return [];
    return [{store:'marketActions', name:'actGathering', args:[{session,merchantId,offerId}], check:'before-dispatch'}];
  }
  if(m.sequence?.mode==='sequence'){const steps=m.sequence.steps;return steps.map(([name,...args],i)=>call(name,args,i===steps.length-1?'before-dispatch':'before-selection'));}
  if(m.action==='tendCave'&&m.args[0]==='gather')return [call('tendCave',[{type:'gather'}])];
  if(m.action==='chronicleAction:gift') {
    const [student,item]=m.args;if(typeof student!=='string'||typeof item!=='string')return [];
    return [call('chronicleAction',[(s:GameState)=>actLives(s,{type:'gift',id:student,item})])];
  }
  const real:readonly (keyof World)[]=['equipRelicSlot','buyBazaarSlot','consumePill','setBattlePill','combineBasePills',
    'refineBasePills','unlockTechnique','toggleEquipTechnique','setMainTechnique','deduceTechniqueMastery','useTimeDewWarp',
    'setSpiritFire','socketStarCore','displayCurio','openLongevityChest','drawTreasurePool','exchangeHeavenShards','placeCaveBuilding',
    'setNatalWeapon','upgradeNatalWeapon','dissolveIdleRelic','resolveCuratedPick','synthesizeRecipe','rebuildCaveBlueprint','claimCodexMilestone',
    'unlockMeridian','investSink','unlockTalent','comprehendLaw','buyDaoUpgrade','convertDeductionToTalentPoint','learnImmortalTalent',
    'forgeAncientRelic','exchangeMemoirs','rollRelicReforge','rerollSectDiscipleTrait','experimentPill'];
  const target=real.find(x=>x===m.action);return target?[call(target,m.args)]:[];
}
