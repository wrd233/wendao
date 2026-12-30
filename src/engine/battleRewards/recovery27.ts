import { ABYSS_START } from '../../data/abyss';
import { awaitingOriginal24, readLifetime } from '../natalCraft/lifetime/core';
import { RELICS, RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { towerFinds } from '../chronicle/livesCarry';
import { awardKey23, receivedAward23 } from '../equipmentCollection';
import { openInkFloor } from '../towerFusion';
import { awardOrigin23, collectWithOrigin } from './origin23';
import { eligibleMissedFourth, excludedTowerRelics, towerFrontierLoot, towerHallTarget, towerRelicFloor } from './tower';

type Status27 = 'recoverable'|'frontier'|'paid'|'held'|'unproven'|'closed'|'not-source';
export function readRecovery27(s:GameState,floor:number,species:string):{status:Status27} {
  if(!Number.isSafeInteger(floor)||floor<1||!Object.hasOwn(RELIC_MAP,species)||towerRelicFloor(species)!==floor) return {status:'not-source'};
  if(!openInkFloor(s,floor))return {status:'closed'};
  if(RELIC_MAP[species].upperRealm&&!s.ascensionCount)return {status:'closed'};
  const held=excludedTowerRelics(s);
  if(held.has(species))return {status:'held'};
  if(floor===s.bestTowerWave+1)
    return {status:towerFrontierLoot(s,floor,held).items.includes(species)?'frontier':'paid'};
  // The old fifth-gate compensation and its manual first-crown rule retain their own event keys.
  if(floor===4&&eligibleMissedFourth(s))return {status:'recoverable'};
  const status=statusOfPast(s,floor,species);
  if(status==='paid'||status==='held')return {status};
  if(floor===5&&!s.towerManualFirstClears.includes(5)&&!s.lives?.finds?.[species])return {status:'recoverable'};
  return {status:floor<6?'closed':status};
}

// Read a lifetime and current-world witnesses together. Never derive a right to a
// new body from codex knowledge, maximum floor, an absent bag entry or one win.
// Unknown old histories are deliberately not converted into a guaranteed claim.
function statusOfPast(s:GameState,floor:number,species:string):Status27 {
  const book=s.relicLifetime, rows=book?.items.filter(o=>o.species===species)??[];
  const key=awardKey23(awardOrigin23(s,'tower',String(floor),'recover27-'+species))!;
  if(receivedAward23(s,key))return 'paid';
  const hall=towerHallTarget(s,23)===species;
  if(s.lives?.finds?.[species]?.floor===floor || hall&&s.lives?.finds?.[species]?.floor===23)return 'paid';
  if(rows.some(o=>o.phase==='body'&&o.holder!==null))return 'held';
  const life=s.reincarnationCount+1,epoch=s.ascensionCount;
  const current=(r:readonly [string,number,number,string])=>r[1]===life&&r[2]===epoch;
  for(const o of rows){
    if(o.journal?.some(r=>current(r)&&(r[0]==='acquire'||r[0]==='redeem')&&
      (r[3].startsWith('tower:'+floor+':')||hall&&r[3].startsWith('tower:23:'))))return 'paid';
  }
  // The species-level history survives normal sales, dissolution and transfers.
  // A known, older carry is redeemed by the collector, never rerolled; otherwise
  // an unassignable historical species is evidence of uncertainty, not nonpayment.
  if(s.historicalRelics.includes(species)){
    // An absent older body could already have been redeemed then disposed this life.
    // Even if its transient receipt AND redemption journal have since rolled off,
    // a missing carryWitness is never permission to manufacture a replacement.
    const carried=rows.filter(o=>o.phase==='projection'&&o.carryWitness&&o.holder==='self');
    if(carried.length!==1 || !s.phantomRelicIds.includes(species) ||
      rows.some(o=>o.journal?.some(r=>current(r)&&(r[0]==='acquire'||r[0]==='redeem'))))return 'unproven';
    // The rebirth itself recorded this exact promised UID. A pinned first win may predate
    // this life, so demanding an unrelated new win journal would strand the real heirloom.
    return 'recoverable';
  }
  if(!s.towerInk.started||!book?.items.some(o=>o.journal?.some(r=>current(r)&&
    (r[0]==='win'||r[0]==='acquire')&&r[3].startsWith('tower:'))))return 'unproven';
  if(rows.filter(o=>o.carryWitness&&o.phase==='projection'&&o.holder==='self').length>1)return 'unproven';
  return 'recoverable';
}

// Resolve only rows the published original table actually guarantees. Probability-only
// sweeps/upper boss pools never become fixed drops. No indexing on the cold startup.
export function eligibleRecoveries27(s:GameState,floor:number):string[] {
  if(floor<6||floor>s.bestTowerWave)return [];
  return RELICS.filter(r=>towerRelicFloor(r.id)===floor&&readRecovery27(s,floor,r.id).status==='recoverable').map(r=>r.id);
}

/** Pure patch builder. Only the verified combat victory can commit it. Each known
 * species has its own event key: when two are due on one floor the second sees the
 * first's full ownership/lifetime patch, not the original bag or a shared receipt. */
export function recoverBattle27(start:GameState,current:GameState,floor:number,admitted=eligibleRecoveries27(start,floor)):Partial<GameState>|undefined {
  if(start.ascensionCount!==current.ascensionCount||start.reincarnationCount!==current.reincarnationCount)return;
  let patch:Partial<GameState>|undefined;
  for(const id of admitted){
    const working=patch?{...current,...patch}:current;
    if(readRecovery27(start,floor,id).status!=='recoverable'||readRecovery27(working,floor,id).status!=='recoverable')continue;
    const ids=[id];
    patch={...patch,...collectWithOrigin(working,ids,awardOrigin23(working,'tower',String(floor),'recover27-'+id)),
      lives:towerFinds(working,floor,ids)};
  }
  return patch;
}

// An invitation must reserve the complete possible victory parcel, not just its named prize.
// Reuse the actual origin-aware collector: redeeming an heirloom keeps its UID and costs no slot.
// Boss 5 assumes the player can take over manually; do not promise a partial crown.
export function readHuntCapacity27(s:GameState,floor:number) {
  const ledger=readLifetime(s),used=ledger.items.length,free=Math.max(0,512-used);
  let draft=s,reserved=0;
  const grant=(ids:string[],key:string)=>{
    if(ids.length)draft={...draft,...collectWithOrigin(draft,ids,awardOrigin23(draft,'tower',String(floor),key))};
  };
  if(openInkFloor(s,floor)){
    if(floor===5){
      if(eligibleMissedFourth(draft))grant(['relic_silk_sword'],'missed-fourth');
      if(!draft.towerManualFirstClears.includes(5)&&!excludedTowerRelics(draft).has('relic_iron_cleaver')&&
          (!draft.lives?.finds?.relic_iron_cleaver||draft.phantomRelicIds.includes('relic_iron_cleaver')))
        grant(['relic_iron_cleaver'],'king');
    }
    if(floor===draft.bestTowerWave+1){
      // Hidden draws are never executed in a quote, even when the player has one free slot.
      // Reserve at most one extra slot from PUBLIC pool eligibility, independent of seed/outcome.
      const held=excludedTowerRelics(draft);
      const ids=floor===23?RELICS.filter(r=>towerRelicFloor(r.id)===floor&&!r.upperRealm&&!held.has(r.id)).map(r=>r.id)
        :towerFrontierLoot(draft,floor,held).items;
      const hall=floor===23&&!draft.clearedSpecialFloors.includes(23);
      const abyss=!!draft.ascensionCount&&floor>=ABYSS_START&&floor%5===0;
      if((hall||abyss)&&RELICS.some(r=>!held.has(r.id)&&!ids.includes(r.id)&&!awaitingOriginal24(ledger,r.id)&&
        (hall?!r.upperRealm&&r.dropWave!==undefined&&r.dropWave<=23&&(towerRelicFloor(r.id)??0)>23
          :r.upperRealm&&r.sweepMinWave!==undefined&&r.sweepMinWave<=floor)))reserved=1;
      grant(ids,'frontier');
    }else{
      const returned=recoverBattle27(draft,draft,floor);
      if(returned)draft={...draft,...returned};
    }
  }
  const required=(draft===s?0:Math.max(0,readLifetime(draft).items.length-used))+reserved;
  return {used,required,free,reserved,canAccept:required<=free};
}
