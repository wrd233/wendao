import {
  DEDUCTION_EXCHANGE_LIMIT, SPIRIT_RESONANCE_TIERS, TALENT_BRANCHES, TALENT_MAP, TALENT_POINT_LIMIT,
  type TalentBranch, type TalentNode,
} from '../data/talents';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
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
  return [1, 2, 4, 5, 6, 8, 9, 10].filter((realm) => realmIndex >= realm).length;
}

export function branchInvestment(unlocked: readonly string[], branch: TalentBranch) {
  return unlocked.filter((id) => TALENT_MAP[id].branch === branch).length;
}

export function talentBranchGate(unlocked: readonly string[], node: TalentNode) {
  if (node.exclusiveGroup && unlocked.some((id) => TALENT_MAP[id].exclusiveGroup === node.exclusiveGroup)) return 'sealed';
  if (node.hybridBranches?.some((branch) => branchInvestment(unlocked, branch) < 3)) return 'fusion';
  return null;
}

export function talentUnlockStatus(state: GameState, node: TalentNode) {
  if (hasTalent(state, node.id)) return 'unlocked';
  if (state.realmIndex < node.minRealm) return 'realm';
  if (node.requires && !hasTalent(state, node.requires)) return 'prerequisite';
  const branchGate = talentBranchGate(state.unlockedTalents, node);
  if (branchGate) return branchGate;
  if (state.talentPoints < node.cost) return 'points';
  return 'available';
}

export function unlockTalent(state: GameState, nodeId: string) {
  if (!Object.hasOwn(TALENT_MAP, nodeId)) return null;
  const node = TALENT_MAP[nodeId];
  if (talentUnlockStatus(state, node) !== 'available') return null;
  return { talentPoints: state.talentPoints - node.cost, unlockedTalents: [...state.unlockedTalents, node.id] };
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
  return { spirit: state.spirit - cost, talentPoints: state.talentPointsEarned, unlockedTalents: [],
    talentRespecs: state.talentRespecs + 1 };
}

export function primaryTalentWish(state: GameState) {
  const invested = new Map<TalentBranch, number>();
  for (const id of state.unlockedTalents) {
    const node = TALENT_MAP[id];
    if (node.branch !== 'path' && node.branch !== 'hybrid') invested.set(node.branch, (invested.get(node.branch) ?? 0) + node.cost);
  }
  const main = [...invested].sort((left, right) => right[1] - left[1])[0];
  return main ? TALENT_BRANCHES[main[0]].archetype : null;
}

export function spiritResonance(state: GameState) {
  return hasTalent(state, 'spirit_unified') ? 1 + .12 * SPIRIT_RESONANCE_TIERS.filter((tier) => state.spirit >= tier).length : 1;
}

export const goldenPill = (state: Pick<GameState, 'unlockedTalents'>) => hasTalent(state, 'alchemy_gold');
