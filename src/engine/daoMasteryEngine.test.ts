import type { GameState, SingularityId } from '../types/game';
import { expect, it } from 'vitest';
import { DAO_IDS, DAO_LADDER, DAO_MIN_REALMS } from '../data/daoLadder';
import { DAO_MASTERY_EXP_THRESHOLDS } from '../data/playerLoopContract';
import { advanceDaoDay, daoMasteryDetail, daoNaturalTierCapForRealm, daoExpToTier, daoMasteryProgress, grantDaoPracticeExpPatch, readDaoMastery, DAO_PRACTICE_XP_EVENTS } from './daoMasteryEngine';
import { daoTier, daoTierDetail } from './daoLadderEngine';
import { getEffectiveCapsWithDao } from './realmCapEngine';
import { createGrandInitialState, parseSave, serializeSave } from './saveEngine';

// 构造已入账的边界存档；业务事件一律通过共享学额。
function settled(s: GameState, id: SingularityId, exp: number) {
  const daoMastery = { exp: { [id]: exp }, naturalTier: { [id]: daoExpToTier(exp) } };
  return advanceDaoDay({ ...s, daoMastery }, 0);
}

const base = { ...createGrandInitialState(123), realmIndex: 8 };
it.each(DAO_IDS)('%s 七重均有实证、最低境界和实践入口', id => {
  expect(DAO_LADDER[id].maxTier).toBe(7);
  expect(DAO_LADDER[id].tiers).toHaveLength(7);
  expect(DAO_MIN_REALMS[id]).toHaveLength(7);
  expect(Object.values(DAO_PRACTICE_XP_EVENTS[id]).every(x => x > 0)).toBe(true);
  for (const t of [5, 6, 7] as const) {
    const d = daoTierDetail({ ...base, realmIndex: 10 }, id, t);
    expect(d.checklist.length).toBeGreaterThan(0);
    expect(d.realmMet).toBe(true);
    if (t === 7) expect(d.needsExam).toBe(true);
  }
});
it.each(DAO_MASTERY_EXP_THRESHOLDS.map((exp, tier) => ({ exp, tier })))('阈值 $exp 翻到 $tier 重', ({ exp, tier }) => {
  expect(daoExpToTier(exp - 1)).toBe(Math.max(0, tier - 1));
  const p = settled(base, 'gear_soul', exp);
  const result = daoMasteryProgress(p, 'gear_soul');
  expect(result).toMatchObject({ exp, tier, progress: tier === 7 ? 1 : 0, nextThreshold: DAO_MASTERY_EXP_THRESHOLDS[tier + 1] ?? null });
  expect(daoTier({ ...base, ...p }, 'gear_soul')).toBe(tier);
});
it('考官与自然取高，历世不回退，进度按本阶区间计算', () => {
  const s = { ...base, daoTiers: { gear_soul: 5 }, everDaoTiers: { gear_soul: 6 } };
  expect(daoTier(s, 'gear_soul')).toBe(5);
  const next = { ...s, ...settled(s, 'gear_soul', 260) };
  expect(daoMasteryProgress(next, 'gear_soul').progress).toBe(.5);
  expect(daoTier(next, 'gear_soul')).toBe(5);
  expect(next.everDaoTiers.gear_soul).toBe(6);
  expect(readDaoMastery(s).exp).toEqual({});
  expect(settled(next, 'gear_soul', 90000).everDaoTiers.gear_soul).toBe(7);
});
it.each([NaN, Infinity, -1, 0])('非法经验 %s 不覆写已得经验', n => {
  const s = { ...base, ...settled(base, 'sect_court', 133) };
  expect(grantDaoPracticeExpPatch(s, 'sect_court', n, 'dispatch').daoMastery).toEqual(s.daoMastery);
});
it.each([1, 5])('悟道碑与掌天青瓶 %i 星只给丹阵双倍通道', stars => {
  const s = { ...base, reincarnationArtifacts: { owned: { heaven_palm_bottle: stars, primordial_dao_stele: stars }, pendingChoices: [] } };
  for (const id of DAO_IDS) {
    const both = id === 'alchemy_sage' || id === 'cave_world';
    expect(grantDaoPracticeExpPatch(s, id, 100, Object.keys(DAO_PRACTICE_XP_EVENTS[id])[0], undefined, 1)
      .daoMastery.study?.demand[id]).toBe(stars === 1 ? both ? 360 : 200 : both ? 640 : 320);
  }
});
it('自然经验跳过四重时保留可装配权，不覆盖或重复添加已有配印', () => {
  const s = { ...base, ...settled(base, 'gear_soul', 13500) };
  expect(s.awakenedSingularities).toEqual(['gear_soul']);
  expect(s.activeSingularities).toEqual(base.activeSingularities);
  const again = { ...s, ...grantDaoPracticeExpPatch(s, 'gear_soul', 48, 'stage') };
  expect(again.awakenedSingularities).toEqual(['gear_soul']);
  expect(again.everAwakenedSingularities).toEqual(['gear_soul']);
});

it.each(DAO_IDS)('%s 跨境才释放溢出经验，渡劫时同步觉醒，历史原始阶位可往返', id => {
  const early = { ...base, realmIndex: 1 };
  const s = { ...early, ...settled(early, id, 90000) };
  expect(s.awakenedSingularities).toEqual([]);
  expect(s.everDaoTiers[id]).toBe(2);
  const restored = parseSave(serializeSave(s))!;
  expect(restored.daoMastery).toEqual(s.daoMastery);
  [2, 2, 3, 3, 4, 5, 6, 6, 7, 7, 7, 7].forEach((cap, realmIndex) => {
    const next = { ...restored, realmIndex };
    expect(daoNaturalTierCapForRealm(realmIndex)).toBe(cap);
    expect(daoTier(next, id)).toBe(cap);
    expect(daoMasteryDetail(next, id)).toEqual({ exp: 90000, rawNaturalTier: 7, cappedNaturalTier: cap,
      examTier: 0, effectiveTier: cap, realmCap: cap, cappedByRealm: cap < 7, nextThreshold: null, progress: 1, achievedViaNatural: true });
    const after = { ...next, ...grantDaoPracticeExpPatch(next, 'meridian_innate', 450, 'tribulation') };
    expect(after.awakenedSingularities.includes(id)).toBe(cap >= 4);
  });
});

it('炼气圆满循环强化到上限并推完 49 关，再重复刷关也只破一阶', () => {
  const s = { ...base, realmIndex: 1 };
  const xp = DAO_PRACTICE_XP_EVENTS.gear_soul;
  let level = 0;
  for (let stage = 1; stage <= 49; ++stage) {
    Object.assign(s, grantDaoPracticeExpPatch(s, 'gear_soul', xp.stage, 'stage'));
    while (level < getEffectiveCapsWithDao(s).weaponLevelCap) {
      Object.assign(s, grantDaoPracticeExpPatch(s, 'gear_soul', xp.enhance, 'enhance'));
      level++;
    }
    expect(daoTier(s, 'gear_soul')).toBeLessThanOrEqual(2);
  }
  expect(s.daoMastery?.study?.demand.gear_soul).toBe(49 * 48 + level * 36);
  Object.assign(s, advanceDaoDay(s, 86400));
  expect(s.daoMastery?.exp.gear_soul).toBe(1440 + 1260);
  Object.assign(s, grantDaoPracticeExpPatch(s, 'gear_soul', 4800, 'stage'));
  expect(level).toBe(25);
  expect(getEffectiveCapsWithDao(s).weaponLevelCap).toBe(30);
  expect(daoTier(s, 'gear_soul')).toBe(2);
  expect(s.awakenedSingularities).toEqual([]);
});
