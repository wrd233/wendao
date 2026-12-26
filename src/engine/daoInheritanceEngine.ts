import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { HIDDEN_PILLS } from '../data/pills';
import { SINGULARITIES } from '../data/singularities';
import type { DaoClue, GameState, SingularityId } from '../types/game';
import { chosenStarPalaces, grantStarCore, starCoreForClue } from './constellationEngine';
import { daoTier } from './daoLadderEngine';

export const PROOF_PRIVILEGES: Record<SingularityId, string> = {
  alchemy_sage: '丹房开炉直接送 1 条未学隐藏古方提示，本世首炉异火必稳不炸炉。',
  market_tycoon: '黑市首件奇货必带半价奇匣线索，博古架提早多开 1 个展位。',
  gear_soul: '藏剑阁开局直接领 30 器魄，并送 1 条可多拿 25 器魄的器魂线索。',
  cave_world: '洞府开局直接标出奇观交汇格，第 1 座多格奇观免图纸、免灵石直造。',
  meridian_innate: '经脉开局直接点亮 1 条真纹，并支持一键切回上一世的大周天路线。',
  talent_sovereign: '星盘开局送 1 枚本宫星核线索，另附 1 次免费重置星盘。',
  sect_court: '分身首趟游历必出宗门秘闻，化神立宗直接免除 3,200 灵石开山费。',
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
