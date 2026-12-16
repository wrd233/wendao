import { describe, expect, it } from 'vitest';
import {
  actTomb, campTomb, cardInfo, collectDeck, createBattle, createTomb, createTrial, enterTomb,
  handLimit, legalActions, stepBattle, tombChoices, type Battle, type BattleOptions, type Card,
} from './index';

const base = {
  seed: 42042, mode: 'tomb', playerRank: 6, enemyRank: 1, form: 'flying_sword',
} satisfies BattleOptions;
const slip = (uid: number, id: string): Card => ({ uid, id, upgraded: false, warmth: 0 });
const play = (b: Battle, uid: number) => stepBattle(b, { type: 'play', uid });
const end = (b: Battle) => stepBattle(b, { type: 'end' });

describe('剑证与残局边界', () => {
  it('穷举每一条可胜手顺，不得绕过本试的剑理', () => {
    const lessons = ['interrupts', 'echoes', 'tempered', 'switches', 'desperate'] as const;
    for (const [i, key] of lessons.entries()) {
      const stack = [createTrial(i + 1)];
      let won = 0;
      while (stack.length) {
        const b = stack.pop()!;
        if (b.result === 'won') {
          expect(b.stats[key]).toBeGreaterThan(0);
          won++;
        }
        for (const action of legalActions(b)) stack.push(stepBattle(b, action));
      }
      expect(won).toBeGreaterThan(0);
    }
  });

  it('触盾亦是主动命中，但不能越过初相血线；被动伤不能代替后相主动破定', () => {
    const b = createBattle({ ...base, proofGap: 1 });
    b.hand = [slip(50, 'strike')];
    b.enemy.block = 30;
    const tapped = play(b, 50);
    expect(tapped.enemy.hp).toEqual(b.enemy.hp);
    expect(tapped.proof).toEqual({ phase: 1, hit: true, count: 0, gap: 1 });
    const passive = createBattle({ ...base, proofGap: 1, soul: true });
    passive.enemy.hp = 1;
    passive.enemy.poise = 1;
    passive.proof = { phase: 2, hit: true, count: 0, gap: 1 };
    const spirit = stepBattle(passive, { type: 'soul' });
    expect(spirit.stats.breaks).toBe(1);
    expect(spirit.proof?.count).toBe(0);
    expect(spirit.enemy.hp).toBe(1);
    expect(spirit.result).toBe('playing');
  });

  it('连破两次的固本到三成为止，漏一合便回到常势', () => {
    const b = createBattle(base);
    b.enemy.basePoise = b.enemy.maxPoise = b.enemy.poise = 8;
    b.enemy.hp = b.enemy.maxHp = 300;
    b.enemy.intent = { ...b.enemy.intent, damage: 0 };
    let stage = b;
    for (const [i, limit] of [10, 11, 11].entries()) {
      stage = end(play({ ...stage, hand: [slip(30 + i, 'sunder')] }, 30 + i));
      expect(stage.enemy.fortified).toBe(true);
      expect(stage.enemy.maxPoise).toBe(limit);
    }
    const calm = end(stage);
    expect(calm.enemy.fortified).toBe(false);
    expect(calm.enemy.maxPoise).toBe(8);
  });

  it('折锋以所费剑气换削定，零费飞剑与五灯抵费不能白赚', () => {
    const b = createBattle({ ...base, spirits: ['breaker'] });
    const flight = slip(20, 'flying');
    const cleave = slip(21, 'cleave');
    expect(cardInfo(b, flight).poise).toBe(2);
    expect(cardInfo(b, cleave).poise).toBe(14 + 2 * 4);
    expect(cardInfo({ ...b, lamps: 5 }, cleave).poise).toBe(14 + 4);
    expect(cardInfo(b, cleave).damage).toBe(Math.floor(19 * .64 * .75));
  });

  it('余烬会灼掌，温养会随剑匣过关，首份剑伤才享六阶捷径', () => {
    const scars = [slip(1, 'ember'), slip(2, 'ember')];
    const b = createBattle({ ...base, deck: scars });
    b.enemy.intent = { ...b.enemy.intent, damage: 0 };
    expect(end(b).hp).toBe(b.hp - 4);
    const partial = play(play(b, 1), 2);
    const next = createBattle({ ...base, deck: collectDeck(partial) });
    const warm = play(play(next, 1), 2);
    expect(collectDeck(warm).map(c => c.id)).toEqual(['tempered', 'ember']);
    expect(warm.hand.find(c => c.uid === 1)?.id).toBe('tempered');
    expect(collectDeck(b)).toEqual(scars);
  });

  it('无路处不可横越；营火择一只改剑匣，不跳守关，不冒领', () => {
    const initial = createTomb({ ...base, depth: 6, floor: 1 });
    const right = { ...initial, path: [2] };
    expect(tombChoices(right).map(n => n.lane)).toEqual([1, 2]);
    expect(enterTomb(right, 0)).toBe(right);
    const camp = enterTomb(initial, 0);
    expect(camp.phase).toBe('camp');
    expect(campTomb(camp, 'relic')).toBe(camp);
    const next = campTomb(camp, 'upgrade', camp.deck[0].uid);
    expect(next.phase).toBe('battle');
    expect(next.floor).toBe(initial.floor);
    expect(next.deck[0].upgraded).toBe(true);
    expect(initial.deck[0].upgraded).toBe(false);
    expect(campTomb(next, 'heal')).toBe(next);
    expect(actTomb(camp, { type: 'end' })).toBe(camp);
  });
});

it('混合行装逐步重放：同一张简不分身，易兵、剑域、丹影均受同一约束', () => {
  // Choose legal moves without trying to win. Replay each action after a JSON
  // boundary, including support actions and arbitrary changes of weapon form.
  const forms = ['thunder_cast', 'flying_sword', 'venom_aura', 'orbit_array', 'heavy_melee'] as const;
  const scars = ['ember', 'ember', 'guard', 'sunder', 'finish', 'breath', 'breath', 'orbit',
    'swallow', 'frost', 'venom', 'reflect', 'spark', 'sunder', 'moth', 'chasm'];
  let stream = 35105;
  const roll = (limit: number) => {
    stream = (Math.imul(stream, 1103515245) + 12345) >>> 0;
    return Math.floor(stream * limit / 4294967296);
  };
  const seen = new Set<string>();
  for (let game = 0; game < 70; game++) {
    let b = createBattle({
      seed: roll(4294967296), mode: game % 3 ? 'exam' : 'tomb',
      form: forms[game % 5], secondary: forms[(game + 1) % 5],
      playerRank: game % 7 + 1, enemyRank: roll(7) + 1, soul: true,
      deck: game < 25 ? scars.map((id, i) => ({ ...slip(i + 1, id), upgraded: i % 2 === 0 })) : undefined,
      relics: ['knot', 'bell', 'flint', 'quill', 'bone', 'reed', 'river', 'salve', 'mirror', 'bronze'],
      spirits: [['lone', 'thunder'], ['breaker', 'blood'], ['blood', 'lone'], ['thunder', 'breaker']][roll(4)],
      potions: [['guard', 'energy'], ['heal', 'draw'], ['might', 'energy']][roll(3)],
      proofGap: game % 3 ? roll(3) : undefined, inscription: roll(10), hp: roll(80) + 1,
    });
    const initialCards = collectDeck(b).length;
    for (let count = 0; b.result === 'playing'; count++) {
      if (count > 800) throw Error('交锋未能收束');
      const choices = legalActions(b);
      const a = choices[roll(choices.length)];
      seen.add(a.type);
      const text = JSON.stringify(b);
      const next = stepBattle(b, a);
      expect(JSON.stringify(b)).toBe(text);
      expect(JSON.stringify(stepBattle(JSON.parse(text), a))).toBe(JSON.stringify(next));
      const all = [...next.hand, ...next.draw, ...next.discard, ...next.exhaust];
      expect(new Set(all.map(c => c.uid)).size).toBe(all.length);
      expect(collectDeck(next)).toHaveLength(initialCards);
      expect(next.hand.length).toBeLessThanOrEqual(handLimit(next));
      expect([next.hp, next.maxHp - next.hp, next.energy, next.enemy.hp,
        next.enemy.maxHp - next.enemy.hp, next.lamps, 5 - next.lamps]
        .every(n => Number.isSafeInteger(n) && n >= 0)).toBe(true);
      b = next;
    }
    if (b.proof && b.result === 'won') {
      expect(b.proof.phase).toBe(2);
      expect(b.proof.hit).toBe(true);
      expect(b.proof.count).toBeGreaterThanOrEqual(b.proof.gap);
    }
  }
  expect([...seen].sort()).toEqual(['domain', 'end', 'play', 'potion', 'soul', 'switch']);
});
