// Pull-only detailed reader. Import when a player requests a goal, not from a frame callback.
// No reward roll, settlement, equipment commit or persisted tutorial bit is reachable here.
import { compareGrowthChannel26, validGrowthPrice26, type Impact26 } from './growthImpact26';
import type { GameState } from '../../types/game';
import type { NextDecision } from '../nextAction';
import type { MainQuestId } from '../../data/mainQuest';
import { REALMS } from '../../data/realms';
import { MERIDIAN_NODES } from '../../data/meridians';
import { MAX_ITEM_REFINE, MAX_ITEM_STARS } from '../../data/gacha';
import { canUnlockMeridian } from '../meridianEngine';
import { applyGrowth, originalGrade } from '../natalCraft/growth';
import { body23, readLifetime } from '../natalCraft/lifetime/core';
import { trainingPrice24 } from '../natalCraft/growth/training';
import { makeHordeSetup, openInkFloor, type InkSetup } from '../towerFusion';
import { readMaterialRoutes25 } from '../battleRewards/sources25';
import { currentStep } from '../questEngine';
import { previewFixedReward } from '../chapterRewards';
import { towerAutoRates } from '../towerAutoEngine';
import { createJourneyGuide, type GuideQuery } from './guide';
import { readMaterialPursuit24, type MaterialPursuit24 } from '../firstJourney/materialPursuit';

type Live = GameState & {saveEpoch:number;saveStatus?:string};
type Method = 'enhance'|'star'|'refine'|'quality';
export type GrowthIntent25 =
  | {kind:'train';objectId:string;method:Method;targetLevel:number;floor?:number}
  | {kind:'recover';floor:number;node?:string}
  | {kind:'craft';goal:Extract<MaterialPursuit24,{kind:'smith'}>;pace?:'hands-on'|'idle'}
  | {kind:'return'};
type Stock = 'stones'|'essence';
type GoalAction25 =
  | {kind:'inspect';decision:NextDecision}
  | {kind:'preview-training';objectId:string;method:Method}
  | {kind:'open-node'|'gather-qi';id:string}
  | {kind:'claim-fixed';id:MainQuestId;resource:Stock;receivable:number}
  | {kind:'allow-background';resource:Stock}
  | {kind:'fight-frontier';floor:number;resource:'stones';requires:'victory'}
  | {kind:'seek-material';herb:string;floor:number;mode:'unpaid-frontier'|'active-patrol'|'select-patrol';count:number;seconds:number|null}
  | {kind:'material';goal:Extract<MaterialPursuit24,{kind:'smith'}>;step:ReturnType<typeof readMaterialPursuit24>['next']};
type Evidence25 =
  | {kind:'live-opening'|'quoted-opening';floor:number;deltas:{stat:keyof InkSetup['player'];before:number;after:number}[]; impact?:Impact26}
  | {kind:'opens-quality';before:'grade-not-ready';after:'eligible';claimsImmediateStatChange:false;nextPrice:ReturnType<typeof trainingPrice24>}
  | {kind:'meridian';modifiers:{stat:string;bucket:string;value:number}[]}
  | {kind:'native-price'|'existing-route'|'native-material'};
export interface GrowthGoal25 {
  objectId:string|null; species:string|null;
  threshold:{id:string;now:number;next:number;target:number}|null;
  gap:Partial<Record<Stock|'qi'|'units',number>>;
  breakthroughBudget?:{required:number;remaining:number;shortfall:number};
  price?:ReturnType<typeof trainingPrice24>;
  evidence:Evidence25; action:GoalAction25;
  expiresOn:readonly string[];
}
type Stop='quiet'|'complete'|'unavailable'|'unknown-original'|'not-held-and-worn'|'no-measurable-change'|'no-source'|'invalid-goal'|'unpaid'|'not-ready'|'review-result';
export type GrowthReading25={primary:GrowthGoal25;reason:null}|{primary:null;reason:Stop;detail?:string};
const stop=(reason:Stop,detail?:string):GrowthReading25=>({primary:null,reason,...(detail?{detail}:{})});
const show=(value:Omit<GrowthGoal25,'expiresOn'>,extra:readonly string[]=[]):GrowthReading25=>({primary:{...value,
  expiresOn:['save-or-life','intent-or-tracking',...extra]},reason:null});
const basic={objectId:null,species:null,threshold:null,gap:{}};
function source(s:GameState,resource:Stock):GoalAction25|null {
  const step=currentStep(s);
  if(step){
    const quote=previewFixedReward(s,step.id);
    const e=quote.ok&&quote.entries.find(x=>x.resource===resource&&x.receivable>0);
    if(e)return {kind:'claim-fixed',id:step.id,resource,receivable:e.receivable};
  }
  // Concrete passive production, not a speculative sweep or a guaranteed ETA.
  if(towerAutoRates(s)[resource]>0)return {kind:'allow-background',resource};
  const frontier=s.bestTowerWave+1;
  if(resource==='stones'&&openInkFloor(s,frontier))return {kind:'fight-frontier',floor:frontier,resource,requires:'victory'};
  return null;
}
const observables=['attack','defense','hp','speed','shield','crit','critDamage','cdr','dodge','regen','lifesteal'] as const;
// Report only a newly lost stone budget. Other breakthrough prerequisites are independent.
function budget(s:GameState,stones:number){
  const required=REALMS[s.realmIndex]?.breakthroughReq?.spiritStones;
  const remaining=s.spiritStones-stones;
  return required&&s.spiritStones>=required&&remaining<required
    ?{breakthroughBudget:{required,remaining,shortfall:required-remaining}}:{};
}
function train(s:Live,x:Extract<GrowthIntent25,{kind:'train'}>):GrowthReading25 {
  if(!Number.isSafeInteger(x.targetLevel)||x.targetLevel<1)return stop('invalid-goal');
  if (![s.spiritStones,s.relicEssence].every(v=>Number.isFinite(v)&&v>=0))return stop('unavailable','invalid-wallet');
  const book=readLifetime(s),o=book.items.find(o=>o.id===x.objectId);
  if(!o)return stop('unknown-original');
  // Never substitute a sibling of the same species, or recommend changing a player's weapon.
  if(!body23(o)||o.form!==o.species||!Object.values(book.slots).includes(o.id))return stop('not-held-and-worn');
  const field=x.method==='star'?'stars':x.method, level=o[field]??0;
  const cap={enhance:5,star:MAX_ITEM_STARS,refine:MAX_ITEM_REFINE,quality:3-originalGrade(o)+(o.quality??0)}[x.method];
  if(x.targetLevel>cap)return stop('invalid-goal','beyond-native-cap');
  if(level>=x.targetLevel)return stop('complete');
  const floor=x.floor??1;
  if(!openInkFloor(s,floor))return stop('unavailable','floor');
  const request={kind:x.method,objectId:o.id}, terms=applyGrowth(s,request);
  if(!terms.ok && terms.reason==='grade-not-ready' && x.method==='quality'){
    // Look one real step ahead, never suggest paying for a putative threshold.
    // Re-run B's rule after the hypothetical step; actual commitment belongs to the player.
    for(const method of ['enhance','star'] as const){
      const prep=applyGrowth(s,{kind:method,objectId:o.id});
      if(!prep.ok)continue;
      const after={...s,...prep.patch},q=applyGrowth(after,request);
      if(!q.ok && q.reason!=='materials')continue;
      const price={stones:prep.receipt.cost.stones,essence:prep.receipt.cost.essence},nextPrice=trainingPrice24('quality',level+1);
      if(!validGrowthPrice26(price)||!validGrowthPrice26(nextPrice))return stop('unavailable','invalid-native-quote');
      return show({objectId:o.id,species:o.species,threshold:{id:'quality',now:level,next:level+1,target:x.targetLevel},
        gap:{},price,...budget(s,price.stones),evidence:{kind:'opens-quality',before:'grade-not-ready',after:'eligible',claimsImmediateStatChange:false,nextPrice},
        action:{kind:'preview-training',objectId:o.id,method}}, ['realm','wallet-or-original','slot-or-plan','quality-prerequisites']);
    }
  }
  if(!terms.ok&&terms.reason!=='materials')return stop('unavailable',terms.reason);
  const price=terms.ok?{stones:terms.receipt.cost.stones,essence:terms.receipt.cost.essence}:trainingPrice24(x.method,level+1);
  if(!validGrowthPrice26(price))return stop('unavailable','invalid-native-quote');
  const gap={stones:Math.max(0,price.stones-s.spiritStones),essence:Math.max(0,price.essence-s.relicEssence)};
  const identity={objectId:o.id,species:o.species,threshold:{id:x.method,now:level,next:level+1,target:x.targetLevel},gap,price};
  const expiry=['realm','wallet-or-original','slot-or-plan','enemy-or-effects'];
  // A material shortage is not itself evidence that the investment has a payoff.
  // Supply only the quoted missing currency on a private valuation copy. Never
  // return this copy, its predicted new assets, a ticket, or permission to spend.
  const funded=terms.ok?s:{...s,spiritStones:s.spiritStones+gap.stones,relicEssence:s.relicEssence+gap.essence};
  const check=terms.ok?terms:applyGrowth(funded,request);if(!check.ok)return stop('unavailable',check.reason);
  const after={...funded,...check.patch},a=makeHordeSetup(funded,s.towerInk,floor),b=makeHordeSetup(after,s.towerInk,floor);
  const deltas=observables.flatMap(stat=>Number.isFinite(a.player[stat])&&Number.isFinite(b.player[stat])&&a.player[stat]!==b.player[stat]
      ?[{stat,before:a.player[stat],after:b.player[stat]}]:[]);
  const effect=compareGrowthChannel26(funded,after,o.id,a,b);
  if(effect.kind==='unworn')return stop('not-held-and-worn');
  if(effect.kind==='cost'||deltas.some(d=>d.after<d.before))return stop('no-measurable-change','tradeoff');
  const impact=effect.kind==='observed'?effect.impact:null;
  if(!deltas.length&&!impact)return stop('no-measurable-change',effect.kind);
  const evidence={kind:terms.ok?'live-opening' as const:'quoted-opening' as const,floor,deltas,...(impact?{impact}:{})};
  if(!terms.ok){
    const resource=gap.essence?'essence':'stones',action=source(s,resource);
    return action?show({...identity,evidence,action},expiry):stop('no-source',resource);
  }
  return show({...identity,...budget(s,price.stones),evidence,action:{kind:'preview-training',method:x.method,objectId:o.id}},expiry);
}
function recover(s:Live,x:Extract<GrowthIntent25,{kind:'recover'}>):GrowthReading25 {
  if(!openInkFloor(s,x.floor)||!s.unlockedSystems.includes('meridian'))return stop('unavailable','floor-or-system');
  const n=MERIDIAN_NODES.find(n=>n.id===(x.node??'sword_1'));
  if(!n||!n.modifiers.some(m=>m.stat==='swordDamage'||m.stat==='swordCount'||m.stat==='swordAttackSpeed'))return stop('invalid-goal','node');
  if(s.unlockedMeridians.includes(n.id))return stop('complete');
  if(!canUnlockMeridian({...s,qi:Math.max(s.qi,n.qiCost)},n))return stop('unavailable','prerequisite');
  const gap=Math.max(0,n.qiCost-s.qi);
  // Realm.qiCap is a breakthrough threshold, not a bank ceiling. The player may keep gathering.
  return show({...basic,threshold:{id:n.id,now:s.qi,next:n.qiCost,target:n.qiCost},gap:{qi:gap},
    evidence:{kind:'meridian',modifiers:n.modifiers.map(({stat,bucket,value})=>({stat,bucket,value}))},
    action:{kind:gap?'gather-qi':'open-node',id:n.id}},['node-or-qi','enemy']);
}
function existing(primary:NextDecision|null):GrowthReading25 {
  return !primary||primary.status==='wait'||primary.status==='complete'?stop('quiet'):
    show({...basic,evidence:{kind:'existing-route'},action:{kind:'inspect',decision:primary}},['current-route']);
}
export function deriveGrowthGoal25(s:Live,intent:GrowthIntent25|null,existingPrimary:NextDecision|null=null):GrowthReading25 {
  if(s.saveStatus!==undefined&&s.saveStatus!=='ready')return stop('not-ready',s.saveStatus);
  if(s.tribulation||s.refiningTrial||s.ascensionTrial||s.realmCelebration||s.pendingDestinyChoices.length||
       s.tribulationResult||s.refiningResult||s.ascensionResult)return stop('not-ready','pending-confirmation');
  if(!intent||intent.kind==='return')return existing(existingPrimary);
  if(intent.kind==='recover')return recover(s,intent);
  if(intent.kind==='train')return train(s,intent);
  const q=readMaterialPursuit24(s,intent.goal);
  if(!q.bill)return stop('unavailable',q.reason??'no-route');
  const shortages=Object.entries(q.bill.herbs).filter(([id,n])=>n>(s.herbs[id]??0));
  if(shortages.length && intent.pace){
    const [herb,units]=shortages[0],routes=readMaterialRoutes25(s,herb);
    const frontier=routes?.frontier.find(f=>f.open&&f.unpaid&&f.ifWonNow.min>0);
    const patrol=routes?.patrol.find(p=>p.active)??routes?.patrol[0];
    const action:GoalAction25|null=intent.pace==='hands-on'&&frontier
      ?{kind:'seek-material',herb,floor:frontier.floor,mode:'unpaid-frontier',count:frontier.ifWonNow.min,seconds:null}
      :intent.pace==='idle'&&patrol?{kind:'seek-material',herb,floor:patrol.floor,
        mode:patrol.active?'active-patrol':'select-patrol',count:patrol.count,seconds:patrol.remaining}:null;
    if(action)return show({...basic,species:intent.goal.species,threshold:{id:herb,now:s.herbs[herb]??0,next:units,target:units},
      gap:{units:units-(s.herbs[herb]??0),stones:Math.max(0,q.bill.stones-s.spiritStones)},price:q.bill,
      evidence:{kind:'native-material'},action},['stock-or-offer','frontier-or-patrol']);
  }
  if(q.next.type==='blocked')return stop('unavailable',q.reason??'no-route');
  if(q.next.type==='wait-crop'&&q.next.workSecondsLeft<=0&&!q.next.manual)return stop('quiet');
  return show({...basic,species:intent.goal.species,price:q.bill,
    gap:{stones:Math.max(0,q.bill.stones-s.spiritStones),essence:Math.max(0,q.bill.essence-s.relicEssence),
      units:Object.entries(q.bill.herbs).reduce((sum,[id,n])=>sum+Math.max(0,n-(s.herbs[id]??0)),0)},
    evidence:{kind:'native-material'},action:{kind:'material',goal:intent.goal,step:q.next}},['wallet-or-stock','plot-or-offer']);
}
/** A host may pass its existing guide. Read replaces (does not append to) the current primary.
 * No serialization of proposals: use the fresh Store quote / actual button at confirmation time. */
export function createGrowthGoals25(get:()=>Live,guide=createJourneyGuide(get)) {
  let chosen:GrowthIntent25|null=null,closed=false,smithSerial=0;
  const visit=()=>{const s=get();return [s.saveEpoch,s.reincarnationCount,s.ascensionCount].join(':')};
  let key=visit();
  function sync(){const id=visit();if(key!==id){key=id;chosen=null;closed=false}}
  function read(query:GuideQuery={source:'home'}):GrowthReading25 {
    sync();if(closed)return stop('quiet');
    const view=guide.read(query);
    if(!chosen||query.target)return deriveGrowthGoal25(get(),null,view.primary);
    const s=get();
    if((query.tracking??s.tracking)==='off'||query.host?.busy||query.opening?.pendingConfirmation||query.opening?.exploring||
      query.opening?.dismissed||view.teaching.quiet==='dismissed'||view.teaching.quiet==='exploring'||view.teaching.quiet==='in-bout'||
      view.teaching.quiet==='local-owner'||s.pendingOfflineSummary&&chosen.kind!=='return')return stop('quiet');
    if(chosen.kind==='craft'){
      const book=readLifetime(s),n=book.smith?.n??0;
      if(n!==smithSerial){
        const request=chosen.goal;chosen=null;
        // Never propose a second paid roll automatically. A matched newly minted
        // original can prove completion; a discarded blank/other craft needs a new intent.
        const made=book.items.find(o=>o.source==='smith:'+request.method+':'+(smithSerial+1)
          &&o.species===request.species&&(!request.target||o.innate===request.target));
        return !made?stop('review-result','smith-serial-changed'):stop('complete',made.id);
      }
    }
    const result=deriveGrowthGoal25(s,chosen,view.primary);
    if(!result.primary&&['complete','unknown-original','not-held-and-worn'].includes(result.reason))chosen=null;
    return result;
  }
  return {read,track(intent:GrowthIntent25|null){sync();chosen=intent?structuredClone(intent):null;if(chosen?.kind==='craft')smithSerial=readLifetime(get()).smith?.n??0;closed=false},close(){sync();chosen=null;closed=true},
    clear(){chosen=null;closed=false;key=visit();guide.clear()},
    current(){sync();return {intent:chosen?structuredClone(chosen):null,closed}}};
}
