// On-demand only: a ledger count is not an accepted match, and a verdict is not a command.
// Keeping the public read synchronous must not put several native duels on a render frame.
import type { GameState } from '../../types/game';
import type { InkSetup, InkResult } from '../towerFusion';
import { makeHordeSetup } from '../towerFusion';
import { prepareBattleMedicine } from '../battleMedicine';
import { witnessTowerDefeat } from '../firstJourney/diagnosis';
import { reserveAfter27 } from '../hunt27/encounters';
import type { createHuntBattleCoach27 } from '../firstJourney/battleCoach27';
import type { CoachOptions25 } from '../firstJourney/battleCoach25';
import type { HitFrame25 } from '../firstJourney/battlePlayback25';

type Live = GameState & {saveEpoch:number;saveStatus?:string};
export type CoachReceipt28 = {eventId:string;before:Live;after:Live;setup:InkSetup;result:InkResult};
type Study = Extract<Awaited<ReturnType<ReturnType<typeof createHuntBattleCoach27>['inspect']>>,{ok:true}>;
type Facts = Record<string,string|number|boolean>;
export type CoachOffer28 = {kind:'coach';floor:number;eventId:string;objectId?:string;
  action:'inspect'|'retry'|'navigate'|null;facts:Facts};
const cache=new WeakMap<Live['towerInk'],{key:string;card:CoachOffer28}>();

function current(s:Live,r:CoachReceipt28|null) {
  return !!r&&!r.result.won&&r.result.reason!=='won'&&s.saveStatus==='ready'&&s.saveEpoch===r.after.saveEpoch&&
    s.towerInk===r.after.towerInk&&s.reincarnationCount===r.after.reincarnationCount&&s.ascensionCount===r.after.ascensionCount&&
    !s.pendingDestinyChoices.length&&!s.tribulation&&!s.refiningTrial&&!s.ascensionTrial&&
    !s.tribulationResult&&!s.refiningResult&&!s.ascensionResult&&!s.realmCelebration&&!s.pendingOfflineSummary;
}
function terms(s:Live,r:CoachReceipt28) {
  // Upper-bound the cost without peeking at a future preservation roll. If any paid dose is possible,
  // never even construct the RNG-dependent next opening while evaluating advice.
  const doses=prepareBattleMedicine(s,()=>1).spent;
  return JSON.stringify([r.eventId,s.relicLifetime?.rev??0,s.realmIndex,s.spiritStones,s.relicEssence,
    s.unlockedSystems.includes('gear'),s.towerAuto.enabled,s.towerAuto.currentWave,
    doses,doses.length?null:makeHordeSetup(s,r.setup,r.setup.floor).fingerprint]);
}
function observed(r:CoachReceipt28):Facts {
  const z=r.result;
  return {source:'accepted-tower-loss',observed:z.reason,eventId:r.eventId,observedTicks:z.ticks,
    ticksPerSecond:120,observedEnemyHp:z.enemyHp,observedHp:z.hp,usedPills:r.setup.pills.length,
    actualCasts:z.casts,actualCounters:z.counters,actualInterrupts:z.interrupts,actualDodges:z.dodges,
    lastRecordedMove:z.lastMove??'',lastRecordedHit:z.lastHit??'',risk:'this-opponent-and-current-kit-only',
    rejectWhen:'other-bout-kit-budget-session-or-busy'};
}
function card(r:CoachReceipt28,action:CoachOffer28['action'],facts:Facts,objectId?:string):CoachOffer28 {
  return {kind:'coach',floor:r.setup.floor,eventId:r.eventId,action,...objectId&&{objectId},facts:{
    ...observed(r),...facts,available:!!action}};
}
/** Zero simulations and zero subscriptions; refresh, a real new bout or a new world has no old card. */
export function readCoach28(s:Live,r:CoachReceipt28|null):CoachOffer28|null {
  if(!r||!current(s,r))return null;
  const stored=cache.get(s.towerInk);
  if(stored&&stored.key===terms(s,r))return structuredClone(stored.card);
  return card(r,'inspect',{category:'unassessed',reason:'inspect-accepted-loss',target:'combat',guide:'tower-enter',cost:0,costUnit:'stones'});
}

function results(a:HitFrame25,b:HitFrame25):Facts {
  return {control:a.status,candidate:b.status,flipped:a.status!=='win'&&b.status==='win',
    // With identical enemy bodies, the final HP difference equals effective extra damage.
    // Not an estimate of DPS, and not a win if enemies still stood at the time limit.
    damageDelta:a.enemyHp-b.enemyHp,enemyHpBefore:a.enemyHp,enemyHpAfter:b.enemyHp,
    elapsedTicksDelta:b.tick-a.tick,...(a.status!=='win'&&b.status!=='win'&&{survivedTicksDelta:b.tick-a.tick}),controlTicks:a.tick,candidateTicks:b.tick,controlTaken:a.taken,candidateTaken:b.taken,
    controlContacts:a.hits,candidateContacts:b.hits,controlCasts:a.casts,candidateCasts:b.casts,
    controlHp:a.hp,candidateHp:b.hp};
}
function review(s:Live,r:CoachReceipt28,v:Study):CoachOffer28 {
  const p=v.proof28;
  if(!p)return card(r,null,{category:'insufficient',reason:'missing-comparison',offered:false});
  const control=p.control;
  const donated=v.usedInLostBout.length, pills=v.tradeoffs.realRetry.pills.length;
  const common:Facts={recordedMode:v.controlMode,witnessedOriginalPills:donated,
    retryPills:pills,control:control.status,controlTicks:control.tick,controlContacts:control.hits,
    controlTaken:control.taken,controlEnemyHp:control.enemyHp,controlHp:control.hp,controlCasts:control.casts,
    sameRetryKitAsObserved:v.fingerprint===r.setup.fingerprint,workTicks:v.work.ticks,examinedBodies:p.diagnosis.searchedBodies,
    unexaminedBodies:p.diagnosis.untriedBodies};
  const silence=(category:string,reason:string,extra:Facts={})=>card(r,null,{...common,category,reason,offered:false,...extra});
  if(control.status==='win')return silence('insufficient','unchanged-retry-already-wins');
  if(pills)return silence('resource','retry-consumes-prepared-dose',{doseCount:pills});
  const suggest=(category:string,reason:string,b:HitFrame25,extra:Facts={},objectId?:string)=>
    card(r,objectId?'navigate':'retry',{...common,...results(control,b),category,reason,offered:true,
      target:objectId?'gear':'combat',guide:objectId?'gear-inspect':'tower-enter',cost:0,costUnit:'stones',...extra},objectId);
  // Refrain from throwing more inputs at a losing recording if leaving the original mode alone already wins:
  // unlike "switch to auto" this does not silently change the player's original preference.
  const hands=v.rows['hands-off'].terminal;
  if(hands.status==='win'&&(r.result.tape?.length??0)>0)
    return suggest('execution','retain-original-mode-no-extra-input',hands,{instructions:1,startedAuto:r.setup.auto,requiredInputs:0});
  const gesture=p.options.find(o=>'cue'in o.change&&o.claim==='win'&&o.samples.length===3&&
    o.samples.every(t=>t.observedInput&&t.terminal.status==='win')&&!v.avoidMovingForStanding&&
    !v.fitted.some(f=>f.key==='iron-set'));
  if(gesture&&'cue'in gesture.change){
    const g=gesture.change;
    return suggest('execution','one-gesture-at-visible-cue',gesture.samples[1].terminal,{
      gesture:g.kind,inputType:g.input.type,inputTick:g.tick,visibleCue:g.cue.shape,cueStart:g.cue.start,cueEnd:g.cue.end,
      ...('x'in g.input?{pointX:g.input.x,pointY:g.input.y}:{}),requiredInputs:1,timingSamples:3});
  }
  if(v.supporting) {
    const mid=v.supporting.samples.find(x=>x.timing===0)!;
    return suggest('execution','respond-to-visible-tell',mid.terminal,{timingSamples:v.supporting.samples.length,
      visibleCue:mid.responses[0].cue.shape,cueStart:mid.responses[0].cue.start,cueEnd:mid.responses[0].cue.end,
      requiredInputs:mid.responses.length,rule:v.supporting.demonstration[0].input.type==='art'?'full-charge-art-otherwise-dash':'dash-or-full-charge-art'});
  }
  const local=v.localAction;
  // Prefer a verified free equipment change that flips the result over a movement demonstration
  // that still loses. Never manufacture ownership from catalogue familiarity.
  const wear=s.unlockedSystems.includes('gear')?p.options.find(o=>o.change.kind==='wear'&&o.claim==='win'&&o.samples[0]?.observedInput):undefined;
  if(wear&&wear.change.kind==='wear'&&local?.claim!=='paired-win') {
    const c=wear.change;
    return suggest('loadout','owned-original-changes-outcome',wear.samples[0].terminal,
      {species:c.species,replaced:c.replaced??'',slotCondition:c.replaced?'occupied-slot-paired':'open-slot-paired',timingSamples:1},c.id);
  }
  if(local&&v.cue&&v.timing.length===2) {
    const target=v.rows[local.kind].terminal, signal=v.cue;
    const survived=target.tick-control.tick, gain=control.enemyHp-target.enemyHp;
    // A local or single-frame benefit is not enough. Same finished duel; keep survival, damage, or real victory separate.
    const category=target.status==='win'?'execution':control.status==='timeout'?'output':'survival';
    // Damage events are published to 1e-4; summing identical hits can differ by ~2.8e-14.
    const dust=1e-7;
    if(target.status==='win'||(gain>=-dust&&survived>=0&&((control.status==='timeout'&&gain>dust)||(survived>=60&&target.taken<=control.taken+dust))))
      return suggest(category,local.kind==='stand'?'hold-position-at-visible-threat':'leave-visible-threat',target,{
        visibleCue:signal.kind,cueStart:signal.observed,cueEnd:signal.until,requiredInputs:1,timingSamples:3,
        inputTick:local.input.tick,...(local.input.input.type==='point'?{pointX:local.input.input.x,pointY:local.input.input.y}:{})});
  }
  if(p.source?.price&&p.fallback?.change.kind==='collect') {
    const quote=p.source,price=quote.price!,reserve=reserveAfter27(s,price.stones);
    return silence('resource','training-only-after-shortfall',{stones:price.stones,essence:price.essence,
      stoneGap:quote.gap.stones??0,essenceGap:quote.gap.essence??0,requiredReserve:reserve.required,
      reserveShortfall:reserve.shortfall,sourceAction:quote.action.kind,
      conditionalWon:true,paid:false});
  }
  const priced=p.options.find(o=>o.change.kind==='enhance'&&o.claim==='win');
  if(priced&&priced.change.kind==='enhance') {
    const c=priced.change, reserve=reserveAfter27(s,c.cost.stones);
    // A proven but paid improvement is a tradeoff, never an automatic or zero-cost retry.
    return silence('resource',reserve.shortfall>reserve.previousShortfall?'would-displace-breakthrough':'paid-alternative-not-an-instruction',
      {...results(control,priced.samples[0].terminal),stones:c.cost.stones,essence:c.cost.essence,requiredReserve:reserve.required,
       reserveShortfall:reserve.shortfall,previousReserveShortfall:reserve.previousShortfall,paid:false});
  }
  return silence(control.status==='timeout'?'output':control.hits?'survival':'insufficient',
    v.avoidMovingForStanding?'would-lose-standing-contact':control.status==='timeout'?'enemy-remained-at-time-limit':
    control.hits?'hurt-but-cause-unproven':'insufficient-evidence',{causeProven:false});
}

/** Run only on a deliberate inspection. A receipt is read from the authoritative Store, never reconstructed from a query.
 * No branch pays for preparation, calls begin/settle, changes a kit, trains a body or persists the analysis. */
export async function prepareCoach28<S extends Live>(get:()=>S,accepted:(s:S)=>CoachReceipt28|null,eventId:string,
   options:Pick<CoachOptions25,'tickBudget'|'signal'|'yieldTurn'> & {available?:()=>boolean}={}) {
  const s=get(),r=accepted(s);
  if(!r||r.eventId!==eventId||!current(s,r)||options.available?.()===false)return {ok:false,reason:'no-current-loss'};
  const key=terms(s,r),currentReceipt=()=>{const t=get();return current(t,r)&&
    (t===s||terms(t,r)===key)&&options.available?.()!==false&&!options.signal?.aborted;};
  if(!currentReceipt())return {ok:false,reason:'stale'};
  if(cache.get(s.towerInk)?.key===key)return {ok:true};
  const finish=(answer:CoachOffer28)=>{
    if(!currentReceipt()||accepted(get())?.eventId!==eventId)return {ok:false,reason:'stale'};
    cache.set(s.towerInk,{key,card:answer});return {ok:true};
  };
  const dose=prepareBattleMedicine(s,()=>1).spent;
  if(dose.length)return finish(card(r,null,{category:'resource',reason:'retry-may-consume-prepared-dose',paid:false,costMax:dose.length,
    costUnit:'pills',prepared:dose.join(','),costIsUpperBound:true,causeProven:false,offered:false}));
  if(prepareBattleMedicine(r.after,()=>1).spent.length)
    return finish(card(r,null,{category:'insufficient',reason:'prepared-dose-changed-since-loss',offered:false,causeProven:false}));
  const witness=witnessTowerDefeat(r.after,r.after.saveEpoch,r.setup,r.result,true);
  if(!witness)return {ok:false,reason:'no-current-loss'};
  const {createHuntBattleCoach27}=await import('../firstJourney/battleCoach27');
  const coach=createHuntBattleCoach27(get,()=>({canStartBattle:currentReceipt(),floor:r.setup.floor}));
  try{
    const v=await coach.inspect({witness,result:r.result,setup:r.setup,saveEpoch:r.after.saveEpoch},{
      ...options,includeAssisted28:true,preference:r.setup.auto?'assist':'manual'});
    if(!v.ok){
      if(['stale','unavailable','cancelled','closed','budget'].includes(v.reason))return {ok:false,reason:v.reason};
      return finish(card(r,null,{category:'insufficient',reason:v.reason,offered:false,causeProven:false}));
    }
    try{return v.isCurrent()?finish(review(s,r,v)):{ok:false,reason:'stale'};}finally{v.close();}
  }finally{coach.close();}
}
