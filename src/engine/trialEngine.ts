import { alchemyTrialUnlocked } from './progressionUnlocks';
import { activeSealRelease } from './daoLadderEngine';
import { gearSlots } from './gearSetEngine';
import { goldenPill } from './talentEngine';
import { PRACTICE_TRIAL_MAP, PRACTICE_TRIALS } from '../data/trials';
import type { GameState } from '../types/game';

type TrialHistory = Pick<GameState, 'trials'>;

export function activePracticeTrial(state: TrialHistory) {
  return state.trials.activeId ? PRACTICE_TRIAL_MAP[state.trials.activeId] : undefined;
}

function permanentBonus(state: TrialHistory, key: keyof (typeof PRACTICE_TRIALS)[number]['reward']) {
  return PRACTICE_TRIALS.reduce((sum, trial) => state.trials.completed.includes(trial.id) ? sum + (trial.reward[key] ?? 0) : sum, 0);
}

export const relicSlots = (state: TrialHistory & Pick<GameState, 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) =>
  Math.min(gearSlots(state, state.trials.completed).length, activePracticeTrial(state)?.rules.maxEquippedRelics ?? Infinity);
export const techniqueSlots = (state: TrialHistory) => 3 + permanentBonus(state, 'techniqueSlots');
export const inheritanceSlots = (state: TrialHistory) => 1 + permanentBonus(state, 'inheritanceSlots');
export const pillMultiplier = (state: TrialHistory & Pick<GameState, 'unlockedTalents' | 'activeSingularities' | 'lifeDoctrine' | 'legacyV20Privileges' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) =>
  (alchemyTrialUnlocked(state) ? 1.25 : 1) * (1 + permanentBonus(state, 'pillEffect')) * (goldenPill(state) ? 2.5 : 1) *
  (1 + 2.5 * activeSealRelease(state, 'alchemy_sage'));
export const cycleBonus = (state: TrialHistory) => permanentBonus(state, 'cycleBonus');

export function practiceTrialProgress(state: GameState, trial = activePracticeTrial(state)) {
  if (!trial) return null;
  const target = 'realm' in trial.target ? trial.target.realm : trial.target.tower;
  const progress = 'realm' in trial.target ? state.realmIndex : state.bestTowerWave;
  return { target, progress: Math.min(target, progress) };
}

export function completePracticeTrial(state: GameState) {
  const trial = activePracticeTrial(state);
  if (!trial || state.trials.completed.includes(trial.id) || state.equippedRelics.length > relicSlots(state)) return null;
  const progress = practiceTrialProgress(state, trial);
  if (!progress || progress.progress < progress.target) return null;
  return {
    trial,
    nextState: {
      trials: { ...state.trials, completed: [...state.trials.completed, trial.id] },
      discoveredCodex: [...new Set([...state.discoveredCodex, trial.codexId])],
    },
  };
}
