import type { GameState } from '../../../types/game';
import { inspectSettlement, type AwardWitness, type ItemLine, type SettlementInspection } from './inspect';
import { equal, queue, stable, type Snapshot } from './shared';

/** Out-of-game observer only. Scope is an opaque synthetic/test-save binding. An event ID is
 * assigned *once* at the actual commit observer; it is not an entity ID or a hash of a chest. */
export interface ReceiptFrame {
  scope:string; seq:number; id:string; before:Snapshot; after:Snapshot; witness?:AwardWitness;
  /** Optional complete assertion by a consumer. A missing row, spurious row or wrong reason fails closed. */
  reported?:{ source?:AwardWitness['kind']; issued?:number; consumed?:number; items?:readonly ItemLine[] };
}
export interface BoxTicket { id:string; origin:'existing-before-capture'|'observed-issue'|'unknown'; frameId:string|null }
const bagKeys = [
  'schemaVersion','reincarnationCount','ascensionCount','qi','spirit','spiritStones','relicEssence','immortalSeekTokens','timeDew','daoEssence',
  'talentPoints','starDust','starCoreShards','reforgeStones','immortalSource','daoFruits','deductionPoints','bodyTemperExp','bossBreakStacks',
  'pillRefinedEssence','gacha','longevityChests','herbs','pills','ownedStarCores','ownedCurios','spiritFires','discoveredCodex',
  'ownedRelics','unlockedTechniques','historicalRelics','historicalTechniques','starterReplicaIds','phantomRelicIds','relicStars','techniqueStars',
  'relicRefineLevels','techniqueRefineLevels','pendingCuratedPick','queuedCuratedPicks','bestTowerWave','abyssBestWave','towerPeakWave','towerRewardWave',
  'towerTokenWave','towerManualFirstClears','towerInk','towerAuto','mainQuest','storyChoices','defeatedMasters','lifeDefeatedMasters','sweepSerial',
] as const satisfies readonly (keyof GameState)[];
function boundary(s:Snapshot) {
  return stable([s.saveEpoch??null, s.bazaar.seeds,s.bazaar.blueprints,s.bazaar.scrolls,s.clones.fragments,s.clones.memoirs,
    s.sect.faith,s.daoEvidence.arenaWinStreak??0,...bagKeys.map(k=>s[k])]);
}
const sortLines=(rows:readonly ItemLine[])=>rows.map(r=>stable(r)).sort();
export function auditReceiptChain(frames:readonly ReceiptFrame[]) {
  const entries:{id:string;seq:number;receipt:SettlementInspection;oldHead:BoxTicket|null;nextHead:BoxTicket|null;issued:BoxTicket[];consumed:BoxTicket[];discarded:BoxTicket[]}[]=[];
  const issues:{id:string;reason:string}[]=[], replayed:string[]=[];
  const visited=new Map<string,string>(), stamps=new Set<string>();
  let prior='', scope='', last=0, tickets:BoxTicket[]=[];
  const repeat=(n:number, f:(i:number)=>BoxTicket)=>Array.from({length:n},(_,i)=>f(i));
  for(const f of frames){
    const problem=(reason:string)=>{ issues.push({id:f.id,reason}); };
    if(!f.scope?.trim()||!f.id?.trim()||!Number.isSafeInteger(f.seq)||f.seq<1){problem('invalid-observer-key');break;}
    if(scope && f.scope!==scope){problem('different-save-scope');break;}
    const before=boundary(f.before), after=boundary(f.after);
    const witness=f.witness??{kind:'unknown'} as const;
    const signature=stable([f.seq,before,after,witness,f.reported??null]);
    const seen=visited.get(f.id);
    if(seen!==undefined){if(seen!==signature){problem('event-id-reused-with-different-boundary');break;}replayed.push(f.id);continue;}
    if(f.seq!==last+1){problem('missing-or-out-of-order-boundary');break;}
    if(last && prior!==before){problem('discontinuity-or-lost-operation');break;}
    if(!last){
      scope=f.scope;
      tickets=repeat(queue(f.before).total,i=>({id:'existing/'+i,origin:'existing-before-capture',frameId:null}));
    }
    const r=inspectSettlement(f.before,f.after,witness);
    if(r.phase==='invalid'){for(const x of r.issues)problem(x);break;}
    if(f.reported){
      const c=f.reported;
      if(c.source!==undefined && r.source!==c.source || c.issued!==undefined && c.issued!==r.boxes.issued ||
        c.consumed!==undefined && c.consumed!==r.boxes.consumed || c.items && !equal(sortLines(c.items),sortLines(r.items))){
        problem('consumer-claimed-missing-or-misattributed-result');break;
      }
    }
    // Monotonic keys which actually exist, scoped to independent lives. No new save fields.
    const life='life:'+f.before.reincarnationCount+':'+f.before.ascensionCount;
    const marks:string[]=[];
    if(r.detail.bout)marks.push(life+'/bout/'+r.detail.bout.number);
    if(r.detail.arena?.terms.firstEver)marks.push('ever/arena/'+r.detail.arena.masterId);
    if(r.detail.draw)for(let i=f.before.gacha.totalDraws+1;i<=f.after.gacha.totalDraws;i++)marks.push(life+'/draw/'+i);
    if(witness.kind==='chapter' && r.detail.chapter?.ok)marks.push(life+'/quest/'+(witness.request.kind==='mastered-meditation'?'meditate':witness.request.id));
    if(r.detail.milestone)marks.push(life+'/milestone/'+r.detail.milestone.through);
    if(marks.some(k=>stamps.has(k))){problem('second-credit-for-same-observed-event');break;}
    const oldHead=tickets[0]??null, issued:BoxTicket[]=[], consumed:BoxTicket[]=[], discarded:BoxTicket[]=[];
    if(r.boxes.issued===null || r.boxes.consumed===null || r.boxes.discarded===null){
      // A claim + a replacement can leave an identical-looking head and equal count.
      tickets=repeat(r.boxes.after.total,i=>({id:'uncertain/'+f.seq+'/'+i,origin:'unknown',frameId:null}));
    }else{
      if(r.boxes.consumed>tickets.length||r.boxes.discarded>tickets.length-r.boxes.consumed){problem('over-consumption');break;}
      consumed.push(...tickets.slice(0,r.boxes.consumed));tickets=tickets.slice(r.boxes.consumed);
      discarded.push(...tickets.slice(0,r.boxes.discarded));tickets=tickets.slice(r.boxes.discarded);
      for(let i=0;i<r.boxes.issued;i++)issued.push({id:'issued/'+f.seq+'/'+i,origin:'observed-issue',frameId:f.id});
      tickets=tickets.concat(issued);
      if(tickets.length!==r.boxes.after.total){problem('queue-ledger-does-not-balance');break;}
    }
    marks.forEach(k=>stamps.add(k));
    entries.push({id:f.id,seq:f.seq,receipt:r,oldHead,nextHead:tickets[0]??null,issued,consumed,discarded});
    visited.set(f.id,signature);last=f.seq;prior=after;
  }
  return {ok:issues.length===0, applied:entries.length,replayed,issues,entries,pending:tickets,
    unproven:entries.filter(e=>e.receipt.phase==='unattributed').map(e=>e.id)};
}
