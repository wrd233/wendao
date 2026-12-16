import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { EXAMINERS } from '../../data/swordDeck/examiners';
import { keywordDefinition, keywordsIn } from '../../data/swordDeck/keywords';
import { plainText, shortEffect } from '../../data/swordDeck/plainText';
import { cardInfo, createBattle } from '../../engine/swordDeck';
import { KeywordText, KeywordTip } from './KeywordTip';

describe('问剑 · 词条与牌面', () => {
  it('只在第一次提到生词时留一个可用键盘开启的入口，不改原句', () => {
    const sentence = '破定，散意，飞剑，连环，余烬。再破定。';
    const words = ['破定', '散意', '飞剑', '连环', '余烬'];
    expect(keywordsIn(sentence)).toEqual(words);
    const html = renderToStaticMarkup(<KeywordText text={sentence} />);
    expect(html.replace(/<[^>]+>/g, '')).toBe(sentence);
    expect(html.match(/<button type="button"/g)).toHaveLength(words.length);
    for (const term of words) {
      expect(keywordDefinition(term)).toMatch(/^[^。！？a-zA-Z]+。$/);
      expect(html).toContain('data-sword-keyword="' + term + '"');
    }
  });

  it('不将未知词变成空按钮；自定义牌名可显示独立效果', () => {
    expect(keywordDefinition('constructor')).toBeUndefined();
    expect(renderToStaticMarkup(<KeywordTip term="山雨" />)).toBe('山雨');
    const html = renderToStaticMarkup(<KeywordTip term="横舟" tier="凡" description="加护盾。" />);
    expect(html).toContain('data-tier="凡"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="tooltip"');
  });

  it('保留真正的器名与自己的蓄势，不把打断对手误讲成自己蓄势', () => {
    const old = '噬雷剑匣 · 剑匣 8 · 尘剑 1';
    expect(plainText(old)).toBe('噬雷剑匣 · 牌库 8 · 弃牌 1');
    expect(plainText('蓄势一刀')).toBe('蓄势一刀');
    expect(plainText('截住蓄势2次。')).toBe('打断蓄力 2 次。');
    expect(plainText('断刃在掌中轻轻一颤。')).toBe('断刃在掌中轻轻一颤。');
    for (const { intents } of EXAMINERS) for (const { description } of intents) {
      const message = plainText(description);
      expect(message).not.toMatch(/护身|尘剑|剑匣/);
      expect(plainText(message)).toBe(message);
    }
  });

  it('每张无直接数值的牌都有短说明，不用护盾零之类的占位', () => {
    const all = Object.values(CARDS);
    expect(all).toHaveLength(110);
    for (const card of all) {
      expect(plainText(card.description)).not.toMatch(/[a-zA-Z]|尘剑|剑匣|护身/);
      if (card.damage || card.poise || card.block) continue;
      const label = shortEffect(card);
      expect(label, card.id).not.toMatch(/^$|护盾\+0/);
      expect(label.length, card.id).toBeLessThanOrEqual(8);
    }
  });

  it('低血献祭、温养进度随引擎给出的当下牌意变化，不改牌和战局', () => {
    const battle = createBattle({ mode: 'exam', form: 'flying_sword', playerRank: 4, enemyRank: 2, seed: 4209 });
    const before = JSON.stringify(battle);
    const card = { uid: 101, id: 'ritual', warmth: 0, upgraded: false };
    const blood = (hp: number) => cardInfo({ ...battle, hp }, card);
    expect(shortEffect(blood(1))).toBe('只抽2张');
    expect(plainText(blood(1).description)).toContain('不扣血也不回气');
    expect(shortEffect(blood(2))).toBe('留1血回1气');
    expect(shortEffect(blood(4))).toBe('花3血回2气');
    const hot = cardInfo(battle, { ...card, id: 'ember', warmth: 1 });
    expect(shortEffect(hot)).toBe('再养2次化剑');
    expect(plainText(hot.description)).toContain('收剑留手扣2血');
    expect(JSON.stringify(battle)).toBe(before);
  });
});
