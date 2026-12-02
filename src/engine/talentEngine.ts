import {
  DEDUCTION_EXCHANGE_LIMIT, SPIRIT_RESONANCE_TIERS, TALENT_BRANCHES, TALENT_MAP, TALENT_POINT_LIMIT,
  type TalentBranch, type TalentNode,
} from '../data/talents';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { CONSTELLATION_POINT_COST } from '../data/constellations';
import { constellationSlots, hasStarCore, normalizeStarCoreSockets, palaceAmplification, palaceInvestment, starRank,
  TALENT_PRESET_LIMIT, type TalentPreset } from './constellationEngine';
import type { GameState } from '../types/game';

export const hasTalent = (state: Pick<GameState, 'unlockedTalents'>, id: string) => state.unlockedTalents.includes(id);

export function talentPointGrant(state: Pick<GameState, 'talentPoints' | 'talentPointsEarned'>, amount: number) {
  const earned = Math.min(TALENT_POINT_LIMIT - state.talentPointsEarned, amount);
  return { talentPoints: state.talentPoints + earned, talentPointsEarned: state.talentPointsEarned + earned };
}

export function towerTalentMilestones(wave: number) {
  return Math.floor(wave / TOWER_BOSS_INTERVAL);
}

export function realmTalentMilestones(realmIndex: number) {
  return [1, 2, 4, 5, 6, 8, 9, 10, 11].filter((realm) => realmIndex >= realm).length;
}

export function branchInvestment(unlocked: readonly string[], branch: TalentBranch) {
  return unlocked.filter((id) => TALENT_MAP[id]?.branch === branch).length;
}

export function talentBranchGate(state: GameState, node: TalentNode, fusionThreshold = 5) {
  if (node.exclusiveGroup && state.unlockedTalents.some((id) => id !== node.id && TALENT_MAP[id]?.exclusiveGroup === node.exclusiveGroup)) return 'sealed';
  if (node.hybridBranches?.some((branch) => palaceInvestment(state, branch) < fusionThreshold)) return 'fusion';
  return null;
}

function connected(state: GameState, node: TalentNode) {
  return (!node.requires || hasTalent(state, node.requires)) &&
    (!node.requiresAny || node.requiresAny.some((id) => hasTalent(state, id))) &&
    (!node.requiresEarlierFork || state.unlockedTalents.some((id) => TALENT_MAP[id]?.exclusiveGroup === node.requiresEarlierFork));
}

function canSkipConnection(state: GameState, node: TalentNode) {
  return !node.apex && hasStarCore(state, 'boundary_core') &&
    state.unlockedTalents.every((id) => id === node.id || connected(state, TALENT_MAP[id]));
}

export function talentUnlockStatus(state: GameState, node: TalentNode, fusionThreshold = 5) {
  if (starRank(state, node.id) >= node.maxRank) return 'unlocked';
  if (state.realmIndex < node.minRealm) return 'realm';
  if (!connected(state, node) && !canSkipConnection(state, node)) return 'prerequisite';
  const branchGate = talentBranchGate(state, node, fusionThreshold);
  if (branchGate) return branchGate;
  if (state.talentPoints < node.cost) return 'points';
  return 'available';
}

export function unlockTalent(state: GameState, nodeId: string, fusionThreshold = 5) {
  if (!Object.hasOwn(TALENT_MAP, nodeId)) return null;
  const node = TALENT_MAP[nodeId];
  if (talentUnlockStatus(state, node, fusionThreshold) !== 'available') return null;
  return {
    talentPoints: state.talentPoints - node.cost,
    talentRanks: { ...state.talentRanks, [nodeId]: starRank(state, nodeId) + 1 },
    unlockedTalents: hasTalent(state, nodeId) ? state.unlockedTalents : [...state.unlockedTalents, nodeId],
  };
}

const legacyFusions = new Set(['fusion_venom', 'fusion_cave', 'fusion_body', 'fusion_sword', 'fusion_alchemy', 'fusion_spirit']);

export function normalizeTalentAllocation(state: GameState, ranks: Record<string, number>, legacyCompatible = true) {
  let next = { ...state, talentRanks: {}, unlockedTalents: [],
    talentPoints: Math.max(0, state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST) } as GameState;
  const pending = Object.values(TALENT_MAP).filter((node) => ranks[node.id] >= 1);
  const restore = (node: TalentNode) => {
    const target = Math.min(node.maxRank, Math.floor(ranks[node.id]));
    const threshold = legacyCompatible && legacyFusions.has(node.id) ? 3 : 5;
    while (starRank(next, node.id) < target) {
      const allocation = unlockTalent(next, node.id, threshold);
      if (!allocation) break;
      next = { ...next, ...allocation };
    }
    return hasTalent(next, node.id);
  };
  const resolveConnected = () => {
    for (let added = true; added;) {
      added = false;
      for (const node of pending) {
        if (hasTalent(next, node.id) || !connected(next, node)) continue;
        if (restore(node)) added = true;
      }
    }
  };
  resolveConnected();
  // Give the bypass to a saved node whose parent was absent from the allocation.
  const listed = { ...next, unlockedTalents: pending.map(({ id }) => id) };
  const skipped = pending.find((node) => !hasTalent(next, node.id) && !connected(listed, node) && canSkipConnection(next, node));
  if (skipped && restore(skipped)) resolveConnected();
  return { talentPoints: next.talentPoints, talentRanks: next.talentRanks, unlockedTalents: next.unlockedTalents };
}

export function talentModifiers(state: GameState) {
  return state.unlockedTalents.flatMap((id) => {
    const node = TALENT_MAP[id];
    const scale = starRank(state, id) * palaceAmplification(state, node.branch);
    return node.modifiers.map((mod) => ({
      ...mod, value: mod.bucket === 'more' ? 1 + (mod.value - 1) * scale : mod.value * scale,
    }));
  });
}

export function saveTalentPreset(state: GameState, index: number, name: string) {
  if (!Number.isInteger(index) || index < 0 || index >= TALENT_PRESET_LIMIT || !name.trim()) return null;
  const preset: TalentPreset = {
    name: name.trim().slice(0, 32), talentRanks: Object.fromEntries(state.unlockedTalents.map((id) => [id, starRank(state, id)])),
    activeConstellations: [...state.activeConstellations], starCoreSockets: [...state.starCoreSockets],
  };
  return { talentPresets: state.talentPresets.map((current, slot) => slot === index ? preset : current) };
}

export function renameTalentPreset(state: GameState, index: number, name: string) {
  const preset = state.talentPresets[index];
  return preset && name.trim() ? {
    talentPresets: state.talentPresets.map((current, slot) => slot === index ? { ...preset, name: name.trim().slice(0, 32) } : current),
  } : null;
}

export function applyTalentPreset(state: GameState, index: number) {
  const preset = state.talentPresets[index];
  if (!preset) return null;
  const starCoreSockets = normalizeStarCoreSockets(state, preset.starCoreSockets);
  const allocation = normalizeTalentAllocation({ ...state, starCoreSockets }, preset.talentRanks);
  if (Object.entries(preset.talentRanks).some(([id, rank]) => allocation.talentRanks[id] !== rank)) return null;
  const activeConstellations = preset.activeConstellations.filter((id) => state.litConstellations.includes(id)).slice(0, constellationSlots(state));
  return { ...allocation, activeConstellations, starCoreSockets };
}

export function validTalentConnections(state: GameState) {
  const unconnected = state.unlockedTalents.filter((id) => !connected(state, TALENT_MAP[id]));
  return !unconnected.length || (unconnected.length === 1 && canSkipConnection(state, TALENT_MAP[unconnected[0]]));
}

export const deductionTalentCost = (state: GameState) => 12 * (1 + state.deductionTalentExchanges);

export function convertDeductionToTalentPoint(state: GameState) {
  const cost = deductionTalentCost(state);
  if (state.realmIndex < 1 || state.deductionPoints < cost || state.deductionTalentExchanges >= DEDUCTION_EXCHANGE_LIMIT ||
    state.talentPointsEarned >= TALENT_POINT_LIMIT) return null;
  return { ...talentPointGrant(state, 1), deductionPoints: state.deductionPoints - cost,
    deductionTalentExchanges: state.deductionTalentExchanges + 1 };
}

export const talentRespecCost = (state: GameState) => state.talentRespecs === 0 ? 0 : 120 + 60 * state.realmIndex;

export function respecTalents(state: GameState) {
  const cost = talentRespecCost(state);
  if (!state.unlockedTalents.length || state.spirit < cost) return null;
  return { spirit: state.spirit - cost, talentPoints: state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST, unlockedTalents: [], talentRanks: {},
    talentRespecs: state.talentRespecs + 1 };
}

export function primaryTalentWish(state: GameState) {
  const invested = new Map<TalentBranch, number>();
  for (const id of state.unlockedTalents) {
    const node = TALENT_MAP[id];
    if (node.branch !== 'path' && node.branch !== 'hybrid' && node.branch !== 'outer') invested.set(node.branch, (invested.get(node.branch) ?? 0) + node.cost * starRank(state, id));
  }
  const main = [...invested].sort((left, right) => right[1] - left[1])[0];
  return main ? TALENT_BRANCHES[main[0]].archetype : null;
}

export function spiritResonance(state: GameState) {
  return hasTalent(state, 'spirit_unified') ? 1 + .12 * SPIRIT_RESONANCE_TIERS.filter((tier) => state.spirit >= tier).length : 1;
}

export const goldenPill = (state: Pick<GameState, 'unlockedTalents'>) => hasTalent(state, 'alchemy_gold');
