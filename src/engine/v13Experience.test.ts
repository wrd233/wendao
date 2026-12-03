import { expect, it } from 'vitest';
import { caveBestPlacements, planCaveTemplate } from './caveAdvisor';
import { buildCaveCell } from './caveBlueprint';
import { createEmptyCaveGrid } from './caveGrid';
import { daoTierDetail } from './daoLadderEngine';
import { createInitialState } from './saveEngine';

it('丹道一重显示手压实绩，并从二重起才显示残方感应', () => {
  const state = createInitialState(1);
  const proven = { ...state, daoEvidence: { ...state.daoEvidence, manualBrews: 1 } };
  expect([daoTierDetail(state, 'alchemy_sage', 1), daoTierDetail(proven, 'alchemy_sage', 1),
    daoTierDetail(proven, 'alchemy_sage', 2)]).toMatchObject([
    { usesClues: false, checklist: [{ current: 0, required: 1, met: false }] },
    { usesClues: false, checklist: [{ current: 1, required: 1, met: true }] },
    { usesClues: true },
  ]);
});

it('落位优先指出可以新成水木阵的空地，并提供实际灵气增量', () => {
  const grid = createEmptyCaveGrid();
  grid[1][2] = buildCaveCell(1, 2, 'herb_plot', 1);
  grid[2][1] = buildCaveCell(2, 1, 'herb_plot', 1);
  const [best] = caveBestPlacements(grid, 'spirit_spring', { boosted: false, reversed: false, cycleBonus: 0 });
  expect(best).toMatchObject({ formations: ['water_wood'], qiDelta: expect.any(Number) });
  expect(best.qiDelta).toBeGreaterThan(12);
});

it('阵法模板保留已栽培的灵田，并按阵位计算补建成阵与收益', () => {
  const state = createInitialState(1);
  const plot = { ...buildCaveCell(0, 4, 'herb_plot', 1), level: 3 };
  state.caveGrid[0][4] = plot;
  const plan = planCaveTemplate(state, 'herbs');
  const moved = plan.grid.flat().find(({ buildingId }) => buildingId === 'herb_plot');
  const qi = planCaveTemplate(state, 'qi');
  expect({ moved, cost: plan.cost, gain: plan.builtGain, qi: qi.builtGain.formations }).toMatchObject({
    moved: { level: 3, farm: plot.farm }, cost: 175,
    gain: { formations: expect.arrayContaining(['water_wood', 'samadhi_fire']), furnace: .35 },
    qi: expect.arrayContaining(['five_element_cycle']),
  });
});
