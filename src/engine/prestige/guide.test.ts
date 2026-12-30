import { describe, expect, it } from 'vitest';
import { DESTINIES } from '../../data/destinies';
import { destinyAdvice, fateReadings } from '../../data/prestige/destiny';
import { sampleFates, sampleFruits, memoryCost } from '../../data/prestige/guide';
import { createInitialState } from '../saveEngine';
import { calculatePrestigeDaoFruits } from '../prestigeEngine';
import { practice, startPractice } from './guide';

describe('渡口问津 · 只在纸上走一遭', () => {
  it('元婴、亲历二十层的示例与真规则同数，够学前世道忆', () => {
    const traveler = { ...createInitialState(24), realmIndex: 5, lifeManualTowerWave: 20 };
    expect(calculatePrestigeDaoFruits(traveler)).toBe(36);
    expect(sampleFruits).toBe(36);
    expect(memoryCost).toBe(36);
  });

  it('试着收星核、学道忆、择命，退回保持演练；重开如初', () => {
    const first = Object.freeze(startPractice());
    expect(practice(first, 'back')).toBe(first);
    const second = practice(practice(first, 'try'), 'next');
    expect(second.step).toBe(2);
    expect(second.packed).toBe(false);
    const packed = practice(second, 'try');
    expect(packed.packed).toBe(true);
    expect(practice(packed, 'try')).toEqual(second);
    const third = practice(packed, 'next');
    const learned = practice(third, 'try');
    expect(learned.fruits).toBe(0);
    expect(practice(learned, 'try')).toEqual(third);
    const fourth = practice(learned, 'next');
    expect(fourth.step).toBe(4);
    expect(practice(fourth, 'next')).toBe(fourth);
    for (const id of sampleFates) {
      const chosen = practice(fourth, id);
      expect(chosen.chosen).toBe(id);
      expect(practice(practice(chosen, 'back'), 'next')).toEqual(chosen);
      expect(practice(chosen, 'try')).toBe(chosen);
    }
    expect(practice(first, sampleFates[0])).toBe(first);
    expect(startPractice()).toEqual(first);
  });

  it('每枚命格都说清用法与实效，试签取自现有命格', () => {
    const names = DESTINIES.map(d => d.id);
    expect(Object.keys(fateReadings).sort()).toEqual(names.sort());
    expect(new Set(sampleFates).size).toBe(3);
    for (const id of sampleFates) expect(names).toContain(id);
    for (const id of names) {
      const { line, mark, effect } = destinyAdvice(id);
      expect(mark).toMatch(/^\p{Script=Han}$/u);
      expect(line.length).toBeGreaterThanOrEqual(8);
      expect(line.length).toBeLessThanOrEqual(19);
      expect(effect).toMatch(/[0-9]/);
      expect(line + effect).not.toMatch(/[a-zA-Z]|核爆|无敌|账本|结算/);
    }
    expect(new Set(Object.values(fateReadings).map(note => note.line)).size).toBe(names.length);
    expect(destinyAdvice('toString').effect).not.toMatch(/[0-9]/);
  });
});
