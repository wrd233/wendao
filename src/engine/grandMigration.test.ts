import { expect, it } from 'vitest';
import {
  createGrandInitialState,
  createInitialState,
  decodeSave,
  encodeSave,
  parseSave,
  serializeSave,
} from './saveEngine';
import {
  grandMigrationWeaponFloor,
  migrateLegacyFloorToGrandStage as map,
  migrateSaveToGrandTower600 as migrate,
} from './grandMigration';
import { calculateOfflineProgress } from './offlineEngine';
import { inscribeLife, resetMortalLife } from './prestigeEngine';
import { startTribulation } from './tribulationEngine';
import { towerRewardUpdate, settleGrandTowerClearPatch } from './towerAutoEngine';
import {
  towerBenefits,
  towerChronicleCount,
  towerChronicleWave,
  nextTowerMilestone,
  towerTreasurePayout,
} from './towerProgress';
import { GRAND_TOWER_MILESTONES } from '../data/towerMilestones';
import { accrueIdleChestPatch } from './idleChestEngine';
import { grandLootBox, rollStageDemonEncounter } from './heartDemonEngine';
import type { GameState } from '../types/game';

it('十五个落点、插值舍入、深渊百带无漂移', () => {
  expect([0, 1, 5, 10, 15, 25, 32, 40, 47, 55, 70, 80, 90, 95, 100].map(map)).toEqual([
    0, 1, 50, 70, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600,
  ]);
  expect([2, 3, 4, 101, 130].map(map)).toEqual([13, 26, 38, 603, 700]);
  for (let i = 1; i <= 1000; i++) expect(map(i)).toBeGreaterThan(map(i - 1));
  for (let i = 1; i <= 100; i++) expect(map(100 + i * 15)).toBe(600 + i * 50);
});

it.each([5, 10, 25, 40, 55, 70, 80, 90, 100, 130])('V21 旧 %i 层，保原钱包与独立已领、峰值、仙阶', (wave) => {
  const old = createInitialState(123);
  Object.assign(old, {
    bestTowerWave: wave,
    realmIndex: wave === 130 ? 11 : wave >= 90 ? 8 : wave >= 55 ? 5 : wave >= 40 ? 4 : 2,
    realmSubStage: 2,
    spiritStones: 123456,
    heartDemon: 601,
    towerPeakWave: 130,
    towerRewardWave: 20,
    imprintedSweepWave: 10,
    abyssBestWave: 115,
    immortalRank: 1,
    towerManualFirstClears: [1, 5],
    towerStartWave: 6,
  });
  const s = migrate(old);
  expect(s).toMatchObject({
    bestTowerWave: map(wave),
    towerPeakWave: 700,
    heartDemonFrontier: 700,
    abyssBestWave: 650,
    towerRewardWave: 125,
    immortalRank: 1,
    spiritStones: 123456,
    heartDemon: 601,
    heartDemonGauge: 0,
    imprintedSweepWave: 70,
    legacyMigrationFloorCap: map(wave),
    towerStartWave: 51,
    towerManualFirstClears: [1, 50],
  });
  expect(old.grandTowerScale).toBeUndefined();
  expect(migrate(s)).toBe(s);
  const loaded = decodeSave(encodeSave(serializeSave(s, 123)))!;
  expect(migrate(loaded)).toEqual(s);
  expect(parseSave(serializeSave(loaded, 123), 123)).toEqual(s);
  expect(grandMigrationWeaponFloor(s, 200, 5)).toEqual({ level: 200, stars: 5 });
  expect(grandMigrationWeaponFloor(s, 0, 1).level).toBeGreaterThanOrEqual(20);
  expect(grandMigrationWeaponFloor(old, 0, 1)).toEqual({ level: 0, stars: 1 });
});

it('已领取的 10 个永久身份各对齐一次，深渊仙印按新带宽追加', () => {
  const s = createGrandInitialState(10);
  let paid = 0;
  for (const m of GRAND_TOWER_MILESTONES) {
    expect(nextTowerMilestone(paid, s)).toEqual(m);
    expect(towerTreasurePayout(paid, m.wave - 1, false, s)).toBeNull();
    expect(towerTreasurePayout(paid, m.wave, false, s)?.count).toBe(1);
    expect(towerTreasurePayout(m.wave, m.wave, false, s)).toBeNull();
    paid = m.wave;
  }
  expect(nextTowerMilestone(600, s)?.wave).toBe(650);
  expect(towerChronicleCount(700, s)).toBe(8);
  expect(towerChronicleWave(7, s)).toBe(700);
  expect(towerTreasurePayout(600, 700, true, s)).toMatchObject({ count: 2, source: 48, through: 700 });
  expect(towerBenefits({ ...s, towerPeakWave: 69 }).rerolls).toBe(0);
  expect(towerBenefits({ ...s, towerPeakWave: 70 }).rerolls).toBe(1);
  const reward = towerRewardUpdate(s, 600)!;
  expect(reward.daoEssence).toBe(0);
  expect(towerRewardUpdate({ ...s, ...reward }, 600)).toBeNull();
});

it('镇守向下对齐、保留余秒，委托和旧战力指纹不作为新关通关凭证', () => {
  const s = createInitialState(2);
  s.realmIndex = 4;
  s.bestTowerWave = 35;
  s.reincarnationChronicle = inscribeLife(s, 'rebirth');
  s.towerInk = {
    ...s.towerInk,
    started: true,
    seen: [5, 36],
    conquered: [5],
    requested: 36,
    trusted: 36,
    proofs: { 5: 'a' },
    suppression: 35,
    suppressionSeconds: 42,
    suppressionCarry: { 5: 17 },
  };
  const next = migrate(s);
  expect(next.reincarnationChronicle[0].peakTowerWave).toBe(map(35));
  expect(next.towerInk).toMatchObject({
    suppression: 215,
    suppressionSeconds: 42,
    suppressionCarry: { 50: 17 },
    trusted: null,
    requested: map(35) + 1,
    proofs: {},
  });
  expect(parseSave(serializeSave(next, 2), 2)).toEqual(next);
  const stage = map(35) + 1;
  const after = { ...next, ...settleGrandTowerClearPatch(next, { stage }) };
  expect(parseSave(serializeSave(after, 3), 3)).toMatchObject({
    bestTowerWave: stage,
    heartDemonFrontier: stage,
    towerInk: { requested: null, trusted: null },
  });
});

it('旧离线按旧路径只结一次；渡劫、V20 与重生高水位分别保留', () => {
  const old = createInitialState(10);
  old.bestTowerWave = 5;
  const expected = calculateOfflineProgress(old, 100).nextState;
  const m = migrate(old, 100010);
  expect(m.spiritStones).toBe(expected.spiritStones);
  expect(m.lastSavedAt).toBe(100010);
  expect(migrate(m, 200010)).toBe(m);
  old.realmIndex = 1;
  old.tribulation = startTribulation(old);
  expect(parseSave(serializeSave(migrate(old), 10), 10)?.tribulation).toEqual(old.tribulation);
  const v20 = parseSave(JSON.stringify({ ...createInitialState(10), schemaVersion: 20 }), 10)!;
  expect(migrate(v20).schemaVersion).toBe(21);
  const prior = { ...m, towerPeakWave: 500, heartDemonFrontier: 513, demonTribulationBonus: 0.25, heartDemonGauge: 96 };
  const reset = resetMortalLife(prior, createGrandInitialState(10, prior), null, 0);
  expect(reset).toMatchObject({
    grandTowerScale: 600,
    bestTowerWave: 0,
    heartDemonFrontier: 513,
    demonTribulationBonus: 0,
    heartDemonGauge: 0,
  });
});

it('V21 往返包含封存残余、劫池、入场锁、匣和可选字段，拒收越界与破损嵌套值', () => {
  const s: GameState = {
    ...createGrandInitialState(120),
    realmIndex: 4,
    domainSegment: 1,
    minorSubStage: 2,
    heartDemonGauge: 85,
    demonTribulationBoxRealms: [2, 4],
    demonTribulationBonus: 0.25,
    legacyMigrationFloorCap: 200,
    heartDemonFrontier: 250,
    chainPushBest: 15,
    demonSlayCount: 4,
    bestTowerWave: 250,
    daoClarityUntil: 1200,
  };
  Object.assign(s, accrueIdleChestPatch(s, 300 * 80 + 1, 3, 0.1));
  Object.assign(s, rollStageDemonEncounter(s, 251, 0.8, 23).patch);
  const box = grandLootBox(s, 'tribulation_box', 250, 'rite');
  s.heartDemonPool!.pendingBoxes = [box];
  expect(decodeSave(encodeSave(serializeSave(s, 120)))).toEqual(s);
  const pool = s.heartDemonPool!,
    bank = s.idleChestBank!;
  const bad = (fields: object) =>
    expect(parseSave(JSON.stringify({ ...s, ...fields }), 120), JSON.stringify(fields).slice(0, 70)).toBeNull();
  for (const key of [
    'heartDemonFrontier',
    'chainPushBest',
    'demonSlayCount',
    'legacyMigrationFloorCap',
    'daoClarityUntil',
  ])
    bad({ [key]: -1 });
  for (const fields of [
    { grandTowerScale: 100 },
    { domainSegment: 2 },
    { domainSegment: 1, realmIndex: 3 },
    { minorSubStage: 4 },
    { heartDemonGauge: 101 },
    { heartDemonGauge: 4.5 },
    { demonTribulationBonus: 0.37 },
    { demonTribulationBoxRealms: [4, 4] },
    { demonTribulationBoxRealms: [12] },
    { heartDemonPool: null },
    { idleChestBank: [] },
    { tribulation: { demonRite: 0.45 } },
  ])
    bad(fields);
  for (const fields of [
    { lockedStones: -1 },
    { rollingCashMinUsed: 7 },
    { lastAvatarCashMin: 10000 },
    { lastMaterialPackMin: -50 },
    { receipts: [{ at: 2, minutes: 1 }] },
    { qualifiedFrontierClears: 1.5 },
    { encounter: {} },
    { pendingBoxes: [box, box] },
    { pendingBoxes: [{ ...box, rarity: 'black' }] },
    { pendingBoxes: [{ ...box, essence: -1 }] },
    { pendingBoxes: [{ ...box, kind: 'other' }] },
  ])
    bad({ heartDemonPool: { ...pool, ...fields } });
  const u = bank.sealedUnits[0];
  for (const fields of [
    { carrySec: 300 },
    { carryBaseStones: -1 },
    { pendingEssence: null },
    { nextUnitSeq: 0.5 },
    { sealedUnits: [u, u] },
    { sealedUnits: [{ ...u, crit: 'gold' }] },
    { sealedUnits: [{ seq: 2, baseStones: 5, crit: 'box' }] },
    { sealedUnits: [{ ...u, crit: 'none', box }] },
  ])
    bad({ idleChestBank: { ...bank, ...fields } });
});
