import { isSceneIntroId } from '../data/lore';
import type { GameState, SceneIntroId } from '../types/game';

export function firstSceneIntro(state: Pick<GameState, 'activeTab' | 'sceneIntrosSeen'>): SceneIntroId | null {
  const { activeTab } = state;
  return isSceneIntroId(activeTab) && !state.sceneIntrosSeen.includes(activeTab) ? activeTab : null;
}

export function normalizeSceneIntros(value: unknown): SceneIntroId[] {
  return Array.isArray(value) ? [...new Set(value.filter(isSceneIntroId))] : [];
}

/** Old backups had no visit flags. Retire an opening only where the save records relevant activity. */
export function legacySceneIntros(state: GameState): SceneIntroId[] {
  const seen = new Set<SceneIntroId>();
  if (isSceneIntroId(state.activeTab)) seen.add(state.activeTab);
  if (state.realmIndex > 0 || state.unlockedMeridians.length > 1 || state.mainQuest.meditate) seen.add('meridian');
  if (state.bestTowerWave > 0 || state.abyssBestWave > 0) seen.add('combat');
  if (state.caveGrid.some((row) => row.some((cell) => cell.buildingId !== null)) || state.pocketCores.length) seen.add('cave');
  if (state.unlockedTechniques.length > 1 || state.equippedRelics.some((id) => id !== 'relic_wooden_sword')) seen.add('gear');
  if (state.alchemy.batch || state.alchemy.legacyWarmup || state.learnedRecipes.length || Object.values(state.pills).some(Boolean)) seen.add('alchemy');
  if (state.clones.trips || state.clones.slots.some((slot) => slot.job !== 'idle' || slot.cycles > 0)) seen.add('clones');
  if (state.sect.name) seen.add('sect');
  if (state.refiningTrial || Object.keys(state.relicInscriptions).length) seen.add('refining');
  if (state.reincarnationCount || state.ascensionCount || state.ascensionTrial || state.epochInheritance) seen.add('prestige');
  if (state.learnedLaws.length) seen.add('laws');
  return [...seen];
}
