import { isSceneIntroId } from '../data/lore';
import type { GameState, SceneIntroId } from '../types/game';

export function firstSceneIntro(state: Pick<GameState, 'activeTab' | 'sceneIntrosSeen'>): SceneIntroId | null {
  const { activeTab } = state;
  return isSceneIntroId(activeTab) && !state.sceneIntrosSeen.includes(activeTab) ? activeTab : null;
}
