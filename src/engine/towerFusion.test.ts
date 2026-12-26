import { describe, expect, it } from 'vitest';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from './offlineEngine';
import { rebirthLegacy } from './prestigeEngine';
import { createInitialState, parseSave, resumeCultivation, serializeSave } from './saveEngine';
import { advanceLivingTower, towerProbe } from './towerAutoEngine';
import {
  autoSetup, availableTargets, INK_DOMAINS, makeInkSetup, openInkFloor, suppressionYield, towerRegion,
} from './towerFusion';
import { runInkDuel } from './towerInk';
import { passage } from './towerPassage';
import { advanceSuppression, dispatchSuppression } from './towerSuppression';

function at(wave: number) {
  const state = createInitialState(812);
  state.unlockedSystems = [...state.unlockedSystems, 'combat'];
  state.bestTowerWave = state.towerPeakWave = wave;
  state.towerInk.started = true;
  state.realmIndex = 4;
  state.herbs = { corrosive_vine: 2 };
  return state;
}

describe('山外有山', () => {
  it('十四域相接、每域三种妖、六道峰影，千层之后不改旧有无尽深渊', () => {
    expect(INK_DOMAINS).toHaveLength(14);
    for (const { id, name, start, end, king, creatures } of INK_DOMAINS) {
      expect(towerRegion(start)).toMatchObject({ domainId: id, domain: name, creatures });
      expect(towerRegion(end)).toMatchObject({ domainId: id, enemy: king, gate: true, boss: true });
      if (end < 1000) expect(towerRegion(end + 1).domainId).toBe(id + 1);
    }
    expect(new Set(INK_DOMAINS.flatMap(({ creatures }) => creatures)).size).toBe(42);
    expect([875, 900, 925, 950, 975, 990].map((wave) => towerRegion(wave).enemy)).toEqual([
      '峰影 · 慢', '峰影 · 散', '峰影 · 收', '峰影 · 慢散', '峰影 · 散收', '峰影 · 三笔',
    ]);
    expect(towerRegion(61).affix).toContain('渊影');
    expect(towerRegion(100).affix).toContain('渊影');
    expect(towerRegion(101).affix).not.toContain('渊影');
    expect(towerRegion(1001)).toMatchObject({ domainId: 14, gate: false });
    expect(towerRegion(1005)).toMatchObject({ domainId: 14, boss: true });
  });

  it('凡间百层、五仙尊仍是实门，升阶前不取上界药材', () => {
    const mortal = at(100);
    expect(openInkFloor(mortal, 101)).toBe(false);
    expect(dispatchSuppression(at(105), 105)).toBeNull();
    for (const [rank, limit] of [115, 130, 145, 160, 175].entries()) {
      const state = { ...at(limit), ascensionCount: 1, immortalRank: rank };
      expect(openInkFloor(state, limit)).toBe(true);
      expect(openInkFloor(state, limit + 1)).toBe(false);
      expect(openInkFloor({ ...state, immortalRank: rank + 1 }, limit + 1)).toBe(true);
    }
    expect(openInkFloor({ ...at(1000), ascensionCount: 1, immortalRank: 5 }, 1001)).toBe(true);
    expect(availableTargets({ bestTowerWave: 10_000 }).length).toBe(208);
    expect(availableTargets({ bestTowerWave: Number.MAX_VALUE })).toEqual([]);
  });

  it('有力也止于未见妖王，只把等候折作路程；不借时间领宝、不加伤害、再遇生门即停', () => {
    const state = at(4);
    const stats = computeDerivedStats(state);
    expect(towerProbe(state, stats, 5).ratio).toBeGreaterThan(1.15);
    const wait = { ...state, ...advanceLivingTower(state, 60, stats) };
    expect(wait.bestTowerWave).toBe(4);
    expect(wait.towerInk).toMatchObject({ seen: [], conquered: [], momentum: 240, trusted: null });
    expect(wait.towerAuto).toMatchObject({ blockedBossWave: 5, bossReadyToChallenge: true });
    expect(autoSetup(wait, wait.towerInk, 5)).toEqual(autoSetup(state, state.towerInk, 5));
    const held = { ...wait, ...advanceLivingTower(wait, 7200, stats) };
    expect(held.towerInk.momentum).toBe(1800);
    const cleared = { ...held, bestTowerWave: 5, towerPeakWave: 5 };
    const surge = { ...cleared, ...advanceLivingTower(cleared, 0, stats) };
    expect(surge.bestTowerWave).toBe(9);
    expect(surge.towerAuto.blockedBossWave).toBe(10);
    expect(surge.spiritStones).toBe(cleared.spiritStones);
    expect(surge.towerRewardWave).toBe(0);
    expect(surge.towerInk.momentum).toBeLessThan(1800);
  });

  it('托管只承认当下无丹实战；跨世保留见闻而非授权、路费和驻守进度', () => {
    const state = at(9);
    const stats = computeDerivedStats(state);
    const ink = state.towerInk;
    ink.seen = [5, 10];
    ink.conquered = [5];
    ink.proofs = { 5: autoSetup(state, ink, 5).fingerprint };
    ink.trusted = ink.requested = 10;
    ink.momentum = 1800;
    ink.discoveries = ['stele'];
    ink.suppression = 5;
    ink.suppressionSeconds = 241;
    const path = passage(state, ink, stats, 10, 0, 12);
    expect(path).toMatchObject({ allowed: true, entrusted: true });
    expect(path.duration).toBeGreaterThan(0);
    expect(advanceLivingTower(state, 0, stats).bestTowerWave).toBeUndefined();
    expect(passage(state, ink, stats, 5, 0, 12)).toMatchObject({ allowed: true, duration: 1 });
    expect(passage(state, { ...ink, stance: 'B' }, stats, 5, 0, 12).duration).toBeGreaterThan(1);
    const next = rebirthLegacy(state, createInitialState());
    expect(next.towerInk).toMatchObject({ seen: [5, 10], conquered: [5], discoveries: ['stele'],
      trusted: null, requested: null, momentum: 0, suppression: null, suppressionSeconds: 0 });
    expect(passage(state, next.towerInk, stats, 10, 100, 12)).toMatchObject({ waiting: true, allowed: false });
  });

  it('镇妖碑首件秘宝后才有护体，重来仍在，层深有上限', () => {
    const fresh = at(9);
    fresh.realmIndex = 0;
    const previous = makeInkSetup(fresh, fresh.towerInk, 10);
    expect(previous.steleShield).toBe(0);
    const heir = { ...fresh, bestTowerWave: 0, towerPeakWave: 10, towerRewardWave: 10 };
    const guarded = makeInkSetup(heir, heir.towerInk, 10);
    expect(guarded.steleShield).toBe(3);
    expect(guarded.player.shield - previous.player.shield).toBe(3);
    const deep = makeInkSetup({ ...heir, towerPeakWave: 1000, towerRewardWave: 1000 }, heir.towerInk, 10);
    expect(deep.steleShield).toBeLessThanOrEqual(Math.round(.15 * deep.player.hp));
  });

  it('旧身强弱、洞府、战备与妖王洞察改变实战；无丹托管不借破势蓄意', () => {
    const state = at(9);
    const plan = state.towerInk;
    const mortal = makeInkSetup({ ...state, realmIndex: 0 }, plan, 10);
    const strong = makeInkSetup(state, plan, 10);
    expect(strong.player.attack).toBeGreaterThan(mortal.player.attack);
    expect(runInkDuel(strong).ticks).toBeLessThan(runInkDuel(mortal).ticks);
    state.battlePillSlots = ['battle_focus', 'battle_life'];
    state.daoTiers = { alchemy_sage: 2 };
    state.pills = { battle_focus: 1, battle_life: 2 };
    state.bossInsightLevels = { 'tower:10': 2 };
    state.towerAuto.blockedBossWave = 10;
    state.bossBreakStacks = 2;
    const first = makeInkSetup(state, plan, 10);
    expect(first).toMatchObject({ warning: .08, breakBonus: .22, intentStacks: 2, revive: .45, focus: true });
    expect(first.fingerprint).not.toBe(strong.fingerprint);
    expect(autoSetup(state, plan, 10)).toMatchObject({ intentStacks: 0, pills: [], revive: 0, focus: false });
    expect(state.pills).toEqual({ battle_focus: 1, battle_life: 2 });
  });
});

describe('一边登塔，一边镇妖', () => {
  it('换路、停驻不挪用别处的残时，读回后仍按原路接续', () => {
    const state = at(15);
    expect(dispatchSuppression(state, 20)).toBeNull();
    expect(dispatchSuppression(state, 12)).toBeNull();
    state.towerInk = dispatchSuppression(state, 5)!;
    const near = { ...state, ...advanceSuppression(state, 299) };
    near.towerInk = dispatchSuppression(near, 10)!;
    const switched = { ...near, ...advanceSuppression(near, 1) };
    expect(switched.spiritStones).toBe(state.spiritStones);
    switched.towerInk = dispatchSuppression(switched, null)!;
    expect(switched.towerInk.suppressionCarry).toEqual({ 5: 299, 10: 1 });
    const loaded = parseSave(serializeSave(switched, 812), 812)!;
    loaded.towerInk = dispatchSuppression(loaded, 5)!;
    const settled = { ...loaded, ...advanceSuppression(loaded, 1) };
    expect(settled.spiritStones).toBe(state.spiritStones + 7);
    expect(state.herbs.corrosive_vine).toBe(2);
    expect(settled.herbs.corrosive_vine - state.herbs.corrosive_vine).toBe(1);
    expect(settled.towerInk.suppressionSeconds).toBe(0);
    expect(settled.towerInk.suppressionCarry).toEqual({ 10: 1 });
  });

  it('相同闭关对照：灵石、药材、道韵各只加一次，战中不抢前沿，重开同刻没有第二份', () => {
    const state = at(15);
    state.unlockedSystems.push('laws');
    state.timeWarpRemainingSec = 600;
    const route = { ...state, towerInk: dispatchSuppression(state, 15)! };
    const base = calculateOfflineProgress(state, 600);
    const both = calculateOfflineProgress(route, 600);
    const { stone } = suppressionYield(15);
    expect(both.nextState.bestTowerWave).toBe(19);
    expect(both.summary.suppression).toEqual({ wave: 15, herb: 'scorpion_grass', count: 2, rounds: 2 });
    expect(both.summary.herbsHarvested.scorpion_grass).toBe(2);
    expect(both.summary.spiritStonesBreakdown.towerAuto - base.summary.spiritStonesBreakdown.towerAuto).toBe(2 * stone);
    expect(both.summary.spiritStonesGained - base.summary.spiritStonesGained).toBe(2 * stone);
    expect(both.summary.daoEssenceGained - base.summary.daoEssenceGained).toBe(2);
    const paused = resumeCultivation(route, 600812, null, true);
    expect(paused.bestTowerWave).toBe(15);
    expect(paused.herbs.scorpion_grass).toBe(2);
    const reload = resumeCultivation(parseSave(serializeSave(paused, 600812), 600812)!, 600812);
    expect(reload.herbs).toEqual(paused.herbs);
    expect(reload.spiritStones).toBe(paused.spiritStones);
    expect(reload.daoEssence).toBe(paused.daoEssence);
  });

  it('关闭登塔不影响镇妖，离线超额不再产材；小步与整段同数', () => {
    const state = at(5);
    state.towerAuto.enabled = false;
    state.towerInk = dispatchSuppression(state, 5)!;
    let split = state;
    const stats = computeDerivedStats(state);
    for (let i = 0; i < 4000; i++) split = { ...split, ...advanceLivingTower(split, .15, stats) };
    const whole = { ...state, ...advanceLivingTower(state, 600, stats) };
    expect(split.spiritStones).toBe(whole.spiritStones);
    expect(split.herbs).toEqual(whole.herbs);
    expect(split.towerInk.suppressionSeconds).toBeCloseTo(0, 7);
    const cap = offlineEfficiencyCap(state);
    const after = calculateOfflineProgress(state, cap * 2);
    expect(after.summary.suppression?.rounds).toBe(Math.floor(cap / 300));
    expect(after.summary.overflowSec).toBe(cap);
    expect(after.nextState.herbs!.corrosive_vine - state.herbs.corrosive_vine).toBe(Math.floor(cap / 300));
  });
});
