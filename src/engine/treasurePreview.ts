// Read models only. None of the objects returned here is a Store patch.
import { ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, type ArenaPactId, type MasterId } from '../data/arena';
import type { GameState } from '../types/game';
import type { CuratedPick } from '../types/market';
import { activeArenaPacts, arenaMasterUnlocked, arenaPrestige, arenaVictoryTerms, recordMasterVictory } from './arenaRules';
import { CURATED_OPTION_MAP, resolveCuratedPick } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { getItemAvailability } from './itemAvailability';

function noRoll(): never {
  throw new Error('unexpected RNG in reward projection');
}

function pickQueue(state: GameState) {
  return {
    headOptionIds: state.pendingCuratedPick ? [...state.pendingCuratedPick.optionIds] : null,
    // A rolled head has no recorded source/direction. Deferred entries have a direction,
    // possibly null, but no option IDs until the actual preceding award has been claimed.
    deferredDirections: [...state.queuedCuratedPicks],
    count: Number(!!state.pendingCuratedPick) + state.queuedCuratedPicks.length,
  };
}

function added<T>(before: readonly T[], after: readonly T[]) {
  return after.filter(value => !before.includes(value));
}

function resources(before: GameState, after: GameState) {
  return {
    spiritStones: after.spiritStones - before.spiritStones,
    immortalSeekTokens: after.immortalSeekTokens - before.immortalSeekTokens,
    reforgeStones: after.reforgeStones - before.reforgeStones,
    relicEssence: after.relicEssence - before.relicEssence,
    heavenShards: after.gacha.heavenShards - before.gacha.heavenShards,
  };
}

/** One offered choice only. Simulate its existing award, never the following draw. */
export function previewCuratedOption(state: GameState, optionId: string) {
  if (!state.pendingCuratedPick?.optionIds.includes(optionId) || !Object.hasOwn(CURATED_OPTION_MAP, optionId)) return null;
  const { kind, targetId, treasure, rarity, archetype } = CURATED_OPTION_MAP[optionId];
  const grant = treasure ? grantTreasure(state, treasure) : null;
  // For non-equipment, use the real resolver, but detach the deferred queue first.
  // Keep only award fields; the original queue, including its head, is never consumed here.
  const after = { ...state, ...(grant?.nextState ?? resolveCuratedPick({ ...state, queuedCuratedPicks: [] }, optionId, noRoll)),
    pendingCuratedPick: null, queuedCuratedPicks: [] };
  const beforeAvailability = getItemAvailability(state, kind, targetId);
  const projected = getItemAvailability(after, kind, targetId);
  // A fresh next head (if any) could include this same option; it does not yet exist.
  const afterAvailability = projected && { ...projected, condition: { ...projected.condition,
    pendingChoice: state.queuedCuratedPicks.length ? null : false } };
  const stock = (s: GameState) => {
    switch (kind) {
      case 'blueprint': return s.bazaar.blueprints[targetId] ?? 0;
      case 'seed': return s.bazaar.seeds[targetId] ?? 0;
      case 'codex': return Number(s.discoveredCodex.includes(targetId));
      case 'relic': return Number(s.ownedRelics.includes(targetId));
      case 'technique': return Number(s.unlockedTechniques.includes(targetId));
    }
  };
  return {
    phase: 'if-claimed' as const, optionId, targetId, kind, rarity, archetype,
    action: { optionId }, stockBefore: stock(state), stockAfter: stock(after),
    resources: resources(state, after), equipmentGrant: grant?.result ?? null,
    convertedReplica: state.starterReplicaIds.includes(targetId) && !after.starterReplicaIds.includes(targetId),
    codexAdded: added(state.discoveredCodex, after.discoveredCodex),
    availability: beforeAvailability, availabilityIfClaimed: afterAvailability,
    newAndWearable: kind === 'relic' && !!grant?.result.isNew && afterAvailability?.canEquipNow === true,
  };
}

export function previewCuratedPick(state: GameState) {
  const queue = pickQueue(state);
  return { ...queue, options: (queue.headOptionIds ?? []).map(id => previewCuratedOption(state, id)) };
}

function inventory(before: GameState, after: GameState) {
  const blueprints = Object.entries(after.bazaar.blueprints).flatMap(([id, quantity]) => {
    const delta = quantity - (before.bazaar.blueprints[id] ?? 0);
    return delta ? [{ id, delta }] : [];
  });
  return { resources: resources(before, after), blueprints,
    starCoresAdded: added(before.ownedStarCores, after.ownedStarCores),
    spiritFiresAdded: added(before.spiritFires, after.spiritFires),
    codexAdded: added(before.discoveredCodex, after.discoveredCodex),
    prestige: arenaPrestige(after) - arenaPrestige(before),
  };
}

// A non-null head directs queueCuratedPick down its existing defer-without-roll branch.
// Its contents are never inspected; this marker is never returned and cannot be claimed.
const BLOCK_DRAW: CuratedPick = { optionIds: ['', '', ''] };

/** Outcome IF the chosen master is defeated. Loss and abandoning do not execute this award. */
export function previewArenaVictory(state: GameState, masterId: MasterId, requested: readonly ArenaPactId[] = []) {
  if (!Object.hasOwn(ARENA_MASTER_MAP, masterId) || state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return null;
  const pacts = activeArenaPacts(state, masterId, requested);
  const terms = arenaVictoryTerms(state, masterId, pacts.length);
  const patch = recordMasterVictory({ ...state, pendingCuratedPick: state.pendingCuratedPick ?? BLOCK_DRAW }, masterId, pacts, noRoll);
  const after = { ...state, ...patch };
  const deferred = patch?.queuedCuratedPicks;
  const newBox = deferred && deferred.length === state.queuedCuratedPicks.length + 1
    ? { position: state.pendingCuratedPick ? 'deferred' as const : 'head' as const,
      direction: deferred[deferred.length - 1], optionIds: null }
    : null;
  const prize = ARENA_MASTER_MAP[masterId].reward.prize;
  const equipmentGrant = terms.fullReward && prize && prize.kind !== 'blueprint'
    ? grantTreasure(state, prize).result : null;
  return { phase: 'if-victorious' as const, masterId, pacts, terms, wasPending: pickQueue(state), newBox,
    fixed: { ...inventory(state, after), equipmentGrant,
      starCoreGrant: patch?.ownedStarCores === undefined ? 'none' as const :
        after.ownedStarCores.length > state.ownedStarCores.length ? 'new' as const : 'already-owned' as const },
  };
}

function sameValues<T>(a: readonly T[] | null, b: readonly T[] | null) {
  return a === null || b === null ? a === b : a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Supply snapshots IMMEDIATELY around the same successful Store action, not fight start/end.
 * The Store action can also credit optional Dao clues on a rematch; keep those observed
 * differences separate from guaranteed fixed rewards. A later claim or wrong payout is rejected.
 */
export function arenaVictoryReceipt(before: GameState, after: GameState, masterId: MasterId, pacts: readonly ArenaPactId[] = []) {
  const forecast = previewArenaVictory(before, masterId, pacts);
  if (!forecast || before.reincarnationCount !== after.reincarnationCount || before.ascensionCount !== after.ascensionCount) return null;
  const observed = inventory(before, after);
  const { fixed, wasPending, newBox } = forecast;
  const now = pickQueue(after);
  if (fixed.resources.spiritStones !== observed.resources.spiritStones ||
      fixed.resources.immortalSeekTokens !== observed.resources.immortalSeekTokens ||
      fixed.resources.reforgeStones !== observed.resources.reforgeStones ||
      fixed.resources.heavenShards !== observed.resources.heavenShards ||
      fixed.resources.relicEssence > observed.resources.relicEssence ||
      fixed.prestige !== observed.prestige || !after.lifeDefeatedMasters.includes(masterId) ||
      !after.defeatedMasters.includes(masterId) ||
      !fixed.starCoresAdded.every(id => after.ownedStarCores.includes(id)) ||
      !sameValues(fixed.spiritFiresAdded, observed.spiritFiresAdded) ||
      !sameValues(fixed.codexAdded, observed.codexAdded) ||
      fixed.blueprints.length !== observed.blueprints.length ||
      !fixed.blueprints.every(b => observed.blueprints.some(v => v.id === b.id && v.delta === b.delta))) return null;
  if (newBox?.position === 'head') {
    if (!now.headOptionIds || now.headOptionIds.length !== 3 || new Set(now.headOptionIds).size !== 3 ||
        !now.headOptionIds.every(id => Object.hasOwn(CURATED_OPTION_MAP, id))) return null;
  } else if (!sameValues(wasPending.headOptionIds, now.headOptionIds)) return null;
  if (!sameValues(newBox?.position === 'deferred' ? [...wasPending.deferredDirections, newBox.direction] : wasPending.deferredDirections, now.deferredDirections)) return null;
  const grant = fixed.equipmentGrant;
  if (grant) {
    const { itemId, kind, toStar, toRefine } = grant;
    const relic = kind === 'relic';
    if (!(relic ? after.ownedRelics : after.unlockedTechniques).includes(itemId) ||
        (relic ? after.relicStars : after.techniqueStars)[itemId] !== toStar ||
        ((relic ? after.relicRefineLevels : after.techniqueRefineLevels)[itemId] ?? 0) !== toRefine ||
        after.starterReplicaIds.includes(itemId) || (relic && after.phantomRelicIds.includes(itemId))) return null;
  }
  const streakBefore = before.daoEvidence.arenaWinStreak ?? 0, streakAfter = after.daoEvidence.arenaWinStreak ?? 0;
  const eventEvidence = streakAfter === streakBefore + 1 ? 'store-victory' as const :
    newBox || forecast.pacts.length || forecast.terms.firstWin ? 'rule-payout' as const : 'no-economic-change' as const;
  return { phase: 'credited' as const, eventEvidence, masterId, pacts: forecast.pacts, terms: forecast.terms,
    credited: { ...observed, equipmentGrant: grant, starCoreGrant: fixed.starCoreGrant },
    extra: { starCoresAdded: added(fixed.starCoresAdded, observed.starCoresAdded),
      relicEssence: observed.resources.relicEssence - fixed.resources.relicEssence },
    wasPending, queueNow: now, newBox: newBox && { ...newBox, optionIds: newBox.position === 'head' ? now.headOptionIds : null } };
}
