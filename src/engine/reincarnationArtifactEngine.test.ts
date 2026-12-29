import { expect, it } from 'vitest';
import { REINCARNATION_ARTIFACTS, REINCARNATION_GATE_SPECS, ARTIFACT_UPGRADE_CRYSTAL_COST } from '../data/playerLoopContract';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { canReincarnate, resetMortalLife, playerLoopRebirthPatch, recoverOldDomainPatch } from './prestigeEngine';
import { evaluateReincarnationGate, pickReincarnationArtifactPatch, readArtifactAggregateBonuses,
  rollArtifactChoices, upgradeReincarnationArtifactPatch } from './reincarnationArtifactEngine';
import type { GameState } from '../types/game';
import { returnToMortalRealm } from './ascensionEngine';

const first = ['ten_thousand_swords_box', 'spring_autumn_mirror', 'star_myriad_seal'];
function ready(i = 0): GameState {
  const spec = REINCARNATION_GATE_SPECS[Math.min(i, 3)];
  return { ...createGrandInitialState(100), realmIndex: spec.requiredRealmIndex, bestTowerWave: spec.requiredTowerStage,
    reincarnationCount: i, worldBoss: { tickets: 3, lastTicketAt: 100, crystals: 200, lifeRebirthSeals: spec.requiredRebirthSeals,
      records: { [spec.requiredWorldBossId]: { lifeSlain: true, everSlain: true, bestBarsBroken: 3, totalRaids: 2, claimedBarMilestones: [1, 3] } } } };
}
it.each([0, 1, 2, 3, 9])('已轮回 %i 次时四印各自独立', i => {
  const s = ready(i);
  expect(canReincarnate(s)).toBe(true);
  const g = evaluateReincarnationGate(s);
  expect(g.spec.rebirthNumber).toBe(Math.min(i + 1, 4));
  for (const patch of [{ realmIndex: s.realmIndex - 1 }, { bestTowerWave: s.bestTowerWave - 1 },
    { worldBoss: { ...s.worldBoss!, lifeRebirthSeals: 0 } }, { worldBoss: { ...s.worldBoss!, records: {} } }]) {
    expect(evaluateReincarnationGate({ ...s, ...patch }).metCount).toBe(3);
    expect(canReincarnate({ ...s, ...patch })).toBe(false);
  }
  expect(canReincarnate({ ...s, pendingDestinyChoices: ['x'] })).toBe(false);
});
it('百层模式仍用旧境界，600 关不借历史峰值', () => {
  expect(canReincarnate({ ...createInitialState(), realmIndex: 5 })).toBe(true);
  expect(canReincarnate({ ...createGrandInitialState(), realmIndex: 5, towerPeakWave: 600 })).toBe(false);
});
it('跨世只清当世印，首转神器不可重抽、不可领取两次', () => {
  const s: GameState = { ...ready(), starterGuardianPicked: true, daoMastery: { exp: { gear_soul: 480 }, naturalTier: { gear_soul: 2 } } };
  const next = resetMortalLife(s, createGrandInitialState(101, s), null, 0);
  expect(next.worldBoss).toEqual({ ...s.worldBoss, lifeRebirthSeals: 0, records: { red_furnace_lord:
    { ...s.worldBoss!.records.red_furnace_lord, lifeSlain: false } } });
  expect(next.daoMastery).toEqual(s.daoMastery);
  expect(next.starterGuardianPicked).toBe(true);
  expect(next.reincarnationArtifacts?.pendingChoices).toEqual(first);
  expect(rollArtifactChoices(next)).toEqual(first);
  expect(pickReincarnationArtifactPatch(next, 'world_bell')).toBeNull();
  const chosen = { ...next, ...pickReincarnationArtifactPatch(next, 'star_myriad_seal') };
  expect(pickReincarnationArtifactPatch(chosen, 'star_myriad_seal')).toBeNull();
  expect(parseSave(serializeSave(chosen))?.reincarnationArtifacts?.owned.star_myriad_seal).toBe(1);
  const pool = rollArtifactChoices(chosen, () => .999);
  expect(new Set(pool).size).toBe(3);
  expect(pool).not.toContain('star_myriad_seal');
  expect(pool).not.toContain('world_bell');
});
it('重入凡尘保留神器与魂晶并开放新候选', () => {
  const s = { ...ready(3), ascensionCount: 1, realmIndex: 11, reincarnationArtifacts: { owned: { world_bell: 2 }, pendingChoices: [] } };
  const next = returnToMortalRealm(s, createGrandInitialState(101, s))!;
  expect(next.reincarnationArtifacts?.owned.world_bell).toBe(2);
  expect(next.reincarnationArtifacts?.pendingChoices).toHaveLength(3);
  expect(next.worldBoss?.records.abyss_kun?.lifeSlain).toBe(false);
});
it.each(REINCARNATION_ARTIFACTS)('$name 逐星扣费，拒绝余额不足及满星', ({ id }) => {
  let s: GameState = { ...ready(3), reincarnationArtifacts: { owned: { [id]: 1 }, pendingChoices: [] } };
  for (const n of [1, 2, 3, 4]) {
    const cost = ARTIFACT_UPGRADE_CRYSTAL_COST[n];
    expect(upgradeReincarnationArtifactPatch({ ...s, worldBoss: { ...s.worldBoss!, crystals: cost - 1 } }, id)).toBeNull();
    const p = upgradeReincarnationArtifactPatch(s, id)!;
    expect(p.worldBoss?.crystals).toBe(s.worldBoss!.crystals - cost);
    expect(p.reincarnationArtifacts?.owned[id]).toBe(n + 1);
    s = { ...s, ...p };
  }
  expect(upgradeReincarnationArtifactPatch(s, id)).toBeNull();
});
it.each([3, 6, 9])('%i 件收藏羁绊按档生效', count => {
  const owned = Object.fromEntries(REINCARNATION_ARTIFACTS.slice(0, count).map(a => [a.id, 5]));
  const s = { ...ready(9), reincarnationArtifacts: { owned, pendingChoices: [] } };
  const bonus = readArtifactAggregateBonuses(s);
  expect(bonus.bonds).toEqual([3, 6, 9].slice(0, count / 3));
  if (count === 9) {
    expect(bonus).toMatchObject({ forgeJumpChanceMult: 2, demonLossRate: .15, bellFinalSeconds: 15, daoExpMult: 3.2,
      guardianFullRage: true, oldStageStride: 10, oldStageDamageMult: 4, guaranteedFine: true, extraDestinySlots: 1 });
    expect(playerLoopRebirthPatch(s).worldBoss?.crystals).toBe(224);
    owned.world_bell = 4;
    const pending = { ...s, ...playerLoopRebirthPatch(s) };
    expect(pending.reincarnationArtifacts?.pendingChoices).toEqual(['world_bell']);
    expect(pickReincarnationArtifactPatch(pending, 'world_bell')?.reincarnationArtifacts?.owned.world_bell).toBe(5);
  }
});
it('旧域重修要逐段过塔，不能跨前沿、绕开小周天、复制渡劫收益或重复恢复', () => {
  const old = { ...ready(), towerPeakWave: 200 };
  const pending = resetMortalLife(old, createGrandInitialState(101, old), null, 0);
  expect(recoverOldDomainPatch(pending)).toBeNull();
  let s: GameState = { ...pending, ...pickReincarnationArtifactPatch(pending, 'ten_thousand_swords_box'),
    pendingDestinyChoices: [], realmIndex: 1 };
  for (const n of [1, 2, 3]) {
    expect(recoverOldDomainPatch({ ...s, bestTowerWave: n * 15 - 1 })).toBeNull();
    const p = recoverOldDomainPatch({ ...s, bestTowerWave: n * 15 });
    expect(p).toEqual({ minorSubStage: n, realmSubStage: n === 3 ? 2 : 1 });
    s = { ...s, ...p };
  }
  s.bestTowerWave = 50;
  expect(recoverOldDomainPatch(s)).toBeNull();
  s.unlockedMeridians = [...s.unlockedMeridians, 'small_cycle'];
  expect(recoverOldDomainPatch({ ...s, bestTowerWave: 49 })).toBeNull();
  expect(recoverOldDomainPatch({ ...s, towerPeakWave: 50 })).toBeNull();
  const p = recoverOldDomainPatch(s)!;
  expect(p.realmIndex).toBe(2);
  expect(p.caveGrid?.flat().some(c => c.buildingId === 'spirit_spring')).toBe(true);
  expect(p.spiritStones).toBeUndefined();
  expect(p.tribulationFoundation).toBeUndefined();
  expect(recoverOldDomainPatch({ ...s, ...p })).toBeNull();
  expect(recoverOldDomainPatch({ ...s, bestTowerWave: 200, realmIndex: 4 })).toBeNull();
  expect(recoverOldDomainPatch({ ...s, reincarnationArtifacts: undefined })).toBeNull();
});
it('跨世保留经验，炼气不提前觉醒自然四重印', () => {
  const s = { ...ready(), daoMastery: { exp: { gear_soul: 4800 }, naturalTier: { gear_soul: 4 } },
    awakenedSingularities: ['gear_soul', 'cave_world'] as GameState['awakenedSingularities'] };
  const next = resetMortalLife(s, createGrandInitialState(101, s), null, 0);
  expect(next.awakenedSingularities).toEqual([]);
  expect(next.daoMastery).toEqual(s.daoMastery);
});
