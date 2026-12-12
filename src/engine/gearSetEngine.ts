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
  Partial<Pick<GameState, 'sectTeaching'>>;

export const gearSlots = (state: SlotProgress, completedTrials: readonly string[] = []) => EQUIPMENT_SLOTS
  .filter((slot) => slot === 'natal' ? natalSlotUnlocked(state) : state.realmIndex >= SLOT_REALMS[slot] || (slot === 'armor' && state.realmIndex >= 2 && completedTrials.includes('lone_sword')));

type ActiveRelicState = SlotProgress & Pick<GameState, 'equippedRelics' | 'equippedBySlot'>;

export function effectiveRelics(state: ActiveRelicState) {
  const natal = state.equippedBySlot.natal;
  return natal && !natalSlotUnlocked(state) ? state.equippedRelics.filter((id) => id !== natal) : state.equippedRelics;
}

export const natalRelicBonus = (state: ActiveRelicState & Pick<GameState, 'clearedKarmaRealms'>, id: string) =>
  natalSlotUnlocked(state) && state.equippedBySlot.natal === id && hasKarmaClear(state, 'sword_abyss');

const emptyEquipment = (): EquippedBySlot => ({ weapon: null, armor: null, artifact: null, ornament: null, natal: null });

export function equipmentPatch(equippedBySlot: EquippedBySlot) {
  const equippedRelics = EQUIPMENT_SLOTS.flatMap((slot) => equippedBySlot[slot] ? [equippedBySlot[slot]] : []);
  return { equippedBySlot, equippedRelics };
}

export function startingEquipment(state: SlotProgress & Pick<GameState, 'trials'>, relics: readonly string[]) {
  const bySlot = emptyEquipment();
  const slots = gearSlots(state, state.trials.completed);
  const limit = activePracticeTrial(state)?.rules.maxEquippedRelics ?? slots.length;
  let count = 0;
  for (const id of new Set(relics)) {
    if (count === limit) break;
    const native = RELIC_MAP[id].slot;
    const slot = slots.includes(native) && !bySlot[native] ? native : 'natal';
    if (!slots.includes(slot) || bySlot[slot] || (slot === 'natal' && state.realmIndex < 6)) continue;
    bySlot[slot] = id;
    count++;
  }
  return equipmentPatch(bySlot);
}

export function equipRelicSlot(state: GearState, slot: EquipmentSlot, id: string | null) {
  const slots = gearSlots(state, state.trials.completed);
  if (id && (!slots.includes(slot) || !state.ownedRelics.includes(id) || isSectRelicGifted(state, id) ||
    (slot !== 'natal' ? RELIC_MAP[id].slot !== slot : state.realmIndex < 6 && id !== state.natalWeaponId))) return null;
  const current = { ...state.equippedBySlot };
  for (const position of EQUIPMENT_SLOTS) if (id && current[position] === id) current[position] = null;
  current[slot] = id;
  const patch = equipmentPatch(current);
  const limit = activePracticeTrial(state)?.rules.maxEquippedRelics;
  return id && limit !== undefined && effectiveRelics({ ...state, ...patch }).length > limit ? null : patch;
}

type WornRelics = PhantomState & ActiveRelicState;
type SetState = WornRelics & Pick<GameState, 'relicInscriptions' | 'trials'>;

export function activeGearSets(state: SetState) {
  const equipped = [...new Set(effectiveRelics(state))].filter((id) => phantomStage(state, id) >= 3);
  const threshold = equipped.some((id) => activeRelicInscription(state, id)?.id === 'set_wildcard') ? 3 : 4;
  const virtual = state.realmIndex < 5 && state.trials.completed.includes('lone_sword') && gearFourPiecesUnlocked(state);
  const ordinary = gearRefiningUnlocked(state);
  if (!ordinary && !virtual) return [];
  return GEAR_SETS.map((set) => {
    const pieces = equipped.filter((id) => RELIC_MAP[id]?.gearSet === set.id);
    const count = pieces.length;
    const virtualFour = virtual && pieces.filter((id) => phantomStage(state, id) === 4).length >= 3;
    return { ...set, count, two: count >= 2 && (ordinary || virtualFour),
      four: virtualFour || ordinary && gearFourPiecesUnlocked(state) && count >= threshold };
  }).filter(({ count, four }) => count > 0 && (ordinary || four));
}

export function hasSetBonus(state: SetState, id: GearSetId, pieces: 2 | 4) {
  const set = activeGearSets(state).find((set) => set.id === id);
  return !!(pieces === 2 ? set?.two : set?.four);
}

export function legendaryEffects(state: WornRelics): ReadonlySet<LegendaryEffect> {
  return new Set(effectiveRelics(state).flatMap((id) => {
    const effect = RELIC_MAP[id]?.legendaryEffect;
    return effect && phantomStage(state, id) >= 3 ? [effect] : [];
  }));
}

export function gearCombat(state: GameState, sets = activeGearSets(state)) {
  const has = (id: GearSetId, count: 2 | 4) => sets.some((set) => set.id === id && (count === 2 ? set.two : set.four));
  const effects = legendaryEffects(state);
  const fire = has('danhuo', 2) ? state.spiritFire : null;
  const natalAncient = state.natalWeaponId && state.equippedRelics.includes(state.natalWeaponId) &&
    (state.weaponForgeTier?.[state.natalWeaponId] ?? 0) >= 2 && phantomStage(state, state.natalWeaponId) >= 3
    ? RELIC_MAP[state.natalWeaponId]?.legendaryEffect ?? null : null;
  const boost = (effect: LegendaryEffect) => natalAncient === effect ? 1.55 : 1;
  return {
    echoCrit: has('qingming', 2),
    swordDragon: has('qingming', 4),
    armorToxin: has('jiuyou', 2),
    poisonNest: has('jiuyou', 4),
    starChain: has('zhoutian', 4) || effects.has('chain'),
    dashThunder: has('jiuxiao', 2),
    thunderTribulation: has('jiuxiao', 4),
    shield: has('mingwang', 2) ? .25 : effects.has('pulse') ? .12 * boost('pulse') : 0,
    shieldBurst: has('mingwang', 4),
    fireLotus: has('danhuo', 4),
    burn: (effects.has('ember') ? .25 * boost('ember') : 0) + (fire && fire !== 'moon' && fire !== 'nether' ? .35 : 0),
    toxin: (effects.has('toxin') ? .15 * boost('toxin') : 0) + (fire === 'nether' ? .35 : 0),
    spiritOnHit: fire === 'moon',
    stoneRain: has('tianji', 4) || effects.has('stone_rain'),
    spiritHunter: has('shennian', 2) ? .35 * state.spirit / (state.spirit + 1200) : 0,
    puppet: has('shennian', 4) || effects.has('puppet'),
    rageRate: 1 + .25 * Number(has('taixu', 2)) + .12 * Number(effects.has('rage')) * boost('rage'),
    starPower: has('taixu', 2) ? 1.35 : 1,
    freeze: has('taixu', 4) || effects.has('frost'),
    executeUltimate: has('taixu', 4) ? .18 : 0,
    execution: effects.has('execution') ? .10 * boost('execution') : 0,
    retaliation: effects.has('retaliation') ? .45 * boost('retaliation') : 0,
    redDash: effects.has('red_dash'),
    killShield: effects.has('kill_shield'),
    toxinFocus: effects.has('toxin_focus'),
    siphon: effects.has('siphon') ? .035 * boost('siphon') : 0,
    thunderEcho: effects.has('thunder_echo'),
    openingEcho: effects.has('sword_echo') ? .45 * boost('sword_echo') : 0,
  };
}
