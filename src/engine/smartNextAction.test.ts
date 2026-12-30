import { PILL_MAP } from '../data/pills';
import { alchemyPlan } from './alchemyEngine';
import { createEmptyCaveGrid, evaluateGameCave } from './caveGrid';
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
    expect(pickSmartNextAction({ ...lowStones, spiritStones: 500, relicEssence: 30 })?.kind).toBe('enhance');
    blade.enhance = 20;
    const capped = { ...base, ...projectLifetime(base, bag), spiritStones: 24, relicEssence: 6 };
    expect(pickSmartNextAction({ ...capped, spiritStones: 23 })?.kind).not.toBe('star');
    expect(pickSmartNextAction({ ...capped, relicEssence: 5 })?.kind).not.toBe('star');
    const stepStar = pickSmartNextAction(capped);
    expect(stepStar?.kind).toBe('star');
    expect(stepStar?.badge).toContain('×1.35');
  });
});

it('只推荐付得起且前置已通的穴位，突破已就绪时仍优先破境', () => {
  const state = { ...createInitialState(1000), qi: 70, spiritStones: 0 };
  expect(pickSmartNextAction({ ...state, qi: 69 })?.kind).toBe('tower');
  expect(pickSmartNextAction(state)).toMatchObject({ kind: 'meridian', label: '冲开灵海穴', badge: expect.stringMatching(/^灵气 ×2\./) });
  state.unlockedMeridians.push('qi_1');
  state.qi = 140;
  expect(pickSmartNextAction(state)).toMatchObject({ label: '冲开剑骨穴', badge: '飞剑 +1' });
  state.qi = 960;
  state.bestTowerWave = 1;
  expect(pickSmartNextAction(state)?.kind).toBe('breakthrough');
  state.realmIndex = 1;
  state.unlockedMeridians.push('sword_1', 'spirit_1', 'qi_2', 'sword_2', 'spirit_2');
  expect(pickSmartNextAction(state)).toMatchObject({ label: '冲开百会·小周天', badge: '灵气 ×1.6 · 伤害 ×1.35' });
});

it('只够一次也推荐主兵，百分比与实际飞剑增幅相同', () => {
  const base = { ...createInitialState(1000), realmIndex: 1, unlockedSystems: REALMS[1].unlocksSystems, relicEssence: 0 };
  expect(pickSmartNextAction({ ...base, spiritStones: 12 })?.badge).toBe('伤害 +12%');
  const bag = readLifetime(base);
  const item = bag.items.find(o => o.id === bag.slots.weapon)!;
  const state = (level: number, stones: number) => {
    item.enhance = level;
    return { ...base, ...projectLifetime(base, bag), spiritStones: stones };
  };
  expect(pickSmartNextAction(state(0, 11))?.kind).toBe('tower');
  expect(pickSmartNextAction(state(0, 12))).toMatchObject({ kind: 'enhance', badge: '伤害 +12%' });
  expect(pickSmartNextAction(state(0, 180))?.badge).toBe('直达 Lv.5 质变');
  expect(pickSmartNextAction(state(5, 66))).toMatchObject({ kind: 'enhance', badge: '伤害 +6.5%' });
});

it('筑基相生先看建设成本，金丹黄金窗口须有足够神识', () => {
  const s = createInitialState(100);
  Object.assign(s, { realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems, caveGrid: createEmptyCaveGrid(), spiritStones: 1000 });
  expect(pickSmartNextAction(s)?.kind).toBe('cave');
  Object.assign(s, { realmIndex: 4, unlockedSystems: REALMS[4].unlocksSystems, spirit: 100 });
  const batch = alchemyPlan(PILL_MAP.qi_gathering_pill, 'gentle', 0, evaluateGameCave(s));
  s.alchemy.batch = { ...batch, elapsedSec: batch.durationSec * .65 };
  expect(pickSmartNextAction(s)?.kind).toBe('alchemy');
  expect(pickSmartNextAction({ ...s, spirit: 0 })?.kind).not.toBe('alchemy');
  expect(pickSmartNextAction({ ...s, unlockedSystems: ['combat'] })?.kind).toBe('tower');
});
