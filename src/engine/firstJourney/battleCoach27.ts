import type { RecoveryEpisode } from '../journeyGuidance/recovery';
import type { GameState } from '../../types/game';
import { createBattleCoach26 } from './battleCoach26';
import type { CoachOptions25 } from './battleCoach25';
import { makeHuntClip27 } from './battleCoach27Practice';
import { MAX_TICKS25 } from './battlePlayback25';
import { compareWitnessedTapes27 } from './battleCoach27Replay';
import { ARENA_LIMIT } from '../towerInk';
import { inkMedicine, makeHordeSetup } from '../towerFusion';
import { forgeCost27, reserveAfter27, type ForgeChoice27 } from '../hunt27/encounters';
import { readStudy26, STUDY_PRICE26 } from '../natalCraft/research/study26';

type Live=Parameters<typeof createBattleCoach26>[0];
type Host=Parameters<typeof createBattleCoach26>[1];
type Prices27={study?:{objectId:string;sourceId:string};forge?:{species:string;choice:ForgeChoice27}};
/** The cost of a real retry/side project is not the price of rehearsal (which is zero).
 * Returning a price is not a grant or a ticket; no hidden forge roll is inspected. */
export function readHuntBattleCosts27(s:GameState,floor:number,wants:Prices27={}){
  const t=wants.study, f=wants.forge, medicine=inkMedicine(s,floor);
  const study=t?readStudy26(s,t.objectId,t.sourceId)?.source??null:null;
  return {realRetry:{floor,activePills:[...medicine.used],pills:[...medicine.spent]},study:study?
    {sourceId:study.id,objectId:t!.objectId,legal:study.canLearn,reason:study.reason,price:study.price,
      breakthroughBudget:reserveAfter27(s,study.price.stones)}:null,
    studyTariff:{...STUDY_PRICE26,breakthroughBudget:reserveAfter27(s,STUDY_PRICE26.stones)},forge:f?forgeCost27(s,f.species,f.choice):null,spendingRequired:false as const};
}
/** Import only when the player asks for a settled loss review. Never run on a render or tick.
 * Rooted in v26's native witness verification; no real retry callback exported from this reader. */
export function createHuntBattleCoach27(read:Live,host?:Host){
  const parent=createBattleCoach26(read,host);
  const fail=(reason:string)=>({ok:false as const,reason});
  return {close:()=>parent.close(),async inspect(input:RecoveryEpisode|null,opt:CoachOptions25 & Prices27 & {includeAssisted28?:boolean}={}){
    const ep=input&&structuredClone(input);
    const cap=Math.min(MAX_TICKS25+12*ARENA_LIMIT,Math.floor(opt.tickBudget??MAX_TICKS25+12*ARENA_LIMIT));
    if(!Number.isSafeInteger(cap)||cap<0)return fail('bad-budget');
    const previous=await parent.inspect(ep,{...opt,tickBudget:cap,keepWeapon:true,rehearseTells:true,pairFacts28:!!opt.includeAssisted28});
    if(!previous.ok){
      // Never advise paying the selected dose or tell the caller to cancel their deliberate preparation.
      if(previous.reason==='selected-consumable'&&ep)return {ok:false as const,reason:previous.reason,tradeoffs:readHuntBattleCosts27(read(),ep.setup.floor,opt)};
      return previous;
    }
    if(!ep||!previous.isCurrent()){previous.close();return fail('stale');}
    if(!opt.includeAssisted28&&(previous.diagnosis.mode==='assist'||opt.preference==='assist')){previous.close();return fail('not-a-manual-comparison');}
    const s=read(),setup=makeHordeSetup(s,ep.setup,ep.setup.floor),tape=ep.result.tape??[],terms=readHuntBattleCosts27(s,setup.floor,opt);
    if(terms.realRetry.pills.length){previous.close();return fail('selected-consumable');}
    const stamp=JSON.stringify(terms);
    let prior=s,expired=false,ticks=previous.work.ticks,chunk=0,yields=previous.work.yields;
    const valid=()=>{
      if(expired||!previous.isCurrent())return false;
      const now=read();
      if(now!==prior){
        if(now.realmIndex!==s.realmIndex||JSON.stringify(readHuntBattleCosts27(now,setup.floor,opt))!==stamp||
          inkMedicine(now,setup.floor).spent.length)expired=true;
        prior=now;
      }
      return !expired;
    };
    const pulse=async(n:number)=>{
      ticks+=n;chunk+=n;
      if(ticks>cap)throw new Error('budget');
      if(chunk>=480){chunk=0;yields++;await (opt.yieldTurn??(()=>new Promise<void>(resolve=>setTimeout(resolve,0))))();}
      if(!valid())throw new Error(opt.signal?.aborted?'cancelled':'stale');
    };
    try{
      const result=await compareWitnessedTapes27(setup,tape,pulse);
      if(!valid()){previous.close();return fail('stale');}
      if(result.rows.unchanged.terminal.status!==previous.control.status||
        result.rows.unchanged.terminal.tick!==previous.control.tick||
        result.rows.unchanged.terminal.enemyHp!==previous.control.enemyHp){previous.close();return fail('control-mismatch');}
      const q=result.cue;
      // A repeatable, no-cost win beats a single-tap improvement that still ends in defeat.
      const supporting=result.primary?.claim!=='paired-win' && !result.fitted.some(f=>f.key==='iron-set') &&
        result.rows['hands-off'].terminal.status!=='win' && result.rows.stand.terminal.status!=='win' &&
        previous.primary?.change.kind==='read-tell' && previous.samples.length===3 &&
        previous.samples.every(sample=>sample.terminal.status==='win'&&sample.responses.length>0) ?
        {kind:'read-tell' as const,claim:'three-paired-wins' as const,demonstration:structuredClone(previous.projected),
          samples:structuredClone(previous.samples)}:null;
      const transfer=supporting?.demonstration[0]?.cue;
      const window=transfer?{observed:transfer.start,until:transfer.end}:q;
      const clip=window?await makeHuntClip27(setup,tape,window.observed,window.until,valid,pulse):null;
      if(!valid()){clip?.close();previous.close();return fail('stale');}
      previous.practice?.close();
      return {ok:true as const,...result,localAction:result.primary,primary:supporting?{kind:supporting.kind,claim:supporting.claim}:result.primary,
        reason:supporting?null:result.reason,supporting,
        ...(opt.includeAssisted28&&{proof28:{diagnosis:previous.diagnosis,control:previous.control,options:previous.paired28??[],
          fallback:previous.primary,source:previous.source}}),controlMode:previous.diagnosis.mode,handsOffStartsAs:setup.auto?'assist' as const:'manual' as const,
        practice:clip,tradeoffs:terms,usedInLostBout:[...ep.setup.pills],
        claimScope:'this-replayed-enemy-and-kit' as const,isCurrent:valid,work:{ticks,cap,yields},
        close(){clip?.close();previous.close();}};
    }catch(error){
      previous.close();
      if(error instanceof Error&&['stale','cancelled','budget'].includes(error.message))return fail(error.message);
      throw error;
    }
  }};
}
