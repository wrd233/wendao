// On-demand source predictions. These are conditional bounds, not grants, recommendations or trade values.
import type { GameState } from '../../types/game';
import type { JourneyDecision } from '../../types/longLife';
import { RELICS } from '../../data/relicsAndTechniques';
import { HERB_MAP, towerHerbs } from '../../data/herbs';
import { JOURNEY_MAP } from '../../data/clones';
import { type ArenaPactId, type MasterId } from '../../data/arena';
import { specialTowerFloor } from '../../data/roguelike';
import { openInkFloor, towerRegion } from '../towerFusion';
import { validTarget } from '../towerInkState';
import { availableTargets, suppressionYield } from '../towerSuppression';
import { resolveJourney, rivalBid } from '../cloneEngine';
import { previewArenaEncounter } from './encounter23';
import { excludedTowerRelics, fieldSamples25, targetTowerGathering, towerGatheringSites, towerRelicFloor } from './tower';

/** Native frontiers draw six times for a group and once for a king. At most one
 * green can be redirected; group rolls may miss all six. Evaluating these extremes
 * also handles the fifth king, where every possible roll becomes the same vine. */
function frontierRange(s:GameState, floor:number, id:string):readonly [number,number] {
  const forage=towerHerbs(floor,s.ascensionCount>0), king=towerRegion(floor).boss, n=king?1:6;
  const value=(rolled:Record<string,number>)=>targetTowerGathering(floor,rolled,s.herbs)[id]??0;
  const highs=forage.map(h=>value({[h.id]:n}));
  const lows=king&&forage.length?highs:[value({})];
  return [Math.min(...lows),Math.max(...highs,...lows)];
}

/** A voluntary targeted return substitutes for three quarters of one patrol. It never pays its stone/dao. */
export function readHunt26(state:GameState, floor:number) {
  if (!validTarget(floor,state.bestTowerWave) || !openInkFloor(state,floor)) return null;
  const route=suppressionYield(floor), {material,count,stone,dao,seconds}=route;
  if (HERB_MAP[material].upperRealm && !state.ascensionCount) return null;
  const active=state.towerInk.suppression===floor;
  const earned=active?state.towerInk.suppressionSeconds:state.towerInk.suppressionCarry[floor]??0;
  const required=seconds*3/4, before=state.herbs[material]??0;
  const reason=!Number.isFinite(earned)||earned<0||earned>=seconds?'invalid-progress':
    !active?'inactive':earned<required?'not-ready':
    !Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(before+count)?'inventory-limit':
    !Number.isSafeInteger(state.towerInk.bouts+1)?'encounter-limit':null;
  return {floor,enemy:towerRegion(floor).enemy,material,count,active,earned,required,
    automatic:{seconds,count,stone,dao},forgone:{stone,dao},ready:reason===null,reason};
}

/** Inspect the current candidate, not a copy of a Store. It is valid only until state changes.
 * Future floors and exhausted first clears remain identifiable, never advertised as current income.
 * Forage maxima are support bounds, not frequencies and not promises about this life's stream. */
export function readMaterialRoutes25(s:GameState,id:string) {
  if(!Object.hasOwn(HERB_MAP,id))return null;
  const herb=HERB_MAP[id], next=s.bestTowerWave+1;
  const directed=Object.entries(towerGatheringSites).find(([key])=>key===id)?.[1]??[];
  const samples=Object.entries(fieldSamples25).filter(([,k])=>k===id).map(([n])=>Number(n));
  const markers=new Set<number>([...directed,...samples]);
  if(herb.dropWave!==undefined){markers.add(herb.dropWave);if(next>=herb.dropWave)markers.add(next);}
  const frontier=Array.from(markers).sort((a,b)=>a-b).map(floor=>{
    const r=towerRegion(floor),open=openInkFloor(s,floor),unpaid=floor>s.bestTowerWave;
    const [min,max]=frontierRange(s,floor,id), storable=Number.isSafeInteger((s.herbs[id]??0)+max);
    return {floor,enemy:r.enemy,domain:r.domainId,boss:r.boss,special:specialTowerFloor(floor),
      open,unpaid,storable,ifFrontier:{min,max},ifWonNow:open&&unpaid&&storable?{min,max}:{min:0,max:0},
      basis:fieldSamples25[floor]===id?'field-sample' as const:(directed as readonly number[]).includes(floor)?
        'green-substitution' as const:'natural-forage' as const};
  });
  const patrol=availableTargets(s).filter(floor=>{
    const route=suppressionYield(floor);
    return route.material===id&&(!herb.upperRealm||s.ascensionCount>0)&&
      Number.isSafeInteger((s.herbs[id]??0)+route.count)&&Number.isSafeInteger(Math.floor(s.spiritStones)+route.stone);
  }).map(floor=>{
    const {count,seconds,stone,dao}=suppressionYield(floor),active=s.towerInk.suppression===floor;
    return {floor,active,count,seconds,remaining:seconds-(active?s.towerInk.suppressionSeconds:s.towerInk.suppressionCarry[floor]??0),
      stone,dao,action:'setSuppression' as const,optionalHunt:readHunt26(s,floor)};
  });
  const imprint=Math.min(s.bestTowerWave,s.imprintedSweepWave),sweep=imprint>0&&Number.isSafeInteger((s.herbs[id]??0)+1)&&towerHerbs(imprint,s.ascensionCount>0).some(h=>h.id===id)?
    {imprint,eachNthRun:6,nextOpportunity:6-s.sweepSerial%6,guaranteedTarget:false as const}:null;
  // Ask the actual resolver about the live letter and signed bid/choice. No generated notice,
  // hypothetical money, invented decision, risk roll, free acquisition or player progress.
  const notices=[...s.clones.notices,...(s.clones.urgentNotice?[s.clones.urgentNotice]:[])];
  const letters=notices.flatMap(({serial,eventId})=>{
    const e=JOURNEY_MAP[eventId];if(!e)return [];
    const actions:JourneyDecision[]=e.kind==='auction'?[{bid:rivalBid(e,serial)+e.increment},{pressure:true}]:
      e.choices.filter(c=>(c.reward.herbs?.[id]??0)>0).map(c=>({choice:c.id}));
    if(e.kind==='auction'&&!(e.reward.herbs?.[id]??0))return [];
    return actions.flatMap(decision=>{
      const p=resolveJourney(s,serial,decision)?.nextState;
      const delta=(p?.herbs?.[id]??s.herbs[id]??0)-(s.herbs[id]??0);
      return !p||!Number.isSafeInteger(delta)||!Number.isSafeInteger(p.herbs?.[id])||delta<=0?[]:[{eventId,serial,decision,count:delta,
        stoneDelta:(p.spiritStones??s.spiritStones)-s.spiritStones,action:'settleJourney' as const}];
    });
  });
  return {id,owned:s.herbs[id]??0,frontier,patrol,sweep,letters,
    crop:{alreadyGrowing:s.caveGrid.flat().some(c=>c.farm?.herbId===id),growthWork:herb.growthSec}};
}

/** The enemy roster itself has pursuer, shield, shooter, king. An armored enemy has
 * no distinct persistent kill reward. Special floors layer on top of a single fight. */
export function inspectEncounter25(s:GameState,source:{kind:'tower';floor:number}|{kind:'arena';id:MasterId;pacts?:readonly ArenaPactId[]}) {
  if(source.kind==='arena')return {kind:'arena' as const,opponent:source.id,offer:previewArenaEncounter(s,source.id,source.pacts),
    authority:'startArenaEncounter' as const};
  const f=source.floor;
  if(!Number.isSafeInteger(f)||f<1)return null;
  const r=towerRegion(f),open=openInkFloor(s,f),held=excludedTowerRelics(s);
  const firstFrontier=open&&f===s.bestTowerWave+1, sampleSource=fieldSamples25[f]??null;
  return {kind:'tower' as const,floor:f,open,firstFrontier,enemy:r.enemy,domain:r.domainId,
    source:r.boss?'king' as const:'group' as const,special:specialTowerFloor(f),individualRoleGrant:false as const,
    // The 23 hall is an advance on an existing guarantee. Do not reveal its hidden lot.
    datedSpecies:RELICS.filter(x=>towerRelicFloor(x.id)===f&&(!x.upperRealm||s.ascensionCount>0)&&!held.has(x.id)).map(x=>x.id),
    surprisePossible:firstFrontier&&f===23&&!s.clearedSpecialFloors.includes(23),sampleSource,
    herbSample:firstFrontier&&sampleSource&&Number.isSafeInteger((s.herbs[sampleSource]??0)+6)?sampleSource:null,
    kingFirstManual:r.boss&&open&&!s.towerManualFirstClears.includes(f),replayFrontierYield:0 as const,
    authority:'settleInk' as const};
}
