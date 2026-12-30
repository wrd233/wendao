import { Number_isInteger, Object_hasOwn, Object_values } from '../../data/natalCraft/builtinRules';
import { K_archetype, K_completed, K_equippedBySlot, K_equippedRelics, K_equippedTechniques, K_execution, K_filter, K_includes, K_kill_shield, K_legendaryEffect, K_length, K_maxEquippedRelics, K_natalWeaponId, K_orbit, K_ownedRelics, K_phantomRelicIds, K_realmIndex, K_reflux, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_retaliation, K_slice, K_split, K_starterReplicaIds, K_stone_rain, K_sword_echo, K_thunder_echo, K_toxin_focus, K_trials, K_unlockedTechniques, K_venom, V_formation, V_orbit, V_poison, V_reflux, V_relic, V_relic_iron_cleaver, V_relic_wooden_sword, V_split, V_sword, V_thunder, V_venom } from '../../data/natalCraft/compactKeys';
import { MAX_ITEM_REFINE, MAX_ITEM_STARS } from '../../data/gacha';
import { activeTechniqueCombos, type TECHNIQUE_COMBOS } from '../../data/gearDepth';
import type { GearSetId, LegendaryEffect, RelicSlot } from '../../data/gearSets';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { borrowedStars, type TrainedState } from '../natalCraft/growth/battle';
import { activeGearSets, gearSlots } from '../gearSetEngine';
import { activeRelicInscription, phantomStage } from '../phantomEngine';
import { RELIC_MAX_EXP, relicSpiritLevel } from '../progressionEngine';
import { gearCombosUnlocked } from '../progressionUnlocks';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { activePracticeTrial, techniqueSlots } from '../trialEngine';

// The arena only needs these six bounded integers. No inventory, localized text
// or mutable GameState crosses the duel boundary. Read once per entry, never per hit.
export const MECHANISMS = [V_split, 'storm', V_venom, 'bell', V_orbit, V_reflux] as const;
export type MechanismKey = typeof MECHANISMS[number];
export type MechanismRanks = Readonly<Record<MechanismKey, 0 | 1 | 2>>;
type ComboId = typeof TECHNIQUE_COMBOS[number]['id'];
type Source = 'relic' | 'etch' | 'set2' | 'set4' | 'combo';

const legend: Record<LegendaryEffect, MechanismKey> = {
  [K_execution]: V_split, frost: 'bell', [K_retaliation]: 'bell', ember: 'storm', toxin: V_venom,
  puppet: V_split, chain: V_orbit, red_dash: 'bell', [K_kill_shield]: V_reflux, [K_toxin_focus]: V_venom,
  siphon: V_reflux, [K_thunder_echo]: 'storm', [K_stone_rain]: V_split, pulse: 'bell',
  [K_sword_echo]: V_split, rage: V_orbit,
};

export const etchKeys: Readonly<Partial<Record<string, MechanismKey>>> = {
  storm_etch: 'storm', piercing_etch: 'bell', reflux_etch: V_reflux, venom_etch: V_venom,
  moon_etch: V_split, sun_etch: V_orbit, blood_etch: V_reflux, cannon_etch: V_orbit, blade_etch: V_split,
};

// Columns are *added* at two and four pieces. A fourth piece can open a
// different family even when the first is already at its cap.
export const setKeys: Readonly<Record<GearSetId, readonly [MechanismKey, MechanismKey]>> = {
  qingming: [V_split, V_orbit], jiuyou: [V_venom, V_reflux], zhoutian: [V_orbit, 'storm'],
  jiuxiao: ['storm', V_split], mingwang: ['bell', V_reflux], danhuo: ['storm', V_venom],
  tianji: [V_reflux, 'bell'], shennian: [V_split, V_orbit], taixu: [V_orbit, 'bell'],
};

export const comboKeys: Readonly<Record<ComboId, readonly [MechanismKey, MechanismKey]>> = {
  sky_swords: [V_split, 'storm'], venom_field: [V_venom, V_reflux], earth_stars: [V_orbit, 'bell'],
  thunder_fire: ['storm', V_venom], cloud_dragon: [V_split, V_reflux], still_mind: [V_reflux, V_orbit],
  guard_moon: ['bell', V_reflux], viper_venom: [V_venom, 'bell'], storm_pivot: ['storm', V_orbit],
  immortal_sword: [V_split, V_orbit],
};

export function relicKey(id: string): MechanismKey | undefined {
  if (!Object_hasOwn(RELIC_MAP, id)) return;
  const relic = RELIC_MAP[id];
  if (id === V_relic_iron_cleaver || id === 'relic_moon_bell') return 'bell';
  if (relic[K_legendaryEffect]) return legend[relic[K_legendaryEffect]];
  if (relic.gearSet) return setKeys[relic.gearSet][0];
  switch (relic[K_archetype]) {
    case V_sword: return V_split;
    case V_thunder: return 'storm';
    case V_poison: return V_venom;
    case V_formation: return V_orbit;
    default: return V_reflux;
  }
}

/** Ignore a stale entry in either of the two equipment lists. In particular
 * a history entry, a gifted treasure or an unopened natal slot is not a weapon. */
function worn(state: GameState) {
  const ids: string[] = [];
  const limit = activePracticeTrial(state)?.rules[K_maxEquippedRelics] ?? Infinity;
  for (const slot of gearSlots(state, state[K_trials][K_completed])) {
    const id = state[K_equippedBySlot][slot];
    if (!id || !Object_hasOwn(RELIC_MAP, id) || ids[K_includes](id) || !state[K_equippedRelics][K_includes](id) ||
        !state[K_ownedRelics][K_includes](id) || state[K_starterReplicaIds][K_includes](id) || isSectRelicGifted(state, id)) continue;
    if (slot === 'natal' ? state[K_realmIndex] < 6 && id !== state[K_natalWeaponId] : RELIC_MAP[id].slot !== slot) continue;
    if (ids[K_length] < limit) ids.push(id);
  }
  return ids;
}

/** A slot borrows the best training, not the item that earned it. Infer this
 * from this life's unequipped real treasures. No mutation, no saved copies,
 * no donated/phantom lender, no using the same donor twice via the natal slot.
 * This object is for combat calculations ONLY, never for save/forge/dissolve. */
export function towerTrainingState(state: GameState, onLoan?: (recipient:string, donor:string,
    stars:number, refinement:number, spiritExp:number, originalId?:string) => void): GameState {
  const book = state.relicLifetime;
  if (state[K_ownedRelics][K_length] <= 1 && (!book || book.items.length <= 1)) return state;
  const recipients = new Map<RelicSlot, string>();
  for (const id of worn(state)) {
    const slot = RELIC_MAP[id].slot;
    if (!state[K_phantomRelicIds][K_includes](id) && !recipients.has(slot)) recipients.set(slot, id);
  }
  let result: TrainedState = state;
  const raise = (id: string, donor:string, stars: number, edge: number, spirit: number, originalId?:string) => {
    onLoan?.(id,donor,stars,edge,spirit,originalId);
    const raiseStar = Number_isInteger(stars) && stars <= MAX_ITEM_STARS && stars > (result[K_relicStars][id] ?? 1);
    const raiseEdge = Number_isInteger(edge) && edge <= MAX_ITEM_REFINE && edge > (result[K_relicRefineLevels][id] ?? 0);
    const raiseSpirit = spirit <= RELIC_MAX_EXP && spirit > (result[K_relicSpiritExp][id] ?? 0);
    if (!raiseStar && !raiseEdge && !raiseSpirit) return;
    if (result === state) result = { ...state, [K_relicStars]: { ...state[K_relicStars] },
      [K_relicRefineLevels]: { ...state[K_relicRefineLevels] }, [K_relicSpiritExp]: { ...state[K_relicSpiritExp] } };
    if (raiseStar) {
      result[K_relicStars][id] = stars;
      // Loan to exactly one seated original on the combat copy, even with a twin in natal.
      const bag = result.relicLifetime;
      if (bag) {
        const seat = state.equippedBySlot[RELIC_MAP[id].slot] === id ? RELIC_MAP[id].slot : 'natal';
        const recipient = bag.slots[seat];
        if (recipient) result[borrowedStars] = { ...result[borrowedStars], [recipient]: stars };
      }
    }
    if (raiseEdge) result[K_relicRefineLevels][id] = edge;
    if (raiseSpirit) result[K_relicSpiritExp][id] = spirit;
  }
  const occupied = Object_values(state[K_equippedBySlot]);
  for (const donor of state[K_ownedRelics]) {
    if (!Object_hasOwn(RELIC_MAP, donor) || occupied[K_includes](donor) || state[K_equippedRelics][K_includes](donor) ||
        state[K_phantomRelicIds][K_includes](donor) || state[K_starterReplicaIds][K_includes](donor) || isSectRelicGifted(state, donor)) continue;
    const id = recipients.get(RELIC_MAP[donor].slot);
    if (!id) continue;
    const stars = state[K_relicStars][donor] ?? 1;
    raise(id, donor, stars, stars === MAX_ITEM_STARS ? state[K_relicRefineLevels][donor] ?? 0 : 0, state[K_relicSpiritExp][donor] ?? 0);
  }
  // A species entry can represent only the worn sibling. Its other real, self-held bodies
  // may loan the same three existing slot channels as an unlike spare; nothing is transferred.
  if (book && book.items.length > 1) {
    const positions = Object.entries(book.slots) as [keyof typeof book.slots,string][];
    const wornIds = new Set(positions.map(([,id])=>id));
    const heldSpecies = new Set(book.items.filter(x => wornIds.has(x.id) && x.owner === 'self' && x.holder === 'self' &&
      x.phase === 'body' && x.form === x.species &&
      positions.some(([slot,id])=>id===x.id && state.equippedBySlot[slot]===x.species)).map(x => x.species));
    for (const o of book.items) {
      if (wornIds.has(o.id) || o.owner !== 'self' || o.holder !== 'self' || o.phase !== 'body' || o.form !== o.species ||
          !Object.hasOwn(RELIC_MAP,o.species)) continue;
      const id = recipients.get(RELIC_MAP[o.species].slot);
      if (id !== o.species) continue;
      if (heldSpecies.has(id)) raise(id, o.species, o.stars, o.stars === MAX_ITEM_STARS ? o.refine : 0, o.spirit, o.id);
    }
  }
  return result;
}

export function relicRank(state: GameState, id: string): 0 | 1 | 2 {
  const stage = phantomStage(state, id);
  if (stage < 3 || state[K_starterReplicaIds][K_includes](id)) return 0;
  const stars = state[K_relicStars][id] ?? 1;
  const spirit = stage === 4 ? relicSpiritLevel(state[K_relicSpiritExp][id] ?? 0) : 0;
  if (id === V_relic_wooden_sword && stars < 3 && spirit < 3) return 0;
  return stage === 4 && (stars === MAX_ITEM_STARS || spirit >= 6) ? 2 : 1;
}

/** A single traversal also supplies the ribbon's traceable sources. Merely
 * owning a book does not cast a combination; use the same gates as the stats. */
export function resolveGearMechanisms(state: GameState,
  onSource?: (key: MechanismKey, source: Source, id: string) => void): MechanismRanks {
  const ranks: Record<MechanismKey, 0 | 1 | 2> = { [K_split]: 0, storm: 0, [K_venom]: 0, bell: 0, [K_orbit]: 0, [K_reflux]: 0 };
  const add = (key: MechanismKey, source: Source, id: string, value: 1 | 2 = 1) => {
    ranks[key] = value === 2 || ranks[key] ? 2 : 1;
    onSource?.(key, source, id);
  };
  const equippedRelics = worn(state);
  const trained = towerTrainingState(state);
  for (const id of equippedRelics) {
    const key = relicKey(id);
    const rank = relicRank(trained, id);
    if (key && rank) add(key, V_relic, id, rank);
    const inscription = activeRelicInscription(state, id);
    if (inscription && Object_hasOwn(etchKeys, inscription.id)) {
      const etch = etchKeys[inscription.id];
      if (etch) add(etch, 'etch', id);
    }
  }
  if (equippedRelics[K_length] >= 2) {
    for (const set of activeGearSets({ ...state, [K_equippedRelics]: equippedRelics })) {
      if (set.two) add(setKeys[set.id][0], 'set2', set.id);
      if (set.four) add(setKeys[set.id][1], 'set4', set.id);
    }
  }
  if (gearCombosUnlocked(state)) {
    const arts = [...new Set(state[K_equippedTechniques])][K_filter](id => state[K_unlockedTechniques][K_includes](id))
      [K_slice](0, techniqueSlots(state));
    for (const combo of activeTechniqueCombos(arts)) {
      for (const key of comboKeys[combo.id]) add(key, 'combo', combo.id);
    }
  }
  return ranks;
}
