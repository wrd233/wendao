import {describe, it, expect} from 'vitest';
import {createInitialState,serializeSave,parseSave} from '../saveEngine';
import {captureLongJourneyReturn,readLongJourneyPace} from './longJourneyPace';
import {toggleLaw} from '../lawEngine';
import {REALMS} from '../../data/realms';
import {createEmptyCaveGrid} from '../caveGrid';
import {readAscensionRecovery, crossingPlan} from './ascensionRecovery';

const time=1790000000000;
function late(){
  const s=createInitialState(time);
  s.realmIndex=10;s.realmSubStage=2;s.unlockedSystems=[...REALMS[10].unlocksSystems];
  s.daoTiers={cave_world:1};s.daoEvidence={formations:['water_wood','five_element_cycle']};
  s.daoClues=[{dao:'cave_world',source:'cave',anchor:{row:2,col:1},verified:false}];
  s.caveGrid=createEmptyCaveGrid();return s;
}
describe('late first life recovery reads, not entitlements',()=>{
  it('quotes a real first-ever win without claiming the image, spending RNG or consuming the offer',()=>{
    const s=late(), before=serializeSave(s,time);
    expect(readAscensionRecovery(s,time)?.step).toMatchObject({action:'challenge-for-fixed-plan',masterId:'mo_xuanji',conditional:'first-ever-victory',blueprint:'sword_corridor'});
    expect(serializeSave(s,time)).toBe(before);
    expect(readAscensionRecovery(s,time,{avoidArena:true})?.step).toMatchObject({action:'prepare-living-plot',fixedPrizeSpent:false});
    // Avoiding or losing the encounter changes no entitlement. The player can choose to retry.
    expect(readAscensionRecovery(s,time)?.step?.action).toBe('challenge-for-fixed-plan');
    s.defeatedMasters=['mo_xuanji'];s.lifeDefeatedMasters=[];s.bazaar.oddity=undefined;
    expect(readAscensionRecovery(s,time)?.step?.action).toBe('prepare-living-plot');
  });
  it('a real owned diagram identifies two different matching buildings in the crossing, not a fabricated clone of a swordsman',()=>{
    const s=late();s.bazaar.blueprints.sword_corridor=1;
    const initial=crossingPlan(s,'sword_corridor');
    expect(initial).toMatchObject({formation:'yin_yang_swords',grossCash:20640,shortfall:20640-s.spiritStones,occupied:[],build:[
      {building:'sword_corridor'},{building:'spirit_spring'},{building:'sword_pool'}
    ]});
    s.caveGrid[1][1].buildingId='spirit_spring';s.sectLegacySupplies.stones=200;
    expect(crossingPlan(s,'sword_corridor')?.grossCash).toBe(20160+340-200);
    s.caveGrid[2][1]={row:2,col:1,buildingId:'herb_plot',level:1,farm:{herbId:'green_spirit_grass',plantedAt:time,progressSec:9,keptSec:150}};
    expect(readAscensionRecovery(s,time)?.step).toMatchObject({action:'preserve-and-rearrange',plan:{occupied:[{protected:true}]}});
  });
  it('supplied seed, law collection or a packed but uninstalled core are not a completed gate',()=>{
    const s=late();s.qi=Number.MAX_SAFE_INTEGER;s.learnedLaws=['emerald_rebirth','mirror_imprint'];s.equippedLaws=['emerald_rebirth'];
    s.daoEvidence.verifiedLaws=['mirror_imprint'];s.pocketCores=[{id:1,generation:2,qiPerSec:14,spiritPerSec:1,relicExpPerSec:0}];
    const advice=readAscensionRecovery(s,time);
    expect(advice?.facts).toMatchObject({installedGeneration:0,verifiedEquipped:[]});expect(advice?.step).toMatchObject({action:'install-owned-core',id:1});
    s.caveGrid[0][0]={row:0,col:0,pocketCoreId:1,buildingId:'pocket_core',level:1};
    expect(readAscensionRecovery(s,time)?.step).toMatchObject({action:'equip-verified-law',id:'mirror_imprint'});
    s.equippedLaws.push('mirror_imprint');s.daoEvidence.verifiedLaws.push('emerald_rebirth');
    expect(readAscensionRecovery(s,time)?.step).toBeNull();
    const fresh=parseSave(serializeSave(s,time),time);expect(fresh).not.toBeNull();
    expect(readAscensionRecovery(fresh!,time)?.facts.verifiedEquipped).toHaveLength(2);
  });
  it('can seat a known law after returning without inventing the witness or evicting anyone',()=>{
    const s=late();s.reincarnationCount=2;s.learnedLaws=['emerald_rebirth','mirror_imprint'];
    s.equippedLaws=[];s.daoEvidence.verifiedLaws=[];
    s.pocketCores=[{id:1,generation:2,qiPerSec:14,spiritPerSec:1,relicExpPerSec:0}];
    s.caveGrid[0][0]={row:0,col:0,pocketCoreId:1,buildingId:'pocket_core',level:1};
    const before=serializeSave(s,time), step=readAscensionRecovery(s,time)?.step;
    const pace=()=>readLongJourneyPace([captureLongJourneyReturn({...s,saveEpoch:9},time,'ascend')]);
    expect(pace()?.reason).toBe('specific-recovery');
    expect(step).toMatchObject({action:'witness-active-laws',active:[],equipBeforeWitness:{
      action:'changeLaw',id:'emerald_rebirth',requiresNewWitness:true}});
    expect(serializeSave(s,time)).toBe(before);
    const patch=toggleLaw(s,'emerald_rebirth');expect(patch?.equippedLaws).toEqual(['emerald_rebirth']);
    expect(readAscensionRecovery({...s,...patch},time)?.facts.verifiedEquipped).toEqual([]);
    s.learnedLaws.push('reverse_venom','inverted_elements','double_pupil');
    s.equippedLaws=['reverse_venom','inverted_elements','double_pupil'];
    expect(toggleLaw(s,'emerald_rebirth')).toBeNull();
    expect(readAscensionRecovery(s,time)?.step).not.toHaveProperty('equipBeforeWitness');
    s.daoEvidence.verifiedLaws=['emerald_rebirth'];
    expect(readAscensionRecovery(s,time)?.step).toMatchObject({action:'equip-verified-law',requiresChosenReplacement:true});
    expect(pace()).toMatchObject({reason:'recorded-gate',opportunity:null});
  });
  it('does not order a purchase or a battle in an active rite; a new first life has no late-game prompt',()=>{
    const s=createInitialState(time);expect(readAscensionRecovery(s,time)).toBeNull();
    const a=late();a.pendingDestinyChoices=['mortal'];expect(readAscensionRecovery(a,time)?.step?.action).toBe('finish-pending');
  });
});
