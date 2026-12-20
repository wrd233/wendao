/** Scene-only scalar projection. No visual/text edits, forecasts of a hidden drop or synthetic ownership. */
import {isStock,stocks,ore,matrix,type Stock} from '../../data/natalCraft/lifetimeGrowth/templates';
import {ARENA_UNLOCK_REALM} from '../../data/arena';
import {readLifetime,body23} from '../../engine/natalCraft/lifetime/core';
import {readStudy26} from '../../engine/natalCraft/research/study26';
import {readAspectRule27} from '../../engine/treasures27/fieldFacts';
import {readRelicSources27} from '../../engine/hunt27/catalog';
import {fieldSpecies28,fieldKinds28,quoteTrail28,type TrailKind28} from '../../engine/hunt27/field28';
import {forgeCost27} from '../../engine/hunt27/encounters';
import {towerRelicFloor,eligibleMissedFourth} from '../../engine/battleRewards/tower';
import {readRecovery27,readHuntCapacity27} from '../../engine/battleRewards/recovery27';
import {inkMedicine,openInkFloor,towerRegion} from '../../engine/towerFusion';
import {hasIssuedTower23,loadFieldRules28} from '../towerActions';
import {isBattleActive} from '../../engine/combat/battleActivity';
import {huntBusy27,type HuntHost27} from './track';

type Fact=string|number|boolean;
export type HuntRow28={id:string;kind:'source';objectId?:string;itemId:string;floor?:number;facts:Record<string,Fact>;
 actions:{id:string;kind:'track'|'navigate';enabled:boolean;reason?:string;confirm?:boolean}[]};
type Host={getState:()=>HuntHost27};
const target28={tower:['combat','tower-enter'],gear:['gear','gear-inspect'],patrol:['combat','tower-imprint'],
 arena:['arena','arena-ladder'],market:['market','market-gacha'],codex:['codex','codex-synthesis'],cave:['cave','cave-seed'],
 letters:['clones','clone-notices'],chapter:['quest','quest-main']} as const;
const id=(subject:string,source:string,index:string|number='')=>'hunt|'+encodeURIComponent(subject)+'|'+source+'|'+index;
function row(subject:string,k:Stock,source:string,target:keyof typeof target28,available:boolean,reason:string|null,facts:Record<string,Fact>={},
 floor?:number,index:string|number='',action:'track'|'navigate'='navigate',confirm=false):HuntRow28{
 const rid=id(subject,source,index),[system,guide]=target28[target];
 return {id:rid,kind:'source',itemId:k,...(subject!==k&&{objectId:subject}),...(floor!==undefined&&{floor}),
   facts:{source,target:system,guide,available,reason:available?'ready':reason??'closed',...facts},
   actions:[{id:action+':'+rid,kind:action,enabled:available,...(!available&&{reason:reason??'closed'}),...(confirm&&{confirm:true})}]};
}
function speciesRows28(s:HuntHost27,k:Stock,subject:string,detail:boolean):HuntRow28[]{
 const result:HuntRow28[]=[],exact=towerRelicFloor(k),mat=ore[k],ledger=readLifetime(s);
 const current=subject===k?ledger.items.find(o=>o.species===k&&body23(o)):ledger.items.find(o=>o.id===subject);
 const brief={pattern:k,blank:matrix[k],body:current?body23(current):false,
  actualOrigin:current?.source??'unknown',aspectKnown:!!current&&current.source!=='unknown',...(current&&current.source!=='unknown'&&{aspect:current.aspect27??0}),
  // Effect vocabulary is public; no future object's hidden aspect is sampled. A held ordinary
  // object does not retrospectively acquire a mark merely because its species has two variants.
  effectOne:readAspectRule27(k,1)!.trigger,effectTwo:readAspectRule27(k,2)!.trigger,rareGuaranteed:false,
  material:mat,materialOwned:s.herbs[mat]??0};
 if(exact){
  const status=readRecovery27(s,exact,k).status,f=exact===4&&eligibleMissedFourth(s)?5:exact;
  const legal=status==='frontier'||status==='recoverable',cap=legal?readHuntCapacity27(s,f):null;
  const why=legal?(cap?.canAccept?null:'original-capacity'):status==='unproven'?'legacy-unknown':
    status==='paid'||status==='held'?'entitlement-exhausted':'gate-locked';
  result.push(row(subject,k,'dated','tower',why===null,why,{...brief,stage:status,availableAtFloor:exact,sourceFloor:f,
   enemy:towerRegion(f).enemy,firstOnly:true,repeatOriginal:false,minBodiesOnWin:why===null?1:0,
   count:why===null?1:0,cost:0,costUnit:'stones',nextFloor:s.bestTowerWave+1,
   ...(cap&&{capacityFree:cap.free,capacityRequired:cap.required}),risk:'must-win-and-save'},f));
 }else result.push(row(subject,k,'birth','gear',!!current&&body23(current),current&&body23(current)?null:'no-held-body',
  {...brief,stage:'starting-body-not-repeatable',count:current&&body23(current)?1:0,cost:0,costUnit:'stones'}));
 if(!detail)return result;
 for(const kind of fieldKinds28){
  const q=quoteTrail28(s,k,kind),pills=inkMedicine(s,q.floor).spent;
  result.push(row(subject,k,kind,'tower',q.ready,q.reason,{...brief,stage:q.branch,clue:q.clue,enemy:q.enemy,
   cost:q.seconds,costUnit:'earned-patrol-seconds',patrolProgress:q.progress,
   forgoneAtFullCycleStones:q.forgoneStones,forgoneAtFullCycleDao:q.forgoneDao,fullCycleSeconds:300,
   count:1,skilledMax:q.seconds?2:3,pillsOnLaunch:pills.join(','),repeat:q.branch==='earned-patrol',
   risk:'lose-battle-time-and-consumed-pills',nextFloor:s.bestTowerWave+1},q.floor,'','track',q.seconds>0));
 }
 for(const method of ['field','directed'] as const){
   const target=stocks[k][0],f=forgeCost27(s,k,{method,keep:'all',...(method==='directed'&&{target})})!;
   result.push(row(subject,k,'smith-'+method,'gear',!f.reason,f.reason,{...brief,materialNeeded:f.cost.units,materialOwned:f.stock,
    missingMaterial:f.gap.units,missingStones:f.gap.stones,cost:f.cost.stones,costUnit:'stones',count:1,repeat:true,
    stones:s.spiritStones,breakthroughRequired:f.breakthroughBudget.required,breakthroughShortfall:f.breakthroughBudget.shortfall,
    displacesBreakthrough:f.breakthroughBudget.displaced,targets:stocks[k].join(','),risk:'paid-no-promised-aspect'}));
 }
 const source=readRelicSources27(s,k)!;
 for(const r of source.sources){
   if(r.channel==='dated'||r.channel==='birth'||r.channel.startsWith('smith-'))continue;
   const yes=['available','opportunity','recoverable'].includes(r.state);
   const why=yes?null:r.state==='paid'||r.state==='held'?'entitlement-exhausted':
    r.state==='unproven'?'legacy-unknown':r.gate?.blocked==='original-capacity'?'original-capacity':'gate-locked';
   const where=r.channel.startsWith('arena-')?'arena':r.channel==='synthesis'?'codex':
    ['market-draw','shard-exchange','bazaar-stock','old-choice'].includes(r.channel)?'market':
    r.channel==='clone-auction'?'letters':r.channel==='lineage-return'?'gear':'tower';
   const channelKey=r.enemy??r.floor??'';
   result.push(row(subject,k,r.channel,where,yes,why,{...brief,stage:r.state,
     sourceAction:r.action,...(r.enemy&&{enemy:r.enemy}),...(r.probability!==null&&{conditionalProbability:r.probability}),
     ...(r.cost&&Object.fromEntries(Object.entries(r.cost).map(([n,v])=>['cost.'+n,v]))),
     risk:r.channel==='sweep'?'opportunity-not-a-certain-drop':r.channel.startsWith('arena-')?'full-eligible-victory':'native-conditions',
     repeatsExactOriginal:false,...(r.channel.startsWith('arena-')&&{realmGate:ARENA_UNLOCK_REALM})},r.floor,channelKey));
 }
 const herbs=source.materialSources;
 if(herbs){
   for(const z of herbs.frontier)result.push(row(subject,k,'gather','tower',z.open&&z.unpaid&&z.storable&&z.ifWonNow.max>0,
     !z.open?'gate-locked':!z.unpaid?'entitlement-exhausted':!z.storable?'unsafe-material-capacity':'not-a-current-source',
     {material:mat,count:z.ifWonNow.min,max:z.ifWonNow.max,observed:z.basis,cost:0,costUnit:'stones',enemy:z.enemy},z.floor,z.floor));
   for(const p of herbs.patrol)result.push(row(subject,k,'patrol','patrol',true,null,
     {material:mat,count:p.count,cost:p.seconds,costUnit:'patrol-seconds',remainingSeconds:p.remaining,active:p.active,repeat:true},p.floor,p.floor));
   if(herbs.sweep)result.push(row(subject,k,'offline-material','patrol',true,null,{material:mat,count:0,conditional:true,
    nextPaidSweep:herbs.sweep.nextOpportunity,repeat:true,risk:'shared-material-pool'},herbs.sweep.imprint));
   if(herbs.crop.alreadyGrowing)result.push(row(subject,k,'growing-crop','cave',true,null,{material:mat,observed:'planted',
    growthWork:herbs.crop.growthWork,risk:'harvest-when-mature'}));
   for(const x of herbs.letters)result.push(row(subject,k,'material-letter','letters',true,null,{material:mat,count:x.count,
     cost:-x.stoneDelta,costUnit:'net-stones',observed:x.eventId},undefined,x.serial));
 }
 for(const a of source.arenaMaterials)result.push(row(subject,k,'arena-material','arena',a.ready,a.reason,{material:mat,count:a.count,
   enemy:a.masterId,cost:a.stones,costUnit:'stones-from-winning-purse',gross:a.gross,observed:a.pacts.join(','),stock:a.stock,
   risk:'paid-only-on-signed-win'},undefined,a.masterId));
 if(current){
   const worn=Object.values(ledger.slots).find(uid=>uid&&uid!==current.id);
   const lesson=worn?readStudy26(s,worn,current.id):null;
   result.push(row(subject,k,'named-original','gear',body23(current),body23(current)?null:'not-held-body',
     {objectId:current.id,actualOrigin:current.source,observed:current.phase,aspect:current.aspect27??0,ownedBy:current.owner??'none',
     holder:current.holder??'none', ...(lesson?.source&&{canStudy:lesson.source.canLearn}),risk:'no-new-object-on-navigation'}));
 }
 return result;
}
export function readHuntRoutes28(s:HuntHost27,subject?:string){
 const direct=typeof subject==='string'?readLifetime(s).items.find(o=>o.id===subject)?.species:undefined;
 const k=subject&&isStock(subject)?subject:direct&&isStock(direct)?direct:null;
 const rows=subject?k?speciesRows28(s,k,subject,true):[]:fieldSpecies28.flatMap(i=>speciesRows28(s,i,i,false));
 // Collision-free state stamp over the relevant rows AND their authority. No timestamp, future roll or private save is exported.
 const revision=JSON.stringify([s.saveEpoch,s.reincarnationCount,s.ascensionCount,s.saveStatus,s.towerInk.bouts,s.bestTowerWave,
   s.realmIndex,s.pendingDestinyChoices.length,!!s.tribulation,!!s.refiningTrial,!!s.ascensionTrial,s.relicLifetime?.rev??0,rows]);
 return {revision,rows};
}
export async function actHuntRoute28(host:Host,rowId:string,actionId:string,confirmed=false){
 const parts=rowId.split('|');
 if(parts.length!==4||parts[0]!=='hunt')return {ok:false,reason:'unknown-source'};
 let subject:string;try{subject=decodeURIComponent(parts[1]);}catch{return {ok:false,reason:'unknown-source'};}
 const s=host.getState();
 if(huntBusy27(s)||isBattleActive()||hasIssuedTower23(s))return {ok:false,reason:'busy'};
 const report=readHuntRoutes28(s,subject),r=report.rows.find(x=>x.id===rowId),a=r?.actions.find(x=>x.id===actionId);
 if(!r||!a)return {ok:false,reason:'unknown-action'};
 if(!a.enabled)return {ok:false,reason:a.reason??'closed'};
 if(a.confirm&&!confirmed)return {ok:false,reason:'confirmation-required'};
 if(a.kind==='track'){
   const fields=await loadFieldRules28(),live=host.getState();
   if(huntBusy27(live)||isBattleActive()||hasIssuedTower23(live)||readHuntRoutes28(live,subject).revision!==report.revision)
     return {ok:false,reason:'stale'};
   if(!fields.bookTrail28(live,r.itemId as Stock,r.facts.source as TrailKind28))return {ok:false,reason:'stale'};
 }
 return {ok:true,target:String(r.facts.target),guide:String(r.facts.guide),...(r.objectId&&{objectId:r.objectId}),...(r.floor!==undefined&&{floor:r.floor})};
}
