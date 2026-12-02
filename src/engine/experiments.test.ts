import { describe, expect, it } from 'vitest';
import { HIDDEN_PILLS } from '../data/pills';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { advanceAlchemyBatch, creditAlchemyResult, isKnownRecipe, startExperiment, suppressedAlchemyResult } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

describe('自由投药与藏剑道法', () => {
  it('五张古丹方接受无序配伍，出炉后收录、去重并产生对应副产物', () => {
    expect(HIDDEN_PILLS).toHaveLength(5);
    for (const recipe of HIDDEN_PILLS) {
      const state = createInitialState();
      const [first, second] = Object.keys(recipe.ingredients);
      state.herbs = { [first]: 1, [second]: 1 };
      const cave = evaluateCaveGrid(state.caveGrid);
      const trial = startExperiment(second, first, 'gentle', state.herbs, 0, cave)!;
      expect(trial.herbs).toEqual({ [first]: 0, [second]: 0 });
      expect(isKnownRecipe(recipe, state.learnedRecipes)).toBe(false);
      const result = suppressedAlchemyResult(trial.batch);
      expect(result).toEqual({ pillId: recipe.id, count: 2 });
      const credited = creditAlchemyResult({ ...state, herbs: trial.herbs }, result);
      expect(credited.discoveredCodex).toContain(recipe.hidden!.codexId);
      expect(isKnownRecipe(recipe, credited.learnedRecipes)).toBe(true);
      expect(creditAlchemyResult(credited, result).learnedRecipes).toEqual([recipe.id]);
      if (recipe.hidden?.byproductHerbId) expect(credited.herbs[recipe.hidden.byproductHerbId]).toBe(1);
    }
  });

  it('错误配伍、库存不足与炸炉不能解锁丹方，失败材料照扣一次', () => {
    const state = createInitialState();
    const cave = evaluateCaveGrid(state.caveGrid);
    const available = { green_spirit_grass: 1, scorpion_grass: 1, corrosive_vine: 1 };
    expect(startExperiment('green_spirit_grass', 'green_spirit_grass', 'gentle', available, 0, cave)).toBeNull();
    expect(startExperiment('constructor', 'green_spirit_grass', 'gentle', available, 0, cave)).toBeNull();
    const wrong = startExperiment('green_spirit_grass', 'scorpion_grass', 'gentle', available, 0, cave)!;
    expect(wrong.herbs.green_spirit_grass).toBe(0);
    expect(advanceAlchemyBatch(wrong.batch, 10, () => .99).result).toEqual({ pillId: 'waste_pill', count: 1 });
    const hidden = startExperiment('scorpion_grass', 'corrosive_vine', 'demonic', available, 0, cave)!;
    const failed = advanceAlchemyBatch(hidden.batch, 10, () => 0).result!;
    expect(creditAlchemyResult(state, failed).learnedRecipes).toHaveLength(0);
  });

  it('已付试药跨存档与离线结算，重进无需重扣材料', () => {
    const state = { ...createInitialState(), realmIndex: 4, unlockedSystems: REALMS[4].unlocksSystems };
    const trial = startExperiment('green_spirit_grass', 'snowbell', 'gentle', { green_spirit_grass: 1, snowbell: 1 }, 0, evaluateCaveGrid(state.caveGrid))!;
    state.alchemy.batch = trial.batch;
    state.herbs = trial.herbs;
    const resumed = parseSave(serializeSave(state))!;
    expect(resumed.alchemy.batch?.experiment).toBe(true);
    const { nextState, summary } = calculateOfflineProgress(resumed, 600, () => .99);
    expect(nextState.herbs).toMatchObject({ green_spirit_grass: 0, snowbell: 0, frost_pollen: 1 });
    expect(nextState.learnedRecipes).toEqual(['hidden_frost_breath']);
    expect(summary.newCodexUnlocked).toContain('codex_recipe_frost_breath');
  });

  it('筑基可参悟基础剑诀，高阶功法仍需金丹', () => {
    const store = useGameStore;
    const prior = store.getState();
    try {
      store.setState({ ...createInitialState(), realmIndex: 2, bestTowerWave: 8, spiritStones: 1200, unlockedSystems: REALMS[2].unlocksSystems });
      store.getState().unlockTechnique('tech_poison_sutra');
      store.getState().unlockTechnique('tech_wind_edge');
      expect(store.getState().equippedTechniques).toContain('tech_wind_edge');
      expect(store.getState().unlockedTechniques).not.toContain('tech_poison_sutra');
      expect(store.getState().spiritStones).toBe(1105);
    } finally {
      store.setState(prior, true);
    }
  });
});
