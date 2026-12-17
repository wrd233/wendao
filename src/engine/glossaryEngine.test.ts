import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../data/glossary';
import { REALMS } from '../data/realms';
import { evaluateGameCave } from './caveGrid';
import {
  glossaryDestination, glossaryQuickSheet, overflowQiAmount, readGlossaryBadge, readGlossaryStatus,
  tokenizeGlossaryText, totalLongevityChests,
} from './glossaryEngine';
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

describe('词典短句与旧入口', () => {
  // e3e0b2ba 的原词名同时是可搜索入口，不能只留同名空键。
  const original = {
    spiritQi: '灵气', stones: '灵石', essence: '器魄', herbs: '灵草',
    pills: '丹药', points: '悟道点', bladeHit: '剑伤', bladeSpeed: '攻速',
    form: '兵形', warm: '文火温炉', natalBlade: '本命道兵', talentBoard: '问道天赋星盘',
    talentKeystone: '质变节点', schools: '五大名门', schoolSeal: '师门道印', curatedPick: '定向择宝',
    caveLeylines: '先天灵脉地眼', yinYangSwords: '两仪剑阵', reverseBane: '逆行聚煞阵', celestialPalace: '天枢九宫阵',
    buildingUpgrade: '建筑升阶', meridianOverclock: '经脉注能', bazaar: '万宝仙坊', treasurePool: '问剑寻宝',
    immortalSeekTokens: '寻仙令', wishArchetype: '道心牵引', heavenShards: '天机碎片', qiPower: '灵力',
    physique: '根骨', swordDao: '剑道', spiritSense: '神识', fortune: '气运',
    karmaBane: '异煞', swordIntent: '剑意', pillToxicity: '丹毒', heartDemon: '心魔',
    elementGeneration: '五行相生', fiveElementCycle: '五行大周天', armorPiercing: '破甲', voidSword: '虚空剑影',
    redCrit: '天道红暴', softCap: '软上限', timeDew: '岁月凝露', longevityChests: '长生岁华匣',
    temperBody: '灵力淬体', myriadDeduce: '万念推演', imprint: '拓印', towerPressure: '镇妖威压',
    pocketCosmos: '掌中洞天', laws: '天道法则', daoEssence: '道韵',
  };

  it('保留原有 51 组键名和查词入口，新增词也能单独查到', () => {
    expect(Object.keys(original)).toHaveLength(51);
    expect(Object.keys(GLOSSARY).length).toBeGreaterThanOrEqual(70);
    for (const [id, term] of Object.entries(original)) {
      expect(GLOSSARY).toHaveProperty(id + '.term', term);
    }
    for (const [id, entry] of Object.entries(GLOSSARY)) {
      expect(entry.id).toBe(id);
      expect(tokenizeGlossaryText(entry.term)).toEqual([{ text: entry.term, entry }]);
    }
  });

  it('含标点的解释至多 20 字，行动句至多 18 字，均非空且不说行话', () => {
    const jargon = /[a-zA-Z]|乘区|边际收益|正交|权重|阈值|判定|闭环|跨系统|槽位|配置|消耗项|前置|面板|参数|触发器|基准|\s/u;
    for (const { term, summary, howToGain } of Object.values(GLOSSARY)) {
      for (const [sentence, limit] of [[summary, 20], [howToGain, 18]] as const) {
        expect(sentence, term).toMatch(/\p{Script=Han}/u);
        expect([...sentence].length, term + '：' + sentence).toBeLessThanOrEqual(limit);
        expect(sentence, term).not.toMatch(jargon);
      }
    }
  });

  it('数字随实际库存改变，普通库存不重算洞府和战斗', () => {
    const state = createInitialState(1000);
    const context = {
      get stats(): never { throw new Error('不应重算战斗'); },
      get cave(): never { throw new Error('不应重算洞府'); },
    };
    expect(readGlossaryBadge({ ...state, herbs: { a: 4, b: 3 } }, GLOSSARY.herbs, context)).toBe('共 7 株');
    expect(readGlossaryBadge({ ...state, herbs: {} }, GLOSSARY.herbs, context)).toBe('共 0 株');
    expect(readGlossaryBadge({ ...state, relicLockedAffix: { a: 0 } }, GLOSSARY.soulLock, context)).toBe('已锁 1 件');
    expect(readGlossaryBadge(state, GLOSSARY.smallCycle, context)).toBe('未贯通');
    expect(readGlossaryBadge({ ...state, unlockedMeridians: ['small_cycle'] }, GLOSSARY.smallCycle, context)).toBe('已贯通');
  });

  it('每词只有一个去处，缺少星盘时不误导去淬体，也不越过门槛', () => {
    for (const entry of Object.values(GLOSSARY)) {
      expect(glossaryDestination(entry, [], false).kind).toBe('locked');
    }
    expect(glossaryDestination(GLOSSARY.spiritQi, ['meridian'], false)).toMatchObject({ kind: 'system', target: 'meridian' });
    expect(glossaryDestination(GLOSSARY.myriadDeduce, ['meridian'], false).kind).toBe('locked');
    expect(glossaryDestination(GLOSSARY.myriadDeduce, ['talents'], false)).toMatchObject({ kind: 'system', target: 'talents' });
    expect(glossaryDestination(GLOSSARY.curatedPick, ['talents'], true)).toMatchObject({ kind: 'sheet', target: 'shell:curated' });
    expect(glossaryDestination(GLOSSARY.longevityChests, ['meridian'], false)).toMatchObject({ kind: 'sheet', target: 'shell:chests' });
  });
});
