// Optional, lazy source adapter for a workshop or an explicitly tracked material.
// Exchange an existing travel allowance INSTEAD of the two-lotus pack. No automatic conversions.
import { HERB_MAP } from '../../data/herbs';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import type { GameState } from '../../types/game';
import { cloneCapacity, exchangeTravelMemoirs, memoirExchangeCost } from '../../engine/cloneEngine';
import { readMaterialPursuit24, type MaterialPursuit24 } from '../../engine/firstJourney/materialPursuit';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { hasIssuedTower23 } from '../towerActions';
import { useWorldStore } from '../worldStore';
import type { OriginalSession23 } from '../natalCraft';

const reject=(reason:string)=>({ok:false as const,reason});
function terms(s:GameState,goal:MaterialPursuit24){
  if(goal.kind!=='smith'||goal.method!=='directed'||!isStock(goal.species))return reject('not-directed');
  if(!cloneCapacity(s)||!s.unlockedSystems.includes('clones'))return reject('travel-closed');
  const herb=ore[goal.species],plan=readMaterialPursuit24(s,goal);
  if(!plan.bill)return reject(plan.reason??'no-recipe');
  // A late voucher does not unlock an unseen rare herb or a blueprint/pattern.
  if(!s.discoveredCodex.includes(HERB_MAP[herb].codexId)&&!(s.herbs[herb]>0))return reject('unknown-material');
  const need=(plan.bill.herbs[herb]??0)-(s.herbs[herb]??0);
  if(need<=0)return reject('already-stocked');
  if(s.spiritStones<plan.bill.stones||s.relicEssence<plan.bill.essence)return reject('forge-wallet-short');
  const pack=exchangeTravelMemoirs(s,'herbs');if(!pack||!('herbs' in pack)||!pack.herbs)return reject('not-enough-memoirs');
  const normal=(pack.herbs.ancient_star_lotus??0)-(s.herbs.ancient_star_lotus??0);
  const count=Math.min(need,normal);
  if(!Number.isSafeInteger(count)||count<=0)return reject('no-pack');
  return {ok:true as const,herb,count,cost:memoirExchangeCost(s),forgo:{herb:'ancient_star_lotus',count:normal},
    afterClones:pack.clones,herbs:{...s.herbs,[herb]:(s.herbs[herb]??0)+count}};
}
export function createMaterialSupply24(read:()=>OriginalSession23,busy:()=>boolean){
  // No exported authority to write arbitrary resources, neither fabricated quotes nor stale callbacks are accepted.
  type Held={goal:MaterialPursuit24;epoch:number;key:string};
  const tickets=new WeakMap<object,Held>();
  const gate=(s:OriginalSession23)=>s.saveStatus!=='ready'?'save-not-ready':
    s.tribulation||s.ascensionTrial||s.refiningTrial||s.pendingDestinyChoices.length?'pending-choice':
    s.realmCelebration||s.tribulationResult||s.refiningResult||s.ascensionResult||s.pendingOfflineSummary?'unread-result':
    busy()?'battle-active':null;
  const signature=(s:GameState,q:Extract<ReturnType<typeof terms>,{ok:true}>)=>JSON.stringify([
    s.reincarnationCount,s.ascensionCount,s.clones.memoirExchanges,s.clones.memoirs,s.herbs[q.herb]??0,q.herb,q.cost,q.count,q.forgo]);
  return {
    offer(goal:MaterialPursuit24) {
      const s=read(),blocked=gate(s);if(blocked)return reject(blocked);
      const q=terms(s,goal);if(!q.ok)return q;
      const ticket=Object.freeze({});tickets.set(ticket,{goal:structuredClone(goal),epoch:s.saveEpoch,key:signature(s,q)});
      return {ok:true as const,ticket,herb:q.herb,count:q.count,memoirs:q.cost,forgo:q.forgo};
    },
    confirm(ticket:object,deliberate:boolean){
      if(!deliberate)return reject('not-confirmed');
      const held=tickets.get(ticket);if(!held)return reject('stale-or-foreign');
      const s=read(),blocked=gate(s);if(blocked)return reject(blocked);
      if(s.saveEpoch!==held.epoch){tickets.delete(ticket);return reject('save-changed');}
      let reason='not-committed';
      const ok=s.chronicleAction(live=>{
        if(live!==read()||s.saveEpoch!==read().saveEpoch){reason='save-changed';return null;}
        const stop=gate(read());if(stop){reason=stop;return null;}
        const q=terms(live,held.goal);if(!q.ok){reason=q.reason;return null;}
        if(signature(live,q)!==held.key){reason='requote';return null;}
        return {clones:q.afterClones,herbs:q.herbs,discoveredCodex:live.discoveredCodex.includes(HERB_MAP[q.herb].codexId)?
          live.discoveredCodex:[...live.discoveredCodex,HERB_MAP[q.herb].codexId]};
      });
      if(ok)tickets.delete(ticket);
      return ok?{ok:true as const}:reject(reason);
    },
    cancel(ticket:object){return tickets.delete(ticket);},
  };
}
export const materialSupply24=createMaterialSupply24(useWorldStore.getState,
  ()=>isBattleActive()||hasIssuedTower23(useWorldStore.getState()));
