// Constructed lane inputs, not evidence of reaching a realm naturally.
import { createInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine';
import { createStarterCaveGrid } from '../../../../src/engine/caveGrid';
import { cultivationGoal } from '../../../../src/engine/attentionEngine';
import { nextAction } from '../../../../src/engine/nextAction';
import { REALMS } from '../../../../src/data/realms';
import { seededRandom } from '../../../../src/utils/random';
import type { GameState } from '../../../../src/types/game';

export const fixtureTime = 1_798_471_800_000;
function init(realmIndex: number, extra: Partial<GameState> = {}): GameState {
  const initial = createInitialState(fixtureTime, seededRandom(19));
  const unlockedSystems = [...REALMS[realmIndex].unlocksSystems];
  return { ...initial, realmIndex, unlockedSystems, sceneIntrosSeen: unlockedSystems,
    soundEnabled: false, logs: [], lastSavedAt: fixtureTime, ...extra };
}
const firstChapter = { meditate:'claimed', first_meridian:'claimed', tower_two:'claimed',
  small_cycle:'claimed', foundation:'claimed' } as const;
export function browserInputs() {
  const half = init(1, {realmSubStage:2, qi:11_199, spirit:160, spiritStones:300,
    bestTowerWave:5, towerRewardWave:5, towerPeakWave:5,
    unlockedMeridians:['dantian','qi_1','qi_2','sword_1','spirit_1','small_cycle'] });
  const chapter = init(2, {mainQuest:firstChapter, bestTowerWave:5, towerPeakWave:5,
    imprintedSweepWave:5, spiritStones:400, timeDew:119});
  const sword = init(3, {realmSubStage:2, bestTowerWave:30, qi:2e7, spirit:1000, spiritStones:4000,
    caveGrid:createStarterCaveGrid(5,fixtureTime)});
  const probes = {chapter, sword, half, imprint:init(2,{bestTowerWave:5,imprintedSweepWave:5}),
    ordinary:init(0), sect:init(6,{spiritStones:20000})};
  return Object.fromEntries(Object.entries(probes).map(([key, s]) => [key,serializeSave(s, fixtureTime)]));
}
export function engineAt(raw: unknown, when: number, id: 'golden_core'|'imprint_ten'|'foundation'|'found_sect') {
  const state = parseSave(JSON.stringify(raw),when);
  if (!state) throw new Error('browser snapshot is not V21');
  return {
    actualGate: {ready:cultivationGoal(state).ready,minor:cultivationGoal(state).minor},
    decision:nextAction(state,{source:'chapter',target:{kind:'goal',id}}).primary,
  };
}
