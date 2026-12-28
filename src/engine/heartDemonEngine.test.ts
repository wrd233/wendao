import { describe, expect, it } from 'vitest';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { readLifetime } from './natalCraft/lifetime/core';
import {
  calmHeartDemonPatch,
  cashOutDemonPoolPatch,
  igniteHeartDemonPatch,
  openGrandLootBoxPatch,
  readDemonPool,
  readHeartDemonSnapshot,
  recordExternalDemonSourcePatch,
  rollStageDemonEncounter as roll,
  settleDemonStageClearPatch as clear,
  type DemonLedger,
} from './heartDemonEngine';
import { grandIdleStonesPerMin as income } from '../data/grandTower';
import { REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import type { HeartDemonIntrusionKind } from '../data/grandTowerContract';

function at(gauge: number): GameState {
  return {
    ...createGrandInitialState(10),
    realmIndex: 3,
    unlockedSystems: REALMS[3].unlocksSystems,
    bestTowerWave: 114,
    towerPeakWave: 114,
    heartDemonFrontier: 114,
    heartDemonGauge: gauge,
    heartDemon: 850,
  };
}
function enter(s: GameState, kind: HeartDemonIntrusionKind | null, z = 1) {
  const stage = s.bestTowerWave + 1;
  for (let seed = 1; seed < 10000; seed++) {
    const e = roll(s, stage, z, seed);
    if (e.intrusion === kind) return { ...s, ...e.patch };
  }
  throw Error('missing event ' + kind);
}
function win(s: GameState, kind: HeartDemonIntrusionKind | null, z = 1) {
  const started = enter(s, kind, z);
  return { ...started, ...clear(started, { stage: s.bestTowerWave + 1 }) };
}
function wait(s: GameState, minutes: number) {
  return { ...s, heartDemonPool: readDemonPool(s, minutes * 60) };
}
const reload = (s: GameState) => parseSave(serializeSave(s, 10), 10)!;

describe('三档与历世前沿', () => {
  it('边界、点燃、外部三来源、旧业障隔离', () => {
    expect([0, 29, 30, 69, 70, 85, 100].map((n) => readHeartDemonSnapshot(at(n)).tier.id)).toEqual([
      'clear',
      'clear',
      'restless',
      'restless',
      'calamity',
      'calamity',
      'calamity',
    ]);
    const s = at(0);
    for (const tier of [30, 70, 30] as const) Object.assign(s, igniteHeartDemonPatch(s, tier));
    expect(s.heartDemonGauge).toBe(70);
    for (const [source, amount] of [
      ['demonic_fire', 10],
      ['waste_pill', 5],
      ['auction_seize', 15],
    ] as const) {
      expect(recordExternalDemonSourcePatch(s, source).heartDemonGauge).toBe(70 + amount);
      expect(recordExternalDemonSourcePatch(at(84), source).heartDemonGauge).toBe(85);
      expect(recordExternalDemonSourcePatch(at(96), source).heartDemonGauge).toBe(96);
    }
    expect(igniteHeartDemonPatch(at(99), 70).heartDemonGauge).toBe(99);
    expect({ ...s, ...calmHeartDemonPatch(s) }).toMatchObject({
      heartDemonGauge: 0,
      heartDemon: 850,
      heartDemonFrontier: 114,
    });
    expect(igniteHeartDemonPatch(createInitialState(1), 70)).toEqual({});
    expect(clear(createInitialState(1), { stage: 1 })).toEqual({});
  });

  it('99、111~114 旧关和跳关 0.00，合格胜利一次，兵解或静心不重发', () => {
    const s = at(100);
    for (const stage of [99, 111, 112, 113, 114, 116]) {
      expect(roll(s, stage, 1, 1)).toMatchObject({ q: 0, qualified: false, intrusion: null });
      const after = { ...s, ...clear(s, { stage, predictedPressureZ: 1 }) };
      expect(after.spiritStones).toBe(s.spiritStones);
      expect(after.heartDemonPool!.pendingBoxes).toEqual([]);
      expect(after.heartDemonGauge).toBe(stage === 116 ? 100 : 92);
      expect(after.heartDemonFrontier).toBe(114);
    }
    const won = reload(win(s, 'demon_avatar'));
    expect(won.heartDemonFrontier).toBe(115);
    const encounter = roll(s, 115, 1, 7);
    expect(clear(won, { stage: 115, encounter })).toEqual({});
    expect(clear(s, { stage: 114, encounter })).toEqual({});
    expect(clear(s, { stage: 115, encounter })).toMatchObject({ heartDemonGauge: 0, heartDemonFrontier: 115 });
    const twice = { ...won, ...clear(won, { stage: 115, predictedPressureZ: 1 }) };
    expect(twice.spiritStones).toBe(won.spiritStones);
    expect(twice.heartDemonPool!.pendingBoxes).toEqual(won.heartDemonPool!.pendingBoxes);
    const reset = createGrandInitialState(100, won);
    expect(roll(reset, 115, 1, 3).q).toBe(0);
    expect(readHeartDemonSnapshot(reset).avatarCooldownMin).toBe(720);
    expect(roll({ ...reset, ...calmHeartDemonPatch(reset) }, 115, 1, 3).qualified).toBe(false);
  });

  it('入场锁定、刷新重试和历史最优压力', () => {
    expect(roll(at(0), 115, 0.7, 1).q).toBeCloseTo(0.25);
    expect(roll(at(30), 115, 0.7, 1).q).toBeCloseTo(0.71375);
    expect(roll(at(70), 115, 0.7, 1).q).toBe(1);
    const s = enter(at(70), 'crimson_goblin', 0.4);
    const after = reload(s);
    expect(roll(after, 115, 1, 99)).toMatchObject({ intrusion: 'crimson_goblin', pressureZ: 0.4 });
    expect(clear(after, { stage: 115, predictedPressureZ: 1, seed: 999 }).spiritStones).toBeUndefined();
    expect(clear(at(70), { stage: 115, predictedPressureZ: 0.1 }).heartDemonGauge).toBe(62);
    const missed = clear(enter(at(100), 'demon_avatar'), { stage: 115, intrusionKilled: false });
    expect(missed.spiritStones).toBeUndefined();
    expect(missed.heartDemonGauge).toBe(100);
    const early = createGrandInitialState(1);
    expect(roll(early, 1, 1, 1).intrusion).toBeNull();
    expect(clear(early, { stage: 1, predictedPressureZ: 1 })).toMatchObject({
      heartDemonFrontier: 1,
      heartDemonGauge: 0,
    });
  });

  it('自然连闯逐关 +4/+6/+8，85 起四关满魔，第五关强制化身，斩魔不回填', () => {
    let s = at(0);
    for (const g of [4, 8, 12, 18, 24, 30, 36, 44]) {
      s = win(s, null);
      expect(s.heartDemonGauge).toBe(g);
    }
    expect(s.chainPushBest).toBe(8);
    s = at(85);
    for (const g of [89, 93, 97, 100]) {
      s = win(s, null);
      expect(s.heartDemonGauge).toBe(g);
    }
    expect(roll(s, 119, 1, 77).intrusion).toBe('demon_avatar');
    s = win(s, 'demon_avatar');
    expect(s.heartDemonGauge).toBe(0);
    expect(s.heartDemonPool!.rollingCashMinUsed).toBe(6);
    expect(readHeartDemonSnapshot(s).claritySec).toBe(600);
  });
});

describe('劫池、现金与非现金', () => {
  it('主动全结、未锁折半、99 留 59；已锁不折，手动结算不可重领', () => {
    const s = at(99);
    s.heartDemonPool!.unlockedStones = 20;
    s.heartDemonPool!.lockedStones = 10;
    for (const reason of ['voluntary', 'domain_clear', 'defeat'] as const) {
      const out = { ...s, ...cashOutDemonPoolPatch(s, reason) };
      expect(out.spiritStones - s.spiritStones).toBe(reason === 'defeat' ? 20 : 30);
      expect(out.heartDemonGauge).toBe(reason === 'defeat' ? 59 : 99);
      expect(out.bestTowerWave).toBe(114);
      expect(cashOutDemonPoolPatch(reload(out), reason)).toEqual({});
    }
    s.heartDemonGauge = 100;
    const locked = win(s, 'demon_avatar');
    expect(locked.heartDemonPool!.lockedStones).toBeCloseTo(10 + 25 + 3.2 * income(114));
    expect(cashOutDemonPoolPatch(locked, 'defeat').spiritStones).toBe(
      locked.spiritStones + Math.floor(10 + 25 + 3.2 * income(114)),
    );
  });

  it('滚动窗口分笔过期，现金与材料冷却跨档保持，击杀同一事件只记一次', () => {
    let s = win(at(100), 'demon_avatar');
    expect((s.spiritStones - 75) / income(114)).toBeGreaterThanOrEqual(119.99);
    expect((s.spiritStones - 75) / income(114)).toBeLessThanOrEqual(240);
    expect(s.heartDemonPool!.rollingCashMinUsed).toBe(3.2);
    const first = s.spiritStones;
    s = win({ ...wait(s, 9), heartDemonGauge: 100 }, 'demon_avatar');
    expect(s.spiritStones).toBe(first);
    expect(s.daoClarityUntil).toBe(600);
    expect(s.heartDemonPool!.rollingCashMinUsed).toBe(6);
    expect(s.heartDemonPool!.pendingBoxes).toHaveLength(1);
    s = win({ ...wait(s, 1), heartDemonGauge: 100 }, 'demon_avatar');
    expect(s.heartDemonPool!.pendingBoxes).toHaveLength(2);
    s = reload(wait(s, 50));
    expect(readHeartDemonSnapshot(s).cashRemainingMin).toBeCloseTo(3.2);
    expect(readHeartDemonSnapshot(wait(s, 9)).cashRemainingMin).toBe(6);
    expect(readHeartDemonSnapshot(wait(s, 659)).avatarCooldownMin).toBe(1);
    s = win({ ...wait(s, 660), heartDemonGauge: 100 }, 'demon_avatar');
    expect(s.spiritStones).toBeGreaterThan(first);
    expect(readHeartDemonSnapshot(s).claritySec).toBe(600);
  });

  it('贪宝 360 分、防低压；妖将、轻袋与每十关跨阶胚', () => {
    let s = win(at(30), 'crimson_goblin');
    expect((s.spiritStones - 75) / income(114)).toBeGreaterThanOrEqual(29.99);
    expect((s.spiritStones - 75) / income(114)).toBeLessThanOrEqual(60);
    const second = win(wait(s, 359), 'crimson_goblin');
    expect(second.spiritStones).toBe(s.spiritStones);
    expect(win(wait(second, 1), 'crimson_goblin').spiritStones).toBeGreaterThan(s.spiritStones);
    expect(win(at(30), 'crimson_goblin', 0.6).spiritStones).toBe(75);
    expect(win(at(0), 'light_pouch').heartDemonPool!.unlockedStones).toBeCloseTo(0.5 * income(114));
    expect(win(at(30), 'corrupted_general').heartDemonPool!.unlockedStones).toBeCloseTo(9 * 1.6 * income(114));
    for (let n = 0; n < 8; n++) s = win(s, null);
    s = win({ ...s, heartDemonGauge: 100 }, 'demon_avatar');
    const box = s.heartDemonPool!.pendingBoxes.find((b) => b.embryo)!;
    expect(box.kind).toBe('demon_relic_box');
    expect(readHeartDemonSnapshot(s).embryoCooldownMin).toBe(30);
    const claimed = { ...s, ...openGrandLootBoxPatch(s, box.id) };
    expect(claimed.relicLifetime!.items.find((x) => x.id === claimed.relicLifetime!.slots.weapon)!.quality).toBe(1);
    expect(claimed.spiritStones).toBe(s.spiritStones);
    expect(openGrandLootBoxPatch(reload(claimed), box.id)).toBeNull();
    const again = win({ ...s, heartDemonGauge: 100 }, 'demon_avatar');
    expect((again.heartDemonPool as DemonLedger).embryosUsed).toBe(1);
    const material = s.heartDemonPool!.pendingBoxes[0];
    expect(openGrandLootBoxPatch(s, material.id)?.reforgeStones).toBe(s.reforgeStones + 1);
  });
});

it('早期特材只温养主兵，不能折石、变现、重复开匣或在未开阁时消耗', () => {
  const s = win(
    {
      ...at(30),
      realmIndex: 1,
      unlockedSystems: REALMS[1].unlocksSystems,
      bestTowerWave: 30,
      towerPeakWave: 30,
      heartDemonFrontier: 30,
    },
    'crimson_goblin',
  );
  const box = s.heartDemonPool!.pendingBoxes[0];
  expect(box).toMatchObject({ stones: 0, essence: 0, reforgeStones: 0 });
  expect(openGrandLootBoxPatch({ ...s, unlockedSystems: [] }, box.id)).toBeNull();
  const spirit = (state: GameState) => {
    const book = readLifetime(state);
    return book.items.find((x) => x.id === book.slots.weapon)!.spirit;
  };
  const before = spirit(s);
  const opened = reload({ ...s, ...openGrandLootBoxPatch(s, box.id) });
  expect(spirit(opened)).toBe(before + 25);
  expect(spirit(s)).toBe(before);
  expect(opened.spiritStones).toBe(s.spiritStones);
  expect(openGrandLootBoxPatch(opened, box.id)).toBeNull();
});

it('战败后旧回执不能直接补结胜利，重新入场沿用旧随机种子', () => {
  const s = enter(at(100), 'demon_avatar');
  const lost = reload({ ...s, ...cashOutDemonPoolPatch(s, 'defeat') });
  expect(clear(lost, { stage: 115 })).toEqual({});
  expect(lost.heartDemonGauge).toBe(60);
  const retry = roll(lost, 115, 1, 991);
  expect(retry.seed).toBe(readDemonPool(s).encounter!.seed);
  expect(clear({ ...lost, ...retry.patch }, { stage: 115 }).heartDemonFrontier).toBe(115);
});
