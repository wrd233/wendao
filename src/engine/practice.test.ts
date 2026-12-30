import { expect, it } from 'vitest';
import { DAO_IDS } from '../data/daoLadder';
import { relativeChange } from './gearComparison';
import { practiceStatus, towerOutlook } from './practice';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

it('试换从实际值求增幅，零基数和微小损失仍能辨认', () => {
  expect(relativeChange(97636.89,111522.76)).toBe('↑14.2%');
  expect(relativeChange(1.59,1.57)).toBe('↓1.3%');
  expect(relativeChange(0,2)).toBe('↑2.0');
  expect(relativeChange(1,.99999)).toBe('↓<0.1%');
  expect(relativeChange(1,1)).toBe('');
});

it('旧档沿用主线，自由修行与所选大道可独立恢复', () => {
  const state = createInitialState();
  const old = JSON.parse(serializeSave(state));
  delete old.tracking;
  expect(parseSave(JSON.stringify(old))?.tracking).toBe('main');
  state.trackedDaoId = 'gear_soul';
  for (const tracking of ['off', 'dao'] as const) {
    expect(parseSave(serializeSave({...state,tracking}))).toMatchObject({tracking,trackedDaoId:'gear_soul'});
  }
});

it('续推与扫荡独立，查看七道不会消耗资源或更改自动开关', () => {
  const state = createInitialState();
  state.bestTowerWave = 18;
  expect(towerOutlook(state)).toContain('首次拓印');
  state.imprintedSweepWave = 15;
  state.towerAuto.enabled = false;
  expect(towerOutlook(state)).toBe('离塔挂机已关 · 闭关扫荡第 15 层');
  state.alchemy.autoCraft = true;
  state.herbs = {};
  expect(practiceStatus(state,'alchemy_sage')).toContain('缺药');
  state.alchemy.fireMode = 'fierce';
  expect(practiceStatus(state,'alchemy_sage')).toContain('暂停');
  const snapshot = structuredClone(state);
  for (const id of DAO_IDS) expect(practiceStatus(state,id)).toBeTruthy();
  expect(state).toEqual(snapshot);
});
