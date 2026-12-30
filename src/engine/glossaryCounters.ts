import { getRealmByIndex } from '../data/realms';
import type { GameState } from '../types/game';

export function totalLongevityChests(chests: GameState['longevityChests']): number {
  return Object.values(chests).reduce<number>((sum, count) => sum + (count ?? 0), 0);
}

export function overflowQiAmount(state: Pick<GameState, 'qi' | 'realmIndex'>): number {
  return Math.max(0, state.qi - getRealmByIndex(state.realmIndex).qiCap);
}
