import { afterEach, describe, expect, it } from 'vitest';
import { HIDDEN_PILLS } from '../../../src/data/pills';
import { REALMS } from '../../../src/data/realms';
import { cultivationGoal, daoPaths, meetsPathRequirements } from '../../../src/engine/attentionEngine';
import { recordAlchemyProof } from '../../../src/engine/alchemyEngine';
import { evaluateGameCave } from '../../../src/engine/caveGrid';
import { createInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine';
import { meetsBreakthroughRequirements, startTribulation } from '../../../src/engine/tribulationEngine';
import { cultivationOpponent, useGameStore } from '../../../src/store/useGameStore';
import { CAVE_LOOP } from '../../../src/test/lifeSimulation';
import type { GameState } from '../../../src/types/game';

const now = 1790000000000;
function readyRoots(index: number): GameState {
  const realm = REALMS[index];
  return {
    ...createInitialState(now, () => .5),
    realmIndex: index, realmSubStage: 2, unlockedSystems: [...realm.unlocksSystems],
    qi: realm.breakthroughReq.qi, spirit: realm.breakthroughReq.spiritMin,
    spiritStones: realm.breakthroughReq.spiritStones ?? 0,
    caveLeylines: [], soundEnabled: false,
  };
}
afterEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

describe('诸道通天 · 一印成，不替人渡劫', () => {
  it.each([[3, 30], [4, 40], [5, 55], [6, 70], [7, 80], [8, 90], [9, 100]])(
    '境 %i：本世剑道单印，低一层不放行，缺共同根基也不放行', (index, target) => {
      const state = readyRoots(index);
      state.bestTowerWave = target - 1;
      expect(meetsPathRequirements(state)).toBe(false);
      state.bestTowerWave++;
      const goal = cultivationGoal(state);
      expect(goal.ready).toBe(true);
      expect(goal.paths?.proof).toBe('剑道');
      expect(goal.gates.every(g => g.current >= g.required)).toBe(true);
      expect(state.sect.controlledVeins).toEqual([]);
      expect(state.pocketCores).toEqual([]);
      for (const key of ['qi', 'spirit', 'spiritStones'] as const) {
        expect(meetsPathRequirements({ ...state, [key]: state[key] - 1 })).toBe(false);
      }
    },
  );

  it('不把跨世首斩、幻器或单有灵性当作本世淬锋', () => {
    const s = readyRoots(7);
    s.bestTowerWave = 75;
    s.towerManualFirstClears = [75];
    s.relicSpiritExp.relic_wooden_sword = 100;
    expect(meetsPathRequirements(s)).toBe(false);
    s.lifeManualTowerWave = 75;
    expect(meetsPathRequirements(s)).toBe(true);
    expect(meetsPathRequirements({ ...s, phantomRelicIds: ['relic_wooden_sword'] })).toBe(false);
  });

  it('丹房未开时可以亲养入道；用旧条件通才兼修也能过关', () => {
    const s = readyRoots(3);
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', plantedAt: now, progressSec: 600, keptSec: 119.9 } };
    expect(meetsPathRequirements(s)).toBe(false);
    s.caveGrid[0][0].farm!.keptSec = 120;
    expect(cultivationGoal(s).paths?.proof).toBe('丹道');
    const old = readyRoots(3);
    old.bestTowerWave = 25;
    for (const row of [0, 2, 4]) {
      old.caveGrid[row][0].buildingId = 'spirit_spring';
      old.caveGrid[row][1].buildingId = 'herb_plot';
    }
    expect(meetsBreakthroughRequirements(old)).toBe(true);
    expect(daoPaths(old)?.polymath).toBe(true);
    expect(meetsPathRequirements(old)).toBe(true);
  });

  it('丹道独证大乘：实压、古方、异火与留名；库存、重复试方不添一得', () => {
    const s = readyRoots(9);
    s.pills.qi_gathering_pill_fine = 100;
    s.alchemyBrewCount = 999;
    const [first, second] = HIDDEN_PILLS;
    const results = [
      { pillId: 'qi_gathering_pill_fine', manualGold: true, fireProof: true },
      ...[first, first, second].map(({ id }) => ({ pillId: id, experiment: true as const })),
    ];
    Object.assign(s, recordAlchemyProof(s, results));
    expect(meetsPathRequirements(s)).toBe(false);
    s.alchemy.mastered = { qi_gathering_pill: 'fierce', spirit_focus_pill: 'gentle', [first.id]: 'demonic' };
    expect(meetsPathRequirements(s)).toBe(false);
    s.alchemy.signatures = { qi_gathering_pill: { name: '月下清露', note: 'clear' } };
    const saved = serializeSave(s, now);
    const recovered = parseSave(saved, now)!;
    expect(cultivationGoal(recovered)).toMatchObject({ ready: true, paths: { proof: '丹道' } });
    expect(meetsBreakthroughRequirements(recovered)).toBe(false);
    useGameStore.setState(recovered);
    expect(useGameStore.getState().attemptBreakthrough()).toBe('mirror');
    expect(useGameStore.getState().realmIndex).toBe(9);
    expect(useGameStore.getState().spiritStones).toBe(s.spiritStones);
  });

  it('五行大周天独证大乘，不需宗战、法则、登塔或拆阵', () => {
    const s = readyRoots(9);
    for (const [row, col, id] of CAVE_LOOP) s.caveGrid[row][col] = { row, col, buildingId: id, level: 3 };
    // 十格基础环只有 344.6784 气/秒，可入合体，还不足以独证大乘。
    expect(meetsPathRequirements(s)).toBe(false);
    for (let col = 0; col < 5; col++) {
      s.caveGrid[3][col] = { row: 3, col, buildingId: 'spirit_spring', level: 3 };
      s.caveGrid[4][col] = { row: 4, col, buildingId: 'herb_plot', level: 3 };
    }
    const cave = evaluateGameCave(s);
    expect(cave.hasFiveElementCycle).toBe(true);
    expect(cave.totalQiPerSec).toBeGreaterThanOrEqual(500);
    expect(cultivationGoal(s)).toMatchObject({ ready: true, paths: { proof: '阵宗' } });
    s.caveGrid[0][0].buildingId = null;
    expect(meetsPathRequirements(s)).toBe(false);
  });

  it('占脉还查本人战绩，在场与否分清，宗门达标可独行', () => {
    const s = readyRoots(6);
    s.sect.faith = 480;
    s.sect.controlledVeins = ['jade_spring'];
    expect(meetsPathRequirements(s)).toBe(false);
    s.sectRts.firstClearedVeins = ['jade_spring'];
    expect(daoPaths(s)?.proof).toBe('阵宗');
    s.sect.controlledVeins = [];
    expect(meetsPathRequirements(s)).toBe(false);
  });

  it('温和升华实有核可入合体，高阶另需实嵌，不认空标记', () => {
    const s = readyRoots(8);
    const core = { id: 1, generation: 2, qiPerSec: 90, spiritPerSec: 7, relicExpPerSec: .4 };
    s.caveCare = { autoGather: false, gentleSealUsed: true, decor: [] };
    expect(meetsPathRequirements(s)).toBe(false);
    s.pocketCores = [core];
    expect(meetsPathRequirements(s)).toBe(true);
    const later = { ...readyRoots(9), pocketCores: [core], caveCare: s.caveCare };
    expect(meetsPathRequirements(later)).toBe(false);
    later.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'pocket_core', pocketCoreId: core.id };
    expect(meetsPathRequirements(later)).toBe(true);
  });

  it('丹道单印实际完成化神圆满，旧多线门槛未齐也只扣一次', () => {
    const s = readyRoots(6);
    s.daoEvidence = { manualBrews: 1, experimentalRecipes: HIDDEN_PILLS.slice(0, 2).map(p => p.id) };
    expect(meetsBreakthroughRequirements(s)).toBe(false);
    expect(cultivationGoal(s).paths?.proof).toBe('丹道');
    useGameStore.setState(s);
    useGameStore.getState().attemptBreakthrough();
    expect(useGameStore.getState()).toMatchObject({ realmIndex: 7, spiritStones: 0 });
    useGameStore.getState().attemptBreakthrough();
    expect(useGameStore.getState()).toMatchObject({ realmIndex: 7, spiritStones: 0 });
  });

  it('小阶不问三印，心魔与渡劫状态仍有拦截，仙劫不误报', () => {
    const s = readyRoots(7);
    expect(cultivationGoal({ ...s, realmSubStage: 1 })).toMatchObject({ ready: true, minor: true, paths: null });
    expect(cultivationOpponent(s, 'mirror')).toBeNull();
    s.bestTowerWave = 80;
    expect(cultivationOpponent(s, 'mirror')).not.toBeNull();
    expect(meetsPathRequirements({ ...s, tribulation: startTribulation(s) })).toBe(false);
    const end = { ...readyRoots(10), bestTowerWave: 100, daoEvidence: { fireBrews: 3 } };
    expect(cultivationGoal(end)).toMatchObject({ requiresAscension: true, ready: false, paths: null });
  });
});
