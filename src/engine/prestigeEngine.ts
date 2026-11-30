import { DESTINIES } from '../data/destinies';
import type { GameState } from '../types/game';

export function canReincarnate(state: GameState): boolean {
  return state.realmIndex >= 5 && state.pendingDestinyChoices.length === 0 && !state.tribulation && !state.refiningTrial;
}

export function calculatePrestigeDaoFruits(state: GameState): number {
  if (!canReincarnate(state)) return 0;
  const realmScore = state.realmIndex ** 2 * 3;
  const towerScore = state.bestTowerWave ** 1.35;
  const codexScore = Math.max(0, new Set(state.discoveredCodex).size - state.lifeStartCodexCount) * 2;
  const coreMult = state.goldenCoreGrade > 0 ? 1 + (10 - state.goldenCoreGrade) * .1 : 1;
  return Math.floor((realmScore + towerScore + codexScore) * coreMult);
}

export function rollDestinyChoices(count = 3, random = Math.random): string[] {
  const pool = [...DESTINIES];
  const picked: string[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(random() * pool.length);
    picked.push(pool.splice(idx, 1)[0].id);
  }
  return picked;
}
