import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { createBattle, createTrial, legalActions, stepBattle, type Battle, type BattleOptions } from './index';
import { freshCard } from './pack';
import { energyLimit, projectCard, projectGuard } from './projection';

function table(id: string, options: Partial<BattleOptions> = {}) {
  const b = createBattle({
    seed: 13001, mode: 'exam', playerRank: 7, enemyRank: 1, form: 'flying_sword', ...options,
  });
  b.hand = [freshCard(id, 100)];
  b.nextUid = 101;
  return b;
}

function charged(b: Battle, poise = 8) {
  b.enemy.intent = { ...b.enemy.intent, kind: 'charge', damage: 18 };
  b.enemy.poise = poise;
  return b;
}

function compare(b: Battle, uid = 100) {
  const before = JSON.stringify(b);
  const p = projectCard(b, uid);
  if (!p) throw Error('此简应可打出：' + uid);
  expect(JSON.stringify(projectCard(b, uid))).toBe(JSON.stringify(p));
  expect(JSON.stringify(b)).toBe(before);
  const actual = stepBattle(b, { type: 'play', uid });
  expect(JSON.stringify(p.next)).toBe(JSON.stringify(actual));
  expect(JSON.stringify(b)).toBe(before);
  // Never simulate the next enemy after an automatic end.
  const settled = actual.turn === b.turn ? stepBattle(actual, { type: 'end' }) : actual;
  expect([p.blocked, p.endHp, p.endResult, p.damageTaken + p.emberDamage]).toEqual([
    settled.stats.blocked - b.stats.blocked, settled.hp, settled.result,
    settled.stats.taken - p.immediate.stats.taken,
  ]);
  if (!p.autoEnded) {
    expect([p.enemyHpLoss, p.stanceLoss, p.shieldGain, p.breaks, p.interrupts]).toEqual([
      b.enemy.hp - actual.enemy.hp, b.enemy.poise - actual.enemy.poise, actual.block - b.block,
      actual.stats.breaks > b.stats.breaks, actual.stats.interrupts > b.stats.interrupts,
    ]);
  }
  return p;
}

describe('问剑预演与实战同源', () => {
  it.each(['exam', 'tomb'] as const)('%s：全百一十简逐张对照，含升级、残影、心法与古器', mode => {
    const relics = Object.keys(RELICS);
    const cards = Object.values(CARDS);
    expect(cards).toHaveLength(110);
    for (const [i, card] of cards.entries()) for (const upgraded of [false, true]) {
      const b = table(card.id, {
        mode, seed: 4200 + i, form: card.form === 'common' ? 'flying_sword' : card.form,
        enemyRank: i % 7 + 1, playerRank: upgraded ? 7 : 1,
        relics: upgraded ? [relics[i % relics.length], 'bell', 'twig', 'kite'] : [],
        spirits: upgraded ? ['breaker', 'thunder'] : [], inscription: 4,
        powers: upgraded ? ['windPact', 'ironPact', 'lakePact', 'mingwangSeal'] : [],
        proofGap: mode === 'exam' ? i % 3 : undefined,
      });
      b.hand[0].upgraded = upgraded;
      if (upgraded) {
        b.hand.push(freshCard('ember', b.nextUid++));
        b.lamps = 5;
        b.stars = 4;
        b.enemy.poison = 8;
        b.enemy.shock = 4;
        b.enemy.block = i % 6;
        b.enemy.poise = 7;
        b.block = 5;
        b.focused = true;
        b.stats.plays = 5;
      }
      compare(b);
    }
  });

  it('五试依次穷举可出牌；初始可用剑气与返气分开', () => {
    for (let id = 1; id <= 5; id++) {
      const origin = createTrial(id);
      expect(energyLimit(origin)).toBe(origin.energy);
      const pending = [origin];
      while (pending.length) {
        const b = pending.pop()!;
        for (const action of legalActions(b)) {
          if (action.type === 'play') compare(b, action.uid);
          pending.push(stepBattle(b, action));
        }
      }
    }
    const b = table('breath', { relics: ['flint', 'wedge', 'cistern'] });
    expect(energyLimit(b)).toBe(5);
    const added = compare(b).next;
    expect(added.energy).toBeGreaterThan(energyLimit(added));
    expect(energyLimit(stepBattle(added, { type: 'end' }))).toBe(4);
  });

  it('缺气、过期牌号和残局不产生预演；减费只跟这一张', () => {
    const b = table('finish');
    b.hand.push(freshCard('finish', 101));
    b.energy = 0;
    b.freeUid = 100;
    expect(projectCard(b, 101)).toBeNull();
    expect(projectCard(b, -1)).toBeNull();
    expect(projectCard({ ...b, result: 'won' }, 100)).toBeNull();
    expect(projectCard(compare(b).next, 100)).toBeNull();
  });

  it('洗牌、枯木生枝和新简编号均不前移；修改返回值也不触及实局', () => {
    const b = table('swallow', { relics: ['twig'], spirits: ['blood'] });
    b.discard = b.draw;
    b.draw = [];
    const before = JSON.stringify(b);
    const p = compare(b);
    expect(p.next.rng).not.toBe(b.rng);
    expect(p.next.nextUid).toBeGreaterThan(b.nextUid);
    p.next.hand[0].warmth++;
    p.next.enemy.intent.damage++;
    p.next.relics.length = p.next.spirits.length = 0;
    expect(JSON.stringify(b)).toBe(before);
  });
});

describe('眼下这一剑与随后收剑分开读', () => {
  it('敌护盾、两段剑证与致命一击均按实扣，不将打倒误报为破定', () => {
    const b = table('sunder');
    b.enemy.block = 20;
    b.enemy.poise = 11;
    expect(compare(b)).toMatchObject({ enemyHpLoss: 0, stanceLoss: 11, breaks: true, interrupts: false, incoming: 12 });
    const proof = table('cleave', { proofGap: 1 });
    proof.enemy.hp = Math.ceil(proof.enemy.maxHp / 2) + 1;
    expect(compare(proof).enemyHpLoss).toBe(1);
    const fatal = charged(table('cleave'));
    fatal.enemy.hp = 4;
    expect(compare(fatal)).toMatchObject({ enemyHpLoss: 4, stanceLoss: 0, breaks: false, interrupts: false, incoming: 0 });
  });

  it('五灯残影第二击才破定，断舌铃补伤、活绳结返气均体现', () => {
    const b = charged(table('finish', { relics: ['bell', 'knot'] }), 7);
    b.lamps = 5;
    b.enemy.block = 4;
    expect(compare(b)).toMatchObject({
      enemyHpLoss: 17, stanceLoss: 7, breaks: true, interrupts: true, incoming: 0, fullyBlocked: false,
      next: { energy: 4, stats: { echoes: 1 } },
    });
  });

  it('破护时奇数护盾向下折半，缺几护不等于失几血；可用实局复核最少补量', () => {
    const b = table('guard');
    b.block = 2;
    b.enemy.intent = { ...b.enemy.intent, kind: 'disrupt', damage: 10 };
    const p = compare(b);
    expect(p).toMatchObject({ shieldGain: 9, blocked: 5, missingShield: 9, damageTaken: 5, fullyBlocked: false });
    const withShield = (extra: number) => stepBattle({ ...p.next, block: p.next.block + extra }, { type: 'end' });
    expect(withShield(p.missingShield).hp).toBe(b.hp);
    expect(withShield(p.missingShield - 1).hp).toBe(b.hp - 1);
  });

  it('弹反、墨毒与积雷会在收剑后截蓄；不能提前宣称已破或全挡', () => {
    const wax = charged(table('waxMoon', { relics: ['mirror'] }), 5);
    const cloud = charged(table('guard'), 7);
    cloud.enemy.shock = 3;
    cloud.enemy.poison = 6;
    for (const b of [wax, cloud]) expect(compare(b)).toMatchObject({
      stanceLoss: 0, breaks: false, interrupts: false, fullyBlocked: false,
      endBreaks: true, endInterrupts: true, incoming: 0, damageTaken: 0,
    });
    wax.enemy.hp = 1;
    expect(compare(wax)).toMatchObject({ endResult: 'won', endBreaks: false, incoming: 0 });
  });

  it('余烬、主动舍血、过量伤害均不计入挡伤，灼掌先败则没有敌袭', () => {
    const b = table('burn');
    expect(compare(b)).toMatchObject({ blocked: 9, damageTaken: 3, emberDamage: 4, endHp: 73 });
    expect(compare({ ...b, hp: 3 })).toMatchObject({ incoming: 0, blocked: 0, damageTaken: 0, emberDamage: 3, endResult: 'lost' });
    expect(compare(table('molt'))).toMatchObject({ damageTaken: 5, emberDamage: 0, endHp: 72 });
    expect(compare(table('guard', { hp: 2 }))).toMatchObject({ damageTaken: 2, missingShield: 3, endResult: 'lost' });
  });

  it('折柳令强制收剑只结一次；护盾消失或定力重置前留下即时预演', () => {
    const guard = table('guard', { relics: ['willow'] });
    guard.block = 3;
    guard.plays = 7;
    expect(projectGuard(guard)).toMatchObject({ incoming: 12, blocked: 3, missingShield: 9 });
    expect(compare(guard)).toMatchObject({
      autoEnded: true, shieldGain: 9, immediate: { block: 12 }, next: { block: 0, turn: 2 },
      incoming: 12, blocked: 12, fullyBlocked: true, endHp: 80,
    });
    const cut = charged(table('sunder', { relics: ['willow'] }));
    cut.plays = 7;
    expect(compare(cut)).toMatchObject({
      autoEnded: true, enemyHpLoss: 3, stanceLoss: 8, breaks: true, interrupts: true,
      immediate: { enemy: { poise: 0 } }, next: { enemy: { poise: 21, open: false } }, incoming: 0,
    });
  });
});
