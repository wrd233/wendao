import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { RELICS } from '../data/relicsAndTechniques';
import { newOriginal, projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { createInitialState } from './saveEngine';
import { pickSmartNextAction } from './smartNextAction';

describe('V8-38 智能下一步推荐（pickSmartNextAction）', () => {
  it('按破境 > 升星 > 逢十小淬锋 > 推塔优先级给出真实可执行的导流', () => {
    const [weapon] = RELICS.filter((r) => r.slot === 'weapon');
    const base = {
      ...createInitialState(1_790_000_000_000),
      realmIndex: 1,
      unlockedSystems: REALMS[1].unlocksSystems,
      bestTowerWave: 4,
      spiritStones: 5,
      relicEssence: 0,
    };
    const bag = readLifetime(base);
    const blade = newOriginal(bag, weapon.id, 'test:smart');
    bag.seq++;
    bag.items.push(blade);
    bag.slots.weapon = blade.id;
    blade.enhance = 7;
    const lowStones = { ...base, ...projectLifetime(base, bag) };

    // 1. 灵石不足以强化或升星且未满破境：推荐推塔
    const stepTower = pickSmartNextAction(lowStones);
    expect(stepTower?.kind).toBe('tower');
    expect(stepTower?.label).toContain('第 5 层');

    // 2. 灵石足够直达 Lv.10 小淬锋：推荐直达小淬锋
    const stepMilestone = pickSmartNextAction({ ...lowStones, spiritStones: 500 });
    expect(stepMilestone?.kind).toBe('enhance');
    expect(stepMilestone?.label).toContain('Lv.10');

    // 3. 灵石 + 器魄足够升星：优先推荐升星大乘区跃迁
    const stepStar = pickSmartNextAction({ ...lowStones, spiritStones: 500, relicEssence: 30 });
    expect(stepStar?.kind).toBe('star');
    expect(stepStar?.badge).toContain('×1.35');
  });
});
