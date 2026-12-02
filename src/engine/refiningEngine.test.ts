import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { REFINING_TIER_MAP } from '../data/refining';
import { useGameStore } from '../store/useGameStore';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { advanceRefining, guardRefining, startRefining } from './refiningEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { TRIBULATION_GUARD_WINDOW } from './tribulationEngine';
import type { GameState } from '../types/game';

const relic = 'relic_wooden_sword';

function cultivator(index = 6): GameState {
  return { ...createInitialState(), realmIndex: index, unlockedSystems: REALMS[index].unlocksSystems,
    qi: 22_000_000, spirit: 2600, spiritStones: 80000, heartDemon: 190 };
}

describe('引雷台淬宝', () => {
  it('境界、神识与付费都在引雷前核对，借业障支付一次并提高雷力', () => {
    const state = cultivator();
    expect(startRefining({ ...state, realmIndex: 5 }, relic, 'silver', 'stones')).toBeNull();
    expect(startRefining({ ...state, spiritStones: 2 }, relic, 'silver', 'stones')).toBeNull();
    expect(startRefining({ ...state, spirit: 100 }, relic, 'silver', 'karma')).toBeNull();
    expect(startRefining(state, 'missing', 'silver', 'stones')).toBeNull();
    const paid = startRefining(state, relic, 'silver', 'stones', () => 0)!;
    const borrowed = startRefining(state, relic, 'silver', 'karma', () => 0)!;
    expect(paid.spiritStones).toBe(state.spiritStones - REFINING_TIER_MAP.silver.stones);
    expect(borrowed.heartDemon).toBe(state.heartDemon - REFINING_TIER_MAP.silver.karma);
    expect(borrowed.refiningTrial.strain).toBe(paid.refiningTrial.strain + 1);
    expect(startRefining({ ...state, ...paid }, relic, 'silver', 'stones')).toBeNull();
  });

  it('九击失败保留原词条；逐道护持成功可替换词条，祭宝与神识不能重复扣款', () => {
    const state = cultivator(7);
    state.relicInscriptions[relic] = { id: 'reflux_etch', tierId: 'silver' };
    const begin = { ...state, ...startRefining(state, relic, 'karmic', 'stones', () => 0)! };
    const failed = advanceRefining(begin, 40);
    expect(failed.result).toMatchObject({ relicId: relic, inscription: null });
    expect(failed.nextState.relicInscriptions).toEqual(state.relicInscriptions);
    expect(guardRefining(begin, 'spirit')).toBeNull();

    let progress: GameState = begin;
    for (let i = 0; i < 9; i++) {
      progress = { ...progress, ...advanceRefining(progress, progress.refiningTrial!.strikeTimeLeft - TRIBULATION_GUARD_WINDOW / 2).nextState };
      const defended = guardRefining(progress, i === 0 ? 'relic' : 'spirit')!;
      expect(defended.spirit).toBe(progress.spirit - (i === 0 ? 0 : REFINING_TIER_MAP.karmic.guardCost));
      progress = { ...progress, ...defended };
      expect(guardRefining(progress, 'spirit')).toBeNull();
      const step = advanceRefining(progress, 0.4);
      progress = { ...progress, ...step.nextState };
      if (i < 8) expect(step.result).toBeNull();
      else expect(step.result?.inscription).toEqual({ id: 'storm_etch', tierId: 'karmic' });
    }
    expect(progress.refiningTrial).toBeNull();
    expect(progress.relicInscriptions[relic]).toEqual({ id: 'storm_etch', tierId: 'karmic' });
    expect(computeDerivedStats(progress).activeTriggers.some((effect) => effect.effectKey === 'inscribed_thunder')).toBe(true);
  });

  it('余雷按真实时间离线结算，保留已付开炉、旗标、伤害进度和实际淬铭', () => {
    const state = { ...cultivator(), heartDemon: 0 };
    const pending = { ...state, ...startRefining(state, relic, 'silver', 'stones', () => .10)! };
    const before = { ...pending, ...advanceRefining(pending, 1.55).nextState };
    const guarded = { ...before, ...guardRefining(before, 'relic')! };
    const restore = parseSave(serializeSave(guarded))!;
    expect(restore.refiningTrial).toEqual(guarded.refiningTrial);
    const finished = calculateOfflineProgress(restore, 28800);
    expect(finished.summary.refining).toEqual({ relicId: relic, inscription: { id: 'piercing_etch', tierId: 'silver' } });
    expect(finished.nextState.refiningTrial).toBeNull();
    const equipped = { ...restore, ...finished.nextState };
    expect(computeDerivedStats(equipped).swordTrueFraction).toBeCloseTo(.2);
    expect(computeDerivedStats({ ...equipped, equippedRelics: [] }).swordTrueFraction).toBe(0);
    expect(calculateOfflineProgress(equipped, 28800).summary.refining).toBeNull();
  });

  it('护道继承只携带已选法宝上的天劫词条与器灵', () => {
    const previous = useGameStore.getState();
    try {
      const state = cultivator();
      const carried = 'relic_silk_sword';
      state.ownedRelics.push(carried);
      state.inheritedRelicIds = [carried];
      state.relicInscriptions = { [relic]: { id: 'reflux_etch', tierId: 'silver' }, [carried]: { id: 'venom_etch', tierId: 'violet' } };
      state.relicSpiritExp = { [relic]: 600, [carried]: 260 };
      useGameStore.setState(state);
      useGameStore.getState().performReincarnation();
      const next = useGameStore.getState();
      expect(next.relicSpiritExp[carried]).toBe(260);
      expect(next.relicInscriptions).toEqual({ [carried]: state.relicInscriptions[carried] });
      expect(parseSave(serializeSave(next))!.relicInscriptions).toEqual(next.relicInscriptions);
    } finally {
      useGameStore.setState(previous, true);
    }
  });
});
