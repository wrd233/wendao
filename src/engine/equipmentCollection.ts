import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';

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
  state: Pick<GameState, 'ownedRelics' | 'historicalRelics' | 'relicStars' | 'phantomRelicIds' | 'discoveredCodex'>,
  ids: readonly string[],
) {
  const items = collect(ids, state.ownedRelics, state.historicalRelics, state.relicStars, state.discoveredCodex, RELIC_MAP);
  return {
    ownedRelics: items.owned, historicalRelics: items.history, relicStars: items.stars, discoveredCodex: items.codex,
    phantomRelicIds: ids.length ? state.phantomRelicIds.filter((id) => !ids.includes(id)) : state.phantomRelicIds,
  };
}

export function collectTechniques(
  state: Pick<GameState, 'unlockedTechniques' | 'historicalTechniques' | 'techniqueStars' | 'discoveredCodex'>,
  ids: readonly string[],
) {
  const items = collect(ids, state.unlockedTechniques, state.historicalTechniques, state.techniqueStars, state.discoveredCodex, TECHNIQUE_MAP);
  return { unlockedTechniques: items.owned, historicalTechniques: items.history, techniqueStars: items.stars, discoveredCodex: items.codex };
}
