import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { ALL_MERIDIANS } from '../data/meridians';
import { advanceFurnace, takeOverWarmBatch } from './alchemyEngine';
import { evaluateGameCave } from './caveGrid';
import { canUnlockMeridian } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { applyTalentPreset, respecTalents, saveTalentPreset, unlockTalent } from './talentEngine';

const mid = () => ({
  ...createInitialState(1000),
  realmIndex: 5,
  unlockedSystems: [...REALMS[5].unlocksSystems],
  herbs: { green_spirit_grass: 50 },
  talentPoints: 5,
  talentPointsEarned: 5,
});

describe('万物有灵 · 场景切换前后', () => {
  it('温炉按秒推进与闭关十分钟一致，读档后转手炼不重复扣药', () => {
    const initial = mid();
    const cave = evaluateGameCave(initial);
    const stats = computeDerivedStats(initial, cave);
    const random = () => 0.99;
    const offline = calculateOfflineProgress(initial, 600, random).nextState;
    const conditions = {
      enabled: true,
      autoGuard: false,
      seconds: 1,
      spiritRate: 0,
      spiritReference: 30,
      quality: stats.alchemyQualityBonus,
      cave,
      speed: stats.furnaceSpeed,
    };
    let live = advanceFurnace(initial, conditions, random).state;
    for (let i = 1; i < 600; i++) live = advanceFurnace(live, conditions, random).state;
    expect(live.herbs).toEqual(offline.herbs);
    expect(live.pills).toEqual(offline.pills);
    expect(live.alchemy).toEqual(offline.alchemy);
    const restored = parseSave(serializeSave({ ...initial, ...live }))!;
    const batch = takeOverWarmBatch(restored.alchemy.batch!, conditions.quality, cave, conditions.speed);
    expect(batch?.elapsedSec).toBe(0);
    expect(batch?.recipeId).toBe('qi_gathering_pill');
    const hand = advanceFurnace(
      { ...restored, alchemy: { ...restored.alchemy, batch, autoCraft: false } },
      conditions,
      random,
    );
    expect(hand.state.herbs.green_spirit_grass).toBe(38);
  });

  it('自动冲穴止于小周天，命门仍需亲开', () => {
    const state = mid();
    state.daoUpgrades.dao_auto_meridian = 1;
    const after = { ...state, ...calculateOfflineProgress({ ...state, qi: 30000 }, 60).nextState };
    expect(after.unlockedMeridians).toContain('small_cycle');
    const gate = ALL_MERIDIANS.find((n) => n.id === 'mingmen')!;
    expect(canUnlockMeridian({ ...state, qi: 30000 }, gate)).toBe(false);
    expect(canUnlockMeridian(after, gate)).toBe(true);
    expect(computeDerivedStats(after).qiPerSec).toBeGreaterThan(computeDerivedStats(state).qiPerSec);
  });

  it('洗点和方案预览不改变当前星图，确认还原后飞剑数与点数一致', () => {
    const state = mid();
    expect(unlockTalent(state, 'sword_pair')).toBeNull();
    for (const id of ['path_breath', 'sword_pair']) Object.assign(state, unlockTalent(state, id));
    Object.assign(state, saveTalentPreset(state, 0, '试剑'));
    const reset = { ...state, ...respecTalents(state) };
    const patch = applyTalentPreset(reset, 0)!;
    expect(reset.talentPoints).toBe(5);
    expect(state.talentPoints).toBe(3);
    expect(patch.talentPoints).toBe(3);
    expect(computeDerivedStats({ ...reset, ...patch }).swordCount).toBe(computeDerivedStats(reset).swordCount + 1);
  });
});
