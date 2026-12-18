// Explicit, bounded counterfactuals off the render path. Each sibling starts from the same world.
// There is no application path here; a snapshot, quote or a winning replay cannot issue a reward.
import type { GameState } from '../../types/game';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { createArena, inkResult, queueInput, stepArena, type RecordedInput } from '../towerInk';
import { inkForms, makeHordeSetup, type InkResult, type InkSetup, type TowerPlan } from '../towerFusion';
import { swordForms } from '../swordDeck/equipment';
import { applyGrowth } from '../natalCraft/growth';
import { applyLifetime } from '../natalCraft/lifetime/actions';
import { body23, readLifetime } from '../natalCraft/lifetime/core';
import type { RecoveryEpisode } from '../journeyGuidance/recovery';

type Plan = Pick<TowerPlan,'form'|'stance'|'auto'>;
type Budget = {stones:number;essence:number};
type Change = {kind:'retry'|'assist'|'guard'|'form'|'wear'|'enhance'; id?:string; form?:Plan['form']; tick?:number};
type Outcome = Pick<InkResult,'won'|'reason'|'ticks'|'hp'|'enemyHp'|'interrupts'|'counters'>;
const resultOf = ({won,reason,ticks,hp,enemyHp,interrupts,counters}:InkResult):Outcome => ({won,reason,ticks,hp,enemyHp,interrupts,counters});
const free = ():Budget=>({stones:0,essence:0});
/** Feed the identical recorded input stream until completion. If a variant ends earlier the future
 * prefix stops there, exactly as a live host would. Don't reject an otherwise legal faster ending. */
export function replayRecoveryInput(setup:InkSetup,tape:readonly RecordedInput[],trace=false) {
  const arena=createArena(setup);
  let i=0, firstWindow:number|null=null, incoming=0, beforeShield=0;
  while(arena.status==='running') {
    const tick=arena.tick+1;
    while(i<tape.length && tape[i].tick===tick)queueInput(arena,tape[i++].input);
    const guardable=trace && arena.mode==='manual' && arena.player.ready.guard<=tick &&
      arena.hazards.some(h=>h.white&&!h.barrage&&h.end===tick);
    const hp=arena.player.hp,shield=arena.player.shield;
    stepArena(arena);
    if(hp>arena.player.hp) {
      incoming+=hp-arena.player.hp;
      if(guardable && firstWindow===null) firstWindow=tick;
    }
    beforeShield+=Math.max(0,shield-arena.player.shield);
  }
  return {result:resultOf(inkResult(arena)),unused:tape.length-i,window:firstWindow,incoming,shieldLost:beforeShield};
}
type Replay=ReturnType<typeof replayRecoveryInput>;
type Row = { action:Change; plan:Plan; cost:Budget; replaced:string|null; result:Outcome; unused:number; sameInput:boolean; setupKey:string };
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const planOf=({auto,form,stance}:Plan):Plan=>({auto,form,stance});

/** Caller has authenticated the original via proveTowerRecovery. No backfilling unavailable facts.
 * Active lifetime rules determine identification, ownership, legal wear and actual prices. */
export function compareRecovery24(s:GameState&{saveEpoch:number},ep:RecoveryEpisode) {
  const {setup}=ep, floor=setup.floor, plan=planOf(setup), tape=ep.result.tape??[], book=readLifetime(s);
  const control=makeHordeSetup(s,plan,floor), forms=swordForms(s);
  const actual=replayRecoveryInput(setup,tape,true);
  const present=control.fingerprint===setup.fingerprint?actual:replayRecoveryInput(control,tape,true);
  const alternatives:Row[]=[], unavailable:{kind:Change['kind'];id:string|null;reason:string}[]=[];
  function append(action:Change,p:Plan,patch:Partial<GameState>,cost:Budget,inputs:readonly RecordedInput[],replaced:string|null=null,r?:Replay) {
    const next=makeHordeSetup({...s,...patch},p,floor);
    if(!same(next.enemy,setup.enemy))return;
    const {result,unused}=r??replayRecoveryInput(next,inputs);
    alternatives.push({action,plan:planOf(p),cost,replaced,result,unused,sameInput:same(inputs,tape),setupKey:next.fingerprint});
  }
  append({kind:'retry'},plan,{},free(),tape,null,present);
  if(!plan.auto) append({kind:'assist'},{...plan,auto:true},{},free(),[]);
  const w=actual.window;
  if(w!==null && present.window===w && !tape.some(i=>i.tick===w&&i.input.type==='guard')) {
    const inputs=[...tape,{tick:w,input:{type:'guard' as const}}].sort((a,b)=>a.tick-b.tick);
    append({kind:'guard',tick:w},plan,{},free(),inputs);
  }
  for(const form of Object.keys(inkForms) as Plan['form'][]) {
    if(form===plan.form)continue;
    const allowed=forms[inkForms[form]];
    if(!allowed.learned || (plan.stance==='B'&&!allowed.second)) {
      unavailable.push({kind:'form',id:form,reason:'unlearned'});continue;
    }
    append({kind:'form',form},{...plan,form},{},free(),tape);
  }
  const worn=new Set(Object.values(book.slots));
  // Consider weapon plus defensive/functional slots, and allow two distinct bodies of one species.
  // Eight entries per check is intentional: never enumerate hundreds of late-game originals on a tap.
  const bodies=book.items.filter(o=>body23(o)&&!worn.has(o.id)&&o.form===o.species);
  const ordered=[...bodies.filter(o=>RELIC_MAP[o.species]?.slot==='weapon'),...bodies.filter(o=>RELIC_MAP[o.species]?.slot!=='weapon')];
  for(const o of ordered.slice(0,8)) {
    const slot=RELIC_MAP[o.species]?.slot;if(!slot)continue;
    const p=applyLifetime(s,{kind:'equip',id:o.id,slot});
    if(!p.ok){unavailable.push({kind:'wear',id:o.id,reason:p.reason});continue;}
    append({kind:'wear',id:o.id},plan,p.patch,free(),tape,book.slots[slot]??null);
  }
  const weapon=book.slots.weapon;
  if(weapon) {
    const p=applyGrowth(s,{kind:'enhance',objectId:weapon});
    if(!p.ok)unavailable.push({kind:'enhance',id:weapon,reason:p.reason});
    else append({kind:'enhance',id:weapon},plan,p.patch,
      {stones:p.receipt.cost.stones,essence:p.receipt.cost.essence},tape);
  }
  // A first decisive win outranks prettier final numbers. Paid training can only win against
  // the unchanged control, after testing free changes. A losing trial is never advice.
  const timed=alternatives.find(a=>a.action.kind==='guard' && a.result.won && a.result.counters>present.result.counters);
  const first=(present.result.won?alternatives[0]:timed)??alternatives.find(a=>a.result.won&&a.action.kind!=='guard')??null;
  const reason=first?.action.kind==='guard'?'missed-confirmed-window':
    first?.action.kind==='wear'?'loadout-contrast':first?.action.kind==='enhance'?'training-contrast':
    first?.action.kind==='form'?'form-contrast':first?.action.kind==='assist'?'input-contrast':
    first?'unchanged-retry-won':null;
  return {
    observed:{outcome:actual.result.reason, hpLost:actual.incoming, shieldLost:actual.shieldLost,
      firstGuardableHit:w,trainingResourceBlock:unavailable.some(u=>u.kind==='enhance'&&u.reason==='materials')},
    control:present.result, alternatives, unavailable, inspectedBodies:Math.min(8,ordered.length), remainingBodies:Math.max(0,ordered.length-8),
    primary:first?{action:first.action,plan:first.plan,reason,cost:first.cost,replaced:first.replaced,
      improvement:{won:first.result.won,enemyHp:present.result.enemyHp-first.result.enemyHp,hp:first.result.hp-present.result.hp,
        counterDelta:first.result.counters-present.result.counters,tickDelta:first.result.ticks-present.result.ticks},
      limitation:'same-enemy-and-recorded-input-only' as const}:null,
    retry:{floor,plan,cost:free(),outcomePromised:false as const},
    validFor:{saveEpoch:s.saveEpoch,life:s.reincarnationCount,epoch:s.ascensionCount,bout:s.towerInk.bouts,
      floor,controlKey:control.fingerprint,winningKey:first?.setupKey??null,lifetimeRevision:book.rev},
  };
}
