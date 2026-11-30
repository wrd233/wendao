import { DESTINIES } from '../data/destinies';
import type { GameState } from '../types/game';

/**
 * 兵解转生结算历世道果公式
 */
export function calculatePrestigeDaoFruits(state: GameState): number {
  const realmScore = Math.pow(Math.max(1, state.realmIndex), 2) * 3;
  const towerScore = Math.pow(Math.max(0, state.bestTowerWave), 1.35) * 0.6;
  const codexScore = state.discoveredCodex.length * 1.5;
  const coreMult =
    state.goldenCoreGrade > 0 ? 1 + (10 - state.goldenCoreGrade) * 0.1 : 1;
  return Math.max(5, Math.floor((realmScore + towerScore + codexScore) * coreMult));
}

export function rollDestinyChoices(count = 3): string[] {
  const pool = [...DESTINIES];
  const picked: string[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0].id);
  }
  return picked;
}
