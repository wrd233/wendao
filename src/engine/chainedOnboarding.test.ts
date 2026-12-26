import { expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createInitialState } from './saveEngine';
import { createEmptyCaveGrid, createStarterCaveGrid } from './caveGrid';
import { projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { EARLY_CHAIN_STEP_IDS, resolveEarlyChainStep } from './chainedOnboarding';

const fresh = () => createInitialState(100);
function train(s: ReturnType<typeof fresh>, enhance: number, stars = 1) {
  const bag = readLifetime(s);
  const weapon = bag.items.find(o => o.id === bag.slots.weapon)!;
  Object.assign(weapon, { enhance, stars });
  Object.assign(s, projectLifetime(s, bag));
}

it('16 环从吐纳到拓印，每次由事实重算，不依赖聚光或已阅标记', () => {
  const s = fresh();
  const next = () => resolveEarlyChainStep(s, { dismissed: true });
  const check = (order: number) => expect(next()).toMatchObject({ order, total: 16, id: EARLY_CHAIN_STEP_IDS[order - 1] });
  check(1);
  s.mainQuest.meditate = 'complete';
  check(2);
  expect(next()?.tip).toContain('50 灵气');
  s.unlockedMeridians.push('qi_1');
  check(3);
  s.bestTowerWave = 1;
  s.qi = 360;
  check(4);
  expect(next()).toMatchObject({ isPowerSpike: true, tone: 'gold', anchor: 'breakthrough' });
  s.realmIndex = 1;
  s.unlockedSystems = [...REALMS[1].unlocksSystems];
  s.spiritStones = 11;
  check(5);
  expect(next()).toMatchObject({ anchor: 'tower-enter', tip: expect.stringContaining('1 灵石') });
  train(s, 3);
  check(6);
  s.bestTowerWave++;
  s.qi = 139;
  check(7);
  expect(next()).toMatchObject({ anchor: 'dantian', tip: expect.stringContaining('1 灵气') });
  s.qi++;
  expect(next()?.anchor).toBe('meridian-sword_1');
  s.unlockedMeridians.push('sword_1');
  check(8);
  s.bestTowerWave++;
  s.pendingCuratedPick = { optionIds: ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'] };
  expect(next()?.sheet).toBe('shell:curated');
  s.pendingCuratedPick = null;
  s.spiritStones = 500;
  check(9);
  train(s, 5);
  s.qi = 960;
  check(10);
  expect(next()?.anchor).toBe('meridian-qi_2');
  s.unlockedMeridians.push('qi_2', 'spirit_1', 'spirit_2', 'sword_2', 'small_cycle');
  check(11);
  s.bestTowerWave = 5;
  s.realmSubStage = 2;
  s.qi = 21000;
  s.spirit = 120;
  check(12);
  expect(next()?.isPowerSpike).toBe(true);
  s.realmIndex = 2;
  s.unlockedSystems = [...REALMS[2].unlocksSystems];
  s.caveGrid = createEmptyCaveGrid();
  check(13);
  s.caveGrid[0][0].buildingId = 'spirit_spring';
  s.caveGrid[0][1].buildingId = 'herb_plot';
  check(14);
  s.mainQuest.plant_herb = 'complete';
  train(s, 15);
  check(15);
  train(s, 20);
  s.relicEssence = 6;
  expect(next()).toMatchObject({ order: 15, system: 'gear', isPowerSpike: true });
  train(s, 20, 2);
  check(16);
  s.bestTowerWave = 10;
  expect(next()?.anchor).toBe('tower-imprint');
  s.imprintedSweepWave = 10;
  expect(next()).toBeNull();
});

it('提前冲剑骨直接顺延，略过演出不改变结果，自由修行与老手退出', () => {
  const s = fresh();
  Object.assign(s, { realmIndex: 1, unlockedSystems: REALMS[1].unlocksSystems, bestTowerWave: 2 });
  s.unlockedMeridians.push('qi_1', 'sword_1');
  train(s, 3);
  const before = JSON.stringify(s);
  const step = resolveEarlyChainStep(s);
  expect(step?.id).toBe('clear_tower_3_pick');
  expect(resolveEarlyChainStep({ ...s, storyJournal: { seenActs: [], sageChoices: {}, skipStoryBeats: true } })).toEqual(step);
  expect(JSON.stringify(s)).toBe(before);
  for (const patch of [{ tracking: 'off' as const }, { realmIndex: 3 }, { reincarnationCount: 1 }, { ascensionCount: 1 }])
    expect(resolveEarlyChainStep({ ...s, ...patch })).toBeNull();
});

it('赠送的灵田不等于亲手播种，种子或建造缺钱时先入塔', () => {
  const s = fresh();
  Object.assign(s, { realmIndex: 2, bestTowerWave: 5, unlockedSystems: REALMS[2].unlocksSystems,
    caveGrid: createStarterCaveGrid(5, 100), spiritStones: 0 });
  s.unlockedMeridians.push('qi_1', 'sword_1', 'small_cycle');
  train(s, 5);
  s.mainQuest.first_generation = 'complete';
  expect(resolveEarlyChainStep(s)).toMatchObject({
    id: 'cave_plant_first_herb', system: 'combat', tip: expect.stringMatching(/还差 \d+ 灵石/),
  });
  s.caveGrid = createEmptyCaveGrid();
  const route = resolveEarlyChainStep(s)!;
  if (route.system === 'combat') expect(route.tip).toMatch(/还差 \d+ 灵石/);
  else expect(route.anchor).toMatch(/^cave-(building|cell)-/);
});
