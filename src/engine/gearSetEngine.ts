import { EQUIPMENT_SLOTS, GEAR_SETS, type EquippedBySlot, type EquipmentSlot, type GearSetId,
  type LegendaryEffect } from '../data/gearSets';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { activePracticeTrial } from './trialEngine';

const SLOT_REALMS: Record<EquipmentSlot, number> = { weapon: 0, artifact: 0, armor: 4, ornament: 5, natal: 6 };

type GearState = Pick<GameState, 'realmIndex' | 'trials' | 'ownedRelics' | 'equippedRelics' | 'equippedBySlot'>;

export const gearSlots = (realm: number, completedTrials: readonly string[] = []) => EQUIPMENT_SLOTS
  .filter((slot) => realm >= SLOT_REALMS[slot] || (slot === 'armor' && realm >= 2 && completedTrials.includes('lone_sword')));

export const emptyEquipment = (): EquippedBySlot => ({ weapon: null, armor: null, artifact: null, ornament: null, natal: null });

export function equipmentPatch(equippedBySlot: EquippedBySlot) {
  const equippedRelics = EQUIPMENT_SLOTS.flatMap((slot) => equippedBySlot[slot] ? [equippedBySlot[slot]] : []);
  return { equippedBySlot, equippedRelics };
}

export function normalizeEquipment(state: { realmIndex: number; trials: GameState['trials'] },
  owned: readonly string[], legacy: readonly string[], saved?: Partial<EquippedBySlot>) {
  const bySlot = emptyEquipment();
  const slots = gearSlots(state.realmIndex, state.trials.completed);
  const limit = activePracticeTrial(state)?.rules.maxEquippedRelics ?? slots.length;
  const candidates = saved ? EQUIPMENT_SLOTS.map((slot) => [saved[slot], slot] as const) : legacy.map((id) => [id, null] as const);
  let count = 0;
  for (const [id, preferred] of candidates) {
    if (count >= limit || !id || !Object.hasOwn(RELIC_MAP, id) || !owned.includes(id) || Object.values(bySlot).includes(id)) continue;
    const native = RELIC_MAP[id].slot;
    const target = preferred ?? (slots.includes(native) && !bySlot[native] ? native : 'natal');
    if (!slots.includes(target) || (target !== 'natal' && target !== native) || bySlot[target]) continue;
    bySlot[target] = id;
    count++;
  }
  return equipmentPatch(bySlot);
}

export function equipRelicSlot(state: GearState, slot: EquipmentSlot, id: string | null) {
  if (!gearSlots(state.realmIndex, state.trials.completed).includes(slot) || (id && (!Object.hasOwn(RELIC_MAP, id) ||
      !state.ownedRelics.includes(id) || (slot !== 'natal' && RELIC_MAP[id].slot !== slot)))) return null;
  const current = normalizeEquipment(state, state.ownedRelics, state.equippedRelics, state.equippedBySlot).equippedBySlot;
  for (const position of EQUIPMENT_SLOTS) if (id && current[position] === id) current[position] = null;
  current[slot] = id;
  const patch = equipmentPatch(current);
  const limit = activePracticeTrial(state)?.rules.maxEquippedRelics;
  return limit !== undefined && patch.equippedRelics.length > limit ? null : patch;
}

export function activeGearSets(state: Pick<GameState, 'equippedRelics' | 'relicInscriptions'>) {
  const equipped = [...new Set(state.equippedRelics)];
  const threshold = equipped.some((id) => state.relicInscriptions[id]?.id === 'set_wildcard') ? 3 : 4;
  return GEAR_SETS.map((set) => {
    const count = equipped.filter((id) => RELIC_MAP[id]?.gearSet === set.id).length;
    return { ...set, count, two: count >= 2, four: count >= threshold };
  }).filter(({ count }) => count > 0);
}

export function hasSetBonus(state: Pick<GameState, 'equippedRelics' | 'relicInscriptions'>, id: GearSetId, pieces: 2 | 4) {
  const set = activeGearSets(state).find((set) => set.id === id);
  return !!(pieces === 2 ? set?.two : set?.four);
}

export function legendaryEffects(state: Pick<GameState, 'equippedRelics'>): ReadonlySet<LegendaryEffect> {
  return new Set(state.equippedRelics.flatMap((id) => RELIC_MAP[id]?.legendaryEffect ? [RELIC_MAP[id].legendaryEffect] : []));
}

export function gearCombat(state: GameState, sets = activeGearSets(state)) {
  const has = (id: GearSetId, count: 2 | 4) => sets.some((set) => set.id === id && (count === 2 ? set.two : set.four));
  const effects = legendaryEffects(state);
  const fire = has('danhuo', 2) ? state.spiritFire : null;
  return {
    echoCrit: has('qingming', 2),
    swordDragon: has('qingming', 4),
    armorToxin: has('jiuyou', 2),
    poisonNest: has('jiuyou', 4),
    starChain: has('zhoutian', 4) || effects.has('chain'),
    dashThunder: has('jiuxiao', 2),
    thunderTribulation: has('jiuxiao', 4),
    shield: has('mingwang', 2) ? .25 : effects.has('pulse') ? .12 : 0,
    shieldBurst: has('mingwang', 4),
    fireLotus: has('danhuo', 4),
    burn: (effects.has('ember') ? .25 : 0) + (fire && fire !== 'moon' && fire !== 'nether' ? .35 : 0),
    toxin: (effects.has('toxin') ? .15 : 0) + (fire === 'nether' ? .35 : 0),
    spiritOnHit: fire === 'moon',
    stoneRain: has('tianji', 4) || effects.has('stone_rain'),
    spiritHunter: has('shennian', 2) ? .35 * state.spirit / (state.spirit + 1200) : 0,
    puppet: has('shennian', 4) || effects.has('puppet'),
    rageRate: 1 + .25 * Number(has('taixu', 2)) + .12 * Number(effects.has('rage')),
    starPower: has('taixu', 2) ? 1.35 : 1,
    freeze: has('taixu', 4) || effects.has('frost'),
    executeUltimate: has('taixu', 4) ? .18 : 0,
    execution: effects.has('execution') ? .10 : 0,
    retaliation: effects.has('retaliation') ? .45 : 0,
    redDash: effects.has('red_dash'),
    killShield: effects.has('kill_shield'),
    toxinFocus: effects.has('toxin_focus'),
    siphon: effects.has('siphon') ? .035 : 0,
    thunderEcho: effects.has('thunder_echo'),
    openingEcho: effects.has('sword_echo') ? .45 : 0,
  };
}
