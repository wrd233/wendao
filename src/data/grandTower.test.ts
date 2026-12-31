import { advanceAscension } from '../engine/ascensionEngine';
import { completeGrandAscension } from '../engine/tribulationEngine';
import { advanceIdleProduction } from '../engine/offlineEngine';
import { grandTowerWorldLimit, settleGrandTowerClearPatch, towerProbe } from '../engine/towerAutoEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { describe, expect, it } from 'vitest';
import {
  GRAND_DOMAINS,
  grandCultivationBarView,
  grandDomainIndex,
  grandIdleEssencePerMin,
  grandIdleStonesPerMin as income,
  grandRealmForce,
  grandRealmSpec,
  isEligibleForOldDomainBossAwe,
} from './grandTower';
import { abyssAffixes, abyssCodexMilestones, grandAbyssMultiplier } from './abyss';
import { rankGateWave, subStageGains } from './heartDemon';
import { realmForState } from './realms';
import { grandStageBudget } from '../engine/towerProgress';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from '../engine/saveEngine';
import { enhanceCumulativeCost, enhanceMultiplierFor } from '../engine/natalCraft/growth/training';
import {
  advanceGrandTribulationPatch,
  beginGrandBreakthroughPatch,
  breakthroughGates,
} from '../engine/tribulationEngine';
import { readResourceEfficiency } from '../engine/resourceDisclosure';
import type { GameState } from '../types/game';

describe('10e · 十二域', () => {
  it('关关涨，域末阶跃，保留原价与全部域首尾锚点', () => {
    expect(income(0)).toBe(0);
    expect(income(5)).toBe(36);
    expect(income(600) / income(1)).toBeCloseTo(18746, 0);
    expect(enhanceCumulativeCost(200)).toBe(86117227);
    expect(new Set(GRAND_DOMAINS.map((x) => x.bossId)).size).toBe(12);
    expect(GRAND_DOMAINS.map((_, d) => [income(d * 50 + 1), income(d * 50 + 50)])).toEqual([
      [18, 194.9],
      [200.4, 713.2],
      [734.4, 2756.7],
      [2836.6, 10371.3],
      [10629, 33666.7],
      [33938.2, 52428.5],
      [52783.7, 77900.4],
      [78383.6, 113363.8],
      [113956.2, 159192.5],
      [159863.2, 215437.6],
      [215884.2, 269622.5],
      [270181.4, 337435.5],
    ]);
    for (let n = 1; n <= 850; n++) {
      expect(income(n)).toBeGreaterThan(income(n - 1));
      if (n <= 600 && n % 50 === 0)
        expect(income(n) / income(n - 1)).toBeCloseTo(n === 50 ? 1.42 : n <= 250 ? 1.32 : 1.16, 10);
      if (n % 50 !== 1)
        expect(grandStageBudget(n, 165).required).toBeGreaterThan(grandStageBudget(n - 1, 165).required);
    }
    for (const d of GRAND_DOMAINS.keys()) {
      expect(grandStageBudget(50 * d + 14, 165).required).toBeLessThan(165);
      expect(grandStageBudget(50 * d + 15, 165).required).toBeGreaterThan(165);
    }
  });

  it('601+ 每五十关一带，前五阶 3.4，远端有限', () => {
    const s = createGrandInitialState(1);
    expect(abyssCodexMilestones(s).map((x) => x.wave)).toEqual([601, 650]);
    for (let n = 1; n <= 5; n++) {
      const stage = rankGateWave(n, s);
      expect(stage).toBe(600 + n * 50);
      expect(abyssAffixes(stage, s).band).toBe(n - 1);
      expect(abyssAffixes(stage + 1, s).minWave).toBe(stage + 1);
      expect(grandAbyssMultiplier(stage + 1)).toBeCloseTo(3.4 ** n);
    }
    expect(grandAbyssMultiplier(901) / grandAbyssMultiplier(851)).toBeLessThan(3.4);
    expect(Number.isFinite(grandStageBudget(Number.MAX_SAFE_INTEGER, 1e12).hp)).toBe(true);
    expect(income(Number.MAX_SAFE_INTEGER) / income(600)).toBeCloseTo(3.75, 10);
    expect(rankGateWave(1)).toBe(115);
  });

  it('器魄同时验过关与开炉，换段与返场威压不认峰值', () => {
    const s = createGrandInitialState(100);
    expect(grandIdleEssencePerMin(s, 100)).toBe(0);
    s.realmIndex = 2;
    const rate = (floor: number) => grandIdleEssencePerMin(s, floor);
    expect(rate(64)).toBe(0);
    expect(rate(65) * 90).toBeCloseTo(6, 10);
    for (let floor = 66; floor <= 800; floor++) {
      const delta = rate(floor) - rate(floor - 1);
      expect(delta).toBeGreaterThanOrEqual(0);
      expect(delta).toBeLessThan(.000047);
      if (floor >= 200) expect(rate(floor) * 480).toBeCloseTo(34, 10);
    }
    const ratio = rate(200) / (15 / 280);
    expect(ratio).toBeGreaterThanOrEqual(1);
    expect(ratio).toBeLessThanOrEqual(1.45);
    Object.assign(s, { realmIndex: 4, bestTowerWave: 200, towerPeakWave: 300 });
    expect(isEligibleForOldDomainBossAwe(s, 200)).toBe(false);
    s.domainSegment = 1;
    expect([0, 49, 50, 150, 200, 250].map((n) => isEligibleForOldDomainBossAwe(s, n))).toEqual([
      false,
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(isEligibleForOldDomainBossAwe({ ...s, bestTowerWave: 199 }, 200)).toBe(false);
    expect(isEligibleForOldDomainBossAwe({ ...s, grandTowerScale: undefined }, 50)).toBe(false);
  });

  it('四次账单、进条和同关修炼倍率逐域对照', () => {
    for (let d = 0; d < 12; d++) {
      const spec = grandRealmSpec(d);
      const next = grandRealmSpec(d + 1);
      expect(spec.stages.map((k) => k.force)).toEqual([1, 1.38, 1.9, 2.62]);
      expect(next.cultivationMultiplier / spec.cultivationMultiplier).toBeCloseTo(3.2, 10);
      const speed = (3.2 * spec.Q) / next.stages[0].target;
      expect(speed).toBeGreaterThanOrEqual(2.15);
      expect(speed).toBeLessThan(5.01);
      expect(grandRealmForce(d + 1) / grandRealmForce(d)).toBeCloseTo(2.55);
      const s = { ...createGrandInitialState(1), realmIndex: spec.realmIndex, domainSegment: spec.domainSegment };
      expect(grandDomainIndex(s)).toBe(d);
      for (const k of [0, 1, 2, 3] as const) {
        const target = Math.ceil(([18, 24, 32, 100][k] * spec.Q) / 100);
        const state = { ...s, minorSubStage: k, qi: target };
        expect(grandCultivationBarView(state)).toMatchObject({ target, cap: Math.ceil(target * 1.25), progress: 1 });
        expect(realmForState(state).qiCap).toBe(Math.ceil(target * 1.25));
        expect(breakthroughGates(state)[0].required).toBe(target);
        expect(
          subStageGains(state.realmIndex, 0, state).martial / subStageGains(s.realmIndex, 0, s).martial,
        ).toBeCloseTo(spec.stages[k].force);
      }
    }
    const state = { ...createGrandInitialState(2), realmIndex: 4 };
    const rate = readResourceEfficiency(state, 'qi').ratePerSec;
    expect(readResourceEfficiency({ ...state, domainSegment: 1 }, 'qi').ratePerSec / rate).toBeCloseTo(3.2);
    expect(readResourceEfficiency({ ...state, demonTribulationBonus: 0.25 }, 'qi').ratePerSec / rate).toBeCloseTo(
      1.125,
    );
  });

  it('从开阁逐笔付费至飞升台，200/300 换段不重复开系统，100/400 无雷', () => {
    let s: GameState = {
      ...createGrandInitialState(5),
      bestTowerWave: 9,
      qi: 360,
      unlockedMeridians: ['dantian', 'small_cycle'],
    };
    expect(beginGrandBreakthroughPatch(s)).toBeNull();
    s.bestTowerWave = 10;
    s = { ...s, ...beginGrandBreakthroughPatch(s), realmCelebration: null };
    expect(s.unlockedSystems).toContain('gear');
    for (let d = 0; d < 12; d++) {
      const spec = grandRealmSpec(d);
      expect(grandDomainIndex(s)).toBe(d);
      for (const k of [0, 1, 2]) {
        s.qi = spec.stages[k].target;
        s = { ...s, ...beginGrandBreakthroughPatch(s) };
        expect([s.minorSubStage, s.qi]).toEqual([k + 1, 0]);
      }
      Object.assign(s, {
        bestTowerWave: spec.minTowerWave - 1,
        qi: spec.Q,
        spirit: spec.spiritMin,
        spiritStones: spec.spiritStones,
      });
      expect(beginGrandBreakthroughPatch(s)).toBeNull();
      s.bestTowerWave++;
      if (d === 11) {
        expect(beginGrandBreakthroughPatch(s)).toBeNull();
        break;
      }
      const patch = beginGrandBreakthroughPatch(s)!;
      if (d === 3 || d === 5) expect(patch.unlockedSystems).toBeUndefined();
      expect(!!patch.tribulation).toBe([0, 2, 4, 6, 8, 9, 10].includes(d));
      s = { ...s, ...patch };
      for (let i = 0; i < 9 && s.tribulation; i++) {
        s.tribulation.guard = 'spirit';
        s = { ...s, ...advanceGrandTribulationPatch(s, 2) };
      }
      expect(s.spiritStones).toBe(0);
      expect(s.qi).toBe(0);
      s.realmCelebration = s.tribulationResult = null;
    }
    expect(beginGrandBreakthroughPatch(createInitialState(1))).toBeNull();
  });
});

it('1-15 首选、2-15 开炉、域末结池都由手动通关触发', () => {
  const s = { ...createGrandInitialState(2), realmIndex: 1, bestTowerWave: 14 };
  expect(settleGrandTowerClearPatch(s, { stage: 16 })).toBeNull();
  const drops = { spiritStones: s.spiritStones + 7, relicEssence: 1, herbs: { jade_dew_orchid: 1 } };
  expect(settleGrandTowerClearPatch(s, { stage: 15 }, { spiritStones: 0 })).toBeNull();
  Object.assign(s, settleGrandTowerClearPatch(s, { stage: 15 }, drops));
  expect(s.spiritStones).toBeGreaterThan(drops.spiritStones);
  expect(s.relicEssence).toBe(0);
  expect(s.herbs.jade_dew_orchid ?? 0).toBe(0);
  expect(s.pendingCuratedPick).toBeTruthy();
  expect(s.towerManualFirstClears).toEqual([15]);
  expect(settleGrandTowerClearPatch(s, { stage: 15 })?.pendingCuratedPick).toBeUndefined();
  expect(grandTowerWorldLimit(s)).toBe(50);
  Object.assign(s, { realmIndex: 2, bestTowerWave: 64 });
  Object.assign(s, settleGrandTowerClearPatch(s, { stage: 65 }));
  expect(s.unlockedSystems).toContain('forge');
  Object.assign(s, { bestTowerWave: 99, heartDemonGauge: 100 });
  Object.assign(
    s,
    settleGrandTowerClearPatch(s, { stage: 100, predictedPressureZ: 1 }, { spiritStones: s.spiritStones + 100 }),
  );
  expect(s).toMatchObject({
    heartDemonGauge: 0,
    bestTowerWave: 100,
    heartDemonFrontier: 100,
    heartDemonPool: { lockedStones: 0, unlockedStones: 0, rollingCashMinUsed: 3.2 },
  });
  expect(s.spiritStones).toBeGreaterThan(120 * income(99));
  expect(settleGrandTowerClearPatch(s, { stage: 101 })).toBeNull();
  expect(towerProbe(s, computeDerivedStats(s), 101).worldOpen).toBe(false);
});

it('九霄仙劫跨刷新保留雷压，飞升衔接 601，深渊不越过仙阶守关', () => {
  const spec = grandRealmSpec(11);
  let s: GameState = {
    ...createGrandInitialState(2),
    realmIndex: 10,
    realmSubStage: 2,
    minorSubStage: 3,
    ascensionMirrorCleared: true,
    bestTowerWave: 600,
    towerPeakWave: 600,
    heartDemonGauge: 70,
    qi: spec.Q,
    spirit: spec.spiritMin,
    spiritStones: spec.spiritStones,
  };
  Object.assign(s, beginGrandBreakthroughPatch(s, true));
  s = parseSave(serializeSave(s, 2), 2)!;
  expect(s.ascensionTrial).toMatchObject({ demonRite: 0.25 });
  for (let i = 0; i < 9; i++) {
    const result = advanceAscension({ ...s.ascensionTrial!, guard: 'spirit' }, 2);
    if (result.outcome === 'success') {
      s = completeGrandAscension(s, result.trial, createGrandInitialState(3, s))!;
      break;
    }
    s.ascensionTrial = result.trial;
  }
  expect(s).toMatchObject({
    realmIndex: 11,
    ascensionCount: 1,
    bestTowerWave: 600,
    heartDemonFrontier: 600,
    heartDemonGauge: 0,
    demonTribulationBonus: 0.25,
    demonTribulationBoxRealms: [11],
  });
  s = parseSave(serializeSave(s, 3), 3)!;
  expect(grandTowerWorldLimit(s)).toBe(650);
  const source = s.immortalSource;
  Object.assign(s, settleGrandTowerClearPatch(s, { stage: 601 }));
  expect(s.immortalSource).toBeGreaterThan(source);
  expect(s.abyssBestWave).toBe(601);
  const first = s.immortalSource;
  for (let stage = 602; stage <= 650; stage++) Object.assign(s, settleGrandTowerClearPatch(s, { stage }));
  expect(s.immortalSource).toBeGreaterThan(first);
  expect(s.abyssBestWave).toBe(650);
  expect(settleGrandTowerClearPatch(s, { stage: 651 })).toBeNull();
  expect(towerProbe({ ...s, immortalRank: 1 }, computeDerivedStats(s), 651).worldOpen).toBe(true);
  expect(grandTowerWorldLimit({ ...s, immortalRank: 5 })).toBe(Infinity);
});

it('同关换段实际一秒灵气产量与面板一致', () => {
  const s = { ...createGrandInitialState(22), realmIndex: 4, bestTowerWave: 200, towerPeakWave: 200, qi: 0 };
  const before = advanceIdleProduction(s, 1).qi!;
  expect(before).toBeCloseTo(readResourceEfficiency(s, 'qi').ratePerSec);
  expect(advanceIdleProduction({ ...s, domainSegment: 1 }, 1).qi! / before).toBeCloseTo(3.2);
});

it('固定塔绩、经脉与洞府，从每域圆满过境时实际灵气严格跃升 3.2 倍', () => {
  const rates: number[] = [];
  for (const d of GRAND_DOMAINS.keys()) {
    const old = grandRealmSpec(d);
    const next = grandRealmSpec(d + 1);
    const s: GameState = {
      ...createGrandInitialState(2),
      realmIndex: old.realmIndex,
      domainSegment: old.domainSegment,
      realmSubStage: 2,
      minorSubStage: 3,
      bestTowerWave: old.minTowerWave,
      towerPeakWave: old.minTowerWave,
      qi: 0,
      unlockedMeridians: ['dantian', 'qi_1', 'sword_1', 'qi_2', 'small_cycle'],
    };
    const before = advanceIdleProduction(s, 1).qi!;
    const after = advanceIdleProduction(
      { ...s, realmIndex: next.realmIndex, domainSegment: next.domainSegment, realmSubStage: 0, minorSubStage: 0 },
      1,
    ).qi!;
    rates.push(Number((after / before).toFixed(7)));
  }
  expect(rates).toEqual(Array(12).fill(3.2));
});

it('13g2 三个早期跳点、后段硬墙与各域端点不倒挂', () => {
  expect([5, 10, 15, 25, 50, 600].map(income)).toEqual([36, 50, 68, 92, 194.9, 337435.5]);
  for (const stage of [10, 15, 25]) expect(income(stage) / income(stage - 1)).toBeGreaterThan(1.17);
  for (let stage = 1; stage <= 600; stage++) {
    expect(income(stage)).toBeGreaterThan(income(stage - 1));
    if (stage > 50 && [15, 30, 45].includes(stage % 50))
      expect(income(stage) / income(stage - 1)).toBeGreaterThan(income(stage + 1) / income(stage));
  }
});

it('整十级释放本段增长，既有主轴终值、费用和中间正收益同时保留', () => {
  const mult = enhanceMultiplierFor;
  expect([5, 10, 20, 40, 60, 100, 200].map(mult)).toEqual([2, 3, 3.493083, 4.7357, 6.420362, 11.800765, 52.27977]);
  expect([5, 20].map(enhanceCumulativeCost)).toEqual([180, 1551]);
  for (let lv = 1; lv <= 200; lv++) {
    expect(mult(lv)).toBeGreaterThan(mult(lv - 1));
    if (lv % 10 === 0) expect(mult(lv) / mult(lv - 1)).toBeGreaterThan(lv > 100 ? 1.10 : 1.12);
  }
});
