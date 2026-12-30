import { CAVE_BUILDING_MAP, POCKET_CORE_BUILDING } from '../data/buildings';
import { PILL_MAP } from '../data/pills';
import { GOLDEN_CORE_REALM_INDEX } from '../data/realms';
import type { GameState } from '../types/game';
import { canUseCaveBlueprint } from './caveBlueprint';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { daoTier } from './daoLadderEngine';
import { pocketCoresUnlocked } from './progressionUnlocks';

/** Temporary scene requests are not save data. A visit never grants a skill or spends an item. */
export interface CraftVisit {
  history?: boolean;
  generating?: boolean;
  tab?: string | null;
  guide?: string | null;
  sheet?: string | null;
}

// Reincarnation can lower the current tier. Keep a familiar entrance visible;
// affordability, realm requirements and every write remain the engine's job.
function knownTier(state: GameState, id: 'market_tycoon' | 'cave_world' | 'alchemy_sage') {
  const seal = state.awakenedSingularities.includes(id) || state.everAwakenedSingularities.includes(id)
    || state.legacyV20Privileges?.fullSeals.includes(id);
  return Math.max(daoTier(state, id), state.everDaoTiers[id] ?? 0, seal ? 4 : 0);
}

export function marketDisclosure(state: GameState, { tab, guide, sheet, history }: CraftVisit = {}) {
  const tier = knownTier(state, 'market_tycoon');
  const { bazaar, gacha } = state;
  const hasDrawn = gacha.totalDraws > 0 || gacha.pityEpic > 0 || gacha.pityMythic > 0
    || !!gacha.upRelicId || !!gacha.upTechniqueId || gacha.upMissRelic > 0 || gacha.upMissTechnique > 0;

  // A common stall's “black market oddity” is not the Night Ferry.
  // Keep the selected stop while spending the last token or closing a guide.
  const night = tier >= 2 || state.realmIndex >= GOLDEN_CORE_REALM_INDEX || !!bazaar.ghost
      || tab === 'night' || guide === 'market-night' || sheet === 'market:night';
  return {
    night,
    appraisal: night || !!history || !!state.daoEvidence.lockedPurchase || (state.daoEvidence.marketPokerWins ?? 0) > 0
      || guide === 'market-appraisal' || sheet === 'market:appraisal',
    gathering: tier >= 3 || !!bazaar.gathering
      || tab === 'gathering' || guide === 'market-gathering' || sheet === 'market:gathering',
    seeking: tier >= 4 || state.immortalSeekTokens > 0 || gacha.heavenShards > 0 || hasDrawn
      || tab === 'seeking' || guide === 'market-gacha' || sheet === 'market:exchange'
      || sheet === 'market:up:technique' || sheet === 'market:up:relic',
  };
}

const isPlan = (id?: string | null) => !!id && !!CAVE_BUILDING_MAP[id]?.blueprint;

export function caveDisclosure(state: GameState, { guide, sheet, history, generating }: CraftVisit = {}) {
  const tier = knownTier(state, 'cave_world');
  const { caveGrid, daoEvidence: proof } = state;
  const expanded = tier >= 3 || pocketCoresUnlocked(state) || caveGrid.length >= 6
    || state.pocketCores.length > 0 || proof.sealedCore !== undefined || !!proof.secondaryCycle
    || caveGrid.some(row => row.some(cell => cell.buildingId === POCKET_CORE_BUILDING));
  const plans = expanded || tier >= 2 || !!state.caveBlueprint || canUseCaveBlueprint(state)
    || !!proof.placedWonder || !!proof.wonderAtCrossing || carriesUnusedProof(state, 'cave_world')
    || state.daoClues.some(clue => clue.dao === 'cave_world')
    || Object.entries(state.bazaar.blueprints).some(([id, count]) => count > 0 && isPlan(id))
    || caveGrid.some(row => row.some(cell => isPlan(cell.buildingId)));

  return {
    defense: plans || !!generating || !!history || (proof.caveTdStars ?? 0) > 0 || guide === 'cave-defense' || sheet === 'cave:defense',
    wonders: plans || guide === 'cave-wonders' || sheet === 'cave:wonders'
      || (!!guide?.startsWith('cave-building-') && isPlan(guide.slice('cave-building-'.length)))
      || (!!sheet?.startsWith('cave:building:') && isPlan(sheet.slice('cave:building:'.length))),
    blueprints: plans || sheet === 'cave:blueprint',
    expansion: expanded || guide === 'cave-expansion' || sheet === 'cave:expansion',
    pocket: expanded || guide === 'pocket-seal' || guide === 'pocket-prepare' || !!guide?.startsWith('pocket-place-')
      || sheet === 'cave:pocket' || sheet === 'cave:pocket-confirm' || !!sheet?.startsWith('cave:pocket-core:'),
  };
}

export function alchemyDisclosure(state: GameState, { guide, sheet }: CraftVisit = {}) {
  const tier = knownTier(state, 'alchemy_sage');
  const { alchemy: { batch, selectedRecipeId }, daoEvidence: proof } = state;
  const selected = PILL_MAP[selectedRecipeId];
  // “火候遗痕” belongs to a failed trial, not to the two-herb recipe clues.
  const experiments = tier >= 2 || !!proof.experimentalRecipes?.length || !!batch?.experiment
    || !!selected?.hidden || state.learnedRecipes.some(id => PILL_MAP[id]?.hidden)
    || carriesUnusedProof(state, 'alchemy_sage')
    || state.daoClues.some(clue => clue.dao === 'alchemy_sage' && clue.source !== 'alchemy')
    || guide === 'alchemy-experiment' || guide === 'alchemy-clues'
    || sheet === 'alchemy:experiment' || sheet === 'alchemy:clues';

  const advanced = tier >= 3 || !!state.spiritFire || !!state.inheritedSpiritFire
    || state.spiritFires.length > 0 || state.discoveredSpiritFires.length > 0 || !!batch?.spiritFire
    || !!batch?.mutationTrial || !!proof.potionTrials || !!proof.failedPotionTrials || !!proof.fireBrews
    || state.daoClues.some(clue => clue.dao === 'alchemy_sage' && clue.source === 'alchemy')
    || state.battlePillSlots.some(Boolean) || !!selected?.battleOnly || (!!batch && !!PILL_MAP[batch.recipeId]?.battleOnly)
    || Object.entries(state.pills).some(([id, count]) => count > 0 && PILL_MAP[id]?.battleOnly)
    || guide === 'alchemy-fires' || !!guide?.startsWith('alchemy-battle-')
    || sheet === 'alchemy:fires' || !!sheet?.startsWith('alchemy:fire:') || !!sheet?.startsWith('alchemy:battle:');

  return { experiments, advanced };
}
