import { DAO_MASTERY_EXP_THRESHOLDS as thresholds, type DaoMasteryState } from '../data/playerLoopContract';
import type { GameState, SingularityId } from '../types/game';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';

type Practice = Pick<GameState, 'realmIndex' | 'daoMastery' | 'everDaoTiers' | 'daoTiers' | 'reincarnationArtifacts'> &
  Partial<Pick<GameState, 'awakenedSingularities' | 'everAwakenedSingularities'>>;

export function readDaoMastery(state: Pick<GameState, 'daoMastery'>): DaoMasteryState {
  return state.daoMastery ?? { exp: {}, naturalTier: {} };
}

export function daoNaturalTierCapForRealm(realmIndex: number): number {
  return realmIndex <= 1 ? 2 : realmIndex <= 3 ? 3 : realmIndex === 4 ? 4 : realmIndex === 5 ? 5 : realmIndex <= 7 ? 6 : 7;
}

export function effectiveDaoTier(state: Partial<Practice>, id: SingularityId) {
  const exp = state.daoMastery?.exp[id];
  const natural = exp === undefined ? state.daoMastery?.naturalTier[id] ?? 0 : daoExpToTier(exp);
  return Math.max(state.daoTiers?.[id] ?? 0, Math.min(natural, daoNaturalTierCapForRealm(state.realmIndex ?? 0)));
}

export function daoMasteryDetail(state: Pick<GameState, 'realmIndex' | 'daoTiers' | 'daoMastery'>, dao: SingularityId) {
  const { exp, tier: rawNaturalTier, nextThreshold, progress } = daoMasteryProgress(state, dao);
  const realmCap = daoNaturalTierCapForRealm(state.realmIndex);
  const cappedNaturalTier = Math.min(rawNaturalTier, realmCap);
  const examTier = state.daoTiers[dao] ?? 0;
  return { exp, rawNaturalTier, cappedNaturalTier, examTier, effectiveTier: Math.max(examTier, cappedNaturalTier),
    realmCap, cappedByRealm: rawNaturalTier > realmCap, nextThreshold, progress, achievedViaNatural: cappedNaturalTier > examTier };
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
  gear_soul: { stage: 12, enhance: 16, star: 120, swordTrial: 400, raid: 80 },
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
  // V21 校验 naturalTier 与原始经验一一对应。破境后的渡劫结算也会经过这里，重算所有道的生效上限。
  const daoMastery = { exp: { ...current.exp, [dao]: exp }, naturalTier: { ...current.naturalTier, [dao]: daoExpToTier(exp) } };
  const everDaoTiers = { ...ever };
  const awaken: SingularityId[] = [];
  const cap = daoNaturalTierCapForRealm(state.realmIndex);
  for (const id of Object.keys(daoMastery.exp) as SingularityId[]) {
    const natural = Math.min(daoExpToTier(daoMastery.exp[id] ?? 0), cap);
    everDaoTiers[id] = Math.max(ever[id] ?? 0, state.daoTiers[id] ?? 0, natural);
    if (natural >= 4 && state.awakenedSingularities && !state.awakenedSingularities.includes(id)) awaken.push(id);
  }
  return {
    ...(awaken.length > 0 && {
      awakenedSingularities: [...state.awakenedSingularities!, ...awaken],
      everAwakenedSingularities: [...new Set([...(state.everAwakenedSingularities ?? []), ...awaken])],
    }),
    daoMastery, everDaoTiers,
  };
}
