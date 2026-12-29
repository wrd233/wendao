import { DAO_MASTERY_EXP_THRESHOLDS as thresholds, type DaoMasteryState } from '../data/playerLoopContract';
import type { GameState, SingularityId } from '../types/game';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';

type Practice = Pick<GameState, 'daoMastery' | 'everDaoTiers' | 'daoTiers' | 'reincarnationArtifacts'> &
  Partial<Pick<GameState, 'awakenedSingularities' | 'everAwakenedSingularities'>>;

export function readDaoMastery(state: Pick<GameState, 'daoMastery'>): DaoMasteryState {
  return state.daoMastery ?? { exp: {}, naturalTier: {} };
}

export function effectiveDaoTier(state: Partial<Practice>, id: SingularityId) {
  return Math.max(state.daoTiers?.[id] ?? 0, state.daoMastery?.naturalTier[id] ?? 0);
}

export function daoExpToTier(exp: number): number {
  let tier = 0;
  while (tier + 1 < thresholds.length && exp >= thresholds[tier + 1]) tier++;
  return tier;
}

export function daoMasteryProgress(state: Pick<GameState, 'daoMastery'>, dao: SingularityId) {
  const exp = readDaoMastery(state).exp[dao] ?? 0;
  const tier = daoExpToTier(exp);
  const nextThreshold = thresholds[tier + 1] ?? null;
  return { exp, tier, nextThreshold, progress: nextThreshold === null ? 1 :
    (exp - thresholds[tier]) / (nextThreshold - thresholds[tier]) };
}

// 每个事件按实际付费次数、已过关数或已经结算的有效小时计。预览、失败和重复领奖不入账。
export const DAO_PRACTICE_XP_EVENTS = {
  gear_soul: { stage: 32, enhance: 48, star: 200, swordTrial: 500, raid: 96 },
  talent_sovereign: { starter: 120, call: 18, promote: 180, gu: 60, aperture: 150, engrave: 12, lead: 12, raid: 120 },
  // 每日有效 12 小时，约 17 个完整练功日抵达 9 万。跨世重布和丹阵神器分别扣减、加速。
  cave_world: { formation: 120, practiceHour: 450, defense: 450 },
  alchemy_sage: { brew: 20, suppress: 60, consume: 12, discover: 200, battlePill: 30 },
  meridian_innate: { node: 150, cycle: 30, temper: 48, tribulation: 300 },
  market_tycoon: { buy: 16, sell: 8, lockPurchase: 64, appraisal: 420 },
  sect_court: { disciple: 80, dispatch: 60, vein: 360 },
} as const satisfies Record<SingularityId, Record<string, number>>;

export function grantDaoPracticeExpPatch(state: Practice, dao: SingularityId, rawExp: number, _source?: string) {
  const current = readDaoMastery(state);
  const ever = state.everDaoTiers;
  if (!Number.isFinite(rawExp) || rawExp <= 0 || !Object.hasOwn(DAO_PRACTICE_XP_EVENTS, dao))
    return { daoMastery: current, everDaoTiers: ever };
  const bonus = readArtifactAggregateBonuses(state);
  const mult = bonus.daoExpMult * (dao === 'cave_world' || dao === 'alchemy_sage' ? bonus.alchemyFormationExpMult : 1);
  const exp = Math.min(Number.MAX_SAFE_INTEGER, (current.exp[dao] ?? 0) + Math.floor(rawExp * mult + 1e-8));
  const tier = daoExpToTier(exp);
  // 自然轨越过四重也须有可装配的印，否则取高后旧阶途已无法再领四重奖励。保留玩家当前配印。
  const awaken = tier >= 4 && state.awakenedSingularities && !state.awakenedSingularities.includes(dao);
  return {
    ...(awaken && {
      awakenedSingularities: [...state.awakenedSingularities!, dao],
      everAwakenedSingularities: [...new Set([...(state.everAwakenedSingularities ?? []), dao])],
    }),
    daoMastery: { exp: { ...current.exp, [dao]: exp }, naturalTier: { ...current.naturalTier, [dao]: tier } },
    everDaoTiers: { ...ever, [dao]: Math.max(ever[dao] ?? 0, effectiveDaoTier(state, dao), tier) },
  };
}
