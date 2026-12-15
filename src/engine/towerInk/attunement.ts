import { MAX_ITEM_REFINE, MAX_ITEM_STARS } from '../../data/gacha';
import { activeTechniqueCombos, type TECHNIQUE_COMBOS } from '../../data/gearDepth';
import type { GearSetId, LegendaryEffect, RelicSlot } from '../../data/gearSets';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { activeGearSets, gearSlots } from '../gearSetEngine';
import { activeRelicInscription, phantomStage } from '../phantomEngine';
import { RELIC_MAX_EXP, relicSpiritLevel } from '../progressionEngine';
import { gearCombosUnlocked } from '../progressionUnlocks';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { activePracticeTrial, techniqueSlots } from '../trialEngine';

// The arena only needs these six bounded integers. No inventory, localized text
// or mutable GameState crosses the duel boundary. Read once per entry, never per hit.
export const MECHANISMS = ['split', 'storm', 'venom', 'bell', 'orbit', 'reflux'] as const;
export type MechanismKey = typeof MECHANISMS[number];
export type MechanismRanks = Readonly<Record<MechanismKey, 0 | 1 | 2>>;
type ComboId = typeof TECHNIQUE_COMBOS[number]['id'];
type Source = 'relic' | 'etch' | 'set2' | 'set4' | 'combo';

const legend: Record<LegendaryEffect, MechanismKey> = {
  execution: 'split', frost: 'bell', retaliation: 'bell', ember: 'storm', toxin: 'venom',
  puppet: 'split', chain: 'orbit', red_dash: 'bell', kill_shield: 'reflux', toxin_focus: 'venom',
  siphon: 'reflux', thunder_echo: 'storm', stone_rain: 'split', pulse: 'bell',
  sword_echo: 'split', rage: 'orbit',
};

export const etchKeys: Readonly<Partial<Record<string, MechanismKey>>> = {
  storm_etch: 'storm', piercing_etch: 'bell', reflux_etch: 'reflux', venom_etch: 'venom',
  moon_etch: 'split', sun_etch: 'orbit', blood_etch: 'reflux', cannon_etch: 'orbit', blade_etch: 'split',
};

// Columns are *added* at two and four pieces. A fourth piece can open a
// different family even when the first is already at its cap.
export const setKeys: Readonly<Record<GearSetId, readonly [MechanismKey, MechanismKey]>> = {
  qingming: ['split', 'orbit'], jiuyou: ['venom', 'reflux'], zhoutian: ['orbit', 'storm'],
  jiuxiao: ['storm', 'split'], mingwang: ['bell', 'reflux'], danhuo: ['storm', 'venom'],
  tianji: ['reflux', 'bell'], shennian: ['split', 'orbit'], taixu: ['orbit', 'bell'],
};

export const comboKeys: Readonly<Record<ComboId, readonly [MechanismKey, MechanismKey]>> = {
  sky_swords: ['split', 'storm'], venom_field: ['venom', 'reflux'], earth_stars: ['orbit', 'bell'],
  thunder_fire: ['storm', 'venom'], cloud_dragon: ['split', 'reflux'], still_mind: ['reflux', 'orbit'],
  guard_moon: ['bell', 'reflux'], viper_venom: ['venom', 'bell'], storm_pivot: ['storm', 'orbit'],
  immortal_sword: ['split', 'orbit'],
};

export function relicKey(id: string): MechanismKey | undefined {
  if (!Object.hasOwn(RELIC_MAP, id)) return;
  const relic = RELIC_MAP[id];
  if (id === 'relic_iron_cleaver' || id === 'relic_moon_bell') return 'bell';
  if (relic.legendaryEffect) return legend[relic.legendaryEffect];
  if (relic.gearSet) return setKeys[relic.gearSet][0];
  switch (relic.archetype) {
    case 'sword': return 'split';
    case 'thunder': return 'storm';
    case 'poison': return 'venom';
    case 'formation': return 'orbit';
    default: return 'reflux';
  }
}

/** Ignore a stale entry in either of the two equipment lists. In particular
 * a history entry, a gifted treasure or an unopened natal slot is not a weapon. */
function worn(state: GameState) {
  const ids: string[] = [];
  const limit = activePracticeTrial(state)?.rules.maxEquippedRelics ?? Infinity;
  for (const slot of gearSlots(state, state.trials.completed)) {
    const id = state.equippedBySlot[slot];
    if (!id || !Object.hasOwn(RELIC_MAP, id) || ids.includes(id) || !state.equippedRelics.includes(id) ||
        !state.ownedRelics.includes(id) || state.starterReplicaIds.includes(id) || isSectRelicGifted(state, id)) continue;
    if (slot === 'natal' ? state.realmIndex < 6 && id !== state.natalWeaponId : RELIC_MAP[id].slot !== slot) continue;
    if (ids.length < limit) ids.push(id);
  }
  return ids;
}

/** A slot borrows the best training, not the item that earned it. Infer this
 * from this life's unequipped real treasures. No mutation, no saved copies,
 * no donated/phantom lender, no using the same donor twice via the natal slot.
 * This object is for combat calculations ONLY, never for save/forge/dissolve. */
export function towerTrainingState(state: GameState): GameState {
  if (state.ownedRelics.length <= 1) return state;
  const recipients = new Map<RelicSlot, string>();
  for (const id of worn(state)) {
    const slot = RELIC_MAP[id].slot;
    if (!state.phantomRelicIds.includes(id) && !recipients.has(slot)) recipients.set(slot, id);
  }
  let result = state;
  const occupied = Object.values(state.equippedBySlot);
  for (const donor of state.ownedRelics) {
    if (!Object.hasOwn(RELIC_MAP, donor) || occupied.includes(donor) || state.equippedRelics.includes(donor) ||
        state.phantomRelicIds.includes(donor) || state.starterReplicaIds.includes(donor) || isSectRelicGifted(state, donor)) continue;
    const id = recipients.get(RELIC_MAP[donor].slot);
    if (!id) continue;
    const stars = state.relicStars[donor] ?? 1;
    const edge = stars === MAX_ITEM_STARS ? state.relicRefineLevels[donor] ?? 0 : 0;
    const spirit = state.relicSpiritExp[donor] ?? 0;
    const raiseStar = Number.isInteger(stars) && stars <= MAX_ITEM_STARS && stars > (result.relicStars[id] ?? 1);
    const raiseEdge = Number.isInteger(edge) && edge <= MAX_ITEM_REFINE && edge > (result.relicRefineLevels[id] ?? 0);
    const raiseSpirit = spirit <= RELIC_MAX_EXP && spirit > (result.relicSpiritExp[id] ?? 0);
    if (!raiseStar && !raiseEdge && !raiseSpirit) continue;
    if (result === state) result = { ...state, relicStars: { ...state.relicStars },
      relicRefineLevels: { ...state.relicRefineLevels }, relicSpiritExp: { ...state.relicSpiritExp } };
    if (raiseStar) result.relicStars[id] = stars;
    if (raiseEdge) result.relicRefineLevels[id] = edge;
    if (raiseSpirit) result.relicSpiritExp[id] = spirit;
  }
  return result;
}

export function relicRank(state: GameState, id: string): 0 | 1 | 2 {
  const stage = phantomStage(state, id);
  if (stage < 3 || state.starterReplicaIds.includes(id)) return 0;
  const stars = state.relicStars[id] ?? 1;
  const spirit = stage === 4 ? relicSpiritLevel(state.relicSpiritExp[id] ?? 0) : 0;
  if (id === 'relic_wooden_sword' && stars < 3 && spirit < 3) return 0;
  return stage === 4 && (stars === MAX_ITEM_STARS || spirit >= 6) ? 2 : 1;
}

/** A single traversal also supplies the ribbon's traceable sources. Merely
 * owning a book does not cast a combination; use the same gates as the stats. */
export function resolveGearMechanisms(state: GameState,
  onSource?: (key: MechanismKey, source: Source, id: string) => void): MechanismRanks {
  const ranks: Record<MechanismKey, 0 | 1 | 2> = { split: 0, storm: 0, venom: 0, bell: 0, orbit: 0, reflux: 0 };
  const add = (key: MechanismKey, source: Source, id: string, value: 1 | 2 = 1) => {
    ranks[key] = value === 2 || ranks[key] ? 2 : 1;
    onSource?.(key, source, id);
  };
  const equippedRelics = worn(state);
  const trained = towerTrainingState(state);
  for (const id of equippedRelics) {
    const key = relicKey(id);
    const rank = relicRank(trained, id);
    if (key && rank) add(key, 'relic', id, rank);
    const inscription = activeRelicInscription(state, id);
    if (inscription && Object.hasOwn(etchKeys, inscription.id)) {
      const etch = etchKeys[inscription.id];
      if (etch) add(etch, 'etch', id);
    }
  }
  if (equippedRelics.length >= 2) {
    for (const set of activeGearSets({ ...state, equippedRelics })) {
      if (set.two) add(setKeys[set.id][0], 'set2', set.id);
      if (set.four) add(setKeys[set.id][1], 'set4', set.id);
    }
  }
  if (gearCombosUnlocked(state)) {
    const arts = [...new Set(state.equippedTechniques)].filter(id => state.unlockedTechniques.includes(id))
      .slice(0, techniqueSlots(state));
    for (const combo of activeTechniqueCombos(arts)) {
      for (const key of comboKeys[combo.id]) add(key, 'combo', combo.id);
    }
  }
  return ranks;
}
