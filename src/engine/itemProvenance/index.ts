/** Independent scene query: import on demand. Never invokes a Store, random generator, clock or save codec. */
import type { GameState } from '../../types/game';
import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP, CRAFTABLE_PILLS } from '../../data/pills';
import { getItemAvailability, recheckItemSequence } from '../itemAvailability';
import { getItemIdentity, listItemCatalog, type ItemRef } from '../itemCatalog';
import { gearReforgeUnlocked } from '../progressionUnlocks';
import { previewCuratedOption } from '../treasurePreview';
import { itemRoutes, codexFacts, keyOf, ref } from './routes';
import { shopQuotes, options, type Move, type UseContext } from './options';
import { genuineRelicOwners } from './owners';
import { listOriginalProvenance23 } from './original';
export { listOriginalProvenance23, readOriginalProvenance23 } from './original';
import { gatheringMoves } from './gathering';
import { isInspectionFor, type SettlementInspection } from '../natalCraft/receipts/inspect';
export { auditItemRoutes, itemRoutes, keyOf } from './routes';
export type { Move, Line } from './options';
export type { ItemRef } from '../itemCatalog';

export type Scope = { readonly session:string; readonly epoch:number; readonly revision:number };
/** Caller supplies a recorded SINGLE successful transaction, never a clock guess or a mixed interval.
 * The field is the caller's typed attribution; the reader additionally rejects mismatched scope and ID. */
export type CreditObservation = { readonly item:ItemRef; readonly transaction:string; readonly action:string;
  readonly origin:'observed-transaction'; readonly scope:Scope; readonly afterQuantity:number|null };
export type QueryContext=UseContext & { readonly scope?:Scope; readonly credits?:readonly CreditObservation[];
  readonly saveStatus?:'ready'|'invalid'|'stale'|'unavailable' };
function isWritable(s:GameState,c:QueryContext) {
  const live=(s as GameState & {saveStatus?:unknown}).saveStatus;
  return (!c.saveStatus||c.saveStatus==='ready') && (live===undefined||live==='ready');
}
// In-memory evidence, not a V21 save extension. Imported/forged JSON is an unverified claim;
// resubmit its original exported before/after transaction to recover a verified observation.
const verifiedObservations=new WeakSet<CreditObservation>();
type ObservedCredit = {transaction:string; action:string; credited:readonly ItemRef[]; now?:number; inspection?:SettlementInspection};
const creditedBasis=new Set(['fixed','random','milestone','conversion','selection']);
const sourceCallbacks=new Set(['tower','boss','auto','arena','choice','offline','draw','chapter']);
function checkedLines(inspection:SettlementInspection) {
  return inspection.phase==='checked' && sourceCallbacks.has(inspection.source) && !inspection.issues.length
    ? inspection.items.filter(row=>row.delta>0&&row.mode!=='training-only'&&row.mode!=='derived-counter'&&creditedBasis.has(row.basis)):[];
}
// Confirm an independently witnessed sale using the actual slot, price, new sold flag and receiving ledger.
// A new SKU with the same price, a changed queue without a sale, or a mere net gain cannot pass.
function confirmedSale(item:ItemRef,before:GameState,after:GameState,delta:number,when?:number) {
  const changed=before.bazaar.slots.flatMap((old,i)=>!old.sold&&after.bazaar.slots[i]?.sold&&
    old.productId===after.bazaar.slots[i].productId?[{sku:old.productId,index:i}]:[]);
  const a=before.bazaar.oddity?.slot,b=after.bazaar.oddity?.slot;
  if(a&&!a.sold&&b?.sold&&b.productId===a.productId)changed.push({sku:a.productId,index:ODDITY_SLOT_INDEX});
  if(changed.length!==1)return false;
  const {sku,index}=changed[0], m=shopQuotes(before,sku,{now:when}).find(m=>m.ready&&m.args[0]===index);
  if(!m)return false;
  const terms=m.detail as {receipt:ItemRef;quantity:number;price:number;scrollRemainder:number|null;
    grant:{kind:'relic'|'technique';itemId:string;trueHoldingGained:boolean;shardsGained:number;essenceGained:number}|null};
  if(before.spiritStones-after.spiritStones!==terms.price||after.marketTurnover-before.marketTurnover!==terms.price)return false;
  if(terms.grant) {
    if(item.kind===terms.grant.kind&&item.id===terms.grant.itemId)return terms.grant.trueHoldingGained&&delta===1;
    if(item.kind==='resource'&&item.id==='heavenShards')return delta===terms.grant.shardsGained;
    if(item.kind==='resource'&&item.id==='relicEssence')return delta===terms.grant.essenceGained;
  }
  if(keyOf(item)!==keyOf(terms.receipt))return false;
  // A queued box is not an identified item; permit attribution only to its independent counter.
  if(item.kind==='resource'&&item.id==='pendingCuratedPicks')return delta===1;
  if(item.kind==='scroll'&&terms.scrollRemainder!==null)return (after.bazaar.scrolls[item.id]??0)===terms.scrollRemainder && delta===terms.quantity;
  return delta===terms.quantity;
}
export function observeCredit(item:ItemRef, before:GameState, after:GameState, bounds:{ before:Scope; after:Scope }, observed:ObservedCredit):CreditObservation|null {
  const a=bounds.before,b=bounds.after;
  if(!a.session||!Number.isSafeInteger(a.epoch)||a.epoch<0||!Number.isSafeInteger(a.revision)||a.revision<0||!Number.isSafeInteger(b.revision)||
     b.session!==a.session||b.epoch!==a.epoch||b.revision!==a.revision+1||before.reincarnationCount!==after.reincarnationCount||
     before.ascensionCount!==after.ascensionCount||!observed.transaction||!observed.credited.some(r=>keyOf(r)===keyOf(item))||
     !isWritable(before,{})||!isWritable(after,{}))return null;
  const x=getItemAvailability(before,item.kind,item.id),y=getItemAvailability(after,item.kind,item.id);
  if(!x||!y||x.quantity===null||y.quantity===null)return null;
  let delta=y.quantity-x.quantity, afterQuantity=y.quantity;
  if(observed.inspection) {
    if(!isInspectionFor(observed.inspection,before,after)||observed.action!==observed.inspection.source)return null;
    const line=checkedLines(observed.inspection).find(row=>keyOf(row)===keyOf(item));
    if(!line)return null;
    if(line.mode==='true-holding'){
      const trueCount=(s:GameState,v:typeof x)=>item.kind==='relic'?Number(v.equip?.form==='true'):
        Number(item.kind==='technique'&&v.presence==='held'&&!s.starterReplicaIds.includes(item.id));
      afterQuantity=trueCount(after,y);delta=afterQuantity-trueCount(before,x);
    }
    if(delta<=0||delta!==line.delta)return null;
  } else if(observed.action!=='buyBazaarSlot'||delta<=0||!confirmedSale(item,before,after,delta,observed.now))return null;
  const credit:CreditObservation=Object.freeze({item:Object.freeze(ref(item.kind,item.id)),transaction:observed.transaction,
    action:observed.action,origin:'observed-transaction',scope:Object.freeze({...b}),afterQuantity});
  verifiedObservations.add(credit);
  return credit;
}
function latest(r:ItemRef,context:QueryContext) {
  const current=context.scope;
  if(!current)return null;
  const valid=(context.credits??[]).filter(e=>keyOf(e.item)===keyOf(r)&&e.scope.session===current.session&&e.scope.epoch===current.epoch&&e.scope.revision<=current.revision);
  if(!valid.length)return null;
  const newest=Math.max(...valid.map(e=>e.scope.revision)),events=valid.filter(e=>e.scope.revision===newest);
  if(events.some(e=>e.transaction!==events[0].transaction||e.action!==events[0].action))return null;
  const e=events[0];
  return verifiedObservations.has(e) && e.origin==='observed-transaction' && (e.action==='buyBazaarSlot'||sourceCallbacks.has(e.action)) ? e:null;
}
const rank=(m:Move)=>Number(m.dangerous)*10+Number(m.action==='equipRelicSlot'&&m.args[0]==='natal')+Number(m.action==='unlockTechnique');
function report(s:GameState,r:ItemRef,c:QueryContext,tea:ReturnType<typeof gatheringMoves>) {
  const v=getItemAvailability(s,r.kind,r.id,{battleActive:!!c.battleActive}),route=itemRoutes(r);
  if(!v||!route)return null;
  const all=options(s,v,c,tea);
  const sessionWritable=isWritable(s,c);
  if(!sessionWritable) for(const m of all){m.ready=false;m.blockers=['save-unavailable',...m.blockers];}
  const ready=all.filter(x=>x.ready);
  const usable=ready.filter(m=>m.phase==='use'),obtain=ready.filter(m=>m.phase==='obtain');
  // Never silently substitute a paid reroll, a destructive conversion or a purchase for the queried item.
  const byDepth=(a:Move,b:Move)=>a.steps-b.steps||rank(a)-rank(b);
  const shortestUse=usable.slice().sort(byDepth)[0]??null, nextObtain=obtain.slice().sort(byDepth)[0]??null;
  const {kind,id}=r, has=(v.quantity??0)>0, resources=kind==='resource';
  const choice=v.condition.pendingChoice&&v.identity.curatedOptionId?previewCuratedOption(s,v.identity.curatedOptionId):null;
  const canEquipIfClaimed=kind==='relic'&&choice?!sessionWritable||c.battleActive?false:choice.availabilityIfClaimed?.canEquipNow??null:null;
  const concrete=usable.some(x=>x.consequence==='consume-materials-and-grant'||x.consequence==='convert-pills'||x.consequence==='grant-selected-equipment');
  const sku=kind==='offer',classify=!sessionWritable?'inspect-only':sku?'offer':kind==='codex'?'record':v.equipped?'equipped':
    kind==='relic'&&v.canEquipNow?'equip-now':canEquipIfClaimed?'equip-if-claimed':
    concrete?'can-convert':shortestUse?'can-use':v.condition.pendingChoice?'unclaimed':route.nature==='counter'?'counter':'inspect-only';
  // A planned route is not a claim. For a known material deficit, first search an actually present and payable deterministic SKU,
  // never a reroll or wish weight. Only search one edge; unresolved deeper/random routes remain named constraints.
  const prerequisites: {for:string; missing:ItemRef; amount:number; candidate:Move|null}[]=[];
  const seen=new Set<string>();
  const candidates=all.filter(m=>!m.ready&&m.bill.some(b=>b.deficit>0)).sort((a,b)=>a.bill.length-b.bill.length);
  for(const m of candidates) for(const b of m.bill.filter(b=>b.deficit>0)) {
    const k=keyOf(b.item);
    if(seen.has(k))continue;seen.add(k);
    const target=getItemIdentity(b.item.kind,b.item.id);
    let candidate:Move|null=null;
    if(target && sessionWritable) {
      // Use one explicit existing offer only, returning its exact amount/price, even if it cannot fill the whole deficit.
      for(const sku of target.marketOffers){const g=shopQuotes(s,sku,c).find(x=>x.ready);if(g){candidate=g;break;}}
    }
    prerequisites.push({for:m.action,missing:b.item,amount:b.deficit,candidate});
  }
  const observation=latest(r,c);
  const noDirect=!(usable.length||obtain.length);
  const notes:string[]=[];
  if(!has&&kind==='seed'&&all.some(u=>u.action==='plant'&&u.ready))notes.push('purchase-on-plant-not-held-seed');
  if(kind==='herb'&&!v.materialBills.length&&!route.related.some(e=>e.as==='converts-to'))notes.push('no-named-recipe-input-in-snapshot');
  if(kind==='resource'&&['arenaPrestige','bodyTemperExp','pillRefinedEssence'].includes(id))notes.push('derived-or-permanent-no-spend');
  if(kind==='resource'&&id==='bossBreakStacks')notes.push('consumed-by-real-boss-bout-not-freestanding-spend');
  if(kind==='resource'&&id==='pendingCuratedPicks')notes.push('only-front-choice-has-known-options');
  if(kind==='seed'&&route.sources.every(x=>x.mode==='on-plant'))notes.push('pay-at-plot-no-known-stored-seed-source');
  if(kind==='resource'&&id==='arenaPrestige')notes.push('derived-from-defeated-masters-not-a-currency');
  if(kind==='scroll')notes.push('auto-converts-on-receipt-not-a-manual-cast');
  if(kind==='blueprint')notes.push('building-license-and-layout-are-different');
  if((kind==='codex'||kind==='herb'&&!v.materialBills.length)&&has)notes.push('collection-passive-is-not-consumption');
  if(kind==='offer'&&!all.length)notes.push('not-on-current-shelf');
  if(noDirect&&!(v.quantity??0)&&!v.condition.pendingChoice&&!route.sources.length)notes.push('unknown-acquisition');
  if(kind==='relic' && gearReforgeUnlocked(s,id) && has)notes.push('reforge-uses-a-separate-confirmation');
  const body={item:ref(kind,id),identity:v.identity,classification:classify,quantity:v.quantity,
    originals:kind==='relic' ? listOriginalProvenance23(s,id) : null,
    legalUses:usable,legalAcquisition:obtain,shortestUse,nextObtain,blocked:all.filter(x=>!x.ready),
    blockers:[...new Set([...(!sessionWritable?['save-unavailable']:[]),...v.blockers,...(!all.length&&noDirect&&!has&&!sku?['not-held']:[]),...(!all.length&&noDirect&&v.sceneOpen===false?['system-closed']:[]),...all.filter(x=>!x.ready).flatMap(x=>x.blockers)])],
    prerequisites,access:v,physicalOwners:kind==='relic'?genuineRelicOwners(s,id):null,codex:codexFacts(v.identity,s),
    canEquipIfClaimed,rules:route.sources,related:route.related,declaredUses:route.declaredUses,
    recentSource:observation,
    gates:{ realm:s.realmIndex, ascended:s.ascensionCount>0, upperRealmRequired:!!v.identity.sourceGate.upperRealm,
      tower:s.bestTowerWave,minimumDropFloor:v.identity.sourceGate.towerWave??null,
      imprinted:s.imprintedSweepWave,minimumSweepFloor:v.identity.sourceGate.sweepWave??null,
      requiredCodex:v.identity.sourceGate.codexId??null, knownRequiredCodex:v.identity.sourceGate.codexId?s.discoveredCodex.includes(v.identity.sourceGate.codexId):null,
      // Item stock from a shop/box and seeds paid for specifically at planting time bypass different gates.
      sourceNotAnEquipGate:true, randomIsNotGuaranteed:true },notes,effects:resources?{passive:route.nature==='counter'}:
      kind==='pill'?{base:PILL_MAP[id].basePillId??id,battleOnly:!!PILL_MAP[id].battleOnly,effect:{...PILL_MAP[id].effects}}:
      kind==='herb'?{referenceSellValueNotAnAction:HERB_MAP[id].sellValue,recipeCount:CRAFTABLE_PILLS.filter(p=>Object.hasOwn(p.ingredients,id)).length}:null};
  return body;
}
export function readItemUse(s:GameState,r:ItemRef,c:QueryContext={}) {
  return report(s,r,c,gatheringMoves(s,c.now));
}
export function readItemBatch(s:GameState, refs:readonly ItemRef[], c:QueryContext={}) {
  const tea=gatheringMoves(s,c.now);
  return refs.map(r=>({requested:ref(r.kind,r.id),report:report(s,r,c,tea)})); // preserve receipt order and duplicates; never add them to stock
}
/** Module VI adapter. A named item at the head of a box, a positive old balance, a net-only
 * line and a duplicate's training gain are NOT receipts for a newly acquired physical item.
 * Keep the full inspection alongside the output so rejections and negative costs remain visible. */
export function readSettlementUses(before:GameState,after:GameState,inspection:SettlementInspection,
  bounds:{before:Scope;after:Scope},transaction:string,c:QueryContext={}) {
  if(!transaction||!isInspectionFor(inspection,before,after))return [];
  const seen=checkedLines(inspection);
  const credits=seen.flatMap(x=>{
    const e=observeCredit(x,before,after,bounds,{transaction,action:inspection.source,inspection,credited:[x]});
    return e?[e]:[];
  });
  const scope=c.scope??bounds.after;
  if(scope.session!==bounds.after.session||scope.epoch!==bounds.after.epoch||scope.revision!==bounds.after.revision)return [];
  return readItemBatch(after,credits.map(x=>x.item),{...c,scope,credits:[...(c.credits??[]),...credits]});
}
export function readAllItemUses(s:GameState,c:QueryContext={}) {return readItemBatch(s,listItemCatalog(),c);}
export type ItemTicket={ item:ItemRef; scope:Scope; action:string; args:readonly (string|boolean|number)[]; quoted:string; };
function seal(m:Move) {
  // A fluctuating wallet should not change the agreed price. The refreshed query checks affordability below.
  return JSON.stringify([m.action,m.args,m.phase,m.consequence,m.detail,m.bill.map(x=>[x.item,x.required]),m.sequence?.mode==='sequence'&&m.sequence.action==='plant'?m.sequence.guard:null]);
}
export function quoteItemAction(s:GameState,item:ItemRef,action:string,args:Move['args'],c:QueryContext &{scope:Scope}):ItemTicket|null {
  if(!c.scope.session||!Number.isSafeInteger(c.scope.epoch)||c.scope.epoch<0||!Number.isSafeInteger(c.scope.revision)||c.scope.revision<0 || !isWritable(s,c))return null;
  const v=readItemUse(s,item,c);const m=v&&[...v.legalUses,...v.legalAcquisition].find(x=>x.action===action&&JSON.stringify(x.args)===JSON.stringify(args));
  return m?{item:ref(item.kind,item.id),scope:{...c.scope},action,args:[...args],quoted:seal(m)}:null;
}
export function recheckItemAction(s:GameState,t:ItemTicket,c:QueryContext &{scope:Scope},stage:'before-selection'|'before-dispatch'='before-selection') {
  if(!isWritable(s,c))return 'save-unavailable';
  if(!c.scope.session||c.scope.session!==t.scope.session||c.scope.epoch!==t.scope.epoch)return 'different-session';
  if(c.scope.revision!==t.scope.revision)return 'stale-revision';
  const v=getItemAvailability(s,t.item.kind,t.item.id,{battleActive:!!c.battleActive});if(!v)return 'unknown-item';
  const m=options(s,v,c).find(x=>x.action===t.action&&JSON.stringify(x.args)===JSON.stringify(t.args));
  if(!m)return 'route-changed';
  if(!m.ready)return m.blockers[0]??'not-ready';
  if(seal(m)!==t.quoted)return 'quote-changed';
  if(m.sequence?.mode==='sequence')return recheckItemSequence(s,m.sequence,{beforeSelection:stage==='before-selection',allowReplaceCrop:c.allowReplaceCrop});
  return null;
}

export { itemStoreCalls } from './calls';
