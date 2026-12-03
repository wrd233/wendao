import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { HIDDEN_PILLS } from '../data/pills';
import { SINGULARITIES } from '../data/singularities';
import type { DaoClue, GameState, SingularityId } from '../types/game';
import { chosenStarPalaces, grantStarCore, starCoreForClue } from './constellationEngine';
import { daoTier } from './daoLadderEngine';

export const PROOF_PRIVILEGES: Record<SingularityId, string> = {
  alchemy_sage: '开炉得一条未学残方的暗语，异火首炉必稳。',
  market_tycoon: '黑市首件奇货必有鉴真线索，博古架提早开一席。',
  gear_soul: '开阁得三十器魄与异源器魂线索。',
  cave_world: '开府得寻龙交汇位，首座多格奇观免图纸与灵石。',
  meridian_innate: '开脉即见周天真纹，可一键换回上路行气。',
  talent_sovereign: '开盘得流星残光，择宫后循光取核，另有一次免费洗星。',
  sect_court: '分身初出即见游历秘闻，开山免灵石。',
};

export function availableDaoProofs(state: GameState) {
  return DAO_IDS.filter((id) => daoTier(state, id) >= 3)
    .sort((a, b) => daoTier(state, b) - daoTier(state, a));
}

export function daoProofName(state: GameState, id: SingularityId) {
  return DAO_LADDER[id].tiers[daoTier(state, id) - 1][0];
}

export function carriesUnusedProof(state: Pick<GameState, 'carriedProofId' | 'daoEvidence'>, id: SingularityId) {
  return state.carriedProofId === id && !state.daoEvidence.carriedProofSpent;
}

export function caveClueAnchor(state: Pick<GameState, 'caveLeylines'>) {
  const inner = state.caveLeylines.find(({ row, col }) => row > 0 && row < 4 && col > 0 && col < 4);
  return inner ? { row: inner.row, col: inner.col } : { row: 1, col: 1 };
}

export function unlockCarriedProof(state: GameState): Partial<GameState> {
  const dao = state.carriedProofId;
  if (!dao) return {};
  if (state.daoEvidence.carriedProofOpened) {
    if (dao !== 'talent_sovereign') return {};
    const clue = state.daoClues.find((item) => item.dao === dao && !item.starCoreId && !item.verified);
    if (!clue || !chosenStarPalaces(state).length) return {};
    const starCoreId = starCoreForClue(state);
    return {
      daoClues: state.daoClues.map((item) => item === clue ? { ...clue, starCoreId } : item),
      ownedStarCores: grantStarCore(state, starCoreId),
    };
  }
  const system = dao === 'sect_court' ? 'clones' : SINGULARITIES[dao].system;
  if (!state.unlockedSystems.includes(system)) return {};

  const patch: Partial<GameState> = { daoEvidence: { ...state.daoEvidence, carriedProofOpened: true } };
  const existing = state.daoClues;
  const clues: DaoClue[] = [];
  switch (dao) {
    case 'alchemy_sage': {
      const recipe = HIDDEN_PILLS.find(({ id }) => !state.learnedRecipes.includes(id));
      if (recipe) clues.push({ dao, source: 'cave', recipeId: recipe.id, verified: false });
      break;
    }
    case 'gear_soul':
      patch.relicEssence = state.relicEssence + 30;
      clues.push({ dao, source: 'combat', verified: false });
      break;
    case 'cave_world':
      clues.push({ dao, source: 'cave', anchor: caveClueAnchor(state), verified: false });
      break;
    case 'meridian_innate':
      clues.push({ dao, source: 'cave', verified: false });
      break;
    case 'talent_sovereign': {
      const starCoreId = chosenStarPalaces(state).length ? starCoreForClue(state) : undefined;
      clues.push({ dao, source: 'combat', starCoreId, verified: false });
      if (starCoreId) patch.ownedStarCores = grantStarCore(state, starCoreId);
      break;
    }
    case 'sect_court':
      clues.push({ dao, source: 'clones', verified: false });
      break;
    case 'market_tycoon':
      break;
  }
  if (clues.length) patch.daoClues = [...existing, ...clues.filter((clue) => !existing.some((item) => item.dao === dao && item.source === clue.source))];
  return patch;
}
