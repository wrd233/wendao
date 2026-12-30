import { expect, it } from 'vitest';
import { WORLD_BOSS_SPECS, type WorldBossBattleOutcome, type WorldBossId } from '../data/playerLoopContract';
import { createGrandInitialState, parseSave, serializeSave } from './saveEngine';
import type { GameState } from '../types/game';
import { buyWorldBossShopItemPatch as buy, getWorldBossAvailability as access, markDailyBeatPatch, readDailyRoutineSummary,
  readWorldBossState, settleWorldBossBattlePatch as settle, sweepWorldBossPatch, syncWorldBossTicketsPatch as sync } from './worldBossMetaEngine';

const now = new Date(2026, 11, 31, 23, 59).getTime();
const hr = 3600000;
const id = 'red_furnace_lord';
const base = { ...createGrandInitialState(now), bestTowerWave: 100, realmIndex: 3 };
const s = { ...base, ...sync(base, now) };
const wallet = { ...s, worldBoss: { ...s.worldBoss!, crystals: 500 } };
const raid = (barsBroken: number, bossId: WorldBossId = id): WorldBossBattleOutcome => ({
  bossId, mode: 'daily_raid', victory: false, barsBroken, totalDamage: 10000, hordeKills: 8, shieldBreaks: 1,
  pillarsBroken: 0, starCoreBlasts: 0, durationSec: 75, usedManual: false,
});
it('100 关发两枚，按 12 小时累计，满仓不暗存、时钟回拨无新令', () => {
  expect(sync({ ...s, worldBoss: undefined, bestTowerWave: 99 }, now)).toEqual({});
  expect(s.worldBoss?.tickets).toBe(2);
  expect(sync(s, now - hr)).toEqual({});
  const plus = { ...s, ...sync(s, now + 13 * hr) };
  expect(plus.worldBoss).toMatchObject({ tickets: 3, lastTicketAt: now + 12 * hr });
  expect(readWorldBossState(plus, now + 24 * hr).tickets).toBe(4);
  const full = { ...s, ...settle(s, raid(1), now + 99 * hr) };
  expect(readWorldBossState(full, now + 110 * hr).tickets).toBe(5);
  expect(readWorldBossState(full, now + 111 * hr).tickets).toBe(6);
});
it('镇魂钟日补三令上限八，与万灵印叠加只放大日常', () => {
  const owned = { world_bell: 5, star_myriad_seal: 1 };
  const high = { ...s, reincarnationArtifacts: { owned, pendingChoices: [] } };
  expect(readWorldBossState(high, now + 24 * hr).tickets).toBe(5);
  expect(readWorldBossState(high, now + 96 * hr).tickets).toBe(8);
  expect(settle(high, raid(30), now)?.worldBoss?.crystals).toBe(15);
  expect(settle(s, raid(30), now)?.worldBoss?.crystals).toBe(12);
});
it.each(WORLD_BOSS_SPECS)('$name 日常、真身门槛独立，失败无奖，首杀仅一次', spec => {
  const x = { ...s, bestTowerWave: spec.raidUnlockStage - 1 };
  const y = { ...s, bestTowerWave: spec.raidUnlockStage };
  const z = { ...s, bestTowerWave: spec.killUnlockStage };
  const kill = { ...raid(0, spec.id), mode: 'true_kill' as const, victory: true };
  expect(settle(x, raid(1, spec.id), now)).toBeNull();
  expect(access(y, spec.id, now).canRaid).toBe(true);
  expect(settle(y, kill, now)).toBeNull();
  expect(settle(z, { ...kill, victory: false }, now)).toBeNull();
  const won = { ...z, ...settle(z, kill, now) };
  expect(won.worldBoss).toMatchObject({ tickets: 2, crystals: spec.firstKillCrystals });
  expect(settle(won, kill, now)).toBeNull();
  const record = won.worldBoss!.records[spec.id]!;
  expect(record.lifeSlain && record.everSlain).toBe(true);
  const replay = { ...won, worldBoss: { ...won.worldBoss!, tickets: 0, records: { [spec.id]: { ...record, lifeSlain: false } } } };
  expect(settle(replay, kill, now)?.worldBoss?.crystals).toBe(spec.firstKillCrystals);
});
it.each([-1, NaN, .5, 31, Infinity])('非法管数 %s 拒绝入账', n => expect(settle(s, raid(n), now)).toBeNull());
it('按纪录九折扫荡，首破阶梯只给一次，空队不发星道', () => {
  expect(sweepWorldBossPatch(s, id, now)).toBeNull();
  const high = { ...s, ...settle(s, raid(8), now) };
  expect(high.worldBoss?.records[id]?.claimedBarMilestones).toEqual([1, 3, 5, 8]);
  expect(high.worldBoss?.crystals).toBe(7);
  expect(high.daoMastery?.exp).toEqual({ gear_soul: 160 });
  expect(high.starGuardians?.materials.guMortal).toBe(0);
  const swept = { ...high, ...sweepWorldBossPatch(high, id, now) };
  expect(swept.daoMastery).toEqual(high.daoMastery);
  expect(swept.worldBoss).toEqual(settle(high, raid(7), now)?.worldBoss);
  expect(swept.worldBoss?.records[id]?.bestBarsBroken).toBe(8);
  expect(swept.worldBoss?.crystals).toBe(9);
  expect(sweepWorldBossPatch(swept, id, now)).toBeNull();
  expect(settle(swept, raid(30), now)).toBeNull();
  expect(parseSave(serializeSave(swept, now), now)?.worldBoss).toEqual(swept.worldBoss);
});
it('零管耗令不发奖，一管扫荡保底一管', () => {
  const miss = settle(s, raid(0), now)!;
  expect(miss.worldBoss).toMatchObject({ tickets: 1, crystals: 0 });
  const one = { ...s, ...settle(s, raid(1), now) };
  expect(sweepWorldBossPatch(one, id, now)?.worldBoss?.crystals).toBe(5);
});
it('三枚信物止购，定向碎片自动合成，限购前置', () => {
  let state: GameState = wallet;
  expect(buy(state, 'unknown')).toBeNull();
  expect(buy(s, 'rebirth_seal')).toBeNull();
  for (let i = 0; i < 3; i++) state = { ...state, ...buy(state, 'rebirth_seal') };
  expect(state.worldBoss?.crystals).toBe(476);
  expect(buy(state, 'rebirth_seal')).toBeNull();
  for (const key of ['fragment_xing_su', 'star_jade', 'aperture_mat', 'gu_essence']) expect(buy(state, key)).toBeNull();
  expect(buy(state, 'star_tokens')?.immortalSeekTokens).toBe(s.immortalSeekTokens + 10);
  for (let i = 0; i < 9; i++) state = { ...state, ...buy(state, 'fragment_long_gong') };
  expect(state.starGuardians?.owned.long_gong).toBeUndefined();
  expect(buy(state, 'fragment_long_gong')?.starGuardians?.owned.long_gong?.rank).toBe(0);
  state.realmIndex = 5;
  expect(buy(state, 'star_jade')?.starGuardians?.materials.starJade).toBe(3);
  expect(buy(state, 'gu_essence')?.starGuardians?.materials.guMortal).toBe(60);
  expect(buy(state, 'aperture_mat')?.starGuardians?.materials.apertureMat).toBe(30);
});
it('四拍共十五分钟，跨本地零点重置，讨伐进度只随扣令增长', () => {
  let day = { ...s, ...settle(s, raid(2), now) };
  expect(day.dailyRoutine?.raidsDoneToday).toBe(1);
  day = { ...day, ...sweepWorldBossPatch(day, id, now) };
  for (const beat of ['coffer_harvest', 'core_upgrade_push', 'star_dao_craft', 'star_dao_craft'] as const)
    day = { ...day, ...markDailyBeatPatch(day, beat, now, 7) };
  expect(day.dailyRoutine?.stagesPushedToday).toBe(7);
  const summary = readDailyRoutineSummary(day, now);
  expect(summary.beats.reduce((a, b) => a + b.estMinutes, 0)).toBe(15);
  expect(summary.doneCount).toBe(4);
  expect(readDailyRoutineSummary(day, now + 60000)).toMatchObject({ dayKey: '2027-01-01', doneCount: 0, worldBossTickets: 0 });
});
