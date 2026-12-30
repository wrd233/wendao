import { describe, expect, it } from 'vitest';
import { createInitialState } from '../saveEngine';
import { ferryCourse, fruitProspects, orchardEffect } from './course';

describe('渡口去向 · 主线、旧签与新世相遇', () => {
  it('初至不提前开仙门；大乘圆满才以仙门为主景，合上仙门能留在江边', () => {
    expect(ferryCourse(1, false, false, 'sky', 'prestige:ascension:start')).toBe('river');
    expect(ferryCourse(2, false, false)).toBe('river');
    expect(ferryCourse(3, false, false)).toBe('sky');
    expect(ferryCourse(3, false, false, 'river')).toBe('river');
    expect(ferryCourse(3, false, false, undefined, null, 'prestige-rebirth')).toBe('river');
  });

  it('回凡后仍可进旧天赋；来世签优先于残留路径，推演镜与临行托付不被仙门截走', () => {
    expect(ferryCourse(2, true, false)).toBe('river');
    expect(ferryCourse(2, true, false, 'river', 'prestige:ascension:talent:primordial_memory')).toBe('sky');
    expect(ferryCourse(3, true, true, 'sky', 'prestige:ascension:talents')).toBe('stars');
    for (const route of ['prestige:preview', 'prestige:confirm', 'prestige:inherit', 'prestige:trials', 'prestige:karma:astral_palace']) {
      expect(ferryCourse(3, true, false, 'sky', route)).toBe('river');
    }
  });

  it('道果按本次可得分别推演，不让一笔道果显得足够全买，亦不重算已满旧路', () => {
    const state = { daoFruits: 6, daoUpgrades: { dao_qi_mult: 1, dao_auto_meridian: 1 } };
    const prospects = fruitProspects(state, 2);
    expect(prospects.find(x => x.id === 'dao_auto_meridian')).toMatchObject({ paid: true, need: 0 });
    expect(prospects.find(x => x.id === 'dao_qi_mult')).toMatchObject({ cost: 9, paid: false, need: 1 });
    expect(prospects.find(x => x.id === 'dao_cave_blueprint')).toMatchObject({ cost: 48, need: 40 });
    expect(fruitProspects(state, 3).find(x => x.id === 'dao_qi_mult')?.need).toBe(0);
    expect(state.daoFruits).toBe(6);
  });
  it('真实逐阶增益，不照抄旧说明，也不为预览提前花果', () => {
    const s = { ...createInitialState(100), realmIndex: 6, daoFruits: 120, daoUpgrades: { dao_qi_mult: 1 } };
    const snapshot = structuredClone(s);
    expect(orchardEffect(s, 'dao_qi_mult')).toEqual({ label: '聚气', current: '×1.375', next: '×1.6' });
    expect(orchardEffect(s, 'dao_sword_mult')).toMatchObject({ current: '×1', next: '×1.14' });
    expect(orchardEffect(s, 'dao_spirit_cap')).toMatchObject({ current: '+0', next: '+80' });
    expect(orchardEffect({ ...s,realmIndex: 0 }, 'dao_spirit_cap')?.next).toBe('+12');
    expect(orchardEffect({ ...s,daoUpgrades: { dao_qi_mult: 10 } }, 'dao_qi_mult')?.next).toBeNull();
    expect(orchardEffect(s, 'dao_clone_slot')).toBeNull();
    expect(s).toEqual(snapshot);
  });
});
