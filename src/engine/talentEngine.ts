import { carriesUnusedProof } from './daoInheritanceEngine';
import { starApexUnlocked, starExtensionsUnlocked, starFusionUnlocked } from './progressionUnlocks';
import { doctrineCost } from '../data/singularities';
import { sovereignPalace } from './singularityEngine';
import {
  DEDUCTION_EXCHANGE_LIMIT, SPIRIT_RESONANCE_TIERS, TALENT_BRANCHES, TALENT_MAP,
  type TalentBranch, type TalentNode,
} from '../data/talents';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { CONSTELLATION_POINT_COST } from '../data/constellations';
import { hasStarCore, palaceAmplification, palaceInvestment, starRank, talentPointLimit,
  TALENT_PRESET_LIMIT, type TalentPreset } from './constellationEngine';
import type { GameState } from '../types/game';

export function hasTalent(state: Pick<GameState, 'unlockedTalents' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, id: string) {
  const node = TALENT_MAP[id];
  return state.unlockedTalents.includes(id) && (!node?.apex || starApexUnlocked(state)) &&
    (!node?.hybridBranches || starFusionUnlocked(state));
}

export function talentPointGrant(state: Pick<GameState, 'talentPoints' | 'talentPointsEarned' | 'clearedKarmaRealms'>, amount: number) {
  const earned = Math.min(talentPointLimit(state) - state.talentPointsEarned, amount);
  return { talentPoints: state.talentPoints + earned, talentPointsEarned: state.talentPointsEarned + earned };
}

export function starIdleStatus(state: GameState) {
  return {
    interval: 1800 - Math.max(0, state.realmIndex - 5) * 60,
    remaining: Math.min(state.realmIndex * 2 - state.starIdlePointsEarned, talentPointLimit(state) - state.talentPointsEarned),
  };
}

export function advanceStarIdle(state: GameState, seconds: number, dustRate = 1) {
  if (!state.unlockedSystems.includes('talents')) return {};
  const { interval, remaining } = starIdleStatus(state);
  const elapsed = state.starIdleProgressSec + seconds;
  const points = Math.min(Math.max(0, remaining), Math.floor(elapsed / interval));
  const filled = remaining <= points;
  const dustInterval = 7200 - Math.max(0, state.realmIndex - 5) * 180;
  const dustTime = state.starDustProgressSec + (filled ? (elapsed - points * interval) * dustRate : 0);
  return {
    ...talentPointGrant(state, points),
    starIdleProgressSec: filled ? 0 : elapsed % interval,
    starIdlePointsEarned: state.starIdlePointsEarned + points,
    starDust: state.starDust + Math.floor(dustTime / dustInterval),
    starDustProgressSec: dustTime % dustInterval,
  };
}

export function towerTalentMilestones(wave: number) {
  return Math.floor(wave / TOWER_BOSS_INTERVAL);
}

export function realmTalentMilestones(realmIndex: number) {
  return [1, 2, 4, 5, 6, 8, 9, 10, 11].filter((realm) => realmIndex >= realm).length;
}

function talentBranchGate(state: GameState, node: TalentNode) {
  if (node.exclusiveGroup && state.unlockedTalents.some((id) => id !== node.id && TALENT_MAP[id]?.exclusiveGroup === node.exclusiveGroup)) return 'sealed';
  if (node.hybridBranches?.some((branch) => palaceInvestment(state, branch) < 5)) return 'fusion';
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

export function talentUnlockStatus(state: GameState, node: TalentNode) {
  if (node.apex && !starApexUnlocked(state)) return 'dao-apex';
  if (node.hybridBranches && !starFusionUnlocked(state)) return 'dao-fusion';
  if (starRank(state, node.id) >= node.maxRank) return 'unlocked';
  if (state.realmIndex < node.minRealm) return 'realm';
  if (!connected(state, node) && !canSkipConnection(state, node)) return 'prerequisite';
  const branchGate = talentBranchGate(state, node);
  if (branchGate) return branchGate;
  if (state.talentPoints < node.cost) return 'points';
  return 'available';
}

export function unlockTalent(state: GameState, nodeId: string) {
  if (!Object.hasOwn(TALENT_MAP, nodeId)) return null;
  const node = TALENT_MAP[nodeId];
  if (talentUnlockStatus(state, node) !== 'available') return null;
  return {
    talentPoints: state.talentPoints - node.cost,
    talentRanks: { ...state.talentRanks, [nodeId]: starRank(state, nodeId) + 1 },
    unlockedTalents: hasTalent(state, nodeId) ? state.unlockedTalents : [...state.unlockedTalents, nodeId],
  };
}

function normalizeTalentAllocation(state: GameState, ranks: Record<string, number>) {
  let next: GameState = { ...state, talentRanks: {}, unlockedTalents: [],
    talentPoints: Math.max(0, state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST) };
  const pending = Object.values(TALENT_MAP).filter((node) => ranks[node.id] >= 1);
  const restore = (node: TalentNode) => {
    const target = ranks[node.id];
    while (starRank(next, node.id) < target) {
      const allocation = unlockTalent(next, node.id);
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
  const sovereign = sovereignPalace(state);
  return state.unlockedTalents.flatMap((id) => {
    if (TALENT_MAP[id]?.apex && !starApexUnlocked(state) || TALENT_MAP[id]?.hybridBranches && !starFusionUnlocked(state)) return [];
    const node = TALENT_MAP[id];
    const scale = starRank(state, id) * palaceAmplification(state, node.branch) * (sovereign === node.branch ? 2.5 : 1);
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
  const { activeConstellations, starCoreSockets } = preset;
  if (!starExtensionsUnlocked(state) && (activeConstellations.length || starCoreSockets.some(Boolean))) return null;
  const allocation = normalizeTalentAllocation({ ...state, starCoreSockets }, preset.talentRanks);
  if (Object.entries(preset.talentRanks).some(([id, rank]) => allocation.talentRanks[id] !== rank)) return null;
  return { ...allocation, activeConstellations, starCoreSockets };
}

export function validTalentConnections(state: GameState) {
  const unconnected = state.unlockedTalents.filter((id) => !connected(state, TALENT_MAP[id]));
  return !unconnected.length || (unconnected.length === 1 && canSkipConnection(state, TALENT_MAP[unconnected[0]]));
}

export const deductionTalentCost = (state: GameState) => Math.ceil(12 * (1 + state.deductionTalentExchanges) *
  (state.deductionTalentExchanges >= 6 ? 1.15 * doctrineCost(state, 'talent_sovereign') : 1));

export function convertDeductionToTalentPoint(state: GameState) {
  const cost = deductionTalentCost(state);
  if (state.realmIndex < 1 || state.deductionPoints < cost || state.deductionTalentExchanges >= DEDUCTION_EXCHANGE_LIMIT ||
    state.talentPointsEarned >= talentPointLimit(state)) return null;
  return { ...talentPointGrant(state, 1), deductionPoints: state.deductionPoints - cost,
    deductionTalentExchanges: state.deductionTalentExchanges + 1 };
}

export const talentRespecCost = (state: GameState) => state.talentRespecs === 0 || carriesUnusedProof(state, 'talent_sovereign') ? 0 :
  Math.ceil((120 + 60 * state.realmIndex) * doctrineCost(state, 'talent_sovereign'));

export function respecTalents(state: GameState) {
  const cost = talentRespecCost(state);
  if (!state.unlockedTalents.length || state.spirit < cost) return null;
  return { spirit: state.spirit - cost, talentPoints: state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST, unlockedTalents: [], talentRanks: {},
    talentRespecs: state.talentRespecs + 1,
    ...(state.talentRespecs > 0 && carriesUnusedProof(state, 'talent_sovereign') ? {
      daoEvidence: { ...state.daoEvidence, carriedProofSpent: true },
    } : {}) };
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

export const goldenPill = (state: Pick<GameState, 'unlockedTalents'>) => state.unlockedTalents.includes('alchemy_gold');
