import { Object_assign } from '../data/natalCraft/builtinRules';
import { K_companion23, K_completed, K_equippedBySlot, K_equippedRelics, K_execution, K_filter, K_flatMap, K_freeze, K_includes, K_items, K_legendaryEffect, K_length, K_maxEquippedRelics, K_natalWeaponId, K_objects, K_ownedRelics, K_realmIndex, K_relicLifetime, K_retaliation, K_shield, K_slots, K_species, K_spirit, K_trials, K_weaponForgeTier, V_ascensionTrial, V_execution, V_kill_shield, V_retaliation, V_stone_rain, V_sword_echo, V_thunder_echo, V_toxin_focus, V_tribulation } from '../data/natalCraft/compactKeys';
import {seats28} from './natalCraft/lifetime/trail28';
import {projectLifetime,readLifetime,resolveOriginal,wearable23} from './natalCraft/lifetime/core';
import { gearFourPiecesUnlocked, gearRefiningUnlocked, natalSlotUnlocked } from './progressionUnlocks';
import { EQUIPMENT_SLOTS, GEAR_SETS, type EquippedBySlot, type EquipmentSlot, type GearSetId,
  type LegendaryEffect } from '../data/gearSets';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { hasKarmaClear } from '../data/karmaRealms';
import type { GameState } from '../types/game';
import { activePracticeTrial } from './trialEngine';
import { activeRelicInscription, phantomStage, type PhantomState } from './phantomEngine';
import { isSectRelicGifted } from './sectLegacyEngine';

const SLOT_REALMS: Record<EquipmentSlot, number> = { weapon: 0, artifact: 0, armor: 4, ornament: 5, natal: 6 };

type SlotProgress = Pick<GameState, 'realmIndex' | 'daoTiers' | 'awakenedSingularities'> &
  Partial<Pick<GameState, 'legacyV20Privileges'>>;
type GearState = SlotProgress & Pick<GameState, 'trials' | 'ownedRelics' | 'equippedBySlot' | 'natalWeaponId'> &
  Partial<Pick<GameState, 'sectTeaching'|'relicLifetime'|'tribulation'|'refiningTrial'|'ascensionTrial'>>;

export const gearSlots = (state: SlotProgress, completedTrials: readonly string[] = []) => EQUIPMENT_SLOTS
  [K_filter]((slot) => slot === 'natal' ? natalSlotUnlocked(state) : state[K_realmIndex] >= SLOT_REALMS[slot] || (slot === 'armor' && state[K_realmIndex] >= 2 && completedTrials[K_includes]('lone_sword')));

type ActiveRelicState = SlotProgress & Pick<GameState, 'equippedRelics' | 'equippedBySlot'>;

export function isMainWeapon(state: Pick<GameState, 'relicLifetime'>, originalId: string) {
  return state.relicLifetime?.slots.weapon === originalId;
}

export function effectiveRelics(state: ActiveRelicState & Pick<GameState, 'relicLifetime'>) {
  const natal = state[K_equippedBySlot].natal;
  if (!natal) return state.equippedRelics;
  // Species effects apply once. Distinct trained originals are priced by originalMaturity.
  const shared = state.equippedBySlot[RELIC_MAP[natal]?.slot] === natal;
  const ids = !shared && !natalSlotUnlocked(state)
    ? state.equippedRelics.filter(id => id !== natal) : state.equippedRelics;
  return shared ? [...new Set(ids)] : ids;
}

export const natalRelicBonus = (state: ActiveRelicState & Pick<GameState, 'clearedKarmaRealms'>, id: string) =>
  natalSlotUnlocked(state) && state[K_equippedBySlot].natal === id && hasKarmaClear(state, 'sword_abyss');

const emptyEquipment = (): EquippedBySlot => ({ weapon: null, armor: null, artifact: null, ornament: null, natal: null });

export function equipmentPatch(equippedBySlot: EquippedBySlot) {
  const equippedRelics = EQUIPMENT_SLOTS[K_flatMap]((slot) => equippedBySlot[slot] ? [equippedBySlot[slot]] : []);
  return { [K_equippedBySlot]: equippedBySlot, [K_equippedRelics]: equippedRelics };
}

export function startingEquipment(state: SlotProgress & Pick<GameState, 'trials'>, relics: readonly string[]) {
  const bySlot = emptyEquipment();
  const slots = gearSlots(state, state[K_trials][K_completed]);
  const limit = activePracticeTrial(state)?.rules[K_maxEquippedRelics] ?? slots[K_length];
  let count = 0;
  for (const id of new Set(relics)) {
    if (count === limit) break;
    const native = RELIC_MAP[id].slot;
    const slot = slots[K_includes](native) && !bySlot[native] ? native : 'natal';
    if (!slots[K_includes](slot) || bySlot[slot] || (slot === 'natal' && state[K_realmIndex] < 6)) continue;
    bySlot[slot] = id;
    count++;
  }
  return equipmentPatch(bySlot);
}

export function equipRelicSlot(state: GearState, slot: EquipmentSlot, id: string | null) {

  const slots = gearSlots(state, state[K_trials][K_completed]);
  if (id && (!slots[K_includes](slot) || !state[K_ownedRelics][K_includes](id) || isSectRelicGifted(state, id) ||
    (slot !== 'natal' ? RELIC_MAP[id].slot !== slot : state[K_realmIndex] < 6 && id !== state[K_natalWeaponId]))) return null;
  const current = { ...state[K_equippedBySlot] };
  for (const position of EQUIPMENT_SLOTS) if (id && current[position] === id) current[position] = null;
  current[slot] = id;
  const patch: ReturnType<typeof equipmentPatch> & Partial<Pick<GameState,'relicLifetime'|'tribulation'|'ascensionTrial'>> = equipmentPatch(current);
  const limit = activePracticeTrial(state)?.rules[K_maxEquippedRelics];
  if(id && limit !== undefined && effectiveRelics({ ...state, ...patch })[K_length] > limit)return null;
  // A V21 seat has TWO projections: the old species and the original that
  // really occupies it. Publish both in one patch, before a retry can start.
  // A species-only caller can never choose between held twins. Named actions
  // use their own exact-ID transaction instead. Do not repair this on load.
  const prior=state[K_relicLifetime];
  if(prior){
    const b=id&&!prior[K_items].some(o=>o[K_species]===id)&&'relicStars' in state
      ?readLifetime(state as GameState):prior;
    const o=id?resolveOriginal(b,id):null;
    if(id&&(!o||!wearable23(o)||slot==='natal'&&state[K_realmIndex]<6&&b.contract!==o.id))return null;
    const seats={...b[K_slots]};
    for(const pos of EQUIPMENT_SLOTS)if(!current[pos])delete seats[pos];
    if(o)seats[slot]=o.id;
    if(b!==prior||EQUIPMENT_SLOTS.some(pos=>seats[pos]!==b[K_slots][pos])){
      const previous=state[K_equippedBySlot][slot];
      // When displacing a twin, the old species-keyed oath, warmth and nine-guard
      // may represent a different original after removal. Snapshot before moving.
      if(previous&&b[K_items][K_filter](x=>x[K_species]===previous)[K_length]>1&&'relicStars' in state){
        const full=state as GameState;
        Object_assign(patch,projectLifetime(full,{...readLifetime(full),[K_slots]:seats}),equipmentPatch(current));
      }else patch[K_relicLifetime]={...b,rev:b.rev+1,[K_slots]:seats};
      if('reincarnationCount' in state && 'ascensionCount' in state)patch[K_relicLifetime]=seats28(patch[K_relicLifetime]!,b[K_slots],seats,state as GameState);
    }
  }
  // Pre-original saves remain species-only until the first witnessed event.
  // A legacy slot may change mid-trial. Remove the lost witness immediately; changing back cannot recreate it.
  const gone=state[K_equippedBySlot][slot];
  if(gone&&gone!==id){
    const x=state[K_relicLifetime]?.[K_slots][slot]??'old:'+gone;
    for(const key of [V_tribulation,V_ascensionTrial] as const){
      const tr=state[key],w=tr?.[K_companion23];
      if(w?.[K_objects][K_includes](x))Object_assign(patch,{[key]:{...tr,[K_companion23]:{...w,[K_objects]:w[K_objects][K_filter](i=>i!==x)}}});
    }
  }
  return patch;
}

type WornRelics = PhantomState & ActiveRelicState;
type SetState = WornRelics & Pick<GameState, 'relicInscriptions' | 'trials'>;

export function activeGearSets(state: SetState) {
  const equipped = [...new Set(effectiveRelics(state))][K_filter]((id) => phantomStage(state, id) >= 3);
  const threshold = equipped.some((id) => activeRelicInscription(state, id)?.id === 'set_wildcard') ? 3 : 4;
  const virtual = state[K_realmIndex] < 5 && state[K_trials][K_completed][K_includes]('lone_sword') && gearFourPiecesUnlocked(state);
  const ordinary = gearRefiningUnlocked(state);
  if (!ordinary && !virtual) return [];
  return GEAR_SETS.map((set) => {
    const pieces = equipped[K_filter]((id) => RELIC_MAP[id]?.gearSet === set.id);
    const count = pieces[K_length];
    const virtualFour = virtual && pieces[K_filter]((id) => phantomStage(state, id) === 4)[K_length] >= 3;
    return { ...set, count, two: count >= 2 && (ordinary || virtualFour),
      four: virtualFour || ordinary && gearFourPiecesUnlocked(state) && count >= threshold };
  })[K_filter](({ count, four }) => count > 0 && (ordinary || four));
}

export function hasSetBonus(state: SetState, id: GearSetId, pieces: 2 | 4) {
  const set = activeGearSets(state).find((set) => set.id === id);
  return !!(pieces === 2 ? set?.two : set?.four);
}

export function legendaryEffects(state: WornRelics): ReadonlySet<LegendaryEffect> {
  return new Set(effectiveRelics(state)[K_flatMap]((id) => {
    const effect = RELIC_MAP[id]?.[K_legendaryEffect];
    return effect && phantomStage(state, id) >= 3 ? [effect] : [];
  }));
}

export function gearCombat(state: GameState, sets = activeGearSets(state)) {
  const has = (id: GearSetId, count: 2 | 4) => sets.some((set) => set.id === id && (count === 2 ? set.two : set.four));
  const effects = legendaryEffects(state);
  const fire = has('danhuo', 2) ? state.spiritFire : null;
  const natalAncient = state[K_natalWeaponId] && state[K_equippedRelics][K_includes](state[K_natalWeaponId]) &&
    (state[K_weaponForgeTier]?.[state[K_natalWeaponId]] ?? 0) >= 2 && phantomStage(state, state[K_natalWeaponId]) >= 3
    ? RELIC_MAP[state[K_natalWeaponId]]?.[K_legendaryEffect] ?? null : null;
  const boost = (effect: LegendaryEffect) => natalAncient === effect ? 1.55 : 1;
  return {
    echoCrit: has('qingming', 2),
    swordDragon: has('qingming', 4),
    armorToxin: has('jiuyou', 2),
    poisonNest: has('jiuyou', 4),
    starChain: has('zhoutian', 4) || effects.has('chain'),
    dashThunder: has('jiuxiao', 2),
    thunderTribulation: has('jiuxiao', 4),
    [K_shield]: has('mingwang', 2) ? .25 : effects.has('pulse') ? .12 * boost('pulse') : 0,
    shieldBurst: has('mingwang', 4),
    fireLotus: has('danhuo', 4),
    burn: (effects.has('ember') ? .25 * boost('ember') : 0) + (fire && fire !== 'moon' && fire !== 'nether' ? .35 : 0),
    toxin: (effects.has('toxin') ? .15 * boost('toxin') : 0) + (fire === 'nether' ? .35 : 0),
    spiritOnHit: fire === 'moon',
    stoneRain: has('tianji', 4) || effects.has(V_stone_rain),
    spiritHunter: has('shennian', 2) ? .35 * state[K_spirit] / (state[K_spirit] + 1200) : 0,
    puppet: has('shennian', 4) || effects.has('puppet'),
    rageRate: 1 + .25 * Number(has('taixu', 2)) + .12 * Number(effects.has('rage')) * boost('rage'),
    starPower: has('taixu', 2) ? 1.35 : 1,
    [K_freeze]: has('taixu', 4) || effects.has('frost'),
    executeUltimate: has('taixu', 4) ? .18 : 0,
    [K_execution]: effects.has(V_execution) ? .10 * boost(V_execution) : 0,
    [K_retaliation]: effects.has(V_retaliation) ? .45 * boost(V_retaliation) : 0,
    redDash: effects.has('red_dash'),
    killShield: effects.has(V_kill_shield),
    toxinFocus: effects.has(V_toxin_focus),
    siphon: effects.has('siphon') ? .035 * boost('siphon') : 0,
    thunderEcho: effects.has(V_thunder_echo),
    openingEcho: effects.has(V_sword_echo) ? .45 * boost(V_sword_echo) : 0,
  };
}
