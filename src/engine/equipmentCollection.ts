import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import type { TreasureKind } from '../types/market';

export const holdsTrueRelic = (state: Pick<GameState, 'ownedRelics' | 'phantomRelicIds'>, id: string) =>
  state.ownedRelics.includes(id) && !state.phantomRelicIds.includes(id);

export function equipmentTraining(state: Pick<GameState, 'starterReplicaIds' | 'relicStars' | 'techniqueStars' |
  'relicRefineLevels' | 'techniqueRefineLevels'>, kind: TreasureKind, id: string) {
  if (state.starterReplicaIds.includes(id)) return { stars: 1, refinement: 0 };
  const itemStars = kind === 'relic' ? state.relicStars : state.techniqueStars;
  const itemRefinement = kind === 'relic' ? state.relicRefineLevels : state.techniqueRefineLevels;
  return { stars: itemStars[id] ?? 1, refinement: itemRefinement[id] ?? 0 };
}

function collect(ids: readonly string[], owned: string[], history: string[], stars: Record<string, number>,
  codex: string[], catalog: Record<string, { codexId: string }>) {
  if (!ids.length) return { owned, history, stars, codex };
  return {
    owned: [...new Set([...owned, ...ids])],
    history: [...new Set([...history, ...ids])],
    stars: { ...stars, ...Object.fromEntries(ids.map((id) => [id, stars[id] ?? 1])) },
    codex: [...new Set([...codex, ...ids.map((id) => catalog[id].codexId)])],
  };
}

export function collectRelics(
  state: Pick<GameState, 'ownedRelics' | 'historicalRelics' | 'relicStars' | 'phantomRelicIds' | 'starterReplicaIds' | 'discoveredCodex'>,
  ids: readonly string[],
) {
  const items = collect(ids, state.ownedRelics, state.historicalRelics, state.relicStars, state.discoveredCodex, RELIC_MAP);
  return {
    ownedRelics: items.owned, historicalRelics: items.history, relicStars: items.stars, discoveredCodex: items.codex,
    phantomRelicIds: ids.length ? state.phantomRelicIds.filter((id) => !ids.includes(id)) : state.phantomRelicIds,
    starterReplicaIds: ids.length ? state.starterReplicaIds.filter((id) => !ids.includes(id)) : state.starterReplicaIds,
  };
}

export function collectTechniques(
  state: Pick<GameState, 'unlockedTechniques' | 'historicalTechniques' | 'techniqueStars' | 'starterReplicaIds' | 'discoveredCodex'>,
  ids: readonly string[],
) {
  const items = collect(ids, state.unlockedTechniques, state.historicalTechniques, state.techniqueStars, state.discoveredCodex, TECHNIQUE_MAP);
  return { unlockedTechniques: items.owned, historicalTechniques: items.history, techniqueStars: items.stars, discoveredCodex: items.codex,
    starterReplicaIds: ids.length ? state.starterReplicaIds.filter((id) => !ids.includes(id)) : state.starterReplicaIds };
}
