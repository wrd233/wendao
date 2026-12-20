// A voluntary, visit-local pursuit. No preferred play style or simulated progress is written to V21.
import { createJourneyGuide, type GuideQuery } from '../journeyGuidance/guide';
import { createGrowthGoals25, type GrowthIntent25 } from '../journeyGuidance/growthGoals25';
import type { NextTarget } from '../nextAction';
import { readRealmChoice26, type RealmQuery26, type JourneyState26 } from './guidance';
export type Pursuit26 =
  | {kind:'journey';request:RealmQuery26}
  | {kind:'growth';request:GrowthIntent25}
  | {kind:'target';request:NextTarget}
  | {kind:'return'};
const quiet=(reason:string)=>({primary:null,reason});
/** Re-read after a scene change, payment, return or failed save. Never execute an old offer.
 * Inspect/navigation isn't a settlement. Wallet mutations use a new native preview or Store call. */
export function createJourneyCompass26(get:()=>JourneyState26, guide=createJourneyGuide(get)){
  const growth=createGrowthGoals25(get,guide);
  let selected:Pursuit26|null=null,closed=true,rev=0;
  const owner=()=>{const s=get();return [s.saveEpoch,s.reincarnationCount,s.ascensionCount].join(':')};
  let key=owner(),ready=get().saveStatus;
  function clear(){key=owner();selected=null;closed=true;rev++;growth.clear()}
  function sync(){if(owner()!==key)clear();const status=get().saveStatus;if(ready!==status){ready=status;rev++}}
  function track(value:Pursuit26|null){
    sync();selected=value?structuredClone(value):null;closed=!value;rev++;
    growth.track(selected?.kind==='growth'?selected.request:null);
  }
  function read(q:GuideQuery={source:'home'}){
    sync();if(closed||!selected)return quiet('closed');
    const s=get();
    if(s.saveStatus!==undefined&&s.saveStatus!=='ready')return quiet('failed-save');
    if((q.tracking??s.tracking)==='off'||q.host?.busy||q.opening?.dismissed||q.opening?.exploring||q.opening?.pendingConfirmation)return quiet('quiet');
    const opt=selected.kind==='target'?{...q,target:selected.request}:q;
    const view=guide.read(opt);
    if(view.localRequirement||['in-bout','exploring','local-owner','dismissed','confirmation'].includes(view.teaching.quiet??''))return quiet('local-owner');
    if(selected.kind==='growth'){
      const g=growth.read(q);
      if(!g.primary){if(['complete','unknown-original','not-held-and-worn','review-result'].includes(g.reason))track(null);return quiet(g.reason)}
      const p=g.primary;
      return {primary:{target:selected.request,reason:p.evidence.kind,cost:p.price??{},...(p.breakthroughBudget?{breakthroughBudget:p.breakthroughBudget}:{}),gap:p.gap,source:p.evidence,
        receipt:{kind:'native-action',expected:p.threshold,reviewAfter:true},next:p.action,expiresOn:p.expiresOn},reason:null};
    }
    if(selected.kind==='journey'){
      const d=readRealmChoice26(s,selected.request);if(!d.primary)return quiet(d.reason??'quiet');const p=d.primary;
      return {primary:{target:{kind:'journey',goal:p.goal},reason:p.reason,cost:p.cost,gap:p.gap,source:p.source,
        receipt:p.receipt,next:p.action,expiresOn:p.expiresOn},reason:null};
    }
    const r=selected.kind==='return'?guide.read({...q,source:'offline'}).primary:view.primary;
    if(selected.kind==='return'&&!r){
      const p=readRealmChoice26(s,{pace:'mixed'}).primary;
      if(!p)return quiet('quiet');
      return {primary:{target:{kind:'journey',goal:p.goal},reason:p.reason,cost:p.cost,gap:p.gap,source:p.source,
        receipt:p.receipt,next:p.action,expiresOn:p.expiresOn},reason:null};
    }
    if(!r||r.status==='complete'||r.status==='wait')return quiet(r?.status??'quiet');
    return {primary:{target:r.target,reason:r.reason,cost:{kind:'inspect-before-confirmation'},gap:r.requirement??r.progress??{},source:r.reward??r.target,
      receipt:{kind:'reread-target',progress:r.progress,needsConfirmation:r.needsConfirmation},next:r,
      expiresOn:['save/life/epoch','receipt','target/intent','host']},reason:null};
  }
  function snapshot(q:GuideQuery={source:'home'}){const result=read(q);return {revision:rev,value:result}};
  return {read,track,close:()=>track(null),clear,snapshot,
    // Invitation freshness, not a commit token and never an authorization.
    current(x:ReturnType<typeof snapshot>,q:GuideQuery={source:'home'}){const r=snapshot(q);return r.revision===x.revision&&
      !!r.value.primary&&JSON.stringify(r.value)===JSON.stringify(x.value)}};
}
