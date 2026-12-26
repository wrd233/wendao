import { describe, expect, it } from 'vitest';
import { OFFLINE_ECONOMY } from '../data/balance';
import { REALMS } from '../data/realms';
import { RELICS } from '../data/relicsAndTechniques';
import { CAVE_LOOP } from '../test/lifeSimulation';
import { computeDerivedStats } from './modifierEngine';
import { originalMaturity, originalStarMultiplier } from './natalCraft/growth/battle';
import {
  enhanceBonusFor,
  enhanceCumulativeCost,
  enhanceMultiplierFor,
  enhanceStepDelta,
  isEnhanceMilestone,
  MAX_ENHANCE_LEVEL,
  nextEnhanceMilestone,
  trainingPrice24,
} from './natalCraft/growth/training';
import { applyLifetime } from './natalCraft/lifetime/actions';
import { newOriginal, projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { PHANTOM_STAGES } from './phantomEngine';
import { createInitialState, decodeSave, encodeSave, serializeSave } from './saveEngine';

function grantRelics(state: ReturnType<typeof createInitialState>, ids: string[]) {
  const bag = readLifetime(state);
  const created = ids.map((species) => {
    const item = newOriginal(bag, species, 'test:grant');
    bag.seq++;
    bag.items.push(item);
    return item;
  });
  return { state: { ...state, ...projectLifetime(state, bag) }, items: created };
}

describe('V8-37 数值脉冲重塑、纵深成长与无损移渡锋芒', () => {
  it('强化曲线 Lv.1..200 严格递增，逢十小淬锋具备脉冲跃迁', () => {
    let prevCost = 0;
    let prevMult = 1;
    for (let lv = 1; lv <= MAX_ENHANCE_LEVEL; lv++) {
      const cost = trainingPrice24('enhance', lv).stones;
      const mult = enhanceMultiplierFor(lv);
      expect(cost, `Lv.${lv} 费用`).toBeGreaterThan(prevCost);
      expect(mult, `Lv.${lv} 乘区`).toBeGreaterThan(prevMult);
      expect(enhanceBonusFor(lv)).toBeCloseTo(mult - 1, 5);
      prevCost = cost;
      prevMult = mult;
    }

    // 逢十小淬锋单级增量显著高于相邻平级（9级/11级）
    for (const milestone of [10, 20, 30, 50, 100, 110, 150, 200]) {
      expect(isEnhanceMilestone(milestone)).toBe(true);
      expect(enhanceStepDelta(milestone)).toBeGreaterThan(enhanceStepDelta(milestone - 1) * 2.5);
    }

    // 中后期纵深脉冲幅度（Lv.20 >= ×1.6，Lv.100 >= ×11，Lv.200 >= ×45）
    expect(enhanceMultiplierFor(20)).toBeGreaterThan(1.6);
    expect(enhanceMultiplierFor(100)).toBeGreaterThan(11);
    expect(enhanceMultiplierFor(200)).toBeGreaterThan(45);
    expect(nextEnhanceMilestone(7, 20)).toBe(10);
    expect(nextEnhanceMilestone(10, 20)).toBe(20);
    expect(nextEnhanceMilestone(20, 20)).toBeNull();
  });

  it('主兵升星（1★ → 5★）提供独立大乘区跃迁，单次升星提升等效 >= 2.5 层塔伤', () => {
    expect(originalStarMultiplier(1)).toBe(1);
    expect(originalStarMultiplier(2)).toBeGreaterThanOrEqual(1.35);
    expect(originalStarMultiplier(3)).toBeGreaterThanOrEqual(1.85);
    expect(originalStarMultiplier(4)).toBeGreaterThanOrEqual(2.55);
    expect(originalStarMultiplier(5)).toBeGreaterThanOrEqual(3.55);

    const [weaponA] = RELICS.filter((r) => r.slot === 'weapon');
    const base = {
      ...createInitialState(1_790_000_000_000),
      realmIndex: 2,
      unlockedSystems: REALMS[2].unlocksSystems,
    };
    const { state: withBlade, items: [createdBlade] } = grantRelics(base, [weaponA.id]);
    const bag1 = readLifetime(withBlade);
    const blade1 = bag1.items.find((x) => x.id === createdBlade.id)!;
    bag1.slots.weapon = blade1.id;
    blade1.stars = 1;
    const s1 = { ...withBlade, ...projectLifetime(withBlade, bag1) };
    const dmg1 = computeDerivedStats(s1).swordDamage;

    const bag2 = readLifetime(s1);
    bag2.items.find((x) => x.id === blade1.id)!.stars = 2;
    const s2 = { ...s1, ...projectLifetime(s1, bag2) };
    const dmg2 = computeDerivedStats(s2).swordDamage;

    const bag5 = readLifetime(s1);
    bag5.items.find((x) => x.id === blade1.id)!.stars = 5;
    const s5 = { ...s1, ...projectLifetime(s1, bag5) };
    const dmg5 = computeDerivedStats(s5).swordDamage;

    expect(originalMaturity(s2).starLayer).toBeCloseTo(1.35, 3);
    expect(dmg2 / dmg1).toBeGreaterThanOrEqual(1.34);
    expect(dmg5 / dmg1).toBeGreaterThanOrEqual(3.5);
  });

  it('换装「无损移渡锋芒」严格守恒灵石，超上限返还溢额，且 V21 存档往返完整', () => {
    const [weaponA, weaponB] = RELICS.filter((r) => r.slot === 'weapon');
    const start = {
      ...createInitialState(1_790_000_000_000),
      realmIndex: 3,
      spiritStones: 500,
      unlockedSystems: REALMS[3].unlocksSystems,
    };
    const { state: owned, items: [createdOld, createdNew] } = grantRelics(start, [weaponA.id, weaponB.id]);
    const bag = readLifetime(owned);
    const oldSword = bag.items.find((x) => x.id === createdOld.id)!;
    const newSword = bag.items.find((x) => x.id === createdNew.id)!;
    oldSword.stars = 2;
    oldSword.enhance = 28; // cap 40
    newSword.stars = 1;
    newSword.enhance = 5;  // cap 20
    bag.slots.weapon = oldSword.id;
    const before = { ...owned, ...projectLifetime(owned, bag) };

    const expectedRefund =
      enhanceCumulativeCost(28) + enhanceCumulativeCost(5) - enhanceCumulativeCost(20);
    expect(expectedRefund).toBeGreaterThan(0);

    const moved = applyLifetime(before, {
      kind: 'equip',
      id: newSword.id,
      slot: 'weapon',
      inheritEnhance: true,
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    const after = { ...before, ...moved.patch };
    const afterBag = readLifetime(after);
    const afterOld = afterBag.items.find((x) => x.id === oldSword.id)!;
    const afterNew = afterBag.items.find((x) => x.id === newSword.id)!;

    expect(afterBag.slots.weapon).toBe(newSword.id);
    expect(afterOld.enhance ?? 0).toBe(0);
    expect(afterNew.enhance).toBe(20);
    expect(after.spiritStones).toBe(before.spiritStones + expectedRefund);

    // 灵石总价值严格守恒（无凭空增殖、无损耗）
    const totalBefore = before.spiritStones + enhanceCumulativeCost(28) + enhanceCumulativeCost(5);
    const totalAfter = after.spiritStones + enhanceCumulativeCost(afterOld.enhance ?? 0) + enhanceCumulativeCost(afterNew.enhance ?? 0);
    expect(totalAfter).toBe(totalBefore);

    // V21 存档编解码往返无损
    const roundTrip = decodeSave(encodeSave(serializeSave(after)));
    expect(roundTrip).not.toBeNull();
    const rtNew = readLifetime(roundTrip!).items.find((x) => x.id === newSword.id)!;
    expect(rtNew.enhance).toBe(20);
    expect(roundTrip!.spiritStones).toBe(after.spiritStones);
  });

  it('洞府五行成环与建筑深造稳定投射战力，轮回虚影与离线灵石池已平滑调优', () => {
    const empty = {
      ...createInitialState(1_790_000_000_000),
      realmIndex: 3,
      unlockedSystems: REALMS[3].unlocksSystems,
    };
    const lv1Loop = structuredClone(empty);
    for (const [r, c, id] of CAVE_LOOP) lv1Loop.caveGrid[r][c].buildingId = id;

    const deepLoop = structuredClone(lv1Loop);
    for (const [r, c] of CAVE_LOOP) deepLoop.caveGrid[r][c].level = 4;
    deepLoop.leylineLevel = 6;

    const dEmpty = computeDerivedStats(empty).swordDamage;
    const dLv1 = computeDerivedStats(lv1Loop).swordDamage;
    const dDeep = computeDerivedStats(deepLoop).swordDamage;

    expect(dLv1).toBeGreaterThan(dEmpty * 1.07);
    expect(dDeep).toBeGreaterThan(dLv1 * 1.25);

    expect(PHANTOM_STAGES[1].baseScale).toBeGreaterThanOrEqual(0.45);
    expect(PHANTOM_STAGES[2].baseScale).toBeGreaterThanOrEqual(0.70);
    expect(OFFLINE_ECONOMY.sideShare).toBeGreaterThanOrEqual(0.18);
  });
});
