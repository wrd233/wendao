import { DAO_MASTERY_EXP_THRESHOLDS } from '../../data/playerLoopContract';
import * as daoMasteryEngine from '../../engine/daoMasteryEngine';
import type { GameState, SingularityId } from '../../types/game';

export interface DaoMasteryView {
  exp: number;
  rawNaturalTier: number;
  cappedNaturalTier: number;
  examTier: number;
  effectiveTier: number;
  realmCap: number;
  cappedByRealm: boolean;
  nextThreshold: number | null;
  progress: number;
  achievedViaNatural: boolean;
}

type DaoMasteryEngineWithDetail = typeof daoMasteryEngine & {
  daoNaturalTierCapForRealm?: (realmIndex: number) => number;
  daoMasteryDetail?: (
    state: Pick<GameState, 'realmIndex' | 'daoTiers' | 'daoMastery'>,
    dao: SingularityId,
  ) => DaoMasteryView;
};

/** 兼容层：若 Codex 已合入 daoNaturalTierCapForRealm 则直接透传，否则按冻结契约（标准 + 高肝跨 1 阶）计算 */
export function realmNaturalDaoCap(realmIndex: number): number {
  const api = daoMasteryEngine as DaoMasteryEngineWithDetail;
  if (typeof api.daoNaturalTierCapForRealm === 'function') {
    return api.daoNaturalTierCapForRealm(realmIndex);
  }
  if (realmIndex <= 1) return 2; // 炼气：标准 1 阶 + 高肝跨 1 阶 = 最高 2 阶
  if (realmIndex <= 3) return 3; // 筑基：最高 3 阶
  if (realmIndex === 4) return 4; // 金丹：最高 4 阶（宗师）
  if (realmIndex === 5) return 5; // 元婴：最高 5 阶
  if (realmIndex <= 7) return 6; // 化神：最高 6 阶
  return 7; // 炼虚及以上：开放至 7 阶尊者
}

/** 兼容层：优先使用 Codex 导出的 daoMasteryDetail，合入前提供完全一致的前端只读视图 */
export function readDaoMasteryView(
  state: Pick<GameState, 'realmIndex' | 'daoTiers' | 'daoMastery'>,
  dao: SingularityId,
): DaoMasteryView {
  const api = daoMasteryEngine as DaoMasteryEngineWithDetail;
  if (typeof api.daoMasteryDetail === 'function') {
    return api.daoMasteryDetail(state, dao);
  }
  const exp = daoMasteryEngine.readDaoMastery(state).exp[dao] ?? 0;
  const rawNaturalTier = daoMasteryEngine.daoExpToTier(exp);
  const realmCap = realmNaturalDaoCap(state.realmIndex);
  const cappedNaturalTier = Math.min(rawNaturalTier, realmCap);
  const examTier = state.daoTiers?.[dao] ?? 0;
  const effectiveTier = Math.max(examTier, cappedNaturalTier);
  const cappedByRealm = rawNaturalTier > realmCap;
  const nextIdx = Math.min(DAO_MASTERY_EXP_THRESHOLDS.length - 1, rawNaturalTier + 1);
  const nextThreshold = rawNaturalTier + 1 < DAO_MASTERY_EXP_THRESHOLDS.length
    ? DAO_MASTERY_EXP_THRESHOLDS[nextIdx]
    : null;
  const floorExp = DAO_MASTERY_EXP_THRESHOLDS[rawNaturalTier] ?? 0;
  const progress = nextThreshold === null
    ? 1
    : Math.max(0, Math.min(1, (exp - floorExp) / Math.max(1, nextThreshold - floorExp)));
  return {
    exp,
    rawNaturalTier,
    cappedNaturalTier,
    examTier,
    effectiveTier,
    realmCap,
    cappedByRealm,
    nextThreshold,
    progress,
    achievedViaNatural: cappedNaturalTier > examTier,
  };
}
