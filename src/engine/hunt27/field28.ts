// Public clues describe *where* and the opportunity cost, never a future trait or a paid roll.
// A visit can be left entirely alone. No additional currencies, infinite first awards or offline decisions.
import {type Stock,ore} from '../../data/natalCraft/lifetimeGrowth/templates';
import type {GameState} from '../../types/game';
import {openInkFloor,towerRegion} from '../towerFusion';
import {suppressionYield} from '../towerSuppression';
import {readRecovery27,readHuntCapacity27} from '../battleRewards/recovery27';
import {eligibleMissedFourth,towerRelicFloor} from '../battleRewards/tower';
import {worldSeed27} from '../treasures27/aspect';

export const fieldKinds28=['king-trail','countermarch','reunion'] as const;
export type TrailKind28=(typeof fieldKinds28)[number];
export const fieldSpecies28=['relic_wooden_sword','relic_silk_sword','relic_iron_cleaver','relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'] as const;
export function quoteTrail28(s:GameState,k:Stock,kind:TrailKind28){
  const idx=fieldSpecies28.indexOf(k),birth=worldSeed27(s),exact=towerRelicFloor(k)??1;
  const king=5*Math.max(1,Math.floor(exact/5))+5*((birth >>> (idx*3))&1);
  const fourth=k==='relic_silk_sword'&&eligibleMissedFourth(s), floor=kind==='king-trail'?king:
    kind==='countermarch'?s.bestTowerWave+1:fourth?5:exact;
  const offered=kind==='reunion'&&k!=='relic_wooden_sword'?readRecovery27(s,exact,k).status:null;
  const first=kind==='king-trail'&&!s.towerInk.conquered.includes(floor);
  const seconds=kind==='king-trail'&&!first?225:0, timer=s.towerInk.suppression===floor?s.towerInk.suppressionSeconds:0;
  const material=ore[k],owned=s.herbs[material]??0, branch=kind==='king-trail'?(first?'first-personal':'earned-patrol'):
    kind==='countermarch'?'failed-frontier':'missed-original';
  // Require an actual public loss flag at the CURRENT frontier. A live loss can be retried
  // next week; a new life or a mere old best floor cannot make that battle somebody else's.
  let reason:string|undefined;
  if(!openInkFloor(s,floor))reason='gate-locked';
  else if(kind==='countermarch'&&(s.towerInk.requested!==floor||!s.towerInk.seen.includes(floor)))reason='no-witnessed-frontier-loss';
  else if(kind==='countermarch'&&Math.abs(exact-floor)>6&&!s.historicalRelics.includes(k))reason='unseen-pattern-outside-region';
  else if(kind==='reunion'&&offered!=='recoverable')reason=offered==='paid'||offered==='held'?'entitlement-exhausted':
    offered==='unproven'?'legacy-unknown':offered==='frontier'?'not-missed':'not-a-recovery-source';
  else if(seconds&&s.towerInk.suppression!==floor)reason='patrol-not-assigned';
  else if(seconds&&timer<seconds)reason='patrol-still-working';
  else if(seconds&&owned>=2)reason='kit-already-stocked';
  else if(!Number.isSafeInteger(owned)||owned<0||!Number.isSafeInteger(owned+3))reason='unsafe-material-capacity';
  else if(!readHuntCapacity27(s,floor).canAccept)reason='original-capacity';
  const earnedForfeited=seconds?suppressionYield(floor):null;
  return {kind,species:k,floor,enemy:towerRegion(floor).enemy,material,owned,branch,seconds,
    forgoneStones:earnedForfeited?.stone??0,forgoneDao:earnedForfeited?.dao??0,
    // A 225s extraction displaces 225/300 of the assigned cycle; listed values are a full cycle, not coins debited.
    ready:!reason,reason:reason??null,progress:timer,clue:kind==='king-trail'?'birth-terrain-points-to-king':
      kind==='countermarch'?'seen-unconquered-frontier':'dated-ownership-witness',world:birth};
}
