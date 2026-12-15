import { singularityActive } from '../data/singularities';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { hasSetBonus } from './gearSetEngine';
import { NO_MEDICINE, type BattleMedicine } from '../data/alchemyDepth';
import { PILL_MAP } from '../data/pills';
import { hasKarmaClear } from '../data/karmaRealms';
import type { GameState } from '../types/game';
import { activePracticeTrial, pillMultiplier } from './trialEngine';

export function equipBattlePill(state: GameState, slot: 0 | 1, pillId: string | null) {
  if (pillId !== null && (!alchemyFireUnlocked(state) || !PILL_MAP[pillId]?.battleOnly || !state.pills[pillId])) return null;
  const battlePillSlots: GameState['battlePillSlots'] = [...state.battlePillSlots];
  battlePillSlots[slot] = pillId;
  return battlePillSlots;
}

export function prepareBattleMedicine(state: GameState, random = Math.random) {
  const effects: BattleMedicine = { ...NO_MEDICINE };
  const spent: string[] = [];
  const used: string[] = [];
  const pills = { ...state.pills };
  if (!alchemyFireUnlocked(state) || activePracticeTrial(state)?.rules.forbidPills) return { effects, pills, spent, used };
  const aura = singularityActive(state, 'alchemy_sage');
  effects.aura = aura;
  const venomMastery = hasKarmaClear(state, 'venom_chasm');
  const potency = pillMultiplier(state) * (venomMastery ? 1.35 : 1);
  const preserve = hasSetBonus(state, 'danhuo', 4);
  for (const id of state.battlePillSlots) {
    if (!id || (!aura && !pills[id]) || !PILL_MAP[id]?.battleOnly) continue;
    used.push(id);
    const pill = PILL_MAP[id];
    const scale = potency * (pill.potency ?? 1);
    switch (pill.basePillId ?? id) {
      case 'battle_fury': effects.fury = Math.max(effects.fury, .65 * scale); break;
      case 'battle_life': effects.revive = Math.max(effects.revive, Math.min(1, .45 * scale)); break;
      case 'battle_wind': effects.wind = Math.max(effects.wind, Math.min(.7, .35 * scale)); break;
      case 'battle_pierce': effects.pierce = Math.max(effects.pierce, Math.min(1, .55 * scale)); break;
      case 'battle_focus':
        effects.focus = true;
        if (venomMastery) effects.focusReserve = Math.max(effects.focusReserve ?? 0, 35 * scale);
        break;
    }
    if (!aura && (!preserve || random() >= .35)) {
      pills[id]--;
      spent.push(id);
    }
  }
  return { effects, pills, spent, used };
}
