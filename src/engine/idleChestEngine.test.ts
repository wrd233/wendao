import { describe, expect, it } from 'vitest';
import { grandIdleStonesPerMin } from '../data/grandTower';
import { advanceIdleProduction, calculateOfflineProgress } from './offlineEngine';
import { isResourceSinkUnlocked, readResourceEfficiency, gateLoot } from './resourceDisclosure';
import { accrueIdleChestPatch, claimIdleChestPatch, previewIdleChest } from './idleChestEngine';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { towerAutoRates } from './towerAutoEngine';
import type { GameState } from '../types/game';

describe('金光封存与即时到账', () => {
  it('变速、非整单元拆领、刷新与整领共享同一抽样和尾款', () => {
    function run(interval: number, realRates = false) {
      let s = createGrandInitialState(70);
      s.realmIndex = 2;
      let bonus = 0;
      for (let n = 0; n < 733; n++) {
        s.bestTowerWave = 65 + Math.floor(n / 7);
        const rate = realRates ? grandIdleStonesPerMin(s.bestTowerWave) / 60 : 1 + (n % 17) / 4;
        s = { ...s, ...accrueIdleChestPatch(s, 60, rate, 1 / 60) };
        if (n === 72) s = parseSave(serializeSave(s, 100), 100)!;
        if ((n + 1) % interval === 0 || n === 732) {
          bonus += previewIdleChest(s).bonusStones;
          s = { ...s, ...claimIdleChestPatch(s) };
        }
      }
      return {
        bonus,
        boxes: s.heartDemonPool!.pendingBoxes,
        wallet: s.spiritStones,
        essence: s.relicEssence,
        bank: s.idleChestBank,
      };
    }
    const all = run(733);
    expect(all.bonus).toBeGreaterThan(0);
    expect(all.boxes.length).toBeGreaterThan(0);
    expect(all.bank).toMatchObject({ carrySec: 180, nextUnitSeq: 146, sealedUnits: [] });
    expect(all.essence).toBe(733);
    expect(run(62)).toEqual(all);
    expect(run(1)).toEqual(all);
    const full = run(733, true);
    for (const every of [62, 1]) {
      const split = run(every, true);
      expect(split.bank!.looseStones).toBeCloseTo(full.bank!.looseStones, 7);
      expect(split).toEqual({ ...full, bank: { ...full.bank, looseStones: split.bank!.looseStones } });
    }
  });

  it('抽样 6% + 6% 互斥，早期匣只留折石，领取不重发', () => {
    const s = createGrandInitialState(19);
    s.bestTowerWave = 5;
    Object.assign(s, accrueIdleChestPatch(s, 300 * 10000, 1, 1));
    const view = previewIdleChest(s);
    expect(view.essence).toBe(0);
    expect(view.boxes.length).toBeGreaterThan(500);
    expect(view.boxes.length).toBeLessThan(700);
    expect(view.bonusStones / 300).toBeGreaterThan(500);
    expect(view.bonusStones / 300).toBeLessThan(700);
    expect(view.boxes.every((b) => b.kind === 'idle_fortune_box' && !b.essence && b.stones > 0)).toBe(true);
    Object.assign(s, claimIdleChestPatch(s));
    expect(previewIdleChest(s)).toMatchObject({ stones: 0, bonusStones: 0, boxes: [] });
    expect(claimIdleChestPatch(s).spiritStones).toBe(s.spiritStones);
    const regular = createInitialState(2);
    Object.assign(regular, accrueIdleChestPatch(regular, 300, 1, 1));
    expect(previewIdleChest(regular)).toMatchObject({stones: 15, unitCount: 1, essence: 0, boxes: []});
    expect(accrueIdleChestPatch(s, -1, 1, 1)).toEqual({});
  });

  it.each([1, 5, 49, 50, 65, 100, 600, 601, 850])('第 %i 关关闭巡守仍全额结算，托管和拓印均不能推关或重付', (wave) => {
    const s = createGrandInitialState(10);
    s.bestTowerWave = wave;
    s.towerAuto.enabled = false;
    s.imprintedSweepWave = wave;
    s.realmIndex = wave >= 65 ? 2 : 1;
    const rate = grandIdleStonesPerMin(wave);
    expect(towerAutoRates(s).stones).toBeCloseTo(rate / 60);
    expect(readResourceEfficiency(s, 'spiritStones').ratePerSec).toBeCloseTo(rate / 60);
    const online = { ...s, ...advanceIdleProduction(s, 3600, true) };
    const away = calculateOfflineProgress({ ...s, towerAuto: { ...s.towerAuto, enabled: true, mode: 'push' } }, 3600);
    expect(away.summary.sweepRuns).toBe(0);
    expect(away.summary.towerAutoToWave).toBe(wave);
    expect(away.summary.spiritStonesGained).toBe(Math.floor(rate * 60 + 1e-8));
    expect(online.spiritStones).toBe(s.spiritStones + away.summary.spiritStonesGained);
    expect(online.idleChestBank).toEqual(away.nextState.idleChestBank);
    expect(online.idleChestBank!.nextUnitSeq).toBe(12);
  });

  it('跨关只改未来产速，停在 299 秒刷新仍能封存', () => {
    let s: GameState = { ...createGrandInitialState(13), bestTowerWave: 1 };
    Object.assign(s, advanceIdleProduction(s, 239));
    Object.assign(s, advanceIdleProduction(s, 1));
    s.bestTowerWave = 5;
    Object.assign(s, advanceIdleProduction(s, 59));
    s = parseSave(serializeSave(s, 100), 100)!;
    Object.assign(s, calculateOfflineProgress(s, 1).nextState);
    expect(s.idleChestBank!.sealedUnits[0].baseStones).toBe(108);
    expect(s.spiritStones).toBe(75 + 108);
    expect(s.bestTowerWave).toBe(5);
  });

  it('通明限在线十分钟，不倒算离线，也不污染五分钟抽样基数', () => {
    const s = { ...createGrandInitialState(1), bestTowerWave: 5, daoClarityUntil: 600 };
    expect(readResourceEfficiency(s, 'spiritStones').ratePerSec).toBeCloseTo(0.78);
    const on = advanceIdleProduction(s, 1200);
    const off = calculateOfflineProgress(s, 1200);
    expect(on.spiritStones).toBe(75 + 720 + 108);
    expect(off.summary.spiritStonesGained).toBe(720);
    expect(off.nextState.idleChestBank!.sealedUnits).toEqual(on.idleChestBank!.sealedUnits);
    expect(towerAutoRates({ ...s, ...off.nextState }).stones).toBeCloseTo(0.6);
    const empty = createGrandInitialState(1);
    Object.assign(empty, advanceIdleProduction(empty, 600));
    expect(previewIdleChest(empty)).toMatchObject({ stones: 2, unitCount: 2, bonusStones: 0, boxes: [] });
  });

  it('只计有效时长，器魄与其他材料门禁使用当前消耗口', () => {
    const s = { ...createGrandInitialState(2), bestTowerWave: 64, realmIndex: 2 };
    expect(isResourceSinkUnlocked(s, 'relicEssence')).toBe(false);
    expect(gateLoot(s, { herb: 1, token: 1, daoEssence: 1, essence: 1, reforge: 1 }, 64)).toMatchObject({
      herb: 0,
      token: 0,
      daoEssence: 0,
      essence: 0,
      reforge: 0,
    });
    expect(calculateOfflineProgress(s, 3600).summary.relicEssenceGained).toBe(0);
    s.bestTowerWave = 65;
    expect(calculateOfflineProgress(s, 32 * 60).summary.relicEssenceGained).toBe(2);
    expect(calculateOfflineProgress(s, 90 * 60 - 1).summary.relicEssenceGained).toBe(5);
    expect(calculateOfflineProgress(s, 90 * 60).summary.relicEssenceGained).toBe(6);
    const { summary, nextState } = calculateOfflineProgress(s, 48 * 3600);
    expect(summary.effectiveSec).toBeLessThan(summary.elapsedSec);
    expect(nextState.idleChestBank!.nextUnitSeq).toBe(Math.floor(summary.effectiveSec / 300));
    expect(nextState.heartDemonPool!.effectiveMinutes).toBeCloseTo(summary.effectiveSec / 60);
  });
});

it('常规模式跨存档保留尾秒、封存和领取凭据', () => {
  const s = createInitialState(100);
  const reload = () => {
    const saved = parseSave(serializeSave(s,100),100);
    expect(saved?.idleChestBank).toEqual(s.idleChestBank);
    Object.assign(s,saved);
  };
  Object.assign(s,accrueIdleChestPatch(s,299,1,0));
  reload();
  expect(previewIdleChest(s)).toMatchObject({carrySec:299,stones:0});
  Object.assign(s,accrueIdleChestPatch(s,1,1,0));
  reload();
  expect(previewIdleChest(s)).toMatchObject({carrySec:0,stones:15,unitCount:1});
  const wallet = s.spiritStones;
  Object.assign(s,claimIdleChestPatch(s));
  reload();
  expect(s.spiritStones).toBe(wallet + 15);
  expect(previewIdleChest(s).stones).toBe(0);
});
