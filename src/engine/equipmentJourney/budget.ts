// Isolated comparison, not an action dispatcher; neither a price list nor a replacement economy.
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { REFINING_TIER_MAP } from '../../data/refining';
import type { EquipmentSlot } from '../../data/gearSets';
import type { GameState } from '../../types/game';
import { seededRandom } from '../../utils/random';
import { resolveCuratedPick } from '../curatedPickEngine';
import { setNatalWeapon, upgradeNatalWeapon } from '../gearDepthEngine';
import { equipRelicSlot } from '../gearSetEngine';
import { previewLoadout, type LoadoutContext } from '../loadoutPreview';
import { advanceRefining, guardRefining, startRefining } from '../refiningEngine';
import { previewCuratedOption } from '../treasurePreview';
import { observeEquipment } from './index';

export type BudgetStep =
  | { kind:'hold' }
  | { kind:'wear'; id:string; slot?:EquipmentSlot }
  | { kind:'bind'|'forge'; id:string }
  | { kind:'claim'; optionId:string }
  | { kind:'etch'; id:string; tier:string; guards:readonly ('spirit'|'relic'|'none')[]; payment:'stones'|'karma' }
  | { kind:'retreat'; seconds:number };
export interface Budget { stones:number; essence:number; spirit:number; hearts:number; seconds:number; choices:number; fragments?:number }
type Spent=Required<Budget>;
const zero = (): Spent => ({stones:0,essence:0,spirit:0,hearts:0,seconds:0,choices:0,fragments:0});
const keys = Object.keys(zero()) as (keyof Spent)[];
type Outcome = { patch:Partial<GameState>; seconds?:number; choices?:number; lost?:string[]; note?:string };
export type IsolatedRetreat = (s:GameState, seconds:number, random:()=>number) => Partial<GameState>;
function apply(s:GameState, step:BudgetStep, rng:()=>number, retreat?:IsolatedRetreat): Outcome | null {
  if ('id' in step && !Object.hasOwn(RELIC_MAP,step.id)) return null;
  switch(step.kind){
    case 'hold': return {patch:{}};
    case 'wear': {
      const slot=step.slot ?? RELIC_MAP[step.id].slot, p=equipRelicSlot(s,slot,step.id);
      return p && {patch:p,lost:s.equippedBySlot[slot] && s.equippedBySlot[slot]!==step.id ? [s.equippedBySlot[slot]!] : []};
    }
    case 'bind': {const p=setNatalWeapon(s,step.id);return p && {patch:p,lost:s.natalWeaponId ? [s.natalWeaponId]:[]};}
    case 'forge': {const p=upgradeNatalWeapon(s,step.id);return p && {patch:p};}
    case 'claim': {
      const offered=previewCuratedOption(s,step.optionId);
      if(!offered) return null;
      const p=resolveCuratedPick(s,step.optionId,rng);
      const g=offered.equipmentGrant;
      return p && {patch:p,choices:1,lost:s.pendingCuratedPick!.optionIds.filter(id=>id!==step.optionId),
        note:!g?'not-gear':g.brokePhantom?'restoration':g.isNew?'new':g.toStar>g.fromStar?'duplicate-star':g.toRefine>g.fromRefine?'duplicate-refine':'overflow'};
    }
    case 'retreat': {
      if (!Number.isSafeInteger(step.seconds) || step.seconds<=0 || step.seconds>86400) return null;
      // Keep the reference offline production intact, including other gains, but suspend simulated tower advances.
      // No change to a real clock, no attendance credit. The future state is never persisted.
      if (!retreat) return null; // caller must run the legacy offline engine in an isolated worker, never a live UI tick
      const p=retreat(structuredClone(s),step.seconds,rng);
      return {patch:p,seconds:step.seconds,note:'full-offline-projection-tower-paused'};
    }
    case 'etch': {
      const tier=REFINING_TIER_MAP[step.tier];
      if (!tier || step.guards.length!==tier.lightning.length) return null;
      const start=startRefining(s,step.id,step.tier,step.payment,rng);
      if(!start) return null;
      let cur:GameState={...s,...start}, seconds=0;
      for(const guard of step.guards) {
        const tr=cur.refiningTrial;
        if (!tr) break;
        const wait=Math.max(0,tr.strikeTimeLeft-.20);
        cur={...cur,...advanceRefining(cur,wait).nextState}; seconds+=wait;
        if(guard!=='none') {
          const g=guardRefining(cur,guard);
          if(!g) return null; // invalid replay rather than assuming a free shield
          cur={...cur,...g};
        }
        const remaining=cur.refiningTrial!.strikeTimeLeft, end=advanceRefining(cur,remaining);
        cur={...cur,...end.nextState}; seconds+=remaining;
        if(end.result) return {patch:cur,seconds,note:end.result.inscription?'inscribed':'failed',
          lost:end.result.inscription && s.relicInscriptions[step.id] ? [s.relicInscriptions[step.id].id]:[]};
      }
      return null;
    }
  }
}

/** Alternatives must be passed the SAME sanitized V21 state, spending ceilings, seed and battle context.
 * A duplicate costs an actual current chest choice, not an invented stone price. Roll results conditional on seed. */
export function projectEquipmentBudget(initial:GameState, route:readonly BudgetStep[], cap:Budget,
  inspectedId:string, context:LoadoutContext, seed:number, isolatedRetreat?:IsolatedRetreat) {
  const limits={...cap,fragments:cap.fragments??0};
  if (!Number.isSafeInteger(seed) || keys.some(k=>!Number.isFinite(limits[k])||limits[k]<0)) throw new RangeError('invalid budget or seed');
  // A caller must export/parse the actual V21 state first; never return a Store's live callbacks or nested references.
  if(typeof (initial as GameState & {saveNow?:unknown}).saveNow==='function')throw new TypeError('isolated V21 snapshot required');
  let state=structuredClone(initial), spent=zero();
  const ledger:{step:BudgetStep; cost:Budget; resourcesAfter:{stones:number;essence:number;spirit:number;hearts:number};
    delta:{stones:number;essence:number;spirit:number;hearts:number;fragments:number;shards:number;tokens:number;reforge:number};
    forfeited:readonly string[]; note:string|null; inspected:ReturnType<typeof observeEquipment>}[]=[];
  const random=seededRandom(seed);
  for(let i=0;i<route.length;i++){
    const step=route[i], result=apply(state,step,random,isolatedRetreat);
    if(!result) return {status:'blocked',at:i,reason:'rule',ledger,spent} as const;
    const next={...state,...result.patch};
    const cost={ stones:Math.max(0,state.spiritStones-next.spiritStones), essence:Math.max(0,state.relicEssence-next.relicEssence),
      spirit:Math.max(0,state.spirit-next.spirit), hearts:Math.max(0,state.heartDemon-next.heartDemon),
      seconds:result.seconds ?? 0,choices:result.choices ?? 0,
      fragments:Math.max(0,(state.sectLegacySupplies?.fragments??0)-(next.sectLegacySupplies?.fragments??0)) };
    const nextSpent={...spent}; for(const key of keys) nextSpent[key]+=cost[key];
    const insufficient=keys.filter(k=>nextSpent[k]>limits[k]+1e-7);
    if(insufficient.length) return {status:'blocked',at:i,reason:'budget',insufficient,ledger,spent} as const;
    const delta={stones:next.spiritStones-state.spiritStones,essence:next.relicEssence-state.relicEssence,
      spirit:next.spirit-state.spirit,hearts:next.heartDemon-state.heartDemon,
      fragments:(next.sectLegacySupplies?.fragments??0)-(state.sectLegacySupplies?.fragments??0),
      shards:next.gacha.heavenShards-state.gacha.heavenShards,tokens:next.immortalSeekTokens-state.immortalSeekTokens,
      reforge:next.reforgeStones-state.reforgeStones};
    spent=nextSpent; state=next;
    ledger.push({step,cost,delta,resourcesAfter:{stones:state.spiritStones,essence:state.relicEssence,spirit:state.spirit,hearts:state.heartDemon},
      forfeited:result.lost ?? [],note:result.note ?? null,inspected:observeEquipment(state,inspectedId)});
  }
  const p=previewLoadout(state,{kind:'owned',id:inspectedId},{...context,saveEpoch:undefined});
  // Keep the current outcome, not p.after (a hypothetical additional equip).
  return {status:'simulated',state,spent,ledger,opening:p.status==='ready'?p.before:null} as const;
}
