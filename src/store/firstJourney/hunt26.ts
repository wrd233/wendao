// Lazy binding for an explicit hunt. Existing tower, RNG, paid launch and ownership stay authoritative.
import { readHunt26 } from '../../engine/battleRewards/hunt26';
import { holdTowerFrontier, setBattleActive } from '../../engine/combat/battleActivity';
import { HERB_MAP } from '../../data/herbs';
import type { InkResult, TowerPlan } from '../../engine/towerFusion';
import type { useWorldStore } from '../worldStore';
type Host=ReturnType<typeof useWorldStore.getState>;
export interface HuntOwner26 {
  signal: AbortSignal;
  subscribe: (notify: () => void) => () => void;
}
const unfit=(s:Host)=>s.saveStatus!=='ready'||!!(s.tribulation||s.ascensionTrial||s.refiningTrial||
  s.pendingDestinyChoices.length||s.pendingOfflineSummary||s.realmCelebration||s.tribulationResult||s.ascensionResult||s.refiningResult);

/** The caller chooses this INSTEAD of waiting. An ordinary tower settle never invokes it.
 * The fight and the optional patrol harvest are explicitly two receipts, not an atomic pair. */
export function openHunt26(read:()=>Host,floor:number,plan:TowerPlan,owner:HuntOwner26) {
  const before=read(), quote=readHunt26(before,floor);
  if(owner.signal.aborted||unfit(before)||!quote?.ready)return null;
  const setup=before.beginInk(plan,floor);
  if(!setup)return null;
  const issuedAt=Date.now(),expiresAt=issuedAt+(quote.automatic.seconds-quote.earned)*1000;
  // A wall clock can expire consent, never create work or establish a victory.
  const timely=()=>{const now=Date.now();return now>=issuedAt&&now<expiresAt;};
  const lock={};
  holdTowerFrontier(lock,true);setBattleActive(lock,true);
  let unsubscribe:()=>void=()=>{};
  const release=()=>{
    setBattleActive(lock,false);holdTowerFrontier(lock,false);
    unsubscribe();owner.signal.removeEventListener('abort',cancel);
  };
  const {saveEpoch,reincarnationCount,ascensionCount}=before;
  const current=(s:Host)=>s.saveEpoch===saveEpoch&&s.reincarnationCount===reincarnationCount&&s.ascensionCount===ascensionCount;
  let stage:'offered'|'launched'|'closed'='offered', bout=0;
  const cancel=()=>{if(stage!=='closed'){stage='closed';release();read().leaveInk(setup);}};
  // The owner must cancel on unmount; an imported save is detected without waiting for the stale view to act.
  owner.signal.addEventListener('abort',cancel,{once:true});
  unsubscribe=owner.subscribe(()=>{if(!current(read()))cancel();});
  return {setup,quote,cancel,
    launch(){
      const s=read();
      if(stage!=='offered')return false;
      if(!current(s)||!timely()||unfit(s)||!readHunt26(s,floor)?.ready||!s.launchInk(setup)){cancel();return false;}
      stage='launched';bout=read().towerInk.bouts;return true;
    },
    settle(result:InkResult){
      const s=read();
      if(stage!=='launched')return {battle:false,harvest:null};
      if(!current(s)||s.towerInk.bouts!==bout){cancel();return {battle:false,harvest:null};}
      stage='closed';
      // The native authority replays and checks the submitted result, atomically pays the real fight,
      // consumes the issued identity and commits its own save. A forged victory earns no patrol.
      let accepted=false;
      try{accepted=s.settleInk(setup,result);}finally{release();}
      if(!accepted){s.leaveInk(setup);return {battle:false,harvest:null};}
      const post=read(), q=readHunt26(post,floor);
      if(!result.won||!timely()||!current(post)||post.towerInk.bouts!==bout||unfit(post)||!q?.ready) return {battle:true,harvest:null};
      const stock=post.herbs[q.material]??0;
      const ok=post.chronicleAction(live=>{
        if(live!==post)return null;
        return {towerInk:{...post.towerInk,suppressionSeconds:q.earned-q.required},
          herbs:{...post.herbs,[q.material]:stock+q.count},
          discoveredCodex:[...new Set([...post.discoveredCodex,HERB_MAP[q.material].codexId])]};
      });
      return {battle:true,harvest:ok?{floor,bout,material:q.material,count:q.count,stockBefore:stock,
        stockAfter:read().herbs[q.material],secondsBefore:q.earned,secondsAfter:read().towerInk.suppressionSeconds,
        forgone:q.forgone}:null};
    }};
}
