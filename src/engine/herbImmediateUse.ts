import { HERB_MAP } from '../data/herbs';
import { getRealmByIndex } from '../data/realms';
import { computeDerivedStats } from './modifierEngine';
import { isResourceSinkUnlocked } from './equipmentDisclosure';
import type { GameState } from '../types/game';

export type HerbImmediateMode = 'qi' | 'stones';

export interface HerbConversionPreview {
  herbId: string;
  mode: HerbImmediateMode;
  count: number;
  owned: number;
  ok: boolean;
  reason?: 'cave-locked' | 'unknown-herb' | 'insufficient-herbs' | 'invalid-count';
  qiGain: number;
  stonesGain: number;
  /** 金丹开丹房后入炉炼丹的等效价值倍率提示（如 3 表示炼丹价值约为直用的 3 倍） */
  alchemyValueMultiplier: number;
  alchemyUnlocked: boolean;
}

export const ALCHEMY_VALUE_MULTIPLIER = 3;

export function previewHerbImmediateUse(
  state: GameState, herbId: string, mode: HerbImmediateMode, count = 1,
): HerbConversionPreview {
  const herb = Object.hasOwn(HERB_MAP, herbId) ? HERB_MAP[herbId] : undefined;
  const owned = herb ? state.herbs[herbId] ?? 0 : 0;
  const reason = !herb ? 'unknown-herb' : !isResourceSinkUnlocked(state, 'herb') ? 'cave-locked'
    : !Number.isSafeInteger(count) || count < 1 ? 'invalid-count' : count > owned ? 'insufficient-herbs' : undefined;
  const preview: HerbConversionPreview = {
    herbId, mode, count, owned, ok: !reason, ...(reason && { reason }), qiGain: 0, stonesGain: 0,
    alchemyValueMultiplier: ALCHEMY_VALUE_MULTIPLIER,
    alchemyUnlocked: state.realmIndex >= 4 || state.unlockedSystems.includes('alchemy'),
  };
  if (reason || !herb) return preview;
  if (mode === 'stones') preview.stonesGain = herb.sellValue * count;
  else {
    // Price each plant separately so splitting a batch gives no advantage.
    const seconds = { common: 150, rare: 210, epic: 300, mythic: 450 }[herb.rarity];
    const cap = getRealmByIndex(state.realmIndex).qiCap;
    const rate = computeDerivedStats(state).qiPerSec;
    preview.qiGain = count * Math.max(1, Math.round(Math.min(rate, cap / 3000) * seconds));
  }
  return preview;
}

export function applyHerbImmediateUsePatch(
  state: GameState, herbId: string, mode: HerbImmediateMode, count = 1,
): Partial<GameState> | null {
  const preview = previewHerbImmediateUse(state, herbId, mode, count);
  if (!preview.ok) return null;
  const herbs = { ...state.herbs };
  if (preview.owned === count) delete herbs[herbId];
  else herbs[herbId] -= count;
  return mode === 'qi' ? { herbs, qi: state.qi + preview.qiGain }
    : { herbs, spiritStones: state.spiritStones + preview.stonesGain };
}
