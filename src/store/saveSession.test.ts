import { afterEach, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, serializeSave } from '../engine/saveEngine';
import { createSaveSession } from './saveSession';
import { createCombatTestEnvironment } from '../test/combatHarness';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('相同时间戳下旧页也不能覆盖领取、导入或重置', () => {
  createCombatTestEnvironment();
  const a = createSaveSession(), b = createSaveSession();
  const state = a.load().state;
  b.load();
  const claimed = serializeSave({ ...state, mainQuest: { meditate: 'claimed' } });
  expect(a.write(claimed)).toBe('ready');
  expect(b.write(serializeSave(state))).toBe('stale');
  expect(b.write(serializeSave(state), true)).toBe('stale');
  expect(localStorage.getItem(SAVE_KEY)).toBe(claimed);
  expect(a.write(serializeSave(state), true)).toBe('ready');
  expect(a.previous()).toBe(claimed);
});

it('坏档保留原码，显式恢复才替换，写入异常不更新基准', () => {
  createCombatTestEnvironment();
  localStorage.setItem(SAVE_KEY, ' broken ');
  const session = createSaveSession();
  expect(session.load().saveStatus).toBe('invalid');
  const next = serializeSave(createInitialState());
  expect(session.write(next)).toBe('invalid');
  expect(localStorage.getItem(SAVE_KEY)).toBe(' broken ');
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
  expect(session.write(next, true)).toBe('unavailable');
  expect(session.original()).toBe(' broken ');
  expect(session.write(next, true)).toBe('ready');
  expect(localStorage.getItem(SAVE_KEY + ':damaged')).toBe(' broken ');
});

it('导入或重置前的进度跨自动保存与重载仍可恢复', () => {
  createCombatTestEnvironment();
  const session = createSaveSession();
  const state = session.load().state;
  const original = serializeSave({ ...state, bestTowerWave: 23, towerPeakWave: 23 });
  expect(session.write(original)).toBe('ready');
  expect(session.write(serializeSave(state), true)).toBe('ready');
  expect(session.write(serializeSave({ ...state, qi: 42 }))).toBe('ready');
  const next = createSaveSession();
  expect(next.load().state.qi).toBe(42);
  expect(next.beforeReplace()).toBe(original);
});
