import { DAO_MASTERY_EXP_THRESHOLDS as thresholds, WORLD_BOSS_RAID_DURATION_SEC, type DaoStudy, type DaoMasteryState } from '../data/playerLoopContract';
import type { GameState, SingularityId } from '../types/game';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';

import { allocateStudy, FIRST_PROOFS, openStudy, passiveStudy, recordDemand, settleStudyTime } from './progressionEconomy/daoStudy';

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

export const DAO_PRACTICE_XP_EVENTS = {
  gear_soul: { stage: 48, enhance: 36, star: 180, raid: 160 },
  talent_sovereign: { call: 12, promote: 180, gu: 60, aperture: 150, lead: 56, raid: 160 },
  cave_world: { formation: 180 },
  alchemy_sage: { brew: 50, suppress: 140, battlePill: 65 },
  meridian_innate: { node: 190, temper: 80, tribulation: 450 },
  market_tycoon: { buy: 72, lockPurchase: 72, appraisal: 420 },
  sect_court: { disciple: 120, dispatch: 48 },
} as const satisfies Record<SingularityId, Record<string, number>>;

// 同一局的带队与讨伐只在剑道折算一次。抽卡、买物等消耗不生成额外练习时间。
const secondsPerResult: Partial<Record<SingularityId, Record<string, number>>> = {
  gear_soul: { stage: 45, raid: WORLD_BOSS_RAID_DURATION_SEC },
  alchemy_sage: { brew: 40 }, meridian_innate: { temper: 25 },
  market_tycoon: { appraisal: 600 }, sect_court: { dispatch: 25 },
};

export function grantDaoPracticeExpPatch(state: Practice, dao: SingularityId, rawExp: number, source: string,
    unique?: string, count?: number) {
  const current = readDaoMastery(state);
  const book = current.study ?? openStudy();
  const weight = (DAO_PRACTICE_XP_EVENTS[dao] as Record<string, number>)?.[source];
  const units = count ?? rawExp / weight;
  if (!Number.isFinite(rawExp) || rawExp <= 0 || !weight || !Number.isSafeInteger(units) || units <= 0)
    return { daoMastery: current, everDaoTiers: state.everDaoTiers };
  const bonus = readArtifactAggregateBonuses(state);
  const mult = bonus.daoExpMult * (dao === 'cave_world' || dao === 'alchemy_sage' ? bonus.alchemyFormationExpMult : 1);
  const demand = recordDemand(book, dao, Math.floor(rawExp * mult + 1e-8),
    (secondsPerResult[dao]?.[source] ?? 0) * units, unique && source + ':' + unique);
  if (book === demand) return { daoMastery: current, everDaoTiers: state.everDaoTiers };
  return publish(state, allocateStudy(demand));
}

export function grantFirstProof(state: Practice, dao: SingularityId, evidence: readonly string[]) {
  const current = readDaoMastery(state);
  const book = current.study ?? openStudy();
  const [limit, xp] = FIRST_PROOFS[dao];
  const old = book.first[dao] ?? [];
  const ids = [...new Set([...old, ...evidence])].slice(0, limit);
  if (ids.length === old.length) return { daoMastery: current, everDaoTiers: state.everDaoTiers };
  return publish(state, { study: { ...book, first: { ...book.first, [dao]: ids } },
    gains: { [dao]: (ids.length - old.length) * xp } });
}

export function advanceDaoDay(state: Practice, seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0)
    return { daoMastery: readDaoMastery(state), everDaoTiers: state.everDaoTiers };
  return publish(state, settleStudyTime(state.daoMastery?.study ?? openStudy(), seconds));
}

export function backgroundDaoPatch(state: Practice, seconds: number, trips?: number) {
  if (!Number.isFinite(seconds) || seconds <= 0 || trips !== undefined && (!Number.isSafeInteger(trips) || trips < 0))
    return { daoMastery: readDaoMastery(state), everDaoTiers: state.everDaoTiers };
  return publish(state, passiveStudy(state.daoMastery?.study ?? openStudy(), seconds, trips));
}

function publish(state: Practice, { study, gains }: { study: DaoStudy; gains: DaoStudy['demand'] }) {
  const current = readDaoMastery(state);
  const ever = state.everDaoTiers;
  const daoMastery = { study, exp: { ...current.exp }, naturalTier: { ...current.naturalTier } };
  for (const dao of Object.keys(gains) as SingularityId[]) {
    if (!gains[dao]) continue;
    const exp = (current.exp[dao] ?? 0) + gains[dao]!;
    daoMastery.exp[dao] = exp;
    daoMastery.naturalTier[dao] = daoExpToTier(exp);
  }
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
