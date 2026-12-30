import { expect, it } from 'vitest';
import { readHorizonMilestones } from './horizonMilestones';
import { createGrandInitialState } from './saveEngine';
import { resolveEarlyChainStep } from './chainedOnboarding';
import { diagnosePrimaryBottleneck } from './bottleneckDiagnosis';
import { REALMS } from '../data/realms';

it('预告只取前方节点，跨域与深渊延续', () => {
  const at = (bestTowerWave: number, count?: number) => readHorizonMilestones({ bestTowerWave }, count);
  expect(at(0).map((x) => x.label)).toEqual(['1-5', '1-10']);
  expect(at(10).map((x) => x.kind)).toEqual(['weapon', 'demon']);
  expect(at(49, 3).map((x) => x.stagesAway)).toEqual([1, 11, 16]);
  expect(
    at(0, 50)
      .filter((x) => x.stage <= 600 && x.stage % 50 === 0)
      .map((x) => x.stage),
  ).toEqual([50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600]);
  expect(at(599, 3).map((x) => x.label)).toEqual(['12-50', '13-50', '14-50']);
  expect(at(850)[0].title).toBe('混沌魔主');
  expect(at(0, 0)).toEqual([]);
  expect(at(0, -1)).toEqual([]);
  expect(at(Number.MAX_SAFE_INTEGER)).toEqual([]);
});

it('前两域无拓印前置，破境优先，提前通过节点不回指旧层', () => {
  const s = createGrandInitialState(1);
  s.unlockedMeridians.push('qi_1', 'sword_1', 'small_cycle');
  const next = () => resolveEarlyChainStep(s);
  expect(next()?.title).toContain('1-5');
  s.bestTowerWave = 5;
  expect(next()?.title).toContain('1-10');
  expect(diagnosePrimaryBottleneck(s)?.headline).toContain('1-10');
  s.bestTowerWave = 10;
  s.qi = 360;
  expect(next()?.anchor).toBe('breakthrough');
  expect(diagnosePrimaryBottleneck(s)?.kind).toBe('breakthrough_ready');
  Object.assign(s, {
    realmIndex: 2,
    unlockedSystems: REALMS[2].unlocksSystems,
    bestTowerWave: 64,
    minorSubStage: 3,
    mainQuest: { first_generation: 'complete', plant_herb: 'complete' },
  });
  expect(diagnosePrimaryBottleneck(s)?.headline).toContain('2-15');
  s.bestTowerWave = 100;
  s.qi = s.spirit = s.spiritStones = 1e9;
  expect(next()?.title).toContain('筑基圆满');
  s.tracking = 'off';
  expect(next()).toBeNull();
});
