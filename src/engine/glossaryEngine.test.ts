import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../data/glossary';
import { REALMS } from '../data/realms';
import { evaluateGameCave } from './caveGrid';
import { glossaryQuickSheet, overflowQiAmount, readGlossaryStatus, tokenizeGlossaryText, totalLongevityChests } from './glossaryEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState } from './saveEngine';

describe('V4.1 词条百科引擎', () => {
  it('按最长词优先切分词条，避免短词误截长词，并支持排除自身', () => {
    const tokens = tokenizeGlossaryText('以灵力淬体消化溢出灵力，结成五行大周天后可触发五行相生。');
    const matchedIds = tokens.filter((token) => token.entry).map((token) => token.entry!.id);
    expect(matchedIds).toEqual(['temperBody', 'qiPower', 'fiveElementCycle', 'elementGeneration']);

    const excluded = tokenizeGlossaryText('灵力淬体提升灵力与根骨。', 'temperBody');
    expect(excluded.filter((token) => token.entry).map((token) => token.entry!.id)).toEqual(['qiPower', 'physique']);
  });

  it('为所有声明了 readingKey 的词条生成实时状态文案', () => {
    const base = createInitialState(1000);
    const state = {
      ...base,
      qi: REALMS[0].qiCap + 600,
      spirit: 220,
      pillToxicity: 45,
      heartDemon: 30,
      longevityChests: { 0: 2 },
      longevityChestProgressSec: 3600,
      bodyTemperExp: 1200,
      deductionPoints: 3.5,
      deductionPointsEarned: 5,
    };
    const cave = evaluateGameCave(state);
    const stats = computeDerivedStats(state, cave);

    expect(totalLongevityChests(state.longevityChests)).toBe(2);
    expect(overflowQiAmount(state)).toBe(600);

    for (const entry of Object.values(GLOSSARY)) {
      const reading = readGlossaryStatus(state, stats, cave, entry);
      if (entry.readingKey) {
        expect(reading).toBeTruthy();
      } else {
        expect(reading).toBeNull();
      }
    }
    expect(readGlossaryStatus(state, stats, cave, GLOSSARY.longevityChests)).toContain('待开 2 匣');
    expect(glossaryQuickSheet(GLOSSARY.temperBody)).toBe('shell:temper');
    expect(glossaryQuickSheet(GLOSSARY.longevityChests)).toBe('shell:chests');
    expect(glossaryQuickSheet(GLOSSARY.swordDao)).toBe('shell:daobody');
  });
});
