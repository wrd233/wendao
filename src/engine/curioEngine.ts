import { daoTier, type DaoState } from './daoLadderEngine';
import { curioRackUnlocked, curioSynthesisUnlocked } from './progressionUnlocks';
import { HIDDEN_PILLS } from '../data/pills';
import { CODEX_ENTRIES, CODEX_MAP } from '../data/codex';
import { CURIOS, CURIO_MAP, CURIO_RESONANCES, SYNTHESIS_MAP, type CurioId, type SynthesisRecipeId } from '../data/curios';
import { starCoreCodexId, type StarCoreId } from '../data/starCores';
import { constellationCodexId } from '../data/constellations';
import type { GameState } from '../types/game';
import { grantStarCore } from './constellationEngine';
import { collectRelics, holdsTrueRelic } from './equipmentCollection';

export const CODEX_MILESTONE_STEP = 20;
export const CODEX_MILESTONES = Array.from({ length: Math.floor(CODEX_ENTRIES.length / CODEX_MILESTONE_STEP) }, (_, i) => ({
  entries: CODEX_MILESTONE_STEP * (i + 1), daoFruits: 4 + i * 3,
}));

export function codexMilestones(state: Pick<GameState, 'discoveredCodex' | 'claimedCodexMilestones'>) {
  const entries = new Set(state.discoveredCodex.filter((id) => Object.hasOwn(CODEX_MAP, id))).size;
  return CODEX_MILESTONES.map((goal) => ({ ...goal, reached: entries >= goal.entries,
    claimed: state.claimedCodexMilestones.includes(goal.entries) }));
}

export function claimCodexMilestone(state: GameState, entries: number) {
  const goal = codexMilestones(state).find((milestone) => milestone.entries === entries);
  if (!goal?.reached || goal.claimed) return null;
  return { daoFruits: state.daoFruits + goal.daoFruits, claimedCodexMilestones: [...state.claimedCodexMilestones, entries] };
}

const CURIO_SLOT_UNLOCKS = [{ realm: 2, entries: 20 }, { realm: 4, entries: 40 }, { realm: 6, entries: 60 }, { realm: 8, entries: 80 }];

export function curioSlots(state: Pick<GameState, 'realmIndex' | 'claimedCodexMilestones' | 'lifeDoctrine' | 'carriedProofId'> & DaoState) {
  const milestone = Math.max(0, ...state.claimedCodexMilestones);
  return Math.min(6, 2 + Number(state.carriedProofId === 'market_tycoon') + Number(state.lifeDoctrine === 'merchant' && daoTier(state, 'market_tycoon') >= 1) + CURIO_SLOT_UNLOCKS.filter(({ realm, entries }) => state.realmIndex >= realm && milestone >= entries).length);
}

export function displayCurio(state: GameState, id: CurioId, active: boolean) {
  if (active && !curioRackUnlocked(state)) return null;
  if (!state.ownedCurios.includes(id)) return null;
  const exists = state.equippedCurios.includes(id);
  if (exists === active || (active && state.equippedCurios.length >= curioSlots(state))) return null;
  const equippedCurios = active ? [...state.equippedCurios, id] : state.equippedCurios.filter((curio) => curio !== id);
  return { equippedCurios, ...(active ? { daoEvidence: { ...state.daoEvidence,
    displayedCurioResonance: Math.max(state.daoEvidence.displayedCurioResonance ?? 0, curioResonanceScore({ equippedCurios })),
  } } : {}) };
}

export function activeCurioResonances(state: Pick<GameState, 'equippedCurios'>) {
  const worn = new Set(state.equippedCurios);
  return CURIO_RESONANCES.filter(({ members }) => members.every((id) => worn.has(id)));
}

export function curioResonanceScore(state: Pick<GameState, 'equippedCurios'>) {
  return activeCurioResonances(state).reduce((score, group) => score + (group.members.length === 3 ? 2 : 1), 0);
}

export function curioModifiers(state: GameState) {
  if (!curioRackUnlocked(state)) return [];
  return [
    ...state.equippedCurios.map((id) => CURIO_MAP[id].modifier),
    ...activeCurioResonances(state).map(({ id, name, stat, value }) => ({ id: 'curio_' + id, source: name, stat, bucket: 'more' as const, value })),
  ];
}

export function grantCurio(state: Pick<GameState, 'ownedCurios' | 'discoveredCodex'>, id: CurioId) {
  return { ownedCurios: state.ownedCurios.includes(id) ? state.ownedCurios : [...state.ownedCurios, id],
    discoveredCodex: state.discoveredCodex.includes(CURIO_MAP[id].codexId)
      ? state.discoveredCodex : [...state.discoveredCodex, CURIO_MAP[id].codexId] };
}

export function reconcileCurios(state: GameState, mutations: readonly string[] = [], towerClearWave = 0) {
  const farmMutationRecords = mutations.length
    ? [...new Set([...state.farmMutationRecords, ...mutations])] : state.farmMutationRecords;
  const milestones = {
    tower: state.towerPeakWave,
    arena: state.defeatedMasters.length,
    market: -1,
    sect: state.sect.controlledVeins.length,
    journey: state.clones.trips,
    mutation: farmMutationRecords.length,
    alchemy: HIDDEN_PILLS.filter((pill) => state.learnedRecipes.includes(pill.id)).length,
    abyss: state.abyssBestWave,
  };
  const lifeMilestones = { ...milestones,
    tower: towerClearWave, arena: state.lifeDefeatedMasters.length, abyss: Math.min(towerClearWave, state.abyssBestWave),
    mutation: 0, alchemy: 0,
  };
  const found = CURIOS.filter(({ source, threshold, id, codexId }) => !state.ownedCurios.includes(id) &&
    (state.discoveredCodex.includes(codexId) ? lifeMilestones[source] : milestones[source]) >= threshold);
  const ownedCurios = found.length ? [...state.ownedCurios, ...found.map(({ id }) => id)] : state.ownedCurios;
  const entries = [
    ...ownedCurios.map((id) => CURIO_MAP[id].codexId),
    ...state.ownedStarCores.map(starCoreCodexId),
    ...state.litConstellations.map(constellationCodexId),
  ].filter((id) => !state.discoveredCodex.includes(id));
  return { farmMutationRecords, ownedCurios, discoveredCodex: entries.length ? [...state.discoveredCodex, ...entries] : state.discoveredCodex };
}

export function synthesizeRecipe(state: GameState, id: SynthesisRecipeId): Partial<GameState> | null {
  if (!curioSynthesisUnlocked(state)) return null;
  if (!Object.hasOwn(SYNTHESIS_MAP, id)) return null;
  const recipe = SYNTHESIS_MAP[id];
  if (state.realmIndex < recipe.realm) return null;
  const [kind, target] = recipe.output;
  if ((kind === 'core' && state.ownedStarCores.includes(target as StarCoreId)) ||
      (kind === 'relic' && holdsTrueRelic(state, target as string)) ||
      (kind === 'curio' && state.ownedCurios.includes(target as CurioId) && (state.daoEvidence.craftedCurios ?? 0) >= 2)) return null;

  const next = { ...state, herbs: { ...state.herbs }, clones: { ...state.clones },
    bazaar: { ...state.bazaar, blueprints: { ...state.bazaar.blueprints } } };
  for (const material of recipe.materials) {
    const [kind, target, amount] = material;
    if (kind === 'herb' || kind === 'blueprint') {
      const inventory = kind === 'herb' ? next.herbs : next.bazaar.blueprints;
      if ((inventory[target as string] ?? 0) - Number(kind === 'blueprint') < amount!) return null;
      inventory[target as string] -= amount!;
    } else if (kind === 'fragments') {
      if (next.clones.fragments < target) return null;
      next.clones.fragments -= target;
    } else {
      const field = kind === 'stones' ? 'spiritStones' : kind === 'tokens' ? 'immortalSeekTokens' : kind === 'star-shards' ? 'starCoreShards' : 'spirit';
      if (next[field] < target) return null;
      next[field] -= target;
    }
  }
  let relicReward: Partial<GameState> = {};
  switch (recipe.output[0]) {
    case 'core': next.ownedStarCores = grantStarCore(next, recipe.output[1]); break;
    case 'curio': Object.assign(next, grantCurio(next, recipe.output[1])); break;
    case 'relic': {
      relicReward = collectRelics(next, [recipe.output[1]]);
      Object.assign(next, relicReward);
      break;
    }
    case 'blueprint': next.bazaar.blueprints[recipe.output[1]] = (next.bazaar.blueprints[recipe.output[1]] ?? 0) + 1; break;
    case 'reforge': next.reforgeStones += recipe.output[1]; break;
  }
  const { herbs, bazaar, clones, spirit, spiritStones, immortalSeekTokens, reforgeStones } = next;
  return { ...relicReward, ...(recipe.output[0] === 'curio' ? { daoEvidence: { ...state.daoEvidence, craftedCurios: (state.daoEvidence.craftedCurios ?? 0) + 1 } } : {}), herbs, bazaar, clones, spirit, spiritStones, immortalSeekTokens, reforgeStones, starCoreShards: next.starCoreShards,
    ownedStarCores: next.ownedStarCores, ...reconcileCurios(next) };
}
