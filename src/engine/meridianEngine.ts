import { immortalTalentRank } from '../data/ascension';
import { MERIDIAN_NODES } from '../data/meridians';
import { getRealmByIndex } from '../data/realms';
import type { GameState, MeridianNodeConfig } from '../types/game';
import { settleCultivation } from './progressionEngine';

export function canUnlockMeridian(
  state: Pick<GameState, 'qi' | 'unlockedMeridians'>,
  node: MeridianNodeConfig,
): boolean {
  return !state.unlockedMeridians.includes(node.id) && state.qi >= node.qiCost &&
    node.parents.every((parent) => state.unlockedMeridians.includes(parent));
}

export function affordableMeridians(state: Pick<GameState, 'qi' | 'unlockedMeridians'>) {
  return MERIDIAN_NODES.filter((node) => canUnlockMeridian(state, node));
}

export function settleMeridianCultivation(
  state: GameState,
  qiRate: number,
  seconds: number,
  recalculateRate: (state: GameState) => number,
  condensedSec = 0,
) {
  const opened: MeridianNodeConfig[] = [];
  let current = state;
  let remaining = seconds;
  let rate = qiRate;

  if ((state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0) &&
    state.unlockedMeridians.length < MERIDIAN_NODES.length) {
    const cap = getRealmByIndex(state.realmIndex).qiCap;
    for (;;) {
      const candidates = MERIDIAN_NODES.filter((node) => canUnlockMeridian({ qi: cap, unlockedMeridians: current.unlockedMeridians }, node));
      const next = candidates.find((node) => node.qiCost <= current.qi) ??
        candidates.reduce<MeridianNodeConfig | undefined>((cheapest, node) =>
          !cheapest || node.qiCost < cheapest.qiCost ? node : cheapest, undefined);
      if (!next) break;
      const wait = current.qi >= next.qiCost ? 0 : (next.qiCost - current.qi) / rate;
      if (wait > remaining) break;
      remaining -= wait;
      current = {
        ...current,
        qi: Math.max(0, current.qi - next.qiCost),
        unlockedMeridians: [...current.unlockedMeridians, next.id],
      };
      opened.push(next);
      rate = recalculateRate(current);
    }
  }
  return { ...settleCultivation(current, rate, remaining, condensedSec), unlockedMeridians: current.unlockedMeridians, opened };
}
