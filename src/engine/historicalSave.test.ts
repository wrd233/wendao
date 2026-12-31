import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import v19 from '../../scripts/v8-01/fixtures/v19.json';
import { recoverCloudRestore, restoreSlots, txKey } from '../cloud/recovery';
import { createSaveSession } from '../store/saveSession';
import { readGameBackup } from './historicalSave';
import { createInitialState, encodeSave, parseSave, SAVE_KEY, serializeSave } from './saveEngine';

// Synthesized using the unmodified historical serializer, not V21 with its tag changed.
const old = JSON.stringify(v19);
const now = v19.lastSavedAt;
const storage = new Map<string, string>();
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  storage.clear();
  storage.set(SAVE_KEY, old);
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('V22 备份入口', () => {
  it.each([19, 20, 21, 23])('V%i 原文与备份码拒绝，自动保存不可覆盖原件', schemaVersion => {
    const raw = schemaVersion === 19 ? old : JSON.stringify({ ...createInitialState(now), schemaVersion });
    for (const code of [raw, encodeSave(raw)]) {
      storage.set(SAVE_KEY, code);
      expect(readGameBackup(code, now)).toBeNull();
      const session = createSaveSession();
      expect(session.load().saveStatus).toBe('invalid');
      expect(session.write(serializeSave(createInitialState()))).toBe('invalid');
      expect(storage.get(SAVE_KEY)).toBe(code);
    }
  });
  it('V22 原文和备份码往返，读取不写存储', () => {
    const state = createInitialState(now);
    const raw = serializeSave(state, now);
    for (const code of [raw, encodeSave(raw)]) expect(readGameBackup(code, now)).toEqual({ state });
    expect(storage.get(SAVE_KEY)).toBe(old);
  });

  it('显式换卷失败后可重试，不会将旧卷自动升级或吞掉备份', () => {
    const session = createSaveSession();
    expect(session.load().saveStatus).toBe('invalid');
    const current = serializeSave(createInitialState(now), now);
    const write = localStorage.setItem;
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === SAVE_KEY) throw new Error('quota');
      write(key, value);
    });
    expect(session.write(current, true)).toBe('unavailable');
    expect(storage.get(SAVE_KEY)).toBe(old);
    vi.mocked(localStorage.setItem).mockRestore();
    expect(session.write(current, true)).toBe('ready');
    expect(storage.get(SAVE_KEY + ':damaged')).toBe(old);
    expect(session.beforeReplace()).toBeNull();
    expect(createSaveSession().load().saveStatus).toBe('ready');
    expect(storage.get(SAVE_KEY)).toBe(current);
  });

  it('V22 回滚途中再中断，重试恢复全部附页且主卷字节不变', () => {
    const raw = serializeSave(createInitialState(now), now);
    const undo = restoreSlots.map((key, i) => i % 2 === 0 ? '旧' + key : null);
    storage.set(SAVE_KEY, raw);
    storage.set(txKey, JSON.stringify([raw, ...undo]));
    for (const key of restoreSlots) storage.set(key, '新');
    const write = localStorage.setItem;
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === restoreSlots[2]) throw new Error('quota');
      write(key, value);
    });
    expect(() => recoverCloudRestore()).toThrow('quota');
    expect(storage.has(txKey)).toBe(true);
    expect(storage.get(SAVE_KEY)).toBe(raw);
    vi.mocked(localStorage.setItem).mockRestore();
    recoverCloudRestore();
    recoverCloudRestore();
    expect(storage.has(txKey)).toBe(false);
    expect(restoreSlots.map(key => storage.get(key) ?? null)).toEqual(undo);
    expect(storage.get(SAVE_KEY)).toBe(raw);
  });

  it('无来由的托付、虚构的熟路和重复占用的镇妖余时不能读入', () => {
    const state = { ...createInitialState(now), bestTowerWave: 10 };
    for (const patch of [
      { trusted: 11 }, { requested: 11 }, { seen: [5, 5] }, { conquered: [5] }, { proofs: { 5: '1' } },
      { suppression: 15 }, { suppressionSeconds: 23 }, { suppression: 10, suppressionSeconds: 300 },
      { suppression: 5, suppressionCarry: { 5: 2 } }, { suppressionCarry: { '05': 2 } },
      { momentum: 1801 }, { discoveries: ['echo'] },
    ]) {
      expect(parseSave(JSON.stringify({ ...state, towerInk: { ...state.towerInk, ...patch } }))).toBeNull();
    }
  });
});
