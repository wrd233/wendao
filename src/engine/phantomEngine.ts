import type { GameState } from '../types/game';
import type { StatModifier } from '../types/modifiers';

export type PhantomStage = 1 | 2 | 3 | 4;
export type PhantomState = Pick<GameState, 'realmIndex' | 'phantomRelicIds' | 'relicStars' | 'relicRefineLevels'>;

export const PHANTOM_STAGES = {
  1: { name: '残影', baseScale: .15 },
  2: { name: '凝形', baseScale: .40 },
  3: { name: '灵醒', baseScale: .75 },
  4: { name: '真身', baseScale: 1 },
} as const;

export function phantomStage(state: PhantomState, relicId: string): PhantomStage {
  if (!state.phantomRelicIds.includes(relicId)) return 4;
  const realmStage = state.realmIndex < 2 ? 1 : state.realmIndex < 4 ? 2 : state.realmIndex < 5 ? 3 : 4;
  const refine = state.relicStars[relicId] === 5 ? state.relicRefineLevels[relicId] ?? 0 : 0;
  return Math.min(4, realmStage + Number(refine >= 3) + Number(refine >= 6) + Number(refine >= 10)) as PhantomStage;
}

export const refineMultiplier = (level = 0) => 1 + .08 * level;

export function activeRelicInscription(state: PhantomState & Pick<GameState, 'relicInscriptions'>, relicId: string) {
  return phantomStage(state, relicId) === 4 ? state.relicInscriptions[relicId] : undefined;
}

export function legacyUnsealScale(realmIndex: number) {
  return realmIndex < 2 ? .15 : realmIndex < 4 ? .35 : realmIndex < 5 ? .65 : realmIndex < 6 ? .90 : 1;
}

export const scaleBonus = (multiplier: number, scale: number) => 1 + (multiplier - 1) * scale;

export function scaleModifier(modifier: StatModifier, scale: number): StatModifier {
  return scale === 1 ? modifier : { ...modifier,
    value: modifier.bucket === 'more' ? scaleBonus(modifier.value, scale) : modifier.value * scale,
  };
}
