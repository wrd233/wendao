import { Object_fromEntries } from '../data/natalCraft/builtinRules';
import { K_awardReceipts, K_codexId, K_discoveredCodex, K_eventKey, K_filter, K_historicalRelics, K_historicalTechniques, K_history, K_includes, K_items, K_length, K_ownedRelics, K_phantomRelicIds, K_refinement, K_relicLifetime, K_relicRefineLevels, K_relicStars, K_slice, K_source, K_sourceId, K_stars, K_starterReplicaIds, K_techniqueRefineLevels, K_techniqueStars, K_unlockedTechniques, V_equippedBySlot, V_reincarnationCount, V_relic, V_sectTeaching, V_string } from '../data/natalCraft/compactKeys';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import type { TreasureKind } from '../types/market';
import { noteAward23, type Origin23 } from './natalCraft/lifetime/core';

/** A proven origin, not a key to spend or claim an award. */
export type AwardOrigin23 = Origin23;
const validOrigin = (o: Origin23 | undefined) => o && typeof o[K_eventKey] === V_string &&
  o[K_eventKey][K_length] > 0 && o[K_eventKey][K_length] <= 120 && !/[\x00-\x1f]/.test(o[K_eventKey]) &&
  (o[K_source] === 'arena' ? /^[a-z][a-z0-9_]{0,39}$/.test(o[K_sourceId])
    : (o[K_source] === 'tower' || o[K_source] === 'sweep') && /^[1-9]\d{0,3}$/.test(o[K_sourceId]));

export function awardKey23(origin?: AwardOrigin23) {
  if (!origin || !validOrigin(origin)) return;
  const key = origin[K_source] + ':' + origin[K_sourceId] + ':' + origin[K_eventKey];
  return new TextEncoder().encode(key)[K_length] <= 160 ? key : undefined;
}

/** True bodies retain the exact award key even after they leave the player's hand. */
export function receivedAward23(state: RelicCollection, key: string) {
  const box=state[K_relicLifetime]?.custody28;
  return !!box&&[box,box.second].some(s=>s&&s.original.source.slice(0,s.original.source.lastIndexOf(':'))===key) || state[K_relicLifetime]?.[K_awardReceipts]?.[K_includes](key) ||
    state[K_relicLifetime]?.[K_items].some(o => o[K_source][K_slice](0, o[K_source].lastIndexOf(':')) === key);
}

function hasAwardContext(state: RelicCollection): state is GameState {
  return V_equippedBySlot in state && V_reincarnationCount in state && V_sectTeaching in state;
}

export function expiredAward28(state:RelicCollection, origin?:AwardOrigin23){
  if(!origin||!hasAwardContext(state)||typeof state.ascensionCount!=='number')return false;
  const m=/^(\d+):(\d+):(arena|tower|sweep):([^:]+):/.exec(origin.eventKey);
  return !!m&&(Number(m[1])!==state.ascensionCount||Number(m[2])!==state.reincarnationCount||
    m[3]!==origin.source||m[4]!==origin.sourceId);
}

export const holdsTrueRelic = (state: Pick<GameState, 'ownedRelics' | 'phantomRelicIds'>, id: string) =>
  state[K_ownedRelics][K_includes](id) && !state[K_phantomRelicIds][K_includes](id);

export function equipmentTraining(state: Pick<GameState, 'starterReplicaIds' | 'relicStars' | 'techniqueStars' |
  'relicRefineLevels' | 'techniqueRefineLevels'>, kind: TreasureKind, id: string) {
  if (state[K_starterReplicaIds][K_includes](id)) return { [K_stars]: 1, [K_refinement]: 0 };
  const itemStars = kind === V_relic ? state[K_relicStars] : state[K_techniqueStars];
  const itemRefinement = kind === V_relic ? state[K_relicRefineLevels] : state[K_techniqueRefineLevels];
  return { [K_stars]: itemStars[id] ?? 1, [K_refinement]: itemRefinement[id] ?? 0 };
}

function collect(ids: readonly string[], owned: string[], history: string[], stars: Record<string, number>,
  codex: string[], catalog: Record<string, { codexId: string }>) {
  if (!ids[K_length]) return { owned, [K_history]: history, [K_stars]: stars, codex };
  return {
    owned: [...new Set([...owned, ...ids])],
    [K_history]: [...new Set([...history, ...ids])],
    [K_stars]: { ...stars, ...Object_fromEntries(ids.map((id) => [id, stars[id] ?? 1])) },
    codex: [...new Set([...codex, ...ids.map((id) => catalog[id][K_codexId])])],
  };
}

type RelicCollection = Pick<GameState, 'ownedRelics' | 'historicalRelics' | 'relicStars' |
  'phantomRelicIds' | 'starterReplicaIds' | 'discoveredCodex' | 'relicLifetime'>;

export function collectRelics(state: RelicCollection, ids: readonly string[], origin?: AwardOrigin23): RelicCollection {
  const key = awardKey23(origin);
  if (key && (receivedAward23(state, key)||expiredAward28(state,origin))) ids = [];
  const items = collect(ids, state[K_ownedRelics], state[K_historicalRelics], state[K_relicStars], state[K_discoveredCodex], RELIC_MAP);
  const patch = {
    [K_ownedRelics]: items.owned, [K_historicalRelics]: items[K_history], [K_relicStars]: items[K_stars], [K_discoveredCodex]: items.codex,
    [K_phantomRelicIds]: ids[K_length] ? state[K_phantomRelicIds][K_filter]((id) => !ids[K_includes](id)) : state[K_phantomRelicIds],
    [K_starterReplicaIds]: ids[K_length] ? state[K_starterReplicaIds][K_filter]((id) => !ids[K_includes](id)) : state[K_starterReplicaIds],
  };
  const trustedMetadata = key ? origin : undefined;
  if (ids[K_length] && (trustedMetadata || state[K_relicLifetime]) && hasAwardContext(state)) {
    const recorded = noteAward23(state, patch, ids, trustedMetadata);
    if (recorded.relicLifetime) return { ...patch, ...recorded };
  }
  return patch;
}

export function collectTechniques(
  state: Pick<GameState, 'unlockedTechniques' | 'historicalTechniques' | 'techniqueStars' | 'starterReplicaIds' | 'discoveredCodex'>,
  ids: readonly string[],
) {
  const items = collect(ids, state[K_unlockedTechniques], state[K_historicalTechniques], state[K_techniqueStars], state[K_discoveredCodex], TECHNIQUE_MAP);
  return { [K_unlockedTechniques]: items.owned, [K_historicalTechniques]: items[K_history], [K_techniqueStars]: items[K_stars], [K_discoveredCodex]: items.codex,
    [K_starterReplicaIds]: ids[K_length] ? state[K_starterReplicaIds][K_filter]((id) => !ids[K_includes](id)) : state[K_starterReplicaIds] };
}
