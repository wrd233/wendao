import { Math_min } from '../data/natalCraft/builtinRules';
import { K_bestTowerWave, K_codexId, K_completed, K_discoveredCodex, K_equippedRelics, K_includes, K_length, K_maxEquippedRelics, K_nextState, K_realmIndex, K_target, K_trials } from '../data/natalCraft/compactKeys';
import { alchemyTrialUnlocked } from './progressionUnlocks';
import { activeSealRelease } from './daoLadderEngine';
import { gearSlots } from './gearSetEngine';
import { goldenPill } from './talentEngine';
import { PRACTICE_TRIAL_MAP, PRACTICE_TRIALS } from '../data/trials';
import type { GameState } from '../types/game';

type TrialHistory = Pick<GameState, 'trials'>;

export function activePracticeTrial(state: TrialHistory) {
  return state[K_trials].activeId ? PRACTICE_TRIAL_MAP[state[K_trials].activeId] : undefined;
}

function permanentBonus(state: TrialHistory, key: keyof (typeof PRACTICE_TRIALS)[number]['reward']) {
  return PRACTICE_TRIALS.reduce((sum, trial) => state[K_trials][K_completed][K_includes](trial.id) ? sum + (trial.reward[key] ?? 0) : sum, 0);
}

export const relicSlots = (state: TrialHistory & Pick<GameState, 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) =>
  Math_min(gearSlots(state, state[K_trials][K_completed])[K_length], activePracticeTrial(state)?.rules[K_maxEquippedRelics] ?? Infinity);
export const techniqueSlots = (state: TrialHistory) => 3 + permanentBonus(state, 'techniqueSlots');
export const inheritanceSlots = (state: TrialHistory) => 1 + permanentBonus(state, 'inheritanceSlots');
export const pillMultiplier = (state: TrialHistory & Pick<GameState, 'unlockedTalents' | 'activeSingularities' | 'lifeDoctrine' | 'legacyV20Privileges' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) =>
  (alchemyTrialUnlocked(state) ? 1.25 : 1) * (1 + permanentBonus(state, 'pillEffect')) * (goldenPill(state) ? 2.5 : 1) *
  (1 + 2.5 * activeSealRelease(state, 'alchemy_sage'));
export const cycleBonus = (state: TrialHistory) => permanentBonus(state, 'cycleBonus');

export function practiceTrialProgress(state: GameState, trial = activePracticeTrial(state)) {
  if (!trial) return null;
  const target = 'realm' in trial[K_target] ? trial[K_target].realm : trial[K_target].tower;
  const progress = 'realm' in trial[K_target] ? state[K_realmIndex] : state[K_bestTowerWave];
  return { [K_target]: target, progress: Math_min(target, progress) };
}

export function completePracticeTrial(state: GameState) {
  const trial = activePracticeTrial(state);
  if (!trial || state[K_trials][K_completed][K_includes](trial.id) || state[K_equippedRelics][K_length] > relicSlots(state)) return null;
  const progress = practiceTrialProgress(state, trial);
  if (!progress || progress.progress < progress[K_target]) return null;
  return {
    trial,
    [K_nextState]: {
      [K_trials]: { ...state[K_trials], [K_completed]: [...state[K_trials][K_completed], trial.id] },
      [K_discoveredCodex]: [...new Set([...state[K_discoveredCodex], trial[K_codexId]])],
    },
  };
}
