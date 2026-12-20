// Run on explicit inspection after a loss, not on Store ticks. Bounded to one
// original replay, one sealed input change, one current control and up to three owned weapons.
import type { GameState } from '../../types/game';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { equipRelicSlot } from '../gearSetEngine';
import { diagnoseJourneyBlock, type DefeatWitness } from '../firstJourney/diagnosis';
import { inkForms, inkMedicine, makeHordeSetup, type InkResult, type InkSetup, type TowerPlan } from '../towerFusion';
import { runInkDuel } from '../towerInk';
import { swordForms } from '../swordDeck/equipment';
import { compareRecovery24 } from '../firstJourney/battleRecovery24';
import { relicCombatForm } from '../combat/combatForm';

export interface RecoveryEpisode {
  witness: DefeatWitness | null;
  setup: InkSetup;
  result: InkResult;
  /** Captured at the accepted settleInk callback, not looked up after returning. */
  saveEpoch:number;
}
type Action = {kind:'same-kit-assist'|'owned-weapon'; floor:number; form:TowerPlan['form']; stance:TowerPlan['stance']; auto:true; weapon:string|null};
interface TestRun {kind:'original'|'recorded-assist'|'same-kit-assist'|'owned-weapon'; item:string|null; ticks:number; won:boolean; enemyHp:number}
export interface RecoveryProof {
  reason:'insufficient-evidence'|'host-busy'|'changed-opponent'|'selected-consumable'|'trial-locked'|'existing-input'|'owned-weapon'|'no-proven-improvement';
  action:Action|null; runs:TestRun[];
}
/** Diagnostic only. No permission, progress, currency, stealth equip or reward. A
 * simulation is an example for THESE inputs, not a diagnosis of player skill. */
function legacyProof(s:GameState & {saveEpoch:number}, episode:RecoveryEpisode | null,
  host:{canStartBattle:boolean}={canStartBattle:true}):RecoveryProof {
  const runs:TestRun[]=[];
  const response=(reason:RecoveryProof['reason'],action:Action|null=null):RecoveryProof=>({reason,action,runs});
  if (!episode?.witness || episode.saveEpoch!==s.saveEpoch) return response('insufficient-evidence');
  if (!host.canStartBattle || s.pendingDestinyChoices.length || s.realmCelebration || s.refiningResult || s.tribulationResult || s.ascensionResult)
    return response('host-busy');
  const {witness,setup,result} = episode;
  if (witness.setupFingerprint!==setup.fingerprint || witness.floor!==setup.floor || result.won ||
      !diagnoseJourneyBlock(s,{battle:witness,session:s.saveEpoch,host}).retry) return response('insufficient-evidence');
  if (setup.form !== witness.played.form || setup.stance !== witness.played.stance || setup.auto!==witness.played.auto ||
      result.ticks!==witness.facts.ticks || result.reason!==witness.facts.reason) return response('insufficient-evidence');
  let observed:InkResult;
  try { observed=runInkDuel(setup,result.tape); } catch { return response('insufficient-evidence'); }
  if (JSON.stringify(observed)!==JSON.stringify(result)) return response('insufficient-evidence');
  if (Object.entries(witness.facts).some(([k,v])=>observed[k as keyof typeof witness.facts]!==v)) return response('insufficient-evidence');
  const note=(kind:TestRun['kind'],item:string|null,r:InkResult)=>runs.push({kind,item,ticks:r.ticks,won:r.won,enemyHp:r.enemyHp});
  note('original',null,observed);
  if (inkMedicine(s,setup.floor).spent.length) return response('selected-consumable');
  const forms=swordForms(s), learned=forms[inkForms[setup.form]];
  if (!learned.learned || (setup.stance==='B' && !learned.second)) return response('trial-locked');
  const plan={form:setup.form,stance:setup.stance,auto:true} as const;
  const sameEnemy=JSON.stringify(setup.enemy);
  const control=makeHordeSetup(s,plan,setup.floor);
  if (JSON.stringify(control.enemy)!==sameEnemy) return response('changed-opponent');
  const recorded=setup.auto ? observed : runInkDuel({...setup,auto:true});
  note('recorded-assist',null,recorded);
  const same=runInkDuel(control); note('same-kit-assist',null,same);
  if (!setup.auto && recorded.won && same.won) return response('existing-input',{kind:'same-kit-assist',floor:setup.floor,...plan,weapon:null});
  for (const id of s.ownedRelics.filter(id=>RELIC_MAP[id]?.slot==='weapon' && !s.equippedRelics.includes(id)).slice(0,3)) {
    const patch=equipRelicSlot(s,'weapon',id);
    if (!patch) continue;
    const family=relicCombatForm(id);
    const fit=(Object.keys(inkForms) as TowerPlan['form'][]).find(form=>inkForms[form]===family && forms[inkForms[form]].learned);
    const best={...plan, form:fit??plan.form, stance:'A' as const};
    const trial=makeHordeSetup({...s,...patch},best,setup.floor);
    if (JSON.stringify(trial.enemy)!==sameEnemy) continue;
    const outcome=runInkDuel(trial);note('owned-weapon',id,outcome);
    if (outcome.won) return response('owned-weapon',{kind:'owned-weapon',floor:setup.floor,...best,weapon:id});
  }
  return response('no-proven-improvement');
}

/** Default stays synchronous and V8-23A compatible. Request detailed comparisons on explicit
 * loss inspection only. Rich callers render inspection.primary alone; action is the legacy view. */
type Session = GameState & {saveEpoch:number;saveStatus?:string};
type Host = {canStartBattle:boolean;detailed?:boolean};
export function proveTowerRecovery(s:Session,episode:RecoveryEpisode|null,host:Host & {detailed:true}):RecoveryProof & {inspection:ReturnType<typeof compareRecovery24>|null};
export function proveTowerRecovery(s:Session,episode:RecoveryEpisode|null,host?:Host):RecoveryProof;
export function proveTowerRecovery(s:Session,episode:RecoveryEpisode|null,host:Host={canStartBattle:true}) {
  const old=legacyProof(s,episode,{canStartBattle:host.canStartBattle && (s.saveStatus===undefined||s.saveStatus==='ready')});
  if(!host.detailed)return old;
  // The legacy verifier replayed the entire witness, checked owner, opponent, open floor and dose.
  const admitted=old.reason==='existing-input'||old.reason==='owned-weapon'||old.reason==='no-proven-improvement';
  return {...old,inspection:admitted&&episode?compareRecovery24(s,episode):null};
}

/** On explicit player request, load the short-practice coach. No chooser, fee, lesson proof or
 * automatic retry. The V23/V24 synchronous result shape and default path are unchanged. */
export async function loadTowerCoach25(read:()=>Session, host?:()=>{canStartBattle:boolean;floor?:number}) {
  const {createBattleCoach25}=await import('../firstJourney/battleCoach25');
  return createBattleCoach25(read,host);
}

/** V26's transferable cue, optional rehearsal and verified post-retry reading. Only import
 * after an explicit loss inspection. The old synchronous and V25 interfaces stay unchanged. */
export async function loadTowerCoach26(read:()=>Session,host?:()=>{canStartBattle:boolean;floor?:number}) {
  const {createBattleCoach26}=await import('../firstJourney/battleCoach26');
  return createBattleCoach26(read,host);
}
