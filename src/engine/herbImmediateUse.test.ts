import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../data/realms';
import { useWorldStore } from '../store/worldStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { applyHerbImmediateUsePatch, previewHerbImmediateUse } from './herbImmediateUse';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, serializeSave } from './saveEngine';

const grass = 'green_spirit_grass';
const base = () => ({ ...createInitialState(1000), realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems,
  herbs: { green_spirit_grass: 4, corrosive_vine: 2 } });
const initial = useWorldStore.getState();
afterEach(() => { useWorldStore.setState(initial); vi.unstubAllGlobals(); });
describe('V8-40A 筑基灵草', () => {
  it('旧档保留库存，未开洞府、未知品种和超额都不扣草', () => {
    const s = { ...createInitialState(1000), herbs: base().herbs };
    const old = decodeSave(encodeSave(serializeSave(s)))!;
    expect(old.herbs).toEqual(s.herbs);
    expect(previewHerbImmediateUse(old, grass, 'stones').reason).toBe('cave-locked');
    expect(previewHerbImmediateUse(base(), 'constructor', 'qi').reason).toBe('unknown-herb');
    expect(previewHerbImmediateUse(base(), grass, 'qi', 5).reason).toBe('insufficient-herbs');
    for (const n of [0, -1, .5, NaN, Infinity]) {
      expect(previewHerbImmediateUse(base(), grass, 'qi', n).reason).toBe('invalid-count');
      expect(applyHerbImmediateUsePatch(base(), grass, 'qi', n)).toBeNull();
    }
  });
  it('预览与实际一致，逐株定价，珍品汲灵更多', () => {
    const s = base();
    const copy = structuredClone(s);
    const one = previewHerbImmediateUse(s, grass, 'qi');
    expect(one.qiGain).toBe(Math.round(computeDerivedStats(s).qiPerSec * 150));
    expect(previewHerbImmediateUse(s, 'corrosive_vine', 'qi').qiGain).toBeGreaterThan(one.qiGain);
    expect(applyHerbImmediateUsePatch(s, grass, 'qi', 4)).toEqual({ qi: s.qi + one.qiGain * 4, herbs: { corrosive_vine: 2 } });
    expect(applyHerbImmediateUsePatch(s, grass, 'stones', 2)).toEqual({ spiritStones: s.spiritStones + 12,
      herbs: { green_spirit_grass: 2, corrosive_vine: 2 } });
    expect(s).toEqual(copy);
  });
  it('兑换一次即持久化，重读后不能重复卖出', () => {
    const { storage } = createCombatTestEnvironment();
    useWorldStore.setState({ ...base(), saveStatus: 'ready' });
    const get = useWorldStore.getState;
    expect(get().convertHerb(grass, 'stones', 4)).toBe(true);
    const raw = storage.get(SAVE_KEY)!;
    const saved = parseSave(raw)!;
    expect(saved).toMatchObject({ schemaVersion: 21, spiritStones: 99 });
    expect(saved.herbs).toEqual({ corrosive_vine: 2 });
    useWorldStore.setState(saved);
    expect(get().convertHerb(grass, 'stones')).toBe(false);
    expect(storage.get(SAVE_KEY)).toBe(raw);
  });
});
