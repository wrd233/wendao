import { TECHNIQUE_MASTERY_RANKS } from '../../../data/gearDepth';
import type { GameState, WeaponForgeTier } from '../../../types/game';

// Synchronous facts used both by real gains and the optional gear detail sheet.
export function natalForgeTier(state: Pick<GameState, 'weaponForgeTier'>, relicId: string): WeaponForgeTier {
  return (state.weaponForgeTier?.[relicId] ?? 0) as WeaponForgeTier;
}

export function techniqueMasteryRank(exp = 0) {
  let rank = 1;
  for (const step of TECHNIQUE_MASTERY_RANKS) if (exp >= step.exp) rank = step.rank;
  return rank;
}

export function techniqueMasteryInfo(state: Pick<GameState, 'techniqueMasteryExp' | 'techniqueManuals'>, techId: string) {
  const exp = state.techniqueMasteryExp?.[techId] ?? 0;
  const rank = techniqueMasteryRank(exp);
  const current = TECHNIQUE_MASTERY_RANKS[rank - 1];
  const next = TECHNIQUE_MASTERY_RANKS[rank] ?? null;
  const hasManual = state.techniqueManuals?.includes(techId) ?? false;
  return {
    exp,
    rank,
    name: current.name,
    scale: current.scale,
    nextExp: next?.exp ?? current.exp,
    isMax: !next,
    hasManual,
    progress: next ? Math.min(1, (exp - current.exp) / Math.max(1, next.exp - current.exp)) : 1,
  };
}
