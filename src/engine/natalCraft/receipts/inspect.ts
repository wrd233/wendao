/** V8-22B scene/offline tooling only. Nothing in this package changes or writes a save. */
import { ARENA_MASTER_MAP, ARENA_PACTS, type ArenaPactId, type MasterId } from '../../../data/arena';
import { ABYSS_START } from '../../../data/abyss';
import { HERB_MAP } from '../../../data/herbs';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { TOWER_BOSS_INTERVAL } from '../../../data/gacha';
import type { GameState, OfflineSummary } from '../../../types/game';
import type { DrawResultItem, TreasureCurrency } from '../../../types/market';
import type { ItemKind } from '../../itemCatalog';
import { towerWeaponOffer, isWeaponPick } from '../../curatedPickEngine';
import { arenaPrestige } from '../../arenaRules';
import { prepareReward, type RewardRequest } from '../../chapterRewards';
import { readLootReceipt, readOfflineSummary, readTowerSettlement } from '../../lootReceipt';
import { towerTreasurePayout } from '../../towerProgress';
import type { arenaVictoryReceipt } from '../../treasurePreview';
import { inspectArenaStore } from './reconcile';
import { inspectChoice } from './selection';
import { inspectDraw } from './draw';
import { equal, queue, sameStock, stock, validHead, type Snapshot } from './shared';
export { inspectChoice, inspectDraw };
export type { Snapshot };

/** A witness is the accepted host callback, NOT a source guessed from the two wallets.
 * Pass unknown for a reopened panel, a missing callback, or coalesced unrelated actions. */
export type AwardWitness =
  | {kind:'unknown'|'exit'|'launch'|'auto'|'rebirth'|'enqueue'|'refused'}
  | {kind:'tower'; floor:number; won:boolean}
  | {kind:'boss'; floor:number; manual:boolean}
  | {kind:'arena'; masterId:MasterId; pacts?:ArenaPactId[]}
  | {kind:'choice'; optionId:string; rngTape?:readonly number[]}
  | {kind:'offline'; summary:OfflineSummary}
  | {kind:'draw'; currency:TreasureCurrency; items:DrawResultItem[]; rngTape?:readonly number[]}
  | {kind:'chapter'; request:RewardRequest};
export type EvidenceClass = 'fixed'|'random'|'milestone'|'conversion'|'first-prestige'|'save-reconciliation'|'selection'|'cost'|'holding-change'|'net-only'|'unknown';
export interface ItemLine {
  readonly kind: ItemKind; readonly id:string; readonly delta:number; readonly basis:EvidenceClass;
  readonly mode:'balance'|'collection'|'true-holding'|'training-only'|'derived-counter';
}
type HeadOrigin = 'none'|'prior-stock'|'newly-issued'|'previously-deferred'|'unknown';
type Phase = 'checked'|'witness-only'|'unattributed'|'invalid'|'no-award';
type Detail = {
  choice?: NonNullable<ReturnType<typeof inspectChoice>>;
  draw?: NonNullable<ReturnType<typeof inspectDraw>>;
  arena?: NonNullable<ReturnType<typeof arenaVictoryReceipt>>;
  milestone?: NonNullable<ReturnType<typeof towerTreasurePayout>>;
  bout?: { number:number; floor:number; won:boolean; frontier:boolean };
  /** Guaranteed outcome, not an extra guaranteed drop on top of foraging. */
  abyssHerb?: { id:string; minimum:1; credited:number; cause:'fallback-or-forage'|'forage' };
  auto?: { mode:GameState['towerAuto']['mode']; blocked:number|null; requested:number|null; noManualVictory:true };
  offline?: ReturnType<typeof readOfflineSummary>;
  reconciliation?:{codex:string[];curios:string[]};
  chapter?: ReturnType<typeof prepareReward>['preview'];
  rebirth?: { lifeBefore:number; lifeAfter:number; phantomIds:string[] };
};
export interface SettlementInspection {
  source: AwardWitness['kind']; phase:Phase; issues:string[]; detail:Detail;
  /** Correctly separated from pending offers. An unknown source is not a confirmed award. */
  stock:ReturnType<typeof stock>; items:ItemLine[];
  boxes: { before:ReturnType<typeof queue>; after:ReturnType<typeof queue>; net:number; headOrigin:HeadOrigin;
    issued:number|null; consumed:number|null; /** May leave with a previous life; not a claim. */ discarded:number|null };
}
// References, not equal balances or serialized claims. The nested weak keys retain neither
// long-dead saves nor receipts. Nothing is added to the public V21 format.
const issuedInspections=new WeakMap<Snapshot,WeakMap<Snapshot,WeakSet<SettlementInspection>>>();
function bindInspection(before:Snapshot,after:Snapshot,receipt:SettlementInspection):SettlementInspection {
  let ends=issuedInspections.get(before); if(!ends){ends=new WeakMap();issuedInspections.set(before,ends);}
  let receipts=ends.get(after); if(!receipts){receipts=new WeakSet();ends.set(after,receipts);}
  // Only freeze our newly allocated evidence. Never freeze a player's state or a subobject it owns.
  for(const line of receipt.items)Object.freeze(line);
  Object.freeze(receipt.items);Object.freeze(receipt.issues);Object.freeze(receipt);
  receipts.add(receipt);return receipt;
}
/** Only proves which exact two immutable snapshots produced this live result. It is not itself a paid receipt.
 * Re-inspect a serialized trace against its reloaded states; also check phase, issues and individual lines. */
export function isInspectionFor(receipt:SettlementInspection,before:Snapshot,after:Snapshot):boolean {
  return issuedInspections.get(before)?.get(after)?.has(receipt)===true;
}
function unchangedMarks(a:GameState,b:GameState) {
  return a.bestTowerWave === b.bestTowerWave && a.towerRewardWave === b.towerRewardWave &&
    a.gacha.totalDraws === b.gacha.totalDraws && equal(a.storyChoices,b.storyChoices) &&
    equal(a.mainQuest,b.mainQuest) && equal(a.defeatedMasters,b.defeatedMasters);
}
/** External archived JSON is data, not validated TypeScript. Unknown tags must not
 * silently fall through the switch and become attributed (even for an empty inventory). */
export function isAwardWitness(value:unknown):value is AwardWitness {
  if(!value || typeof value!=='object')return false;
  const w=value as Record<string,unknown>, plain=(x:unknown):x is Record<string,unknown>=>!!x && typeof x==='object' && !Array.isArray(x);
  if(w.rngTape!==undefined && (!Array.isArray(w.rngTape)||w.rngTape.length>512||w.rngTape.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>=1)))return false;
  switch(w.kind){
    case 'unknown':case 'exit':case 'launch':case 'auto':case 'rebirth':case 'enqueue':case 'refused':return true;
    case 'tower':case 'boss':return typeof w.floor==='number' && Number.isSafeInteger(w.floor) && w.floor>0 &&
      typeof (w.kind==='tower'?w.won:w.manual)==='boolean';
    case 'arena':return typeof w.masterId==='string' && Object.hasOwn(ARENA_MASTER_MAP,w.masterId) &&
      (w.pacts===undefined || Array.isArray(w.pacts) && w.pacts.every(id=>ARENA_PACTS.some(p=>p.id===id)));
    case 'chapter':return plain(w.request) && (w.request.kind==='mastered-meditation' ||
      typeof w.request.id==='string' && (w.request.kind==='fixed' || w.request.kind==='chapter' && typeof w.request.choice==='string'));
    case 'choice':return typeof w.optionId==='string';
    case 'draw':return (w.currency==='stones'||w.currency==='token') && Array.isArray(w.items) &&
      (w.items.length===1 || w.items.length===10) && w.items.every(x=>plain(x) && typeof x.itemId==='string');
    case 'offline':return plain(w.summary) && Array.isArray(w.summary.relicDrops) && Array.isArray(w.summary.relicGrowth) &&
      Array.isArray(w.summary.newCodexUnlocked) && plain(w.summary.clones) && plain(w.summary.sect) &&
      Number.isSafeInteger(w.summary.sweepRuns) && typeof w.summary.elapsedSec==='number';
    default:return false;
  }
}
export function inspectSettlement(before:Snapshot, after:Snapshot, witness:AwardWitness = {kind:'unknown'}):SettlementInspection {
  if(!isAwardWitness(witness)){
    const none=inspectSettlement(before,after,{kind:'unknown'});
    return bindInspection(before,after,{...none,phase:'invalid',issues:[...none.issues,'invalid-action-witness']});
  }
  const a = queue(before), b = queue(after), inventory = stock(before,after), detail:Detail = {};
  let phase:Phase = 'checked', headOrigin:HeadOrigin = b.head ? 'prior-stock' : 'none';
  let issued:number|null = 0, consumed:number|null = 0, discarded:number|null = 0;
  const issues:string[] = [];
  const check = (v:unknown, reason:string) => { if (!v) issues.push(reason); };
  const sameQueue = () => check(equal(a,b),'queue-changed-outside-issued-action');
  const same = () => check(sameStock(before,after),'unexpected-bag-change');
  const markMilestone = () => {
    if (after.towerRewardWave !== before.towerRewardWave) {
      const payout = towerTreasurePayout(before.towerRewardWave,after.towerRewardWave,after.ascensionCount>0);
      if (payout && payout.through === after.towerRewardWave) detail.milestone = payout;
      else issues.push('invalid-milestone-cursor');
    }
  };
  check(validHead(a) && validHead(b),'invalid-queue-shape');
  check((before.saveStatus === undefined || before.saveStatus === 'ready') &&
        (after.saveStatus === undefined || after.saveStatus === 'ready'),'save-not-ready');
  if (witness.kind !== 'unknown' && witness.kind !== 'rebirth') check(before.reincarnationCount === after.reincarnationCount &&
    before.ascensionCount === after.ascensionCount && before.saveEpoch === after.saveEpoch,'life-or-session-changed');
  switch (witness.kind) {
    case 'unknown': phase='unattributed'; break;
    case 'refused':
    case 'exit':
      same(); sameQueue(); check(unchangedMarks(before,after),'progress-on-no-award');
      check(before.towerInk.bouts===after.towerInk.bouts,'unexpected-bout'); phase='no-award'; break;
    case 'launch':
      sameQueue(); check(unchangedMarks(before,after) && after.towerInk.bouts===before.towerInk.bouts+1,'wrong-launch');
      check(!inventory.collection.length && !inventory.equipment.length && inventory.amounts.every(row=>row.kind==='pill' && row.delta<0),'launch-is-not-loot');
      break;
    case 'tower': {
      const box = witness.won ? towerWeaponOffer(before, after, witness.floor) : null;
      if (box) {
        check(equal(queue({ ...before, ...box }), b), 'wrong-tower-weapon-offer');
        // The chain ledger can attribute only head discards. Do not label an old head discarded.
        if (witness.floor === 3) issued = 1;
        else discarded = null;
        if (!a.head) headOrigin = 'newly-issued';
      } else sameQueue();
      const paid=readTowerSettlement(before,after,{floor:witness.floor,won:witness.won});
      check(paid,'unsettled-bout');
      if(paid) detail.bout={number:after.towerInk.bouts,floor:witness.floor,won:witness.won,frontier:paid.leg.bouts[0].wasFrontier};
      // combatProgress credits forage AND discovers it before checking the first-Abyss fallback.
      // A single reed can come from either path; two or more can only come from forage.
      const reed=HERB_MAP.heaven_reed;
      if(detail.bout?.won && detail.bout.frontier && before.ascensionCount>0 && witness.floor>=ABYSS_START &&
          before.abyssBestWave<ABYSS_START && !before.discoveredCodex.includes(reed.codexId)){
        const n=inventory.amounts.find(row=>row.kind==='herb' && row.id===reed.id)?.delta??0;
        const valid=Number.isSafeInteger(n) && n>=1 && after.abyssBestWave===witness.floor && after.discoveredCodex.includes(reed.codexId);
        check(valid,'first-abyss-herb-minimum-not-met');
        if(valid)detail.abyssHerb={id:reed.id,minimum:1,credited:n,cause:n===1?'fallback-or-forage':'forage'};
      }
      check(witness.won || before.bestTowerWave===after.bestTowerWave,'loss-advanced-frontier'); markMilestone(); break;
    }
    case 'boss':
      sameQueue();
      check(Number.isSafeInteger(witness.floor) && witness.floor>0 && witness.floor%TOWER_BOSS_INTERVAL===0 &&
        witness.floor<=before.bestTowerWave+1 && before.bestTowerWave===after.bestTowerWave,'boss-callback-is-not-clear');
      if(witness.manual) check(after.towerManualFirstClears.includes(witness.floor),'missing-manual-boss-mark');
      markMilestone(); phase='witness-only'; break;
    case 'auto':
      sameQueue(); check(!inventory.equipment.length,'background-not-a-gear-drop'); check(after.bestTowerWave>=before.bestTowerWave && after.towerInk.bouts===before.towerInk.bouts &&
        equal(before.towerManualFirstClears,after.towerManualFirstClears),'invalid-background-advance');
      detail.auto={mode:after.towerAuto.mode,blocked:after.towerAuto.blockedBossWave,requested:after.towerInk.requested,noManualVictory:true};
      markMilestone(); phase='witness-only'; break;
    case 'offline': {
      sameQueue(); const s=readOfflineSummary(witness.summary);
      check(s.frontier.before===before.bestTowerWave && s.frontier.after===after.bestTowerWave &&
        s.sweep.runs===after.sweepSerial-before.sweepSerial, 'offline-counters-mismatch');
      for(const [id,delta] of Object.entries(s.netReported)){
        // The offline summary reports gained flows; the direct inventory remains authoritative.
        if(id==='spiritStones' || id==='timeDew' || id==='daoEssence' || id==='immortalSeekTokens')
          check(Math.abs(after[id]-before[id]-delta)<1e-7, 'offline-net-mismatch:'+id);
      }
      for(const id of s.newRelicIds) check(inventory.equipment.some(e=>e.kind==='relic' && e.id===id && e.acquired),'sweep-id-not-in-bag:'+id);
      detail.offline=s; markMilestone(); break;
    }
    case 'arena': {
      const observed=inspectArenaStore(before,after,witness.masterId,witness.pacts??[]), evidence=observed?.receipt;
      check(evidence && evidence.eventEvidence!=='no-economic-change','no-arena-boundary');
      if(evidence){
        check(inventory.amounts.every(row=> row.kind==='resource' ? Object.hasOwn(evidence.credited.resources,row.id) :
          row.kind==='blueprint' && evidence.credited.blueprints.some(v=>v.id===row.id && v.delta===row.delta)) &&
          inventory.equipment.every(r=>evidence.credited.equipmentGrant?.itemId===r.id && evidence.credited.equipmentGrant.kind===r.kind) &&
          equal(before.defeatedMasters.concat(evidence.terms.firstEver?[witness.masterId]:[]),after.defeatedMasters) &&
          equal(before.lifeDefeatedMasters.concat(evidence.terms.firstWin?[witness.masterId]:[]),after.lifeDefeatedMasters) &&
          equal(inventory.collection.filter(r=>!r.after),[]),'unexpected-arena-inventory-change');
        detail.arena=evidence; detail.reconciliation=observed?.reconciliation; issued=Number(!!evidence.newBox);
        if(evidence.newBox?.position==='head') headOrigin='newly-issued';
      }
      break;
    }
    case 'choice': {
      const evidence=inspectChoice(before,after,witness.optionId,witness.rngTape);
      check(evidence,'price-item-or-queue-mismatch');
      check((a.directions[0] === 'tower-weapons') === !!(b.head && isWeaponPick(b.head)), 'wrong-deferred-offer');
      if(evidence){detail.choice=evidence;detail.reconciliation=evidence.reconciliation; consumed=1;headOrigin=b.head?'previously-deferred':'none';
        inventory.equipment=readLootReceipt(before,after,{kind:'curated',optionId:witness.optionId},evidence.grant?[evidence.grant]:[]).equipment;}
      break;
    }
    case 'enqueue':
      // One witnessed execution of queueCuratedPick, before/after its returned patch (not enclosing shop purchase).
      check(a.head ? b.directions.at(-1) !== 'tower-weapons' : b.head?.length === 3, 'unexpected-fixed-offer');
      check(b.total===a.total+1 && (a.head ? equal(a.head,b.head) && equal(a.directions,b.directions.slice(0,-1)) :
        b.directions.length===0 && b.head!==null),'not-one-box-issued');
      same(); issued=1;headOrigin=a.head?'prior-stock':'newly-issued';break;
    case 'draw': {
      const evidence=inspectDraw(before,after,witness.currency,witness.items,witness.rngTape);check(evidence,'draw-order-cost-or-grant-mismatch');
      if(evidence){detail.draw=evidence;detail.reconciliation=evidence.reconciliation;inventory.equipment=readLootReceipt(before,after,{kind:'treasure'},witness.items).equipment;}break;
    }
    case 'chapter': {
      sameQueue(); const {patch,preview}=prepareReward(before,witness.request);
      detail.chapter=preview; if(!patch){same();check(unchangedMarks(before,after),'rejected-chapter-changed');phase='no-award';}
      else {const expected={...before,...patch};check(sameStock(expected,after) && equal(expected.storyChoices,after.storyChoices) &&
          equal(expected.mainQuest,after.mainQuest),'chapter-mark-or-grant-mismatch');}break;
    }
    case 'rebirth':
      check(after.reincarnationCount===before.reincarnationCount+1 && after.ascensionCount===before.ascensionCount,'not-next-mortal-life');
      if(before.saveEpoch!==undefined)check(after.saveEpoch===before.saveEpoch+1,'missing-rebirth-epoch');
      // rebirthLegacy preserves the original head and every deferred direction.
      sameQueue();
      detail.rebirth={lifeBefore:before.reincarnationCount,lifeAfter:after.reincarnationCount,phantomIds:[...after.phantomRelicIds]};
      phase='witness-only';break;
  }
  if(issues.length)phase='invalid';
  const trusted=phase!=='unattributed' && phase!=='invalid';
  if(!trusted){headOrigin=b.head?'unknown':'none';issued=null;consumed=null;discarded=null;}
  const items:ItemLine[]=[];
  const basis=(kind:ItemKind,id:string,delta:number):EvidenceClass=>{
    if(!trusted)return 'unknown';
    if((kind==='codex' && detail.reconciliation?.codex.includes(id)) || (kind==='curio' && detail.reconciliation?.curios.includes(id)))return 'save-reconciliation';
    switch(witness.kind){
      case 'draw': return delta<0?'cost':(kind==='resource' && (id==='heavenShards'||id==='relicEssence'))?'conversion':'random';
      case 'choice':return kind==='resource' && delta>0 && (id==='heavenShards'||id==='relicEssence')?'conversion':'selection';
      case 'launch':return 'cost';
      case 'chapter':return 'fixed';
      case 'arena':{
        const e=detail.arena;
        if(kind==='resource' && id==='arenaPrestige' && e?.terms.firstEver) return 'first-prestige';
        if(kind==='resource' && e && Object.hasOwn(e.credited.resources,id)) {
          if(id==='relicEssence' && e.extra.relicEssence) return 'net-only';
          return 'fixed';
        }
        if(e && ((kind==='star-core' && e.credited.starCoresAdded.some(x=>x===id) && !e.extra.starCoresAdded.some(x=>x===id)) ||
          (kind==='spirit-fire' && (e.credited.spiritFiresAdded as string[]).includes(id)) ||
          (kind==='blueprint' && e.credited.blueprints.some(r=>r.id===id)) || e.credited.equipmentGrant?.itemId===id))return 'fixed';
        return 'net-only';
      }
      case 'auto':case 'boss':case 'tower':case 'offline': {
        const m=detail.milestone;
        if(kind==='resource' && m && id==='timeDew' && m.dew===delta && witness.kind!=='offline')return 'milestone';
        if(witness.kind==='offline' && kind==='relic' && detail.offline?.sweep.relicIds.includes(id))return 'random';
        if(witness.kind==='tower' && detail.bout?.won && detail.bout.frontier && kind==='relic' &&
          RELIC_MAP[id]?.dropWave!==undefined && RELIC_MAP[id].dropWave!<=detail.bout.floor)return 'fixed';
        if(witness.kind==='tower' && detail.bout?.won && detail.bout.frontier && kind==='herb' && delta>0){
          if(detail.abyssHerb?.id===id && detail.abyssHerb.cause==='fallback-or-forage')return 'net-only';
          const herb=HERB_MAP[id];
          if(herb?.dropWave!==undefined && herb.dropWave<=detail.bout.floor && (!herb.upperRealm || before.ascensionCount>0))return 'random';
        }
        if(witness.kind==='boss' && kind==='relic' && id==='relic_iron_cleaver' && witness.floor===5 && witness.manual)return 'fixed';
        return 'net-only';
      }
      case 'rebirth':return 'holding-change';
      default:return 'net-only';
    }
  };
  const add=(kind:ItemKind,id:string,delta:number,mode:ItemLine['mode'])=>items.push({kind,id,delta,mode,basis:basis(kind,id,delta)});
  for(const r of inventory.amounts)add(r.kind,r.id,r.delta,'balance');
  for(const r of inventory.collection)add(r.kind,r.id,Number(r.after)-Number(r.before),'collection');
  for(const r of inventory.equipment){
    const delta=Number(r.after.holding==='true')-Number(r.before.holding==='true');
    add(r.kind,r.id,delta,delta!==0?'true-holding':'training-only');
  }
  const prestige=arenaPrestige(after)-arenaPrestige(before);
  if(prestige)add('resource','arenaPrestige',prestige,'derived-counter');
  return bindInspection(before,after,{source:trusted?witness.kind:'unknown',phase,issues,items,stock:inventory,detail:trusted?detail:{},
    boxes:{before:a,after:b,net:b.total-a.total,headOrigin,issued,consumed,discarded}});
}
