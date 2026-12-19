import type { GameState } from '../../types/game';
import type { RecoveryEpisode } from '../journeyGuidance/recovery';
import { diagnoseJourneyBlock } from './diagnosis';
import { inkForms, inkMedicine, makeHordeSetup, type InkSetup } from '../towerFusion';
import { swordForms } from '../swordDeck/equipment';
import { readLifetime, body23 } from '../natalCraft/lifetime/core';
import { applyLifetime } from '../natalCraft/lifetime/actions';
import { applyGrowth } from '../natalCraft/growth';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { applyGesture25, CLIP_TAIL25, gestures25, improvement25, MAX_INPUTS25, MAX_TICKS25,
  playback25, TOLERANCE25, useful25, type Gesture25, type HitFrame25, type Tape25 } from './battlePlayback25';
import { preparePractice25 } from './battlePractice25';

type Session=GameState & {saveEpoch:number;saveStatus?:string};
type Preference='manual'|'assist';
export type CoachOptions25={
  preference?:Preference;signal?:AbortSignal;tickBudget?:number;
  /** Optional queue for a Worker/test host. The default releases the main thread between bounded slices. */
  yieldTurn?:()=>Promise<void>;
};
type Change={kind:'wear'|'enhance';id:string;species:string;replaced:string|null;cost:{stones:number;essence:number}}
  |{kind:'assist';policy:'explicit-full-assist';replacesRecordedInputs:number}|Gesture25;
type Sample={shift:number;terminal:HitFrame25;segment:HitFrame25;observedInput:boolean};
type Row={change:Change;reference:HitFrame25;segmentReference:HitFrame25;samples:Sample[];claim:'win'|'terminal-improvement'|'segment-improvement'|null};
const key=(x:unknown)=>JSON.stringify(x);
const stop=(reason:'stale'|'budget'|'cancelled')=>({reason});
const EMPTY=new Set(['stale','budget','cancelled']);
const byHost=new WeakMap<()=>Session,symbol>();

/** Explicit, one-bout loss review; never call from render/tick. A newer request supersedes the old
 * session. Retain the coach on the host surface and call close on navigation. */
export function createBattleCoach25(read:()=>Session,host:()=>{canStartBattle:boolean;floor?:number}=()=>({canStartBattle:true})){
  let generation=Symbol();byHost.set(read,generation);
  const reset=()=>{generation=Symbol();byHost.set(read,generation);};
  const failure=(reason:string)=>({ok:false as const,reason});
  return {
    close(){if(byHost.get(read)===generation)byHost.delete(read);},
    async inspect(input:RecoveryEpisode|null,opt:CoachOptions25={}){
      if(byHost.get(read)!==generation)return failure('closed');
      reset();const own=generation, s=read(), h=host();
      if(!input?.witness || !h.canStartBattle || s.saveStatus!==undefined && s.saveStatus!=='ready')return failure('unavailable');
      if((input.result.tape?.length??0)>MAX_INPUTS25)return failure('input-budget');
      const ep=structuredClone(input),w=ep.witness!, original=ep.setup, floor=original.floor, tape=ep.result.tape??[];
      const plan={auto:original.auto,form:original.form,stance:original.stance};
      if(h.floor!==undefined&&h.floor!==floor||s.saveEpoch!==ep.saveEpoch||w.floor!==floor||w.setupFingerprint!==original.fingerprint
        ||w.played.auto!==plan.auto||w.played.form!==plan.form||w.played.stance!==plan.stance
        ||ep.result.won||Object.entries(w.facts).some(([k,v])=>ep.result[k as keyof typeof w.facts]!==v)
        ||!diagnoseJourneyBlock(s,{battle:w,session:s.saveEpoch,host:h}).retry
        ||s.pendingDestinyChoices.length||s.realmCelebration||s.refiningResult||s.tribulationResult||s.ascensionResult)return failure('unverified-episode');
      if(inkMedicine(s,floor).spent.length)return failure('selected-consumable');
      const forms=swordForms(s)[inkForms[original.form]];if(!forms.learned||original.stance==='B'&&!forms.second)return failure('locked-form');
      const current=makeHordeSetup(s,plan,floor);
      if(key(current.enemy)!==key(original.enemy))return failure('changed-enemy');
      if(w.retryLoadout25 ? w.retryLoadout25.fingerprint!==current.fingerprint||w.retryLoadout25.revision!==(s.relicLifetime?.rev??0)
        : current.fingerprint!==original.fingerprint)return failure('changed-or-unwitnessed-loadout');
      const book=readLifetime(s), initialRev=book.rev;
      let latest=s,still=true,spent=0,yields=0,sinceYield=0,peakLog=0,lastYield=performance.now();
      const valid=()=>{
        const t=read(),v=host();
        if(opt.signal?.aborted||byHost.get(read)!==own ||!v.canStartBattle||v.floor!==undefined&&v.floor!==floor)return false;
        if(t!==latest){
          latest=t;
          still=still&&t.saveEpoch===ep.saveEpoch&&t.reincarnationCount===s.reincarnationCount&&t.ascensionCount===s.ascensionCount
            &&t.towerInk.bouts===w.settledBout&&(t.saveStatus===undefined||t.saveStatus==='ready')&&readLifetime(t).rev===initialRev
            &&!t.tribulation&&!t.ascensionTrial&&!t.refiningTrial&&!t.refiningResult&&!t.ascensionResult&&!t.tribulationResult
            &&!t.pendingDestinyChoices.length&&!t.realmCelebration&&makeHordeSetup(t,plan,floor).fingerprint===current.fingerprint;
        }
        return still;
      };
      const cap=Math.min(MAX_TICKS25,Math.max(0,Math.floor(opt.tickBudget??MAX_TICKS25)));
      if(!Number.isFinite(cap))return failure('bad-budget');
      if(cap===0)return failure('budget');
      const pulse=async(n:number)=>{
        spent+=n;sinceYield+=n;
        if(spent>cap)throw stop('budget');
        if(opt.signal?.aborted)throw stop('cancelled');
        if(!valid())throw stop('stale');
        if(sinceYield>=720 || sinceYield>=120 && performance.now()-lastYield>=4){
          sinceYield=0;yields++;
          await (opt.yieldTurn?opt.yieldTurn():new Promise<void>(r=>setTimeout(r,0)));
          if(opt.signal?.aborted)throw stop('cancelled');
          if(!valid())throw stop('stale');
          lastYield=performance.now();
        }
      };
      const run=async(setup:InkSetup,inputs:Tape25,trace=false,mark?:number)=>{
        const r=await playback25(setup,inputs,pulse,trace,mark);peakLog=Math.max(peakLog,r.peakLog);return r;
      };
      try{
        await pulse(0);
        const played=await run(original,tape,true);
        if(played.unused||key(played.result)!==key(ep.result))return failure('tape-mismatch');
        const control=original.fingerprint===current.fingerprint?played:await run(current,tape,true);
        const rows:Row[]=[],blocked:{kind:string;id?:string;reason:string}[]=[];
        const makeRow=(change:Change,samples:Sample[],reference=control.terminal,segmentReference=reference):Row=>{
          const deltas=samples.map(v=>improvement25(reference,v.terminal)),clips=samples.map(v=>improvement25(segmentReference,v.segment));
          const eligible=samples.length>0&&samples.every(v=>v.observedInput);
          const claim=eligible&&deltas.every(d=>d.won)?'win':eligible&&deltas.every(d=>useful25(d,'end',current.enemy.hp))?'terminal-improvement':
            eligible&&clips.every(d=>useful25(d,'clip',current.enemy.hp))?'segment-improvement':null;
          const row={change,reference,segmentReference,samples,claim} as const;rows.push(row);return row;
        };
        const pref=opt.preference??(played.terminal.mode==='auto'?'assist':'manual');
        // Manual practice never changes a control to assisted or suppresses its original input tape.
        // Exclude mixed original control modes from a single-manual-change causal claim.
        const pureManual=played.recordedMode==='manual';
        if(pureManual){
          for(const g of gestures25(control.cues)){
            const matching=played.cues.some(c=>c.source===g.cue.source&&c.start===g.cue.start&&c.end===g.cue.end);
            if(!matching){blocked.push({kind:g.kind,reason:'original-cue-changed'});continue;}
            const mark=g.cue.end+CLIP_TAIL25,samples:Sample[]=[];
            for(const shift of TOLERANCE25){
              const rr=await run(current,applyGesture25(tape,g,shift),false,mark);
              const real=rr.result.tape?.some(e=>e.tick===g.tick+shift&&key(e.input)===key(g.input));
              const effect=g.kind==='guard'?rr.atMark.counters>(control.checkpoints[mark]??control.terminal).counters:
                g.kind==='release-reserve'?rr.atMark.casts>(control.checkpoints[mark]??control.terminal).casts:true;
              samples.push({shift,terminal:rr.terminal,segment:rr.atMark,observedInput:!!real&&effect});
            }
            makeRow(g,samples,control.terminal,control.checkpoints[mark]??control.terminal);
          }
        }else blocked.push({kind:'manual',reason:'mixed-or-assist-recording'});
        if(pref==='assist'){
          const setup=makeHordeSetup(s,{...plan,auto:true},floor);
          const rr=await run(setup,[]);makeRow({kind:'assist',policy:'explicit-full-assist',replacesRecordedInputs:tape.length},[{shift:0,terminal:rr.terminal,segment:rr.terminal,observedInput:true}]);
        }
        const owned=book.items.filter(o=>body23(o)&&!Object.values(book.slots).includes(o.id)&&o.form===o.species);
        const weapon=book.slots.weapon;
        const options=[...owned.filter(o=>RELIC_MAP[o.species]?.slot==='weapon'),...owned.filter(o=>RELIC_MAP[o.species]?.slot!=='weapon')].slice(0,8);
        const equipment=async(change:Change,patch:Partial<GameState>)=>{
          const setup=makeHordeSetup({...s,...patch},plan,floor);
          if(key(setup.enemy)!==key(current.enemy))return;
          const rr=await run(setup,tape);makeRow(change,[{shift:0,terminal:rr.terminal,segment:rr.terminal,observedInput:true}]);
        };
        for(const o of options){
          const slot=RELIC_MAP[o.species]?.slot;if(!slot)continue;
          const q=applyLifetime(s,{kind:'equip',id:o.id,slot});
          if(!q.ok){blocked.push({kind:'wear',id:o.id,reason:q.reason});continue;}
          await equipment({kind:'wear',id:o.id,species:o.species,replaced:book.slots[slot]??null,cost:{stones:0,essence:0}},q.patch);
        }
        if(weapon){
          const q=applyGrowth(s,{kind:'enhance',objectId:weapon});
          if(!q.ok)blocked.push({kind:'enhance',id:weapon,reason:q.reason});
          else await equipment({kind:'enhance',id:weapon,species:book.items.find(x=>x.id===weapon)!.species,replaced:null,
            cost:{stones:q.receipt.cost.stones,essence:q.receipt.cost.essence}},q.patch);
        }
        const order=(r:Row)=>('cue' in r.change?0:r.change.kind==='assist'?1:r.change.kind==='wear'?2:3);
        const eligible=rows.filter(r=>r.claim!==null && (pref!=='manual'||pureManual) && (r.change.kind!=='enhance'||r.claim==='win'));
        const priority=(r:Row)=>(pref==='manual' && 'cue' in r.change?-16:pref==='assist'&&r.change.kind==='assist'&&r.claim==='win'?-16:0)
          +(r.claim==='win'?0:r.claim==='terminal-improvement'?4:8)+order(r);
        const primary=eligible.sort((a,b)=>priority(a)-priority(b))[0]??null;
        const clipCue=primary && 'cue' in primary.change?primary.change.cue:played.cues[0]??null;
        const practice=clipCue&&pureManual?await preparePractice25(ep,tape,clipCue,valid,pulse):null;
        return {ok:true as const,preference:pref,recordedMode:played.recordedMode,floor,source:{saveEpoch:ep.saveEpoch,bout:w.settledBout,originalKey:original.fingerprint,currentKey:current.fingerprint},
          recorded:played.terminal,control:control.terminal,rows,blocked,primary,practice,clipCue,work:{ticks:spent,cap,yields,peakLog,inspected:options.length},
          limitations:{untriedBodies:Math.max(0,owned.length-options.length),offsets:[...TOLERANCE25],offersAreNotRewards:true}};
      }catch(e){
        if(typeof e==='object'&&e!==null&&'reason' in e&&typeof e.reason==='string'&&EMPTY.has(e.reason))return failure(e.reason);
        if(e instanceof RangeError)return failure('invalid-replay');throw e;
      }
    },
  };
}
