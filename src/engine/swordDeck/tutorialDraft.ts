import { DRAFT_RELIC, DRAFT_SLIPS } from '../../data/swordDeck/tutorialDraft';
import { createBattle, stepBattle } from './battle';
import { createTomb, enterTomb, rewardTomb } from './tomb';
import type { TombRun } from './types';

export type TutorialDraftState =
  | { phase: 'cards'; run: TombRun }
  | { phase: 'relic'; run: TombRun; offer: TombRun; index: number }
  | { phase: 'route'; run: TombRun; choice?: TombRun };

type DraftAction =
  | { type: 'pick'; index: number }
  | { type: 'equip' }
  | { type: 'map' }
  | { type: 'route'; lane: number };

/** A borrowed, full-sized 游龙 deck makes skipping meaningful. Never accept a
 * real journey or owner here. The central path opens all three actual lanes. */
export function startTutorialDraft(): TutorialDraftState {
  const run = createTomb({
    seed: 1414, depth: 6, floor: 1, form: 'flying_sword', mode: 'tomb', playerRank: 1, enemyRank: 1,
  });
  return {
    phase: 'cards',
    run: { ...run, phase: 'reward', path: [1], rewards: [...DRAFT_SLIPS], relicChoices: [DRAFT_RELIC] },
  };
}

export function stepTutorialDraft(state: TutorialDraftState, action: DraftAction): TutorialDraftState {
  const { run } = state;
  if (state.phase === 'cards' && action.type === 'pick') {
    const preview = rewardTomb(run, action.index);
    return preview === run ? state : { phase: 'relic', offer: run, index: action.index, run: preview };
  }
  if (state.phase === 'relic') {
    // Picking a slip and taking a relic are one reward. Recompute from the
    // original offer, never by awarding the same card or healing twice.
    if (action.type === 'equip' && !run.relics.includes(DRAFT_RELIC)) {
      return { ...state, run: rewardTomb(state.offer, state.index, 0) };
    }
    if (action.type === 'map' && run.relics.includes(DRAFT_RELIC)) return { phase: 'route', run };
  }
  if (state.phase === 'route' && action.type === 'route') {
    if (state.choice?.path.at(-1) === action.lane) return state;
    const choice = enterTomb(run, action.lane);
    if (choice !== run) return { ...state, choice };
  }
  return state;
}

/** Play the very same slip in two otherwise identical one-card drills.
 * On skip, demonstrate with the ordinary 横舟 from this borrowed deck. */
export function tutorialShield(state: Extract<TutorialDraftState, { phase: 'relic' }>) {
  const { run, index } = state;
  const slip = index === -1 ? run.deck.find(card => card.id === 'guard') : run.deck.at(-1);
  if (!slip) throw new Error('这副演练牌少了一张护身牌。');
  function block(relics: string[], card: typeof run.deck[number]) {
    const b = createBattle({ ...run.options, relics, deck: [card] });
    return stepBattle(b, { type: 'play', uid: card.uid }).block - b.block;
  }
  return { id: slip.id, before: block([], slip), after: block(run.relics, slip) };
}
