// Pull-only, on the inspected original. No wallet or battle state is published by a preview.
import type { GameState } from '../../types/game';
import { readTraditionalProgress25 } from '../natalCraft/growth/milestone';
import { createArena, stepArena } from '../towerInk';
import type { InkSetup } from '../towerFusion';

type Channel = 'opening-echo'|'on-hit-answer';
type Effect = {objectId:string; key:string; personal:number; effective:number; condition:string; state:'active'|'masked'|'unworn'|'unavailable'};
type Progress = NonNullable<ReturnType<typeof readTraditionalProgress25>> & {effects26?:readonly Effect[]};
export type Impact26 = { objectId:string; channel:Channel; condition:string; before:number; after:number;
  observedBefore:number|null; observedAfter:number; tick:number; target:number };
const channels = {
  'opening-echo':{gear:'openingEcho',event:'剑影',condition:'first-target-survives'},
  'on-hit-answer':{gear:'retaliation',event:'反震',condition:'bearer-survives-hit'},
} as const;
export function validGrowthPrice26(p:{stones:number;essence:number}){
  return Number.isSafeInteger(p.stones)&&p.stones>=0&&Number.isSafeInteger(p.essence)&&p.essence>=0;
}
function effect(p:Progress,setup:InkSetup,key:Channel) {
  const effective=setup.gear?.[channels[key].gear]??0;
  if(!Number.isFinite(effective)||effective<0)return null;
  // An optional B read never overrides the actual frozen combat channel. Unknown or
  // contradictory annotations produce no projection, rather than inventing a new mechanic.
  const annotations=p.effects26?.filter(e=>e.objectId===p.objectId&&e.key===key)??[];
  if(annotations.length>1)return null;
  const annotation=annotations[0];
  if(annotation)return annotation.effective===effective&&Number.isFinite(annotation.personal)&&annotation.personal>=0?annotation:null;
  if(p.personal.channel!==key)return null;
  return {objectId:p.objectId,key,personal:p.personal.value,effective,condition:channels[key].condition,
    state:!p.wearing?'unworn':effective>p.personal.value?'masked':'active'};
}
function firstImpact(setup:InkSetup,key:Channel){
  const arena=createArena(setup),kind=channels[key].event;
  // Stop at the first occurrence. A bound is a refusal to promise, not zero damage.
  for(let t=0;t<2400&&arena.status==='running';t+=24){
    const i=arena.log.length;stepArena(arena,24);
    for(let j=i;j<arena.log.length;j++){
      const e=arena.log[j];
      if(e.kind===kind&&e.actual>0)return {value:e.actual,tick:e.tick,target:e.target};
      // The opening condition has passed irrevocably. Finish this batch first:
      // the echo is appended immediately AFTER the original strike.
    }
    if(key==='opening-echo'&&arena.tally.lastHit)break;
  }
  return null;
}
export function compareGrowthChannel26(before:GameState,after:GameState,id:string,a:InkSetup,b:InkSetup):
  |{kind:'observed';impact:Impact26}|{kind:'unchanged'|'unworn'|'cost'|'conditional'} {
  const p:Progress|null=readTraditionalProgress25(before,id),q:Progress|null=readTraditionalProgress25(after,id);
  if(!p?.wearing||!q?.wearing||p.objectId!==id||q.objectId!==id)return {kind:'unworn'};
  if(q.mechanism.kit<p.mechanism.kit)return {kind:'cost'};
  // On the shared base there is exactly one personal slot channel. A later B can
  // describe both known channels explicitly; foreign IDs cannot activate either.
  const known:readonly Channel[]=['opening-echo','on-hit-answer'];
  const pairs=known.filter(key=>p.personal.channel===key||q.personal.channel===key||
    [p,q].some(r=>r.effects26?.some(e=>e.objectId===id&&e.key===key)))
    .map(key=>({key,x:effect(p,a,key),y:effect(q,b,key)}));
  for(const {key,x,y} of pairs){
    if(!x||!y||x.condition!==y.condition||y.state==='unavailable')return {kind:'conditional'};
    // A worn primary channel below its first unlock is reported as unavailable.
    // Accept only the zero baseline. The live hit below still has to prove the gain.
    if(x.state==='unavailable'&&!(p.personal.channel===key&&q.personal.channel===key&&
      x.personal===0&&x.effective===0&&y.state==='active'))return {kind:'conditional'};
    if(y.effective<x.effective)return {kind:'cost'};
  }
  let unmatched=false;
  for(const {key,x,y} of pairs){
    if(!x||!y||y.state!=='active'||y.personal<=x.personal||y.effective<=x.effective)continue;
    const second=firstImpact(b,key);if(!second){unmatched=true;continue}
    const first=firstImpact(a,key);
    // A different contact/target or a saturated hit is not evidence of a marginal benefit.
    if((!first&&x.effective!==0)||(first&&(first.tick!==second.tick||first.target!==second.target||second.value<=first.value))){
      unmatched=true;continue;
    }
    return {kind:'observed',impact:{objectId:id,channel:key,condition:y.condition,before:x.effective,after:y.effective,
      observedBefore:first?.value??null,observedAfter:second.value,target:second.target,tick:second.tick}};
  }
  return {kind:unmatched?'conditional':'unchanged'};
}
