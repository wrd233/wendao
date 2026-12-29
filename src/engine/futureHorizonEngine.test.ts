import { expect, it } from 'vitest';
import { readFutureHorizonStations as stations } from './futureHorizonEngine';
import { createGrandInitialState } from './saveEngine';
import { readWorldBossState } from './worldBossMetaEngine';

const base = createGrandInitialState(100);
it.each([0, 1, 2, 3])('新档前瞻上限 %i，无资源入账', n => {
  const original = structuredClone(base);
  expect(stations(base, n).map(s => s.system)).toEqual(['talents', 'cave', 'world_boss'].slice(0, n));
  expect(base).toEqual(original);
});
it('按真实条件隐藏已开站点，只读取现有库存', () => {
  const s = { ...base, bestTowerWave: 100, realmIndex: 3, herbs: { green_spirit_grass: 17 } };
  const rows = stations(s);
  expect(rows.map(r => r.system)).toEqual(['alchemy', 'prestige', 'clones']);
  expect(rows[0]).toMatchObject({ hoardCurrent: 17, hoardRecommended: 20 });
  const worldBoss = { ...readWorldBossState(s, 100), lifeRebirthSeals: 2, crystals: 4 };
  expect(stations({ ...s, worldBoss })[1]).toMatchObject({ hoardCurrent: 4, hoardRecommended: 8 });
  expect(stations({ ...s, worldBoss })[1].hoardTip).toContain('1 天');
});
it('后世预告刷新当世关卡和信物数量', () => {
  const rows = stations({ ...base, bestTowerWave: 300, realmIndex: 5, reincarnationCount: 2 });
  expect(rows.map(r => r.unlockStage)).toEqual([400, 500]);
  expect(rows[1].hoardRecommended).toBe(40);
});
