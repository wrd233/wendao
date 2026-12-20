import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { towerFinds } from '../chronicle/livesCarry';
import { awardKey23, receivedAward23 } from '../equipmentCollection';
import { openInkFloor } from '../towerFusion';
import { awardOrigin23, collectWithOrigin } from './origin23';
import { excludedTowerRelics, towerHallTarget, towerRelicFloor } from './tower';

type Status27 = 'recoverable'|'frontier'|'paid'|'held'|'unproven'|'closed'|'not-source';
export function readRecovery27(s:GameState,floor:number,species:string):{status:Status27} {
  if(!Object.hasOwn(RELIC_MAP,species)||towerRelicFloor(species)!==floor) return {status:'not-source'};
  if(!openInkFloor(s,floor))return {status:'closed'};
  if(excludedTowerRelics(s).has(species))return {status:'held'};
  if(floor===s.bestTowerWave+1)return {status:'frontier'};
  const status=statusOfPast(s,floor,species);
  return {status:status==='recoverable'&&species!=='relic_venom_gourd'?'closed':status};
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
  if(s.historicalRelics.includes(species) &&
     (!rows.length||rows.some(o=>!o.journal?.some(r=>r[0]==='acquire'&&!current(r))||
       o.journal.some(r=>current(r)&&(r[0]==='acquire'||r[0]==='redeem')))))return 'unproven';
  if(!s.towerInk.started||!book?.items.some(o=>o.journal?.some(r=>current(r)&&
    (r[0]==='win'||r[0]==='acquire')&&r[3].startsWith('tower:'))))return 'unproven';
  if(rows.filter(o=>o.carryWitness&&o.phase==='projection'&&o.holder==='self').length>1)return 'unproven';
  return 'recoverable';
}

/** Only the verified victory path calls this; selection and studying never award.
 * Never replay a whole floor or any other reward that was paid during the crossing. */
export function recoverBattle27(start:GameState,current:GameState,floor:number):Partial<GameState>|undefined {
  const species='relic_venom_gourd';
  if(floor!==23||start.bestTowerWave<floor||current.bestTowerWave<floor)return;
  if(readRecovery27(start,floor,species).status!=='recoverable'||
     readRecovery27(current,floor,species).status!=='recoverable')return;
  const ids=[species];
  return {...collectWithOrigin(current,ids,awardOrigin23(current,'tower',String(floor),'recover27-'+species)),
    lives:towerFinds(current,floor,ids)};
}
