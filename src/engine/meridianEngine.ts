import { MERIDIAN_NODES } from '../data/meridians';
import type { GameState, MeridianNodeConfig } from '../types/game';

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
