import { Math_min } from '../data/natalCraft/builtinRules';
import { K_bucket, K_includes, K_phantomRelicIds, K_realmIndex, K_relicInscriptions, K_relicRefineLevels, K_relicStars, K_value } from '../data/natalCraft/compactKeys';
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

export function phantomStage(state: PhantomState & Partial<Pick<GameState,'relicLifetime'|'equippedBySlot'>>, relicId: string, originalId?:string): PhantomStage {
  // The inventory aggregate answers whether a species has any body. It cannot
  // answer how real the other copy currently worn (or explicitly named) is.
  const b=state.relicLifetime, by=state.equippedBySlot;
  const uid=originalId??(b&&by&&Object.entries(b.slots).find(([seat])=>by[seat as keyof typeof by]===relicId)?.[1]);
  const item=uid?b?.items.find(o=>o.id===uid&&o.species===relicId&&o.owner==='self'&&o.holder==='self'):undefined;
  if (item?item.phase!=='projection':!state[K_phantomRelicIds][K_includes](relicId)) return 4;
  const realmStage = state[K_realmIndex] < 2 ? 1 : state[K_realmIndex] < 4 ? 2 : state[K_realmIndex] < 5 ? 3 : 4;
  const refine = (item?.stars??state[K_relicStars][relicId]) === 5 ? item?.refine??state[K_relicRefineLevels][relicId]??0 : 0;
  return Math_min(4, realmStage + Number(refine >= 3) + Number(refine >= 6) + Number(refine >= 10)) as PhantomStage;
}

export const refineMultiplier = (level = 0) => 1 + .08 * level;

export function activeRelicInscription(state: PhantomState & Pick<GameState, 'relicInscriptions'>, relicId: string) {
  return phantomStage(state, relicId) === 4 ? state[K_relicInscriptions][relicId] : undefined;
}

export function legacyUnsealScale(realmIndex: number) {
  return realmIndex < 2 ? .15 : realmIndex < 4 ? .35 : realmIndex < 5 ? .65 : realmIndex < 6 ? .90 : 1;
}

export const scaleBonus = (multiplier: number, scale: number) => 1 + (multiplier - 1) * scale;

export function scaleModifier(modifier: StatModifier, scale: number): StatModifier {
  return scale === 1 ? modifier : { ...modifier,
    [K_value]: modifier[K_bucket] === 'more' ? scaleBonus(modifier[K_value], scale) : modifier[K_value] * scale,
  };
}
