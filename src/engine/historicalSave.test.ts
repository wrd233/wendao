import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import v19 from '../../scripts/v8-01/fixtures/v19.json';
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
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('旧卷续行', () => {
  it('原始与导出的旧卷都保留实数，不猜测亲临旧事，旧的公共解析边界不变', () => {
    expect(Object.keys(v19)).toHaveLength(172);
    expect(parseSave(old)).toBeNull();
    for (const text of [old, encodeSave(old)]) {
      const incoming = readGameBackup(text);
      expect(incoming?.historical).toBe(true);
      expect(incoming?.state).toMatchObject({
        schemaVersion: 21, lastSavedAt: now, qi: 357, spirit: 74, spiritStones: 4321,
        bestTowerWave: 10, towerPeakWave: 35, towerRewardWave: 10, pills: { qi_gathering_pill: 2 },
        towerInk: { started: true, seen: [], trusted: null, conquered: [], discoveries: [], suppression: null },
      });
    }
    expect(storage.size).toBe(1);
    expect(storage.get(SAVE_KEY)).toBe(old);
  });

  it('用冻结的旧序列化器逐字段复核：169 项必需、3 项可缺，V21 增量不得伪装成旧权益', () => {
    const earlier=new Set(['starIdleProgressSec','starIdlePointsEarned','towerAuto']);
    for(const key of Object.keys(v19)){
      const missing:Record<string,unknown>={...v19};
      delete missing[key];
      const outcome=readGameBackup(JSON.stringify(missing),now);
      expect(!!outcome,key).toBe(earlier.has(key));
    }
    for(const key of Object.keys(createInitialState(now)).filter(k=>!Object.hasOwn(v19,k)))
      expect(readGameBackup(JSON.stringify({...v19,[key]:null}),now),key).toBeNull();
    expect(storage.get(SAVE_KEY)).toBe(old);
  });

  it('首次写入前按字节留存旧卷，后续日常保存不覆盖它', () => {
    const session = createSaveSession();
    const { state, saveStatus } = session.load();
    expect(saveStatus).toBe('ready');
    expect(session.originalJourney()).toBe(old);
    expect(storage.size).toBe(1);
    expect(session.write(serializeSave(state))).toBe('ready');
    expect(session.write(serializeSave({ ...state, spiritStones: 4300 }))).toBe('ready');
    const next = createSaveSession();
    expect(next.load().state.spiritStones).toBe(4300);
    expect(next.originalJourney()).toBe(old);
    expect(next.previous()).not.toBe(old);
  });

  it('另一页先更新、旧卷留存失败或空间不足，不覆盖主卷', () => {
    const session = createSaveSession();
    const { state } = session.load();
    const fresh = serializeSave(state);
    storage.set(SAVE_KEY, old + ' ');
    expect(session.write(fresh)).toBe('stale');
    expect(storage.size).toBe(1);
    storage.set(SAVE_KEY, old);
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {});
    expect(session.write(fresh)).toBe('unavailable');
    expect(storage.get(SAVE_KEY)).toBe(old);
    vi.mocked(localStorage.setItem).mockImplementationOnce(() => { throw new Error('quota'); });
    expect(session.write(fresh)).toBe('unavailable');
    expect(storage.get(SAVE_KEY)).toBe(old);
  });

  it('残卷、伪装的新版、坏物品、越层领取及非整层一律只读拒绝', () => {
    for (const item of [
      { ...v19, pills: { fake: 2 } }, { ...v19, qi: -3 }, { ...v19, sect: {} },
      { ...v19, towerRewardWave: 100 }, { ...v19, bestTowerWave: 2.5 },
      { ...v19, mainQuest: undefined }, { ...createInitialState(now), schemaVersion: 19 },
    ]) {
      const raw = JSON.stringify(item);
      storage.set(SAVE_KEY, raw);
      const session = createSaveSession();
      expect(session.load().saveStatus).toBe('invalid');
      expect(session.write(serializeSave(createInitialState()))).toBe('invalid');
      expect(storage.get(SAVE_KEY)).toBe(raw);
    }
  });

  it.each([20, 21])('旧式 V%i 续用既有层数和战备，不推断亲破记录', (schemaVersion) => {
    const state = { ...createInitialState(now), towerInk: undefined, schemaVersion,
      bestTowerWave: 15, towerPeakWave: 30, towerRewardWave: 20, battlePillSlots: [null, 'battle_life'] };
    const loaded = readGameBackup(JSON.stringify(state));
    expect(loaded?.historical).toBe(false);
    expect(loaded?.state).toMatchObject({ schemaVersion: 21, bestTowerWave: 15, towerPeakWave: 30,
      towerRewardWave: 20, battlePillSlots: [null, 'battle_life'],
      towerInk: { started: true, seen: [], conquered: [], trusted: null, momentum: 0 } });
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
