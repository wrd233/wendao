import { REALMS } from '../../data/realms';
import { isStock, ore, stocks } from '../../data/natalCraft/lifetimeGrowth/templates';
import type { GameState } from '../../types/game';
import { smithPrice24 } from '../natalCraft/growth/training';
import { STUDY_PRICE26 } from '../natalCraft/research/study26';
import { ARENA_HZ, ARENA_LIMIT } from '../towerInk';
import { inkMedicine, towerRegion, type InkResult, type InkSetup } from '../towerFusion';
import { towerRelicFloor } from '../battleRewards/tower';

const challenges = {
  relic_silk_sword:'measured-reach', relic_iron_cleaver:'interrupt-or-burst',
  relic_venom_gourd:'unmedicated', relic_earth_seal:'stand-or-counter',
  relic_jiuxiao_armor:'weather-the-storm', relic_water_mirror:'reflect-or-reserve',
} as const;
type Species = keyof typeof challenges;
export type ForgeChoice27 = {method:'field'|'directed'; keep:'all'|'special'; target?:string};
export function huntEncounter27(species:string) {
  if (!Object.hasOwn(challenges,species)) return null;
  const floor = towerRelicFloor(species);
  if (!floor) return null;
  const region = towerRegion(floor);
  return {species,floor,rule:challenges[species as Species],enemy:region.enemy,domain:region.domain,
    creatures:region.creatures,combatTimeBound:{minTicks:1,maxTicks:ARENA_LIMIT,hz:ARENA_HZ},
    loss:'paid-medicine-and-elapsed-time' as const, firstAcquisitionRequiresTechnique:false as const};
}

/** This predicate alone is NOT permission to forge or receive an item: a live accepted
 * Store result and its visit-bound win must also exist. Time is battle ticks, not wall time. */
export function observeEncounter27(species:string, setup:InkSetup, r:InkResult) {
  const encounter=huntEncounter27(species);
  if (!encounter || encounter.floor!==setup.floor || !r.won) return null;
  const ratio=setup.player.hp>0?r.hp/setup.player.hp:0;
  const tape=r.tape??[];
  const braced=!setup.auto && tape.every(({input})=> input.type!=='dash' && input.type!=='point' &&
    !(input.type==='move' && (input.x!==0 || input.y!==0)) && !(input.type==='mode' && input.mode==='auto'));
  const rule=encounter.rule;
  // Strong ordinary builds may meet some conditions naturally. No build, card, pill or perfect dodge is mandatory for a first find.
  const achieved=rule==='measured-reach' ? r.dodges>0 || ratio>=.90 :
    rule==='interrupt-or-burst' ? (r.breaks??0)>0 || r.interrupts>0 || r.ticks<=8*ARENA_HZ :
    rule==='unmedicated' ? setup.pills.length===0 :
    rule==='stand-or-counter' ? braced || r.counters>0 :
    rule==='weather-the-storm' ? ratio>=.65 && setup.revive===0 :
    r.dodges+r.counters+r.interrupts>0 || r.casts===0;
  return {rule,achieved,floor:setup.floor,enemy:setup.enemy.name,
    observed:{ticks:r.ticks,hp:r.hp,openingHp:setup.player.hp,ratio,bracedByInput:braced,
      dodges:r.dodges,interrupts:r.interrupts,counters:r.counters,breaks:r.breaks??0,
      casts:r.casts,reviveFraction:setup.revive,usedPills:[...setup.pills]}};
}

export function reserveAfter27(s:GameState, stones:number) {
  const required=REALMS[s.realmIndex]?.breakthroughReq?.spiritStones??0, before=s.spiritStones, remaining=before-stones;
  return {required,before,remaining,previousShortfall:Math.max(0,required-before),
    shortfall:Math.max(0,required-remaining),displaced:before>=required && remaining<required};
}
const safeIntegerUnits=(n:number)=>Number.isSafeInteger(n)&&n>=0;
export function forgeCost27(s:GameState, species:string, choice:ForgeChoice27) {
  if (!isStock(species) || !['field','directed'].includes(choice.method) || !['all','special'].includes(choice.keep)) return null;
  const traits:readonly string[]=stocks[species];
  if (choice.method==='directed'?!traits.includes(choice.target??''):choice.target!==undefined) return null;
  const material=ore[species], price=smithPrice24(choice.method), stock=s.herbs[material]??0;
  const wallet=s.spiritStones, reason=species!=='relic_wooden_sword'&&!s.historicalRelics.includes(species)&&!s.ownedRelics.includes(species)?'unknown-pattern':
    choice.method==='directed' && s.realmIndex<2?'realm':
    s.pendingRelicRoll?.relicId===species?'unsettled-reforge':
    (s.relicLifetime?.items.length??0)>=384 || (s.relicLifetime?.seq??0)>=1_000_000_000?'no-safe-slot':
    (s.relicLifetime?.smith?.n??0)>=1_000_000_000?'smith-limit':
    !Number.isFinite(wallet)||wallet<0||!safeIntegerUnits(stock)?'invalid-wallet':
    wallet<price.stones || stock<price.units?'materials':
    !Number.isSafeInteger(Math.floor(wallet))||wallet-(wallet-price.stones)!==price.stones?'unrepresentable-payment':null;
  return {species,material,cost:{stones:price.stones,units:price.units,material},stock,
    gap:{stones:Math.max(0,price.stones-wallet),units:Math.max(0,price.units-stock)},
    breakthroughBudget:reserveAfter27(s,price.stones),reason,targets:[...traits]};
}
/** Only on detail expansion: forecast the *prepared* opening, not a debit or a hidden drop. */
export function huntBudgets27(s:GameState,species:string) {
  const f=towerRelicFloor(species), known=Object.hasOwn(challenges,species);
  const possible=f && known ? inkMedicine(s,f).spent : [];
  return {onLaunchPills:possible,firstFindFee:0,study:{...STUDY_PRICE26,
    gap:{stones:Math.max(0,STUDY_PRICE26.stones-s.spiritStones),
      essence:Math.max(0,STUDY_PRICE26.essence-s.relicEssence)},reserve:reserveAfter27(s,STUDY_PRICE26.stones)},
    field:forgeCost27(s,species,{method:'field',keep:'all'})};
}
