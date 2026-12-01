import { describe, expect, it } from 'vitest';
import { BAZAAR_PRODUCT_MAP } from '../data/bazaar';
import { REALMS } from '../data/realms';
import { SCHOOL_LIST, SCHOOL_RANK_DUELS, SCHOOLS, type SchoolId } from '../data/schools';
import { TALENT_BRANCHES, TALENT_MAP, TALENT_NODES, TALENT_POINT_LIMIT } from '../data/talents';
import type { GameState } from '../types/game';
import { addSchoolBazaarSlot } from './bazaarEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { joinSchool, nextSchoolDuel, promoteSchoolRank, schoolAdmission } from './schoolEngine';
import { respecTalents, talentUnlockStatus, unlockTalent } from './talentEngine';
import { pillMultiplier } from './trialEngine';

const base = (): GameState => ({
  ...createInitialState(1000), realmIndex: 8, unlockedSystems: REALMS[8].unlocksSystems,
  talentPoints: 44, talentPointsEarned: 44, spirit: 8_000,
});

function advanceStars(state: GameState, ...ids: string[]) {
  return ids.reduce((current, id) => {
    const change = unlockTalent(current, id);
    expect(change, id).not.toBeNull();
    return { ...current, ...change };
  }, state);
}

describe('七脉星盘与隐世山门', () => {
  it('七条星枝各有互斥选择，保存封缄并洗点重选', () => {
    expect(TALENT_POINT_LIMIT).toBe(44);
    const sides = Object.keys(TALENT_BRANCHES).filter((branch) => branch !== 'path' && branch !== 'hybrid');
    expect(sides).toHaveLength(7);
    for (const branch of sides) {
      const nodes = TALENT_NODES.filter((node) => node.branch === branch);
      expect(nodes).toHaveLength(8);
      const [a, b] = nodes.filter((node) => node.exclusiveGroup);
      const prerequisites = ['path_breath', ...nodes.filter((node) => !node.exclusiveGroup).slice(0, 3).map((node) => node.id)];
      const state = advanceStars(base(), ...prerequisites, a.id);
      expect(talentUnlockStatus(state, b)).toBe('sealed');
      expect(unlockTalent(state, b.id)).toBeNull();
      const restored = parseSave(serializeSave(state, 1000), 1000)!;
      expect(restored.unlockedTalents).toEqual(state.unlockedTalents);
      expect(restored.talentPoints).toBe(state.talentPoints);
      const reset = { ...state, ...respecTalents(state)! };
      expect(reset.talentPoints).toBe(44);
      expect(advanceStars(reset, ...prerequisites, b.id).unlockedTalents).toContain(b.id);
    }
  });

  it('跨系各需三星，独孤重剑与九转金丹改变实际数值', () => {
    expect(TALENT_NODES.filter(({ branch }) => branch === 'hybrid')).toHaveLength(6);
    const sword = advanceStars(base(), 'path_breath', 'sword_pair', 'sword_warmth', 'sword_break');
    expect(talentUnlockStatus(sword, TALENT_MAP.fusion_venom)).toBe('fusion');
    const combined = advanceStars(sword, 'alchemy_fire', 'alchemy_herbs', 'alchemy_stars', 'fusion_venom');
    const heavy = advanceStars(combined, 'sword_great', 'alchemy_gold');
    const before = computeDerivedStats(combined);
    const after = computeDerivedStats(heavy);
    expect(before.swordCount).toBeGreaterThan(1);
    expect(after.swordCount).toBe(1);
    expect(after.combatLayers.sword.more / before.combatLayers.sword.more).toBeCloseTo(6.5);
    expect(pillMultiplier(heavy)).toBe(2.5);
    expect(parseSave(serializeSave(heavy, 1000), 1000)?.unlockedTalents).toContain('fusion_venom');
  });

  it.each(['jingang', 'taixu', 'xingqiong'] as const satisfies readonly SchoolId[])('%s 有准入、特供、五位守关者与三阶试炼', (id) => {
    expect(SCHOOL_LIST).toHaveLength(8);
    const state = { ...base(), bodyTemperExp: 1e9, deductionPointsEarned: 1e6, unlockedTalents: ['path_heaven', 'fortune_luck'] };
    const school = SCHOOLS[id];
    expect(schoolAdmission({ ...state, realmIndex: school.minRealm! - 1 }, id).eligible).toBe(false);
    const joined = { ...state, ...joinSchool(state, id)! };
    expect(joined.activeSchoolId).toBe(id);
    expect(joined.schoolRank).toBe(0);
    expect(school.stock.every((product) => !!BAZAAR_PRODUCT_MAP[product])).toBe(true);
    const bazaar = addSchoolBazaarSlot(joined, id, () => .99);
    expect(school.stock).toContain(bazaar.slots.at(-1)?.productId);
    let current: GameState = { ...joined, bazaar };
    expect(parseSave(serializeSave(current, 1000), 1000)?.schoolRank).toBe(0);
    for (const gate of SCHOOL_RANK_DUELS[id]) {
      expect(nextSchoolDuel(current)?.id).toBe(gate.id);
      current = { ...current, ...promoteSchoolRank(current, gate.id)! };
    }
    expect(current.schoolRank).toBe(5);
    expect(nextSchoolDuel(current)).toBeNull();
    expect(school.trials).toHaveLength(3);
  });
});
