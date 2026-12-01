import { immortalTalentRank } from '../data/ascension';
import { MERIDIAN_NODES } from '../data/meridians';
import type { GameState, MeridianNodeConfig } from '../types/game';
import { settleCultivation } from './progressionEngine';

function availableMeridian(unlocked: string[], node: MeridianNodeConfig): boolean {
  return !unlocked.includes(node.id) && node.parents.every((parent) => unlocked.includes(parent));
}

export function canUnlockMeridian(
  state: Pick<GameState, 'qi' | 'unlockedMeridians'>,
  node: MeridianNodeConfig,
): boolean {
  return state.qi >= node.qiCost && availableMeridian(state.unlockedMeridians, node);
}

export function affordableMeridians(state: Pick<GameState, 'qi' | 'unlockedMeridians'>) {
  return MERIDIAN_NODES.filter((node) => canUnlockMeridian(state, node));
}

export function settleMeridianCultivation(
  state: GameState,
  qiRate: number,
  seconds: number,
  recalculateRate: (state: GameState) => number,
) {
  const opened: MeridianNodeConfig[] = [];
  let current = state;
  let remaining = seconds;
  let rate = qiRate;

  if ((state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0) &&
    state.unlockedMeridians.length < MERIDIAN_NODES.length) {
    for (;;) {
      const candidates = MERIDIAN_NODES.filter((node) => availableMeridian(current.unlockedMeridians, node));
      const next = candidates.find((node) => node.qiCost <= current.qi) ??
        candidates.reduce<MeridianNodeConfig | undefined>((cheapest, node) =>
          !cheapest || node.qiCost < cheapest.qiCost ? node : cheapest, undefined);
      if (!next) break;
      const wait = current.qi >= next.qiCost ? 0 : (next.qiCost - current.qi) / rate;
      if (wait > remaining) break;
      remaining -= wait;
      const accrued = settleCultivation(current, rate, wait);
      current = {
        ...current,
        ...accrued,
        qi: wait > 0 ? 0 : accrued.qi - next.qiCost,
        unlockedMeridians: [...current.unlockedMeridians, next.id],
      };
      opened.push(next);
      rate = recalculateRate(current);
    }
  }
  return { ...settleCultivation(current, rate, remaining), unlockedMeridians: current.unlockedMeridians, opened };
}
