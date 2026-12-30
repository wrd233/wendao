import { SCHEMA_VERSION } from '../../saveEngine';
import type { GameState } from '../../../types/game';
import { RELICS, RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { REALMS } from '../../../data/realms';
import { REFINING_TIER_MAP } from '../../../data/refining';
import { ASCENSION_RITE } from '../../../data/ascension';
import { equipmentTraining, holdsTrueRelic } from '../../equipmentCollection';
import { effectiveRelics, gearSlots } from '../../gearSetEngine';
import { activeRelicInscription, phantomStage } from '../../phantomEngine';
import { isSectRelicGifted } from '../../sectLegacyEngine';
import { relicSpiritLevel } from '../../progressionEngine';
import { natalIdleResonanceCount, techniqueMasteryRank } from '../../gearDepthEngine';
import { applyEvidence, emptyLedger, objectOf, rejected, unchanged } from './ledger';
import type { Event, Ledger, Original, Policy, RiteKind, Update } from './types';

export function openV21Laboratory(s:GameState,scope:string,hero:string,policy:Policy='archive',
  reserve={stones:0,essence:0}){
  if(s.schemaVersion!==SCHEMA_VERSION||reserve.stones>s.spiritStones||reserve.essence>s.relicEssence)throw new Error('wrong-schema-or-unfunded-allocation');
  return emptyLedger({format:'wendao.natal.identity/1',scope,hero,policy,firstV21Reincarnation:s.reincarnationCount,firstV21Ascension:s.ascensionCount,...reserve});
}
export function matchesNativeLifetime(l:Ledger,s:GameState){
  return s.schemaVersion===SCHEMA_VERSION && s.reincarnationCount===l.header.firstV21Reincarnation+l.life-1 &&
    s.ascensionCount===l.header.firstV21Ascension+l.completed.filter(c=>c.kind==='ascension'&&c.result==='success').length;
}
// Catalog keys group a kind. Positive historical evidence can extend only as far as
// its actual source (e.g. a keepsake uid identifies the pupil's record, not every V21 item).
export function readV21OriginalFacts(s:GameState){
  const enabled=gearSlots(s,s.trials.completed),active=effectiveRelics(s);
  const pupils=[...s.lives?.students??[],...s.lives?.history.flatMap(h=>h.students)??[]];
  return RELICS.map(r=>{
    const slot=enabled.find(k=>s.equippedBySlot[k]===r.id&&active.includes(r.id))??null;
    const held=s.ownedRelics.includes(r.id);
    const gift=pupils.flatMap(p=>p.gift?.id===r.id?[{holder:p.id,keepsake:p.gift.uid,year:p.gift.year,origin:p.gift.origin??null}]:[]);
    return {speciesId:r.id,catalogName:r.name,slot: r.slot,worn:slot,owned:held,historical:s.historicalRelics.includes(r.id),
      seen:s.discoveredCodex.includes(r.codexId),trueHolding:holdsTrueRelic(s,r.id)&&!s.starterReplicaIds.includes(r.id)&&!isSectRelicGifted(s,r.id),
      projection:held&&s.phantomRelicIds.includes(r.id),effectiveStage:held?phantomStage(s,r.id):null,
      replica:s.starterReplicaIds.includes(r.id),training:held?equipmentTraining(s,'relic',r.id):null,
      forge:s.weaponForgeTier[r.id]??0,natal:s.natalWeaponId===r.id,spiritExp:s.relicSpiritExp[r.id]??null,
      spiritLevel:held?relicSpiritLevel(s.relicSpiritExp[r.id]??0):null,boundSpirit:s.boundSwordSpirits[r.id]??null,
      inscription:s.relicInscriptions[r.id]??null,activeInscription:held?activeRelicInscription(s,r.id)??null:null,
      affixes:s.relicAffixes[r.id]??[],bagSelection:s.inheritedRelicIds.includes(r.id),
      epochSelection:s.epochInheritance?.kind==='relic'&&s.epochInheritance.id===r.id,
      sharedVault:s.swordVaultLevel,sharedIdleCount:s.natalWeaponId===r.id?natalIdleResonanceCount(s):0,
      sectCustodians:Object.entries(s.sectTeaching).filter(([,v])=>v.relicId===r.id).map(([person])=>person),gift,
      observedFind:s.lives?.finds?.[r.id]??null,nativeTriggers:r.triggers?.map(t=>t.effectKey)??[],
      instanceFromV21:null,stormHistoryFromV21:null};
  });
}
const currentBody=(s:GameState,species:string)=>s.schemaVersion===SCHEMA_VERSION&&holdsTrueRelic(s,species)&&!s.starterReplicaIds.includes(species)&&!isSectRelicGifted(s,species);
export function registerV21Object(l:Ledger,before:GameState|null,s:GameState,args:{
  objectId:string;speciesId:string;receipt:string;from:'observed-now'|'acquisition'|'starter';name?:string;
}):Update {
  const {objectId,speciesId,receipt,from}=args;
  if(!Object.hasOwn(RELIC_MAP,speciesId)||!matchesNativeLifetime(l,s)||!s.ownedRelics.includes(speciesId)||s.starterReplicaIds.includes(speciesId)||
    isSectRelicGifted(s,speciesId))return rejected(l,'no-local-possession-evidence');
  const verified=s.relicLifetime?.items.find(o=>o.id===objectId&&o.species===speciesId&&o.owner==='self'&&o.holder==='self'&&o.phase==='body');
  if(!verified&&(s.relicLifetime?.items.filter(o=>o.species===speciesId&&o.owner==='self'&&o.holder==='self'&&o.phase==='body').length??0)>1)return rejected(l,'ambiguous-live-species');
  const acquired=!!verified&&!!before?.relicLifetime&&!before.relicLifetime.items.some(o=>o.id===objectId);
  if(from==='acquisition'&&!acquired&&(!before||before.schemaVersion!==SCHEMA_VERSION||before.reincarnationCount!==s.reincarnationCount||
    before.ascensionCount!==s.ascensionCount||(before.ownedRelics.includes(speciesId)&&!before.starterReplicaIds.includes(speciesId))||!currentBody(s,speciesId)))return rejected(l,'not-a-fresh-acquisition-edge');
  if(from==='starter'&&(before!==null||speciesId!=='relic_wooden_sword'||s.reincarnationCount!==0||s.ascensionCount!==0||
    s.bestTowerWave!==0||s.realmIndex!==0||s.lives?.finds?.[speciesId]||s.phantomRelicIds.includes(speciesId)))return rejected(l,'not-a-clean-fresh-start');
  const o:Original={id:objectId,species:speciesId,anchor:receipt,from,name:args.name??RELIC_MAP[speciesId].name,
    ...(verified&&{verifiedOriginal:verified.id}), form:speciesId,owner:l.header.hero,holder:l.header.hero,contract:null,phase:s.phantomRelicIds.includes(speciesId)?'projection':'body'};
  return applyEvidence(l,{t:'object',original:o});
}
export function participantForBattle(l:Ledger,s:GameState,objectId:string,personId:string){
  const o=objectOf(l,objectId);
  if(personId!==l.header.hero || !o || o.holder!==personId || o.phase!=='body'||!currentBody(s,o.species))return false;
  if(o.verifiedOriginal)return !!s.relicLifetime&&gearSlots(s,s.trials.completed).some(k=>s.relicLifetime?.slots[k]===o.verifiedOriginal&&s.equippedBySlot[k]===o.species)&&effectiveRelics(s).includes(o.species);
  if((s.relicLifetime?.items.filter(i=>i.species===o.species&&i.owner==='self'&&i.holder==='self'&&i.phase==='body').length??0)>1)return false;
  // A legacy V21 slot alone cannot disambiguate two live originals of the same kind.
  return l.objects.filter(x=>x.holder===personId&&x.phase==='body'&&x.species===o.species).length===1&&
    gearSlots(s,s.trials.completed).some(k=>s.equippedBySlot[k]===o.species)&&effectiveRelics(s).includes(o.species);
}
export function observeMastery(l:Ledger,before:GameState,after:GameState,tech:string,source:string,
  practicedOriginal?:string):Update{
  if(!Object.hasOwn(TECHNIQUE_MAP,tech)||!matchesNativeLifetime(l,before)||!matchesNativeLifetime(l,after)||
    before.reincarnationCount!==after.reincarnationCount||before.ascensionCount!==after.ascensionCount||
    !before.equippedTechniques.includes(tech)||!before.unlockedTechniques.includes(tech)||
    (after.techniqueMasteryExp[tech]??0)<=(before.techniqueMasteryExp[tech]??0))
    return rejected(l,'no-positive-practice-edge');
  const p={person:l.header.hero,source};
  const applied=applyEvidence(l,{t:'practice',...p,method:tech}); if(!applied.ok)return applied;
  if(practicedOriginal && objectOf(l,practicedOriginal)?.species==='relic_silk_sword' &&
    (after.daoEvidence.combatMastery?.[tech]??0)>(before.daoEvidence.combatMastery?.[tech]??0)&&
    participantForBattle(l,before,practicedOriginal,l.header.hero)&&participantForBattle(l,after,practicedOriginal,l.header.hero)&&
    before.mainTechniqueId===tech && TECHNIQUE_MAP[tech].archetype==='sword' && techniqueMasteryRank(after.techniqueMasteryExp[tech])>=1)
    return applyEvidence(applied.ledger,{t:'practice',...p,method:'silk-tether'});
  return applied;
}
export function observeCarryProjection(l:Ledger,before:GameState,after:GameState,objectId:string,receipt:string):Update{
  const o=objectOf(l,objectId);
  if(!o||!matchesNativeLifetime(l,after)||!currentBody(before,o.species)||after.reincarnationCount!==before.reincarnationCount+1||
    !before.inheritedRelicIds.includes(o.species)||!after.inheritedRelicIds.includes(o.species)||
    !after.ownedRelics.includes(o.species)||!after.phantomRelicIds.includes(o.species))return rejected(l,'no-proven-carry-reservation');
  return applyEvidence(l,{t:'veil',object:objectId,witness:receipt});
}
export function observeRedemption(l:Ledger,before:GameState,after:GameState,id:string,receipt:string,newOriginalId?:string):Update{
  const o=objectOf(l,id);
  if(!o||!matchesNativeLifetime(l,before)||!matchesNativeLifetime(l,after)||
    !before.phantomRelicIds.includes(o.species)||!currentBody(after,o.species))return rejected(l,'no-real-redemption-edge');
  return applyEvidence(l,{t:'body',object:id,witness:receipt,...(newOriginalId?{newId:newOriginalId}:{})});
}

function live(s:GameState,k:RiteKind){return k==='breakthrough'?s.tribulation:k==='refinery'?s.refiningTrial:s.ascensionTrial;}
function target(s:GameState,k:RiteKind){
  return k==='breakthrough'?String(s.tribulation!.targetRealmIndex):k==='refinery'?
    JSON.stringify([s.refiningTrial!.relicId,s.refiningTrial!.tierId,s.refiningTrial!.affixId,s.refiningTrial!.daoExam??null]):String(s.ascensionCount+1);
}
function expected(s:GameState,k:RiteKind){
  return k==='breakthrough'?REALMS[s.tribulation!.targetRealmIndex]?.tribulation?.lightning.length:
    k==='refinery'?REFINING_TIER_MAP[s.refiningTrial!.tierId]?.lightning.length:ASCENSION_RITE.lightning.length;
}
// Stable through V21 serialize/parse; irrelevant clocks, income and object key order excluded.
function frame(s:GameState,k:RiteKind){
  const t=live(s,k);if(!t)return null;
  return JSON.stringify([s.reincarnationCount,s.ascensionCount,target(s,k),t.strike,t.strikeTimeLeft,t.hp,t.relicCharges,
    t.guard,t.insight,t.lastHit?.damage??null,t.lastHit?.absorbed??null,'manualGuards' in t?t.manualGuards??0:0,
    'lawCharges' in t?t.lawCharges:null]);
}
const anyLive=(s:GameState)=>!!(s.tribulation||s.refiningTrial||s.ascensionTrial);
function present(l:Ledger,s:GameState,k:RiteKind,original:string|null){
  if(!original)return false;
  const o=objectOf(l,original);
  if(!o||o.owner!==l.header.hero||o.holder!==o.owner||o.phase!=='body'||!currentBody(s,o.species))return false;
  if(k==='refinery')return s.refiningTrial?.relicId===o.species&&
    l.objects.filter(x=>x.species===o.species&&x.holder===o.holder&&x.phase==='body').length===1;
  return participantForBattle(l,s,original,l.header.hero);
}
export function observeRiteStart(l:Ledger,before:GameState,after:GameState,
  ctx:{scope:string;attempt:string;kind:RiteKind;objectId:string|null}):Update{
  if(ctx.scope!==l.header.scope||!matchesNativeLifetime(l,before)||!matchesNativeLifetime(l,after)||
    before.reincarnationCount!==after.reincarnationCount||before.ascensionCount!==after.ascensionCount||
    anyLive(before)||[after.tribulation,after.refiningTrial,after.ascensionTrial].filter(Boolean).length!==1)return rejected(l,'not-a-fresh-start');
  const {kind,attempt}=ctx,t=live(after,kind);
  if(!t||t.strike!==0||t.hp<=0)return rejected(l,'not-a-fresh-start');
  const count=expected(after,kind),stamp=frame(after,kind)!;if(!count)return rejected(l,'no-real-lightning');
  return applyEvidence(l,{t:'start',rite:{id:attempt,kind,person:l.header.hero,life:l.life,
    object:present(l,after,kind,ctx.objectId)?ctx.objectId:null,target:target(after,kind),count,
    edge:JSON.stringify([kind,l.life,before.reincarnationCount,before.ascensionCount,before.realmIndex,before.lastSavedAt,
      before.lives?.elapsed??0,before.qi,before.spirit,before.spiritStones,after.spiritStones,before.heartDemon,after.heartDemon,stamp]),
    strike:0,start:stamp,cursor:stamp,continuous:true}});
}
// On exit/corrupt/missing checkpoint, interrupt explicitly. No silent reconstruction from a summary.
export function interruptRite(l:Ledger,scope:string,attempt:string):Update{
  if(scope!==l.header.scope||l.active?.id!==attempt)return rejected(l,'no-matching-attempt');
  return applyEvidence(l,{t:'end',id:attempt,before:l.active.cursor,result:'interrupted',strikes:l.active.strike,present:false});
}
export function observeRiteStep(l:Ledger,before:GameState,after:GameState,
  ctx:{scope:string;attempt:string;kind:RiteKind;mode:'foreground'|'auto'|'offline'}):Update{
  if(ctx.scope!==l.header.scope||before.schemaVersion!==SCHEMA_VERSION||after.schemaVersion!==SCHEMA_VERSION)return rejected(l,'wrong-scope');
  const {attempt,kind}=ctx,pre=frame(before,kind), previous=live(before,kind),post=live(after,kind);
  if(!pre||!previous)return rejected(l,'no-witnessed-trial');
  const a=l.active;
  // Exact terminal redelivery: the same start/terminal edge; no-op even after a later start.
  const prior=l.completed.find(x=>x.id===attempt&&x.kind===kind);
  if(prior&&!post){
    const sameTerminal=l.journal.find(e=>e.t==='end'&&e.id===attempt&&e.before===pre);
    if(sameTerminal && terminalResult(before,after,kind)===prior.result)return unchanged(l);
    return rejected(l,'conflicting-completion');
  }
  if(!a||a.id!==attempt||a.kind!==kind||target(before,kind)!==a.target)return rejected(l,'no-matching-attempt');
  if(a.cursor!==pre){
    const sameMove=post&&l.journal.some(e=>e.t==='move'&&e.id===attempt&&e.before===pre&&e.after===frame(after,kind));
    if(sameMove)return unchanged(l);
    return rejected(l,'noncontiguous-frame');
  }
  let seen=present(l,before,kind,a.object);
  const count=expected(before,kind)!;
  if(post){
    if(target(after,kind)!==a.target||before.reincarnationCount!==after.reincarnationCount||before.ascensionCount!==after.ascensionCount)
      return rejected(l,'changed-live-trial');
    return applyEvidence(l,{t:'move',id:attempt,before:pre,after:frame(after,kind)!,strike:post.strike,
      present:seen&&present(l,after,kind,a.object)&&ctx.mode!=='offline'});
  }
  const result=terminalResult(before,after,kind);
  if(!result)return rejected(l,'no-matching-result');
  // A background exit may carry an authentic official outcome but not evidence of uninterrupted companionship.
  seen=seen && ctx.mode!=='offline' && previous.strike===count-1;
  const e:Event={t:'end',id:attempt,before:pre,result,strikes:result==='success'?count:Math.min(count,previous.strike+1),present:seen};
  return applyEvidence(l,e);
}
function terminalResult(before:GameState,after:GameState,kind:RiteKind):'success'|'failure'|null{
  if(kind==='ascension'){
    const v=after.ascensionResult;
    if(!v||v.era!==after.ascensionCount||after.reincarnationCount!==before.reincarnationCount||
      after.ascensionCount!==before.ascensionCount+Number(v.success))return null;
    return v.success?'success':'failure';
  }
  if(before.reincarnationCount!==after.reincarnationCount||before.ascensionCount!==after.ascensionCount)return null;
  if(kind==='refinery'){
    const v=after.refiningResult,tr=before.refiningTrial!;
    if(!v||v.relicId!==tr.relicId)return null;
    if(tr.daoExam)return typeof v.daoProof==='boolean'?(v.daoProof?'success':'failure'):null;
    if(!v.inscription)return 'failure';
    const actual=after.relicInscriptions[tr.relicId];
    return v.inscription.id===tr.affixId&&v.inscription.tierId===tr.tierId&&actual?.id===tr.affixId&&actual.tierId===tr.tierId?'success':null;
  }
  const tr=before.tribulation!,v=after.tribulationResult;
  if(v && v.targetRealmIndex!==tr.targetRealmIndex)return null;
  if(v?.success===false&&before.realmIndex===after.realmIndex)return 'failure';
  return after.realmIndex===tr.targetRealmIndex && before.realmIndex+1===tr.targetRealmIndex &&
    (v?.success===true||after.realmCelebration!==null)?'success':null;
}
