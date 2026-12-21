/** Scene-only scalar projection. No visual/text edits, forecasts of a hidden drop or synthetic ownership. */
import {isStock,stocks,ore,matrix,type Stock} from '../../data/natalCraft/lifetimeGrowth/templates';
import {HERB_MAP} from '../../data/herbs';
import {readMaterialRoutes25} from '../../engine/battleRewards/sources25';
import {readArenaRoutes27} from '../../engine/hunt27/arenaRoutes';
import {sourceKey26} from '../../engine/natalCraft/research/fitted26';
import {nextAction} from '../../engine/nextAction';
import {ARENA_UNLOCK_REALM} from '../../data/arena';
import {readLifetime,body23} from '../../engine/natalCraft/lifetime/core';
import {readStudy26} from '../../engine/natalCraft/research/study26';
import {readAspectRule27} from '../../engine/treasures27/fieldFacts';
import {readRelicSources27} from '../../engine/hunt27/catalog';
import {fieldSpecies28,fieldKinds28,quoteTrail28,type TrailKind28} from '../../engine/hunt27/field28';
import {forgeCost27} from '../../engine/hunt27/encounters';
import {towerRelicFloor,eligibleMissedFourth} from '../../engine/battleRewards/tower';
import {readRecovery27,readHuntCapacity27} from '../../engine/battleRewards/recovery27';
import {inkMedicine,towerRegion} from '../../engine/towerFusion';
import {hasIssuedTower23,loadFieldRules28} from '../towerActions';
import {isBattleActive} from '../../engine/combat/battleActivity';
import {huntBusy27,type HuntHost27} from './track';

type Fact=string|number|boolean;
export type HuntRow28={id:string;kind:'source';objectId?:string;itemId:string;floor?:number;facts:Record<string,Fact>;
 actions:{id:string;kind:'track'|'navigate';enabled:boolean;reason?:string;confirm?:boolean}[]};
type Host={getState:()=>HuntHost27};
const target28={tower:['combat','tower-enter'],gear:['gear','gear-inspect'],patrol:['combat',''],sweep:['combat','tower-imprint'],bazaar:['market','market-bazaar'],
 arena:['arena','arena-ladder'],market:['market','market-gacha'],codex:['codex','codex-synthesis'],cave:['cave','cave-seed'],
 letters:['clones','clone-notices'],chapter:['shell:story',''],choice:['shell:curated','']} as const;
const id=(subject:string,source:string,index:string|number='')=>'hunt|'+encodeURIComponent(subject)+'|'+source+'|'+index;
function row(subject:string,k:string,source:string,target:keyof typeof target28,available:boolean,reason:string|null,facts:Record<string,Fact>={},
 floor?:number,index:string|number='',action:'track'|'navigate'='navigate',confirm=false):HuntRow28{
 const rid=id(subject,source,index),[system,guide]=target28[target];
 return {id:rid,kind:'source',itemId:k,...(subject!==k&&{objectId:subject}),...(floor!==undefined&&{floor}),
   facts:{source,target:system,guide,available,reason:available?'ready':reason??'closed',...facts},
   actions:[{id:action+':'+rid,kind:action,enabled:available,...(!available&&{reason:reason??'closed'}),...(confirm&&{confirm:true})}]};
}
const manualTerms28=(s:HuntHost27)=>({
 requiresManual:true,manualSelected:!s.towerInk.auto,inputWitness:'native-manual-input',
});
function speciesRows28(s:HuntHost27,k:Stock,subject:string,detail:boolean):HuntRow28[]{
 const result:HuntRow28[]=[],exact=towerRelicFloor(k),mat=ore[k],ledger=readLifetime(s);
 const originals=ledger.items.filter(o=>o.species===k), held=originals.filter(body23),current=subject===k?undefined:originals.find(o=>o.id===subject);
 const brief={pattern:k,blank:matrix[k],studyHand:sourceKey26(k)??'none',heldCount:held.length,body:current?body23(current):held.length>0,
  actualOrigin:current?.source??'unknown',aspectKnown:!!current&&current.source!=='unknown',...(current&&current.source!=='unknown'&&{aspect:current.aspect27??0}),
  // Effect vocabulary is public; no future object's hidden aspect is sampled. A held ordinary
  // object does not retrospectively acquire a mark merely because its species has two variants.
  effectOne:readAspectRule27(k,1)!.trigger,effectTwo:readAspectRule27(k,2)!.trigger,rareGuaranteed:false,
  material:mat,materialOwned:s.herbs[mat]??0};
 if(exact){
  const status=readRecovery27(s,exact,k).status,f=exact===4&&eligibleMissedFourth(s)?5:exact;
  const legal=status==='frontier'||status==='recoverable',cap=legal?readHuntCapacity27(s,f):null;
  // The fifth knife comes from the normal frontier on a win (even assisted). After
  // crossing it, an unpaid first manual crown is a separate native admission rule.
  const manual=k==='relic_iron_cleaver'&&status==='recoverable';
  const why=legal?(cap?.canAccept?manual&&s.towerInk.auto?'manual-input-required':null:'original-capacity'):status==='unproven'?'legacy-unknown':
    status==='paid'||status==='held'?'entitlement-exhausted':'gate-locked';
  result.push(row(subject,k,'dated','tower',why===null,why,{...brief,stage:status,availableAtFloor:exact,sourceFloor:f,
   enemy:towerRegion(f).enemy,...(manual&&manualTerms28(s)),firstOnly:true,repeatOriginal:false,minBodiesOnWin:why===null&&!manual?1:0,
   ...(manual&&{minBodiesOnQualifiedWin:why===null?1:0}),
   count:why===null?1:0,cost:0,costUnit:'stones',nextFloor:s.bestTowerWave+1,
   ...(cap&&{capacityFree:cap.free,capacityRequired:cap.required}),risk:'must-win-and-save'},f));
 }else result.push(row(subject,k,'birth','gear',held.length>0,held.length?null:'no-held-body',
  {...brief,stage:'starting-body-not-repeatable',count:held.length,cost:0,costUnit:'stones'}));
 if(!detail)return result;
 for(const kind of fieldKinds28){
  const q=quoteTrail28(s,k,kind),pills=inkMedicine(s,q.floor).spent;
  const manual=kind==='reunion'&&k==='relic_iron_cleaver'&&q.ready;
  const needsMode=manual&&s.towerInk.auto;
  result.push(row(subject,k,kind,'tower',q.ready&&!needsMode,needsMode?'manual-input-required':q.reason,
   {...brief,...(manual&&manualTerms28(s)),stage:q.branch,clue:q.clue,enemy:q.enemy,
   cost:q.seconds,costUnit:'earned-patrol-seconds',patrolProgress:q.progress,...(q.seconds&&{expiresInSeconds:300-q.progress}),
   forgoneAtFullCycleStones:q.forgoneStones,forgoneAtFullCycleDao:q.forgoneDao,fullCycleSeconds:300,
   count:manual?0:1,...(manual&&{countOnQualifiedWin:1}),skilledMax:q.seconds?2:3,pillsOnLaunch:pills.join(','),repeat:q.branch==='earned-patrol',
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
   const manual=r.channel==='manual-king';
   const nativeOpen=['available','opportunity','recoverable'].includes(r.state);
   const yes=nativeOpen&&(!manual||!s.towerInk.auto);
   const why=yes?null:nativeOpen&&manual?'manual-input-required':r.state==='paid'||r.state==='held'?'entitlement-exhausted':
    r.state==='unproven'?'legacy-unknown':r.gate?.blocked==='original-capacity'?'original-capacity':'gate-locked';
   const where=r.channel.startsWith('arena-')?'arena':r.channel==='synthesis'?'codex':
    ['market-draw','shard-exchange'].includes(r.channel)?'market':r.channel==='bazaar-stock'?'bazaar':
    r.channel==='old-choice'?'choice':r.channel==='side-quest'?'chapter':
    ['clone-fragments','clone-auction'].includes(r.channel)?'letters':r.channel==='lineage-return'?'gear':
    r.channel==='sweep'?'sweep':'tower';
   const native=r.gate??{},key=['objectId','questId','eventId','recipeId','optionId','sku'].map(n=>native[n])
     .find(v=>typeof v==='string'),channelKey=String(key??r.enemy??r.floor??'');
   if(subject!==k&&typeof native.objectId==='string'&&native.objectId!==subject)continue;
   result.push(row(subject,k,r.channel,where,yes,why,{...brief,...(manual&&manualTerms28(s)),stage:r.state,
     sourceAction:r.action,...(key!==undefined&&{binding:String(key)}),...(r.enemy&&{enemy:r.enemy}),...(r.probability!==null&&(manual?{conditionalProbabilityOnManualWin:r.probability}:{conditionalProbability:r.probability})),
     ...(r.cost&&Object.fromEntries(Object.entries(r.cost).map(([n,v])=>['cost.'+n,v]))),
     risk:r.channel==='sweep'?'opportunity-not-a-certain-drop':r.channel.startsWith('arena-')?'full-eligible-victory':'native-conditions',
     repeatsExactOriginal:false,...(r.channel.startsWith('arena-')&&{realmGate:ARENA_UNLOCK_REALM})},r.floor,channelKey));
 }
 if(s.bestTowerWave>=5&&result.some(r=>r.facts.reason==='manual-input-required'))
  result.push(row(subject,k,'prepare-manual','tower',true,null,{...manualTerms28(s),cost:0,costUnit:'stones',count:0,
   controlAttribute:'data-tower',controlValue:'options',nextControlValue:'auto',risk:'navigation-only'},5));
 result.push(...materialRows(s,subject,k,mat,source.materialSources,source.arenaMaterials));
 for(const current of (subject===k?originals:originals.filter(o=>o.id===subject))){
   const worn=Object.values(ledger.slots).find(uid=>uid&&uid!==current.id);
   const lesson=worn?readStudy26(s,worn,current.id):null;
   result.push(row(subject,k,'named-original','gear',body23(current),body23(current)?null:'not-held-body',
     {objectId:current.id,actualOrigin:current.source,observed:current.phase,aspectKnown:current.source!=='unknown',...(current.source!=='unknown'&&{aspect:current.aspect27??0}),ownedBy:current.owner??'none',
     holder:current.holder??'none', ...(lesson?.source&&{canStudy:lesson.source.canLearn}),risk:'no-new-object-on-navigation'},undefined,current.id));
   result[result.length-1].objectId=current.id;
 }
 return result;
}
function materialRows(s:HuntHost27,subject:string,k:string,mat:string,herbs=readMaterialRoutes25(s,mat),arena=readArenaRoutes27(s,mat)){
 const result:HuntRow28[]=[];
 if(herbs){
   for(const z of herbs.frontier)result.push(row(subject,k,'gather','tower',z.open&&z.unpaid&&z.storable&&z.ifWonNow.max>0,
     !z.open?'gate-locked':!z.unpaid?'entitlement-exhausted':!z.storable?'unsafe-material-capacity':'not-a-current-source',
     {material:mat,count:z.ifWonNow.min,max:z.ifWonNow.max,observed:z.basis,cost:0,costUnit:'stones',enemy:z.enemy},z.floor,z.floor));
   for(const p of herbs.patrol)result.push(row(subject,k,'patrol','patrol',true,null,
     {material:mat,control:'[data-ward-select],[data-ward-set]',count:p.count,cost:p.seconds,costUnit:'patrol-seconds',remainingSeconds:p.remaining,active:p.active,repeat:true},p.floor,p.floor));
   if(herbs.sweep)result.push(row(subject,k,'offline-material','sweep',true,null,{material:mat,count:0,conditional:true,
    nextPaidSweep:herbs.sweep.nextOpportunity,repeat:true,risk:'shared-material-pool'},herbs.sweep.imprint));
   if(herbs.crop.alreadyGrowing)result.push(row(subject,k,'growing-crop','cave',true,null,{material:mat,observed:'planted',
    growthWork:herbs.crop.growthWork,risk:'harvest-when-mature'}));
   for(const x of herbs.letters)result.push(row(subject,k,'material-letter','letters',true,null,{material:mat,count:x.count,
     cost:-x.stoneDelta,costUnit:'net-stones',observed:x.eventId},undefined,x.serial));
 }
 for(const a of arena)result.push(row(subject,k,'arena-material','arena',a.ready,a.reason,{material:mat,count:a.count,
   enemy:a.masterId,cost:a.stones,costUnit:'stones-from-winning-purse',gross:a.gross,observed:a.pacts.join(','),stock:a.stock,
   risk:'paid-only-on-signed-win'},undefined,a.masterId));
 return result;
}
export function readHuntRoutes28(s:HuntHost27,subject?:string){
 const direct=typeof subject==='string'?readLifetime(s).items.find(o=>o.id===subject)?.species:undefined;
 const k=subject&&isStock(subject)?subject:direct&&isStock(direct)?direct:null;
 const rows=subject?k?speciesRows28(s,k,subject,true):Object.hasOwn(HERB_MAP,subject)?materialRows(s,subject,subject,subject):[]:fieldSpecies28.flatMap(i=>speciesRows28(s,i,i,false));
 if(subject&&(k||Object.hasOwn(HERB_MAP,subject))){
  const step=nextAction(s).primary,t=step?.system??step?.sheet??'',guide=step?.anchor??'';
  if(step&&(t||guide)){
   const main=row(subject,k??subject,'back-to-main','chapter',true,null,{target:t,guide,observed:step.reason,
    cost:0,costUnit:'stones',count:0,risk:'navigation-only',...(step.sheet&&{sheet:step.sheet})});
   rows.push(main);
  }
 }

 // A pure source calculator can lawfully quote a forge before the normal gear room is open.
 // A handoff is a distinct claim: worldStore.setActiveTab refuses locked systems. The kit can
 // inspect a held species (not forge one, nor distinguish two originals sharing its single tile).
 for(const r of rows){
  const f=r.facts,t=f.target;
  if(typeof t!=='string'||!t||t.startsWith('shell:'))continue;
  const open=s.unlockedSystems.some(sys=>sys===t)&&(t!=='arena'||s.realmIndex>=ARENA_UNLOCK_REALM);
  f.sceneOpen=open;
  if(open||!r.actions[0].enabled)continue;
  const inKit=t==='gear'&&['birth','named-original'].includes(String(f.source))&&
    s.unlockedSystems.includes('combat')&&s.ownedRelics.includes(r.itemId)&&
    (!r.objectId||readLifetime(s).items.filter(o=>o.species===r.itemId&&body23(o)).length===1);
  if(inKit){
   Object.assign(f,{target:'combat',guide:'kit-compare-'+r.itemId,sheet:'combat:prepare',sceneOpen:true,
    controlAttribute:'data-kit-relic',controlValue:r.itemId,inspectOnly:true});
  }else{
   f.reason='scene-locked';f.available=false;r.actions[0]={...r.actions[0],enabled:false,reason:'scene-locked'};
  }
 }
 // Stable, exact row dependencies. Do not copy every UI/constant word into an O(n*string) revision.
 // The query is re-derived on act; key resource swaps must invalidate a quote even if it stays affordable.
 const revision=JSON.stringify([s.saveEpoch,s.reincarnationCount,s.ascensionCount,s.saveStatus,s.towerInk.bouts,
   s.bestTowerWave,s.towerInk.auto,s.realmIndex,s.spiritStones,s.herbs,s.pendingDestinyChoices.length,!!s.tribulation,!!s.refiningTrial,
   !!s.ascensionTrial,s.relicLifetime?.rev??0,...rows.map(r=>[r.id,r.objectId,r.floor,r.actions[0].enabled,
    r.facts.reason,r.facts.stage,r.facts.observed,r.facts.count,r.facts.patrolProgress,r.facts.remainingSeconds,
    r.facts.conditionalProbability,r.facts['cost.stones'],r.facts.cost,r.facts.target,r.facts.guide])]);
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
 return {ok:true,...(r.facts.target&&{target:String(r.facts.target)}),...(r.facts.guide&&{guide:String(r.facts.guide)}),...(r.objectId&&{objectId:r.objectId}),...(r.floor!==undefined&&{floor:r.floor})};
}
