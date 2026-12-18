import { GEAR_SETS, EQUIPMENT_SLOTS } from '../../data/gearSets';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import type { LoadoutContext } from '../loadoutPreview';
import { activeGearSets, equipRelicSlot, effectiveRelics, gearSlots } from '../gearSetEngine';
import { gearFourPiecesUnlocked, gearRefiningUnlocked, natalSlotUnlocked } from '../progressionUnlocks';
import { activeRelicInscription, phantomStage } from '../phantomEngine';
import { gearEffects } from '../gearComparison';
import { computeDerivedStats } from '../modifierEngine';
import { resolveGearMechanisms, towerTrainingState } from '../towerInk/attunement';
import { makeHordeSetup } from '../towerFusion';
import { swordForms } from '../swordDeck/equipment';
import { observeEquipment } from './index';

/** Discovery facts, never a claim, retirement, bind or recommendation. Calculate on demand only. */
export function readEquipmentInventory(s:GameState, ctx:Pick<LoadoutContext,'plan'|'floor'>) {
  const worn=new Set(effectiveRelics(s)), active=activeGearSets(s), training=towerTrainingState(s);
  const sources:{key:string,kind:string,id:string}[]=[];
  const mechanisms=resolveGearMechanisms(s,(key,kind,id)=>sources.push({key,kind,id}));
  const slots=gearSlots(s,s.trials.completed);
  const signed=Object.fromEntries([...gearEffects(s,computeDerivedStats(s)).keys()].map(id=>[id,true]));
  const tower=makeHordeSetup(s,ctx.plan,ctx.floor);
  return {
    roster:RELICS.map(r=>{
      const own=observeEquipment(s,r.id)!;
      const native=worn.has(r.id), trained=training.ownedRelics.includes(r.id);
      const a=own.slot && native && r.triggers?.length ? equipRelicSlot(s,own.slot,null) : null;
      const unworn=a?computeDerivedStats({...s,...a}).activeTriggers:null;
      return {...own,name:r.name,rarity:r.rarity,archetype:r.archetype,setId:r.gearSet??null,
        activeInWornList:native,restorationStage:own.owned?phantomStage(s,r.id):null,
        actualSlotEligibility:Object.fromEntries(EQUIPMENT_SLOTS.map(slot=>[slot,!!equipRelicSlot(s,slot,r.id)])),
        inscriptionInForce:native?activeRelicInscription(s,r.id)??null:null,
        baseModifiers:r.modifiers.map(v=>({id:v.id,stat:v.stat,bucket:v.bucket,value:v.value})),
        intrinsicTriggers:r.triggers?.map(v=>({id:v.id,effect:v.effectKey,presentInDerived:!!signed['trigger:'+v.id],
          necessaryToThisLoadout:unworn ? !!signed['trigger:'+v.id]&&!unworn.some(other=>other.id===v.id) : null}))??[],
        towerEffectiveTraining:trained&&native?{stars:training.relicStars[r.id]??1,refine:training.relicRefineLevels[r.id]??0,
          warmth:training.relicSpiritExp[r.id]??0}:null,
        directTowerSources:sources.filter(source=>source.id===r.id),
      };
    }),
    slots:EQUIPMENT_SLOTS.map(slot=>({slot,opened:slots.includes(slot),occupant:s.equippedBySlot[slot]})),
    learnedForms:swordForms(s),currentPlan:{...ctx.plan},savedPlan:{form:s.towerInk.form,stance:s.towerInk.stance,auto:s.towerInk.auto},
    techniques:TECHNIQUES.map(t=>({id:t.id,known:s.unlockedTechniques.includes(t.id),
      history:s.historicalTechniques.includes(t.id),equipped:s.equippedTechniques.includes(t.id),main:s.mainTechniqueId===t.id})),
    sets:GEAR_SETS.map(set=>{
      const row=active.find(x=>x.id===set.id);
      return {id:set.id,pieces:set.pieces.map(p=>'relic_'+p[0]),count:row?.count??0,two:row?.two??false,four:row?.four??false,
        actualTowerSources:sources.filter(v=>v.id===set.id)};
    }),
    gates:{standardTwo:gearRefiningUnlocked(s),fourPermission:gearFourPiecesUnlocked(s),natalSlot:natalSlotUnlocked(s)},
    tower:{fingerprint:tower.fingerprint,mechanisms,sources}, bound:s.natalWeaponId,
  };
}
