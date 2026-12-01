import { DESTINIES } from '../data/destinies';
import { IMMORTAL_REALM_INDEX } from '../data/realms';
import type { GameState } from '../types/game';

export function canReincarnate(state: GameState): boolean {
  return state.realmIndex >= 5 && state.realmIndex < IMMORTAL_REALM_INDEX && state.pendingDestinyChoices.length === 0 &&
    !state.tribulation && !state.refiningTrial && !state.ascensionTrial && !state.ascensionResult;
}

export function prestigeBreakdown(state: GameState) {
  const realmScore = state.realmIndex ** 2 * 3;
  const towerScore = state.bestTowerWave ** 1.35;
  const codexScore = Math.max(0, new Set(state.discoveredCodex).size - state.lifeStartCodexCount) * 2;
  const veinScore = new Set(state.sect.controlledVeins).size * 42;
  const inscriptionScore = Object.keys(state.relicInscriptions).length * 24;
  const coreMult = state.goldenCoreGrade > 0 ? 1 + (10 - state.goldenCoreGrade) * .1 : 1;
  const eligible = canReincarnate(state);
  return { realmScore, towerScore, codexScore, veinScore, inscriptionScore, coreMult,
    fruits: eligible ? Math.floor((realmScore + towerScore + codexScore + veinScore + inscriptionScore) * coreMult) : 0 };
}

export function calculatePrestigeDaoFruits(state: GameState): number {
  return prestigeBreakdown(state).fruits;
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
