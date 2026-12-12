import { describe, expect, it } from 'vitest';
import { evaluatePillConsume } from './alchemyEngine';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { evaluateGameCave } from './caveGrid';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { completePracticeTrial, inheritanceSlots, pillMultiplier, relicSlots, techniqueSlots } from './trialEngine';
import type { GameState } from '../types/game';

function withStore(test: () => void) {
  const prior = useGameStore.getState();
  try {
    useGameStore.setState(createInitialState());
    test();
  } finally {
    useGameStore.setState(prior, true);
  }
}

describe('天道试炼', () => {
  it('绝丹限制服用成丹和废丹，结丹后依然禁服，永久奖励跨世生效', () => withStore(() => {
    const state = { ...createInitialState(), realmIndex: 4, pills: { qi_gathering_pill: 2, waste_pill: 8 },
      trials: { activeId: 'no_pills', completed: [] } };
    const completion = completePracticeTrial(state)!;
    expect(completion.nextState.discoveredCodex).toContain('codex_trial_no_pills');
    const completed = { ...state, ...completion.nextState };
    expect(completePracticeTrial(completed)).toBeNull();
    expect(techniqueSlots(completed)).toBe(4);
    expect(pillMultiplier(completed)).toBe(1.35);
    useGameStore.setState(completed);
    useGameStore.getState().consumePill('waste_pill', 5);
    useGameStore.getState().consumePill('qi_gathering_pill');
    expect(useGameStore.getState().pills).toEqual(state.pills);
    const released = { ...completed, trials: { ...completed.trials, activeId: null } };
    useGameStore.setState(released);
    const expected = evaluatePillConsume(released, 'qi_gathering_pill', 1)!;
    useGameStore.getState().consumePill('qi_gathering_pill');
    expect(expected.baseQiTotal).toBe(1800 * 1.35);
    expect(useGameStore.getState().qi).toBe(state.qi + expected.totalQi);
  }));

  it('逆行替换生克和循环顺序，奖励在已完成的轮回与后世叠加', () => {
    const flipped = { ...createInitialState(), trials: { activeId: 'reversed_elements', completed: [] } };
    const grid = flipped.caveGrid;
    grid[0][0].buildingId = 'spirit_spring';
    grid[0][1].buildingId = 'pill_furnace_node';
    grid[1][0].buildingId = 'herb_plot';
    const cave = evaluateGameCave(flipped);
    expect(cave.cells[0][1].generatesBonusCount).toBe(1);
    expect(cave.cells[1][0].counteredCount).toBe(1);
    const normal = evaluateGameCave({ ...flipped, trials: { ...flipped.trials, activeId: null } });
    expect(normal.cells[0][1].counteredCount).toBe(1);
    expect(normal.cells[1][0].generatesBonusCount).toBe(1);
    const positions = [[0,0],[0,1],[0,2],[0,3],[1,3],[2,3],[2,2],[2,1],[2,0],[1,0]];
    const reversed = ['spirit_spring', 'pill_furnace_node', 'sword_pool', 'herb_plot', 'meditation_mat'];
    positions.forEach(([row, col], index) => { grid[row][col].buildingId = reversed[index % reversed.length]; });
    expect(evaluateGameCave(flipped).cycle).toHaveLength(10);
    expect(evaluateGameCave({ ...flipped, trials: { activeId: 'reversed_elements', completed: ['reversed_elements'] } }).cycleMultiplier).toBeCloseTo(2.6);
    expect(completePracticeTrial({ ...flipped, realmIndex: 4 })).toBeNull();
    const resumed = calculateOfflineProgress({ ...flipped, realmIndex: 5 }, 600);
    expect(resumed.nextState.trials?.completed).toEqual(['reversed_elements']);
    expect(resumed.summary.newCodexUnlocked).toContain('codex_trial_reversed');
  });

  it('孤剑阻止第二件穿戴，击破二十层记碑，下一世继承两件器灵且只穿一件', () => withStore(() => {
    const starter = 'relic_wooden_sword';
    const extra = 'relic_silk_sword';
    const state: Partial<GameState> = {
      realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, bestTowerWave: 19,
      ownedRelics: [starter, extra], equippedRelics: [starter], relicSpiritExp: { [starter]: 80, [extra]: 340 },
      trials: { activeId: 'lone_sword', completed: [] },
    };
    useGameStore.setState(state);
    useGameStore.getState().toggleEquipRelic(extra);
    expect(useGameStore.getState().equippedRelics).toEqual([starter]);
    useGameStore.getState().recordCombatProgress(20, { spiritStones: 0, herbs: {}, newCodexIds: [] });
    expect(inheritanceSlots(useGameStore.getState())).toBe(2);
    useGameStore.getState().toggleInheritedRelic(starter);
    useGameStore.getState().toggleInheritedRelic(extra);
    useGameStore.getState().performReincarnation('lone_sword');
    const next = useGameStore.getState();
    expect(next.ownedRelics).toEqual([starter, extra]);
    expect(next.relicSpiritExp).toEqual(state.relicSpiritExp);
    expect(next.bestTowerWave).toBe(0);
    expect(relicSlots(next)).toBe(1);
    expect(next.equippedRelics).toEqual([starter]);
    expect(next.discoveredCodex).toContain('codex_trial_lone_sword');
  }));

  it('活动挑战、永久奖励与两件传承可在存档往返', () => {
    const state = { ...createInitialState(), realmIndex: 5,
      trials: { activeId: 'lone_sword', completed: ['lone_sword', 'no_pills'] },
      ownedRelics: ['relic_wooden_sword', 'relic_silk_sword'],
      inheritedRelicIds: ['relic_wooden_sword', 'relic_silk_sword'],
      unlockedTechniques: ['tech_qingyun_sword', 'tech_cloud_step', 'tech_wind_edge', 'tech_poison_sutra'],
      equippedTechniques: ['tech_qingyun_sword', 'tech_cloud_step', 'tech_wind_edge', 'tech_poison_sutra'],
    };
    const restored = parseSave(serializeSave(state))!;
    expect(restored.trials).toEqual(state.trials);
    expect(restored.inheritedRelicIds).toEqual(state.inheritedRelicIds);
    expect(restored.equippedRelics).toEqual(['relic_wooden_sword']);
    expect(restored.equippedTechniques).toEqual(state.equippedTechniques);
  });
});
