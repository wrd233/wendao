import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import type { RecoveryEpisode } from '../journeyGuidance/recovery';
import { readLifetime } from '../natalCraft/lifetime/core';
import { applyLifetime } from '../natalCraft/lifetime/actions';
import { applyGrowth } from '../natalCraft/growth';
import { makeHordeSetup, type InkSetup, type InkResult } from '../towerFusion';
import { readTowerSettlement } from '../lootReceipt';
import { deriveGrowthGoal25 } from '../journeyGuidance/growthGoals25';
import { createBattleCoach25, type CoachOptions25 } from './battleCoach25';
import { preparePractice25 } from './battlePractice25';
import { improvement25, useful25, MAX_TICKS25 } from './battlePlayback25';
import { appliedTape26, readDrill26 } from './battleDrill26';

type Live=GameState & {saveEpoch:number;saveStatus?:string;settleInk?:(setup:InkSetup,result:InkResult)=>boolean};
type ItemRow=Extract<Awaited<ReturnType<ReturnType<typeof createBattleCoach25>['inspect']>>,{ok:true}>['rows'][number];
type Sample26=Awaited<ReturnType<typeof readDrill26>>;
type CommonProof={claim:'win'|'terminal-improvement'|'segment-improvement'|'conditional-investment';change:ItemRow['change']|
  {kind:'read-tell';rule:'interrupt-if-full-otherwise-dash'}|{kind:'collect';objectId:string;shortage:{stones?:number;essence?:number}}};
const serial=(x:unknown)=>JSON.stringify(x);
const allStops=new Set(['budget','stale','cancelled']);
const stop=(reason:string)=>({ok:false as const,reason});
const active=new WeakMap<()=>Live,symbol>();
const DEFAULT_CAP=MAX_TICKS25+4*14400;
const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));

/** Explicitly opened post-settlement review. Never call from a state subscription or game tick.
 * Inputs in the rehearsal are demonstrations, never commands sent to a real fight. */
export function createBattleCoach26(read:()=>Live,host:()=>{canStartBattle:boolean;floor?:number}=()=>({canStartBattle:true})){
  const old=createBattleCoach25(read,host);
  let gen=Symbol(); active.set(read,gen);
  return {
    close(){if(active.get(read)===gen)active.delete(read);old.close();},
    async inspect(input:RecoveryEpisode|null, opt:CoachOptions25 & {keepWeapon?:boolean;rehearseTells?:boolean;pairFacts28?:boolean}={}){
      if(active.get(read)!==gen)return stop('closed');
      const own=gen=Symbol();active.set(read,own);
      const cap=Math.min(DEFAULT_CAP,Math.floor(opt.tickBudget??DEFAULT_CAP));
      if(!Number.isFinite(cap)||cap<0)return stop('bad-budget');
      const oldResult=await old.inspect(input,{...opt,tickBudget:Math.min(MAX_TICKS25,cap)});
      if(!oldResult.ok)return oldResult;
      if(!input?.witness)return stop('unverified-episode');
      const ep=structuredClone(input),w=ep.witness!, seed=read(), floor=ep.setup.floor, book=readLifetime(seed);
      const plan={form:ep.setup.form,stance:ep.setup.stance,auto:ep.setup.auto};
      const current=makeHordeSetup(seed,plan,floor), tape=ep.result.tape??[], control=oldResult.control;
      const tokenActive=()=>active.get(read)===own&&!opt.signal?.aborted;
      const matchingLife=(s:Live)=>s.saveEpoch===ep.saveEpoch&&s.reincarnationCount===seed.reincarnationCount&&
        s.ascensionCount===seed.ascensionCount&&(s.saveStatus===undefined||s.saveStatus==='ready');
      let cached=seed,still=true,balanceDependent=false;
      const valid=()=>{
        if(!tokenActive())return false;
        const s=read(),h=host();
        if(!h.canStartBattle||h.floor!==undefined&&h.floor!==floor)still=false;
        if(s!==cached){
          cached=s;
          still=still&&matchingLife(s)&&s.towerInk.bouts===w.settledBout&&readLifetime(s).rev===book.rev&&
            !s.tribulation&&!s.ascensionTrial&&!s.refiningTrial&&!s.refiningResult&&!s.tribulationResult&&!s.ascensionResult&&
            !s.pendingDestinyChoices.length&&!s.realmCelebration&&makeHordeSetup(s,plan,floor).fingerprint===current.fingerprint&&
            (!balanceDependent||s.relicEssence===seed.relicEssence&&s.spiritStones===seed.spiritStones);
        }
        return still;
      };
      if(!valid()||oldResult.source.currentKey!==current.fingerprint)return stop('stale');
      let spent=oldResult.work.ticks,chunk=0,yields=oldResult.work.yields,t0=performance.now();
      const pulse=async(n:number)=>{
        spent+=n;chunk+=n;
        if(spent>cap)throw new Error('budget');
        if(!valid())throw new Error(opt.signal?.aborted?'cancelled':'stale');
        if(chunk>=720||chunk>=120&&performance.now()-t0>=4){
          await (opt.yieldTurn??yieldTask)();chunk=0;yields++;t0=performance.now();
          if(!valid())throw new Error(opt.signal?.aborted?'cancelled':'stale');
        }
      };
      const makeProof=(r:ItemRow):CommonProof|null=>r.claim===null?null:{claim:r.claim,change:r.change};
      const rank=(r:ItemRow)=>r.claim==='win'?0:r.claim==='terminal-improvement'?1:2;
      const sorted=oldResult.rows.filter(r=>r.claim!==null).sort((a,b)=>rank(a)-rank(b));
      const free=sorted.filter(r=>'cue' in r.change&&oldResult.preference==='manual'||r.change.kind==='assist'&&oldResult.preference==='assist');
      const wears=sorted.filter(r=>r.change.kind==='wear'&&(!opt.keepWeapon||RELIC_MAP[r.change.species]?.slot!=='weapon'));
      const paid=sorted.filter(r=>r.change.kind==='enhance'&&r.claim==='win');
      const legacy=control.status==='win'||oldResult.preference==='manual'&&oldResult.recordedMode!=='manual'?undefined:free[0]??wears[0]??paid[0];
      let primary=legacy?makeProof(legacy):null, expectedFingerprint=current.fingerprint,expectedRevision=book.rev;
      let practice=oldResult.practice;
      const rows:Sample26[]=[];
      let possible:ReturnType<typeof deriveGrowthGoal25>|null=null;
      try{
        // One transferable rule (not a run-time search). Preserve a demonstrated easy win rather
        // than replacing one tap with a sequence. All variants retain the player's original tape.
        if(control.status!=='win'&&opt.rehearseTells!==false&&oldResult.preference==='manual'&&oldResult.recordedMode==='manual'&&
          !(free[0]?.claim==='win')){
          for(const shift of [-9,0,9] as const)rows.push(await readDrill26(current,tape,shift,pulse));
          const saw=rows.every(r=>r.responses.length>0);
          const verdict=saw&&rows.every(r=>r.result.won)?'win':saw&&rows.every(r=>useful25(improvement25(control,r.terminal),'end',current.enemy.hp))?'terminal-improvement':null;
          // Retain the simpler free lesson on a tie. Partial gains are never promoted to a win.
          if(verdict&&(!free.length||verdict==='win'||free[0].claim==='segment-improvement')){
            primary={claim:verdict,change:{kind:'read-tell',rule:'interrupt-if-full-otherwise-dash'}};
            practice?.close();practice=null;
            const cue=rows[1].responses[0].cue;
            if(current.fingerprint===ep.setup.fingerprint)practice=await preparePractice25(ep,tape,cue,valid,pulse);
          }
        }
        if(primary?.change.kind==='wear'||primary?.change.kind==='enhance'){
          const change=primary.change, action=change.kind==='wear'?applyLifetime(seed,{kind:'equip',id:change.id}):
            applyGrowth(seed,{kind:'enhance',objectId:change.id});
          if(action.ok){
            const withChoice={...seed,...action.patch};
            expectedFingerprint=makeHordeSetup(withChoice,plan,floor).fingerprint;
            expectedRevision=readLifetime(withChoice).rev;
          }
        }else if(primary?.change.kind==='assist')expectedFingerprint=makeHordeSetup(seed,{...plan,auto:true},floor).fingerprint;
        // Quote an unavailable *existing* step only if it would flip the loss AND a reachable
        // source exists for its actual shortfall. This counterfactual is not a grant or a drop.
        if(control.status!=='win'&&!primary&&(oldResult.preference!=='manual'||oldResult.recordedMode==='manual')&&book.slots.weapon){
          const oid=book.slots.weapon,o=book.items.find(item=>item.id===oid);
          possible=deriveGrowthGoal25(seed,{kind:'train',method:'enhance',objectId:oid,targetLevel:(o?.enhance??0)+1,floor});
          const hint=possible.primary;
          if(hint?.price&&!(hint.action.kind==='fight-frontier'&&hint.action.floor===floor)&&((hint.gap.stones??0)>0||(hint.gap.essence??0)>0)){
            const funded={...seed,spiritStones:seed.spiritStones+(hint.gap.stones??0),relicEssence:seed.relicEssence+(hint.gap.essence??0)};
            const priced=applyGrowth(funded,{kind:'enhance',objectId:oid});
            if(priced.ok){
              const proposed=makeHordeSetup({...funded,...priced.patch},plan,floor);
              const probe=await readDrill26(proposed,tape,0,pulse,0);
              if(probe.result.won)primary={claim:'conditional-investment',change:{kind:'collect',objectId:oid,shortage:hint.gap}};
            }
          }
        }
      }catch(e){practice?.close();if(e instanceof Error&&allStops.has(e.message))return stop(e.message);throw e;}
      balanceDependent=primary?.change.kind==='enhance'||primary?.change.kind==='collect';
      if(!valid()||balanceDependent&&(read().spiritStones!==seed.spiritStones||read().relicEssence!==seed.relicEssence)){
        practice?.close();return stop('stale');
      }
      const recommended=primary;
      let consumed=false, linked:InkSetup|null=null;
      const diagnosis={
        ending:ep.result.reason,mode:oldResult.recordedMode,contacts:control.hits,
        hpTaken:control.taken,enemyRemaining:control.enemyHp,enemyMaximum:current.enemy.hp,
        // Distinct observed constraints; death is not in itself proof of too little damage,
        // and a healthy time-out is not evidence that the player should buy more defence.
        survival:{fell:control.status==='lose',hpAtEnd:control.hp,shieldAtEnd:control.shield,hits:control.hits,taken:control.taken},
        damage:{timedOut:control.status==='timeout',enemyLeft:control.enemyHp,atTick:control.tick},
        comparedRange:{testedWinningOptions:sorted.filter(r=>r.claim==='win').length+(primary?.change.kind==='read-tell'&&primary.claim==='win'?1:0),
          alternativesAndTimings:oldResult.rows.length+rows.length,enemyFractionRemaining:current.enemy.boss?control.enemyHp/current.enemy.hp:null},

        timing:rows.length?rows.map(r=>({timing:r.timing,won:r.result.won,enemyHp:r.result.enemyHp,contacts:r.terminal.hits})):null,
        techniques:free.map(r=>({kind:r.change.kind,claim:r.claim})),
        owned:wears.map(r=>({change:r.change,claim:r.claim})),quoted:paid.map(r=>({change:r.change,claim:r.claim})),
        missing:oldResult.blocked.filter(r=>r.reason==='materials'),
        gap:!recommended?(control.status==='win'?'already-wins-unchanged':control.status==='timeout'?'damage-at-time-limit':'no-verified-turnaround'):null,
        // Zeroes, blocks, and silence describe this comparison set, not a universal power limit.
        searchedBodies:oldResult.work.inspected,untriedBodies:oldResult.limitations.untriedBodies,
      };
      const middle=rows.find(r=>r.timing===0);
      const chosenTapes=recommended?.change.kind==='read-tell'?rows.map(r=>r.result.tape??[]):legacy?legacy.samples.map(sample=>{
        const c=legacy.change;
        return c.kind==='assist'?[]:appliedTape26(tape,'cue' in c?[{tick:c.tick+sample.shift,input:c.input}]:[],sample.terminal.tick);
      }):[];
      const projected=middle?.responses??[];
      // A learner receives samples and explanations, not an InkResult or a formal setup.
      const samples=rows.map(({timing,terminal,responses})=>({timing,terminal,responses}));
      return {ok:true as const,primary:structuredClone(recommended),diagnosis,control,samples,projected,practice,
        // Retain the already measured comparison for optional V28 review, never the trial result or reward ticket.
        ...(opt.pairFacts28&&{paired28:oldResult.rows.map(r=>({change:r.change,claim:r.claim,samples:r.samples}))}),source:
        recommended?.change.kind==='collect'?possible?.primary??null:null,work:{ticks:spent,cap,yields},
        isCurrent:valid,
        /** Bind the actual issue object before the player starts a new, deliberate attempt. The
         * clip naturally expires at launch; this separately bound observation survives that. */
        bindRetry(setup:InkSetup){
          const s=read(),h=host(),rev=readLifetime(s).rev;
          const sameKit=setup.fingerprint===current.fingerprint&&rev===book.rev;
          const expectedKit=setup.fingerprint===expectedFingerprint&&rev===expectedRevision;
          if(consumed||linked||!tokenActive()||!h.canStartBattle||!matchingLife(s)||s.towerInk.bouts!==w.settledBout||setup.floor!==floor||
            h.floor!==undefined&&h.floor!==floor||serial(setup.enemy)!==serial(current.enemy)||
            (!sameKit&&!expectedKit))return false;
          linked=setup;return true;
        },
        close(){practice?.close();if(active.get(read)===own){active.delete(read);old.close();}},
        /** Invoke instead of (not after) the normal settleInk callback. A closed/stale coach can
         * never block a genuine finish; no receipt from the real Store means no adoption proof. */
        settleAndCompare(setup:InkSetup,result:InkResult){
          const before=read(), live=tokenActive(),accepted=before.settleInk?.(setup,result)??false, after=read();
          const no=(reason:string)=>({accepted,reviewed:false as const,reason});
          if(!accepted)return no('uncommitted');
          if(consumed||!live||!matchingLife(before)||!matchingLife(after)||before.towerInk.bouts!==w.settledBout+1||
             linked!==setup||setup.floor!==floor||serial(setup.enemy)!==serial(current.enemy))return no('other-bout');
          consumed=true;
          const receipt=readTowerSettlement(before,after,{floor,won:result.won});
          if(!receipt)return no('no-receipt');
          const unchangedSetup=setup.fingerprint===expectedFingerprint;
          const recorded=result.tape??[];
          const matched=unchangedSetup&&!!recommended&&recommended.change.kind!=='collect'&&
            chosenTapes.some(t=>serial(t)===serial(recorded));
          return {accepted,reviewed:true as const,floor,bout:after.towerInk.bouts,
            relation:matched?'sample-reproduced' as const:unchangedSetup&&serial(recorded)===serial(tape)?'unchanged-input' as const:'different-input-or-kit' as const,
            actual:{won:result.won,reason:result.reason,ticks:result.ticks,hp:result.hp,enemyHp:result.enemyHp},
            previous:{won:false,reason:ep.result.reason,ticks:ep.result.ticks,hp:ep.result.hp,enemyHp:ep.result.enemyHp},
            claim:matched?recommended?.claim??null:null,receipt:receipt.leg.bouts.at(-1)?.bout};
        }};
    },
  };
}
