import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../../data/swordDeck/puzzles';
import { EXAMINERS } from '../../data/swordDeck/examiners';
import { RELICS, SCROLLS, SPIRITS } from '../../data/swordDeck/relics';
import {
  cardInfo, collectDeck, createBattle, createTrial, handLimit, legalActions, stepBattle, swordAuthorities,
  type Battle, type BattleAction,
} from './index';
import { exam, forms } from './audit';

function move(b: Battle, token: string) {
  const card = b.hand.find(c => c.id === token);
  const action: BattleAction = token === 'end' || token === 'switch'
    ? { type: token } : { type: 'play', uid: card?.uid ?? -1 };
  expect(legalActions(b)).toContainEqual(action);
  return stepBattle(b, action);
}

describe('识剑五试', () => {
  it('五试、七剑、四剑格、廿七古器、八残卷各归各位，十件旧器不失', () => {
    expect(PUZZLES.map(p => p.id)).toEqual([1, 2, 3, 4, 5]);
    expect(EXAMINERS.map(e => e.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(EXAMINERS.map(e => e.intents.map(i => i.name).join('/'))).size).toBe(7);
    expect(Object.keys(SPIRITS).sort()).toEqual(['blood', 'breaker', 'lone', 'thunder']);
    expect(Object.keys(RELICS)).toHaveLength(27);
    expect(Object.keys(RELICS)).toEqual(expect.arrayContaining([
      'reed', 'mirror', 'flint', 'bell', 'salve', 'bronze', 'river', 'bone', 'knot', 'quill',
    ]));
    expect(Object.keys(SCROLLS)).toHaveLength(8);
  });

  it.each(PUZZLES)('$name：题面固定，不读答案判胜，过合放任则败', puzzle => {
    const b = createTrial(puzzle.id);
    expect(createTrial(puzzle.id)).toEqual(b);
    for (const verse of [puzzle.intro, puzzle.outro]) {
      expect(verse.length).toBeGreaterThanOrEqual(2);
      expect(verse.length).toBeLessThanOrEqual(3);
    }
    const final = puzzle.solution.reduce((state, token) => {
      expect(state.result).toBe('playing');
      const after = move(state, token);
      expect(after.energy).toBeGreaterThanOrEqual(0);
      return after;
    }, b);
    expect(final.result).toBe('won');
    const lessons = [final.stats.interrupts, final.stats.echoes, final.stats.tempered,
      final.stats.switches, final.stats.desperate];
    expect(lessons[puzzle.id - 1]).toBeGreaterThan(0);
    const idle = stepBattle(stepBattle(b, { type: 'end' }), { type: 'end' });
    expect(idle.result).toBe('lost');
  });

  it('余烬保留同一张牌的身份，最后一气温养后破劫斩仍可出', () => {
    const b = createTrial(3);
    const uid = b.hand.find(c => c.id === 'ember')?.uid;
    const after = move(b, 'ember');
    const bright = after.hand.find(c => c.uid === uid);
    expect(bright?.id).toBe('tempered');
    if (!bright) throw Error('蜕变后失牌');
    expect(cardInfo(after, bright).cost).toBe(0);
    expect(move(after, 'tempered').result).toBe('won');
    expect(collectDeck(after).some(c => c.id === 'ember')).toBe(false);
  });
});

describe('权柄与封闭考场', () => {
  it('一到七阶只在门槛处解锁，剑格、残卷与丹囊有上限', () => {
    for (let rank = 1; rank <= 7; rank++) {
      const rights = swordAuthorities(rank);
      expect(rights).toEqual({
        rank, potionSlots: rank >= 4 ? 2 : 1, lock: rank >= 2, lamps: rank >= 3,
        spiritSlots: [0, 0, 0, 1, 1, 1, 2, 2][rank], soul: rank >= 4,
        swap: rank >= 5, scrollSlots: [0, 0, 0, 0, 0, 2, 3, 3][rank],
        temper: rank >= 6, domain: rank >= 7,
      });
      const opts = { ...exam(forms[0], rank, 919), playerRank: rank, secondary: forms[1],
        hp: 48, maxHp: 1e9, lockId: 'finish', upgradeId: 'finish',
        spirits: ['lone', 'blood', 'breaker'], scrolls: ['lake', 'echo', 'heart', 'venom_aura'] };
      const b = createBattle(opts);
      expect(b.maxHp).toBe(89);
      expect(b.spirits).toHaveLength(rights.spiritSlots);
      expect(handLimit(b)).toBe(rank >= 3 ? 7 : 8);
      expect(b.potions.filter(Boolean)).toHaveLength(rights.potionSlots);
      expect(collectDeck(b)).toHaveLength(11 + rights.scrollSlots);
      expect(collectDeck(b).some(c => c.upgraded)).toBe(rights.lock);
      if (rights.lock) expect(b.hand.some(c => c.id === 'finish' && c.upgraded)).toBe(true);
      const actions = legalActions(b);
      expect(actions.some(a => a.type === 'soul')).toBe(rights.soul);
      expect(actions.some(a => a.type === 'domain')).toBe(rights.domain);
      expect(actions.some(a => a.type === 'switch')).toBe(rights.swap);
      for (const type of ['soul', 'domain', 'switch'] as const) {
        const next = stepBattle(b, { type });
        expect(next !== b).toBe(actions.some(a => a.type === type));
        expect(stepBattle(next, { type })).toBe(next);
      }
      const used = stepBattle(b, { type: 'potion', slot: 0 });
      expect(used.hp).toBeGreaterThan(b.hp);
      expect(stepBattle(used, { type: 'potion', slot: 0 })).toBe(used);
    }
  });

  it('一剑不能包办两相；后相所需两次实证不能拿初相破定或余毒代替', () => {
    const b = createBattle({ ...exam('heavy_melee', 7, 17, true), proofGap: 2 });
    b.enemy.hp = Math.ceil(b.enemy.maxHp / 2) + 1;
    b.enemy.poise = 1;
    b.enemy.block = 0;
    b.hand = [{ id: 'tempered', uid: 900, warmth: 3, upgraded: false }];
    const first = move(b, 'tempered');
    expect(first.proof).toMatchObject({ phase: 2, hit: false, count: 0, gap: 2 });
    expect(first.enemy.hp).toBe(Math.ceil(first.enemy.maxHp / 2));
    const edge: Battle = { ...first, enemy: { ...first.enemy, hp: 1, poison: 6 }, hand: b.hand };
    expect(move(edge, 'tempered').result).not.toBe('won');
    const fullyProven: Battle = { ...edge, proof: { phase: 2, hit: true, gap: 2, count: 2 } };
    expect(stepBattle(fullyProven, { type: 'end' }).result).not.toBe('won');
    expect(move(fullyProven, 'tempered').result).toBe('won');
  });
});
