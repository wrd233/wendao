import { describe, expect, it } from 'vitest';
import {
  cardInfo, collectDeck, createBattle, diagnose, legalActions, starterDeck, stepBattle,
  type Battle, type BattleAction, type BattleOptions, type Card,
} from './index';
import { cohort, decide, exam, forms } from './audit';

function duel(options: Partial<BattleOptions> = {}) {
  return createBattle({ mode: 'exam', form: 'flying_sword', playerRank: 4, enemyRank: 2, seed: 4209, ...options });
}
function slips(ids: string[], offset = 1): Card[] {
  return ids.map((id, i) => ({ id, uid: i + offset, upgraded: false, warmth: 0 }));
}

// Construct known hands only in mechanical unit tests. None of these helpers
// enter the balance reports or the checks of actual authored trial solutions.
function staged(ids: string[], options: Partial<BattleOptions> = {}): Battle {
  const b = duel(options);
  return {
    ...b, hand: slips(ids), draw: slips(['strike', 'guard', 'guard', 'strike', 'guard'], 20),
    discard: [], exhaust: [], nextUid: 100, block: 0, energy: 3,
    enemy: { ...b.enemy, hp: 250, maxHp: 250, block: 0, poise: 40, maxPoise: 40, basePoise: 40 },
  };
}
function play(b: Battle, id: string) {
  const card = b.hand.find(c => c.id === id);
  if (!card) throw Error('掌中无牌：' + id);
  const next = stepBattle(b, { type: 'play', uid: card.uid });
  if (next === b) throw Error('此牌不可打：' + id);
  return next;
}
const end = (b: Battle) => stepBattle(b, { type: 'end' });
const all = (b: Battle) => [...b.hand, ...b.draw, ...b.discard, ...b.exhaust];

describe('同一盘棋，落子可查', () => {
  it.each(forms)('%s：真实洗牌与每步读档重放一致，行动不篡改输入', form => {
    const seeds = cohort(0, 5);
    const openers = seeds.map(seed => createBattle(exam(form, 5, seed)).hand.map(c => c.id).join(':'));
    expect(new Set(openers).size).toBeGreaterThan(1);
    const opts = exam(form, 5, seeds[0]);
    const untouched = structuredClone(opts);
    let b = createBattle(opts);
    const actions: BattleAction[] = [];
    while (b.result === 'playing') {
      const snapshot = structuredClone(b);
      const a = decide(b, 'read');
      expect(legalActions(b)).toContainEqual(a);
      actions.push(a);
      const next = stepBattle(b, a);
      expect(b).toEqual(snapshot);
      expect(new Set(all(next).map(c => c.uid)).size).toBe(all(next).length);
      expect(next.hand.length).toBeLessThanOrEqual(8);
      expect(next.energy).toBeGreaterThanOrEqual(0);
      expect(next.lamps).toBeGreaterThanOrEqual(0);
      expect(next.lamps).toBeLessThanOrEqual(5);
      expect(actions.length).toBeLessThan(400);
      b = next;
    }
    const replay = actions.reduce((state, action) => stepBattle(JSON.parse(JSON.stringify(state)), action), createBattle(opts));
    expect(replay).toEqual(b);
    expect(opts).toEqual(untouched);
    expect(legalActions(b)).toEqual([]);
    expect(end(b)).toBe(b);
    expect(diagnose(b).length).toBeGreaterThan(0);
    expect(diagnose(b).join('')).not.toMatch(/[a-zA-Z]|账本|遥测|数值面板/);
  });

  it('返匣只洗尘剑；散意不跟着回掌，生成的飞剑不进入下一场', () => {
    const origin = staged(['breath', 'strike', 'wind', 'guard']);
    const b = play(play(play(origin, 'breath'), 'wind'), 'flying');
    expect(b.exhaust.map(c => c.id)).toEqual(['breath', 'flying']);
    expect(b.discard.some(c => c.id === 'wind')).toBe(true);
    expect(collectDeck(b).map(c => c.id).sort()).toEqual(all(origin).map(c => c.id).sort());
    const after = end(end(b));
    expect(after.exhaust.map(c => c.id)).toEqual(['breath', 'flying']);
    expect([...after.draw, ...after.hand, ...after.discard].some(c => c.id === 'breath')).toBe(false);
    expect(all(after).map(c => c.uid).sort()).toEqual(all(b).map(c => c.uid).sort());
  });

  it('伪造牌号、越界丹囊、欠气出牌和重复扣牌均无效', () => {
    const b = staged(['finish', 'strike']);
    const one = { ...b, energy: 1 };
    const used = play(one, 'strike');
    expect(stepBattle(one, { type: 'play', uid: 1 })).toBe(one);
    expect(stepBattle(used, { type: 'play', uid: 2 })).toBe(used);
    expect(stepBattle(b, { type: 'play', uid: 997 })).toBe(b);
    expect(stepBattle(b, { type: 'potion', slot: -1 })).toBe(b);
    expect(stepBattle(b, { type: 'potion', slot: 2 })).toBe(b);
  });
});

describe('节拍与反制', () => {
  it('恰好叩尽定力才截蓄力；返气一、抽一，空门下第二剑不再返还', () => {
    const b = staged(['sunder', 'strike', 'finish']);
    b.enemy.intent = { ...b.enemy.intent, kind: 'charge', damage: 60 };
    b.enemy.poise = 11;
    const missed = play({ ...b, enemy: { ...b.enemy, poise: 12 } }, 'sunder');
    expect(missed.enemy.open).toBe(false);
    expect(missed.enemy.poise).toBe(1);
    expect(missed.energy).toBe(2);
    const opened = play(b, 'sunder');
    expect(opened.enemy.open).toBe(true);
    expect(opened.energy).toBe(3);
    expect(opened.draw.length).toBe(b.draw.length - 1);
    expect(opened.stats.breaks).toBe(1);
    expect(opened.stats.interrupts).toBe(1);
    const follow = play(opened, 'strike');
    expect(follow.energy).toBe(2);
    expect(follow.draw.length).toBe(opened.draw.length);
    expect(follow.stats.breaks).toBe(1);
    expect(opened.enemy.hp - follow.enemy.hp).toBeGreaterThan(b.enemy.hp - play(b, 'strike').enemy.hp);
    expect(end(opened).hp).toBe(b.hp);
    expect(end(missed).hp).toBeLessThan(b.hp);
    expect(end(opened).enemy.open).toBe(false);
    expect(end(opened).enemy.fortified).toBe(true);
  });

  it('五盏只抵一费，只放一次残影；纯守掉灯，精英有逐合压力', () => {
    const b = staged(['finish', 'guard', 'strike'], { elite: true });
    const full = { ...b, lamps: 5 };
    expect(cardInfo(full, full.hand[0]).cost).toBe(1);
    expect(cardInfo(b, b.hand[0]).cost).toBe(2);
    const echo = play(full, 'finish');
    expect(echo.energy).toBe(2);
    expect(echo.stats.echoes).toBe(1);
    expect(echo.enemy.hp).toBeLessThan(play(b, 'finish').enemy.hp);
    expect(play(echo, 'strike').stats.echoes).toBe(1);
    const guard = end(play({ ...b, lamps: 4 }, 'guard'));
    expect(guard.lamps).toBe(2);
    expect(end(end(guard)).enemy.pressure).toBeGreaterThan(0);
  });

  it('三成血的先手孤勇加四削定，不给第二剑；高一血不触发', () => {
    const b = staged(['strike', 'strike'], { hp: 24, maxHp: 80 });
    const first = play(b, 'strike');
    const plain = play({ ...b, hp: 25 }, 'strike');
    expect(plain.enemy.poise - first.enemy.poise).toBe(4);
    expect(first.enemy.poise - play(first, 'strike').enemy.poise).toBe(5);
    expect(first.stats.desperate).toBe(1);
  });

  it.each([2, 6, 7])('全零费并连抽也必须收束：第 %i 阶', rank => {
    let b = staged(Array(5).fill('swallow'), { enemyRank: rank });
    b.draw = slips(Array(20).fill('swallow'), 20);
    b.enemy.poise = b.enemy.maxPoise = b.enemy.basePoise = 200;
    for (let i = 1; i <= 10; ++i) b = play(b, 'swallow');
    expect(b.stats.overheats).toBe(0);
    b = play(b, 'swallow');
    expect(b.stats.overheats).toBeGreaterThan(0);
    expect(b.hp).toBeLessThan(b.maxHp);
    let count = 11;
    while (b.turn === 1 && b.result === 'playing' && count < 16) {
      b = play(b, 'swallow');
      ++count;
    }
    expect(count).toBe(rank < 6 ? 14 : 12);
    expect(b.turn).toBe(2);
  });
});

describe('五种兵形并非只换名字', () => {
  it('游龙唤两剑零费连打，以余手过合', () => {
    const b = play(staged(['volley']), 'volley');
    expect(b.hand.filter(c => c.id === 'flying')).toHaveLength(2);
    const used = play(play(b, 'flying'), 'flying');
    expect(used.energy).toBe(2);
    expect(used.enemy.hp).toBeLessThan(b.enemy.hp);
  });
  it('抱山蓄势后断岳更快开门，强化只归下一剑', () => {
    const b = staged(['focus', 'cleave'], { form: 'heavy_melee' });
    b.enemy.poise = 19;
    const focused = play(b, 'focus');
    expect(focused.focused).toBe(true);
    const cleave = play(focused, 'cleave');
    expect(cleave.enemy.open).toBe(true);
    expect(cleave.focused).toBe(false);
    expect(play(b, 'cleave').enemy.open).toBe(false);
  });
  it('感电可先蓄后引，同一张九霄引打出不同结果', () => {
    const b = staged(['shock', 'thunder'], { form: 'thunder_cast' });
    const charged = play(b, 'shock');
    expect(charged.enemy.shock).toBe(2);
    const hit = play(charged, 'thunder');
    expect(hit.enemy.shock).toBe(0);
    expect(charged.enemy.hp - hit.enemy.hp).toBeGreaterThan(b.enemy.hp - play(b, 'thunder').enemy.hp);
  });
  it('墨毒可取作护身，也可殉爆，不凭空白得', () => {
    const b = staged(['venom', 'distill', 'burst'], { form: 'venom_aura' });
    const poisoned = play(b, 'venom');
    expect(poisoned.enemy.poison).toBe(3);
    expect(play(poisoned, 'distill').block).toBeGreaterThan(play(b, 'distill').block);
    const hit = play(poisoned, 'burst');
    expect(hit.enemy.poison).toBe(0);
    expect(poisoned.enemy.hp - hit.enemy.hp).toBeGreaterThan(b.enemy.hp - play(b, 'burst').enemy.hp);
  });
  it('悬枢可留至下合，也可蓄星照影反打', () => {
    const b = staged(['orbit', 'reflect'], { form: 'orbit_array' });
    b.enemy.intent = { ...b.enemy.intent, kind: 'attack', damage: 16 };
    expect(end(b).hand.some(c => c.id === 'orbit' && c.uid === 1)).toBe(true);
    const charged = play(b, 'orbit');
    expect(charged.stars).toBe(2);
    const poised = play(charged, 'reflect');
    expect(poised.parry).toBeGreaterThan(0);
    const after = end(poised);
    expect(after.stats.parries).toBe(1);
    expect(after.enemy.hp).toBeLessThan(poised.enemy.hp);
  });
  it('五个首发牌库均有不同专门牌，实例不能别名共享', () => {
    const decks = forms.map(form => starterDeck(form));
    expect(new Set(decks.map(d => d.map(c => c.id).join(':'))).size).toBe(5);
    expect(starterDeck(forms[0])[0]).not.toBe(decks[0][0]);
  });
});

describe('剑格与剑匣边界', () => {
  it('饮血只认亲手破定；器魂先破不能代取血气', () => {
    const b = staged(['sunder'], { spirits: ['blood'], soul: true, hp: 37 });
    b.enemy.poise = 5;
    expect(play(b, 'sunder').hp).toBe(41);
    const assist = stepBattle(b, { type: 'soul' });
    expect(assist.enemy.open).toBe(true);
    expect(assist.hp).toBe(37);
    expect(play(assist, 'sunder').hp).toBe(37);
  });
  it('九雷铭给首枚金简，惊蛰减费引电不重复，双格只给首枚额外削定', () => {
    const b = staged(['finish', 'finish'], { spirits: ['thunder', 'blood'], playerRank: 6, inscription: 9 });
    const seen = cardInfo(b, b.hand[0]);
    expect(seen.cost).toBe(1);
    expect(seen.damage).toBe(15);
    expect(seen.poise).toBe(7);
    const next = play(b, 'finish');
    expect(next.enemy.shock).toBe(2);
    expect(cardInfo(next, next.hand[0])).toMatchObject({ cost: 2, damage: 12, poise: 5 });
    expect(play(next, 'finish').enemy.shock).toBe(2);
  });
  it('孤鸿在空门才增伤，满手时生成的剑散意而不挤走原牌', () => {
    const b = staged(['volley', 'strike', 'guard', 'guard', 'guard', 'guard', 'guard'], { spirits: ['lone'] });
    const plain = { ...b, spirits: [] };
    expect(cardInfo(b, b.hand[1]).damage).toBe(cardInfo(plain, b.hand[1]).damage);
    b.enemy.open = true;
    expect(cardInfo(b, b.hand[1]).damage).toBeGreaterThan(cardInfo(plain, b.hand[1]).damage);
    const after = play(b, 'volley');
    expect(after.hand).toHaveLength(7);
    expect(after.exhaust.filter(c => c.id === 'flying')).toHaveLength(1);
    expect(collectDeck(after)).toEqual(collectDeck(b));
  });
  it('雷电与余毒同样受定力空门约束，不能绕过稳态减伤', () => {
    for (const linger of [{ shock: 3 }, { poison: 8 }]) {
      const b = staged(['guard']);
      const steady = end({ ...b, enemy: { ...b.enemy, ...linger } });
      const exposed = end({ ...b, enemy: { ...b.enemy, ...linger, open: true, poise: 0 } });
      expect(b.enemy.hp - steady.enemy.hp).toBe(6);
      expect(b.enemy.hp - exposed.enemy.hp).toBe(12);
    }
  });
});
