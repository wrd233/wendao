import { describe, expect, it, vi } from 'vitest';
import type { GameState } from '../types/game';
import { inkSynth } from '../audio/inkSynth';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { createInitialState, parseSave, serializeSave, SAVE_KEY } from './saveEngine';
import { initialTowerInk } from './towerInkState';
import { applyTowerClue, earlierReading, poolReading, poolWitness, type TowerClue } from './towerClues';

function firstGate(): GameState {
  const state = createInitialState(168);
  return { ...state, towerPeakWave: 5, bestTowerWave: 5,
    towerInk: { ...state.towerInk, suppression: 5, suppressionSeconds: 189 } };
}

function discover(state: GameState, clue: TowerClue) {
  const patch = applyTowerClue(state, clue);
  expect(patch, clue).not.toBeNull();
  return { ...state, ...patch };
}

describe('青冥 · 返照潭', () => {
  it('破关前不得取样；有前世见闻，也不借旧绩抬高当世战果', () => {
    const newLife = createInitialState(100);
    expect(applyTowerClue(newLife, 'stele')).toBeNull();
    const old = discover(firstGate(), 'stele');
    const again = { ...newLife, towerPeakWave: 486, towerInk: initialTowerInk(old.towerInk) };
    expect(poolWitness(again)).toMatchObject({ peak: 486, cleared: false, discoveries: ['stele'] });
    expect(applyTowerClue(again, 'plum')).toBeNull();
    expect(applyTowerClue({ ...again, bestTowerWave: 5 }, 'stele')).toBeNull();
    expect(again.towerInk.suppression).toBeNull();
  });

  it('先梅后碑或先水后梅都能找到暖流，未齐三迹不能采花', () => {
    const base = firstGate();
    for (const path of [['plum', 'stele', 'pool'], ['pool', 'plum', 'stele'], ['stele', 'pool', 'plum']] as const) {
      let state = base;
      for (const spot of path) {
        expect(applyTowerClue(state, 'echo')).toBeNull();
        state = discover(state, spot);
      }
      expect(poolReading(poolWitness(state), 'pool')).toBe('echo');
      const earned = discover(state, 'echo');
      expect(earned.herbs).toEqual({ ...base.herbs, green_spirit_grass: 5, snowbell: 1 });
      expect(earned.discoveredCodex.filter((s) => s === 'codex_herb_snowbell')).toHaveLength(1);
      expect(earned.towerInk).toEqual({ ...base.towerInk, discoveries: [...path, 'echo'] });
      expect(earned.bestTowerWave).toBe(5);
      expect(state.herbs.snowbell).toBeUndefined();
      expect(base.towerInk.discoveries).toEqual([]);
    }
  });

  it('同碑因筑基得新解，剑道与较高战绩各能单独照见故剑', () => {
    const old = discover(discover(firstGate(), 'stele'), 'plum');
    expect(applyTowerClue(old, 'root')).toBeNull();
    expect(applyTowerClue(old, 'return')).toBeNull();
    const awake = discover({ ...old, realmIndex: 2 }, 'root');
    expect(awake.towerInk.discoveries).toEqual(['stele', 'plum', 'root']);
    for (const changed of [{ ...old, towerPeakWave: 10 }, { ...old, daoTiers: { gear_soul: 1 } }]) {
      expect(poolReading(poolWitness(changed), 'plum')).toBe('return');
      expect(discover(changed, 'return').herbs).toEqual(old.herbs);
    }
  });

  it('神识只照路，辨药仍需留根与丹道；相同动作、重载与迟来点击不重生物', () => {
    const high = { ...firstGate(), realmIndex: 4, daoTiers: { alchemy_sage: 1 } };
    expect(poolReading(poolWitness(high), 'pool')).toBe('pool');
    const seen = discover(discover(discover(high, 'plum'), 'pool'), 'stele');
    expect(applyTowerClue(seen, 'frost')).toBeNull();
    expect(applyTowerClue(seen, 'stele')).toBeNull();
    const rooted = discover(seen, 'echo');
    expect(applyTowerClue({ ...rooted, daoTiers: {} }, 'frost')).toBeNull();
    const flower = discover(rooted, 'frost');
    const saved = parseSave(serializeSave(flower, 245), 245);
    expect(saved?.towerInk).toEqual(flower.towerInk);
    expect(saved?.herbs).toMatchObject({ snowbell: 1, frost_pollen: 1 });
    expect(applyTowerClue(saved!, 'echo')).toBeNull();
    expect(applyTowerClue(saved!, 'frost')).toBeNull();
    expect(saved!.discoveredCodex.filter((id) => id === 'codex_herb_frost')).toHaveLength(1);
  });

  it('温旧时不把尚未领悟的旧迹当成见闻，也不只剩最后一幕', () => {
    const first = discover(discover(discover(firstGate(), 'pool'), 'plum'), 'stele');
    const view = poolWitness({ ...first, bestTowerWave: 0, towerPeakWave: 10 });
    expect(poolReading(view, 'pool')).toBe('pool');
    expect(poolReading(view, 'plum')).toBe('plum');
    expect(earlierReading(view, 'plum')).toBeUndefined();
    const last = discover({ ...discover(first, 'echo'), daoTiers: { alchemy_sage: 1 } }, 'frost');
    const old = poolWitness({ ...last, bestTowerWave: 0, daoTiers: {} });
    expect(poolReading(old, 'pool')).toBe('frost');
    expect(earlierReading(old, 'frost')).toBe('echo');
    expect(earlierReading(old, 'echo')).toBe('pool');
    expect(earlierReading(old, 'pool')).toBe('frost');
    expect(earlierReading(old, 'return')).toBeUndefined();
    expect(last.towerInk.discoveries).toEqual(['pool', 'plum', 'stele', 'echo', 'frost']);
  });

  it('镇守途中入画，改派和取样各自立即随档，不互相吞掉余时', () => {
    const { storage } = createCombatTestEnvironment();
    const get = useGameStore.getState;
    try {
      useGameStore.setState({ ...firstGate(), bestTowerWave: 10, towerPeakWave: 10 });
      expect(get().observeClue('stele')).toBe(true);
      expect(get().setSuppression(10)).toBe(true);
      expect(get().observeClue('pool')).toBe(true);
      const raw = storage.get(SAVE_KEY)!;
      const loaded = parseSave(raw)!;
      expect(loaded.towerInk).toMatchObject({
        discoveries: ['stele', 'pool'], suppression: 10, suppressionSeconds: 0, suppressionCarry: { 5: 189 },
      });
      expect(loaded.herbs.green_spirit_grass).toBe(5);
      useGameStore.setState(loaded);
      expect(get().observeClue('stele')).toBe(false);
      expect(storage.get(SAVE_KEY)).toBe(raw);
      expect(get().setSuppression(5)).toBe(true);
      expect(get().towerInk.suppressionSeconds).toBe(189);
      expect(get().observeClue('plum')).toBe(true);
      expect(get().observeClue('echo')).toBe(true);
      expect(parseSave(storage.get(SAVE_KEY)!)?.herbs.snowbell).toBe(1);
      expect(get().towerInk.suppressionSeconds).toBe(189);
    } finally {
      useGameStore.setState(useGameStore.getInitialState(), true);
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      inkSynth.enabled = true;
    }
  });

  it('坏的见闻不能通过读档后再取一次', () => {
    const state = firstGate();
    for (const discoveries of [['unknown'], ['stele', 'stele'], ['frost'], ['root'], ['return'], ['pool', 'plum', 'echo', 'stele']]) {
      const raw = serializeSave({ ...state, towerInk: { ...state.towerInk, discoveries } });
      expect(parseSave(raw)).toBeNull();
    }
  });
});
