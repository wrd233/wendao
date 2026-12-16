import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { decide } from './audit';
import {
  actTomb, cardInfo, collectDeck, createBattle, createTomb, enterTomb, handLimit,
  legalActions, playLimit, rewardTomb, stepBattle, type Battle, type BattleOptions, type Card,
} from './index';

const base: BattleOptions = { seed: 710, mode: 'exam', form: 'flying_sword', playerRank: 6, enemyRank: 1 };
const make = (id: string, uid: number): Card => ({ id, uid, warmth: 0, upgraded: false });
const copies = (id: string, count: number) => Array.from({ length: count }, (_, i) => make(id, i + 1));
const start = (id: string, extra: Partial<BattleOptions> = {}) => createBattle({ ...base, relics: [id], ...extra });
// Local boundary fixtures only. The balance runs use unmodified createBattle results.
function staged(relic: string, ids: string[], extra: Partial<BattleOptions> = {}) {
  const b = start(relic, extra);
  b.hand = ids.map((id, i) => make(id, 100 + i));
  b.nextUid = 200;
  return b;
}
function play(b: Battle, i = 0) {
  const n = stepBattle(b, { type: 'play', uid: b.hand[i].uid });
  expect(n).not.toBe(b);
  return n;
}
const end = (b: Battle) => stepBattle(b, { type: 'end' });
const info = (b: Battle, i = 0) => cardInfo(b, b.hand[i]);

const probes: Record<string, () => void> = {
  reed() {
    const b = start('reed', { deck: copies('strike', 20) });
    expect(b.hand).toHaveLength(6);
    const n = end(b);
    expect(n.hand).toHaveLength(6);
    expect(n.hand[0].uid).toBe(b.hand[0].uid);
    expect(end(n).hand).toHaveLength(5);
  },
  mirror() {
    const b = start('mirror');
    expect(b.block).toBe(6);
    const response = end({ ...b, parry: 8 });
    expect(response.enemy.poise).toBe(b.enemy.poise - 5);
    expect(response.stats.parries).toBe(1);
  },
  flint() {
    const b = start('flint', { deck: copies('ember', 1) });
    expect(b.energy).toBe(4);
    expect(play(b).hand[0].id).toBe('tempered');
    expect(end(b).energy).toBe(3);
    const pair = start('flint', { deck: copies('ember', 2) });
    const first = play(pair, pair.hand.findIndex(c => c.uid === pair.warmedUid));
    const second = play(first, first.hand.findIndex(c => c.id === 'ember'));
    expect(collectDeck(second).map(c => [c.id, c.warmth])).toEqual([['tempered', 2], ['ember', 1]]);
  },
  bell() {
    const b = staged('bell', ['strike']);
    b.enemy.poise = 1;
    expect(play(b).enemy.hp).toBe(play({ ...b, relics: [] }).enemy.hp - 3);
  },
  salve() {
    expect(start('salve', { hp: 24 })).toMatchObject({ hp: 28, block: 8 });
    expect(start('salve', { hp: 25 })).toMatchObject({ hp: 29, block: 0 });
    expect(start('salve', { hp: 79 }).hp).toBe(80);
  },
  bronze() {
    const b = staged('bronze', ['finish']);
    expect(b.lamps).toBe(1);
    expect(play(b).hand).toHaveLength(0);
    expect(play({ ...b, lamps: 5 }).hand).toHaveLength(1);
    expect(start('bronze', { playerRank: 2 }).lamps).toBe(0);
  },
  river() {
    const n = play(staged('river', ['guard', 'strike']));
    expect(n.block).toBe(11);
    expect(play(n).block).toBe(11);
  },
  bone() {
    const b = staged('bone', ['strike'], { hp: 24 });
    expect(info(b).damage).toBe(8);
    expect(info({ ...b, hp: 25 }).damage).toBe(6);
    expect(b.enemy.hp - play(b).enemy.hp).toBe(8);
  },
  knot() {
    const b = staged('knot', ['sunder', 'sunder'], { enemyRank: 3 });
    expect(b.enemy.poise).toBe(b.enemy.maxPoise - 3);
    const n = play(play(b));
    expect(n.stats.interrupts).toBe(1);
    expect(n.energy).toBe(b.energy); // 两次叩石，破定还一气，截蓄另还一气。
  },
  quill() {
    const b = staged('quill', ['strike', 'strike']);
    const n = play(b);
    expect(n.enemy.poise).toBe(b.enemy.poise - 6);
    expect(play(n).enemy.poise).toBe(n.enemy.poise - 5);
  },
  stillCloud() {
    const b = start('stillCloud', { deck: copies('guard', 18) });
    expect(b.hand).toHaveLength(4);
    const n = end(b);
    expect(n.hand.slice(0, 4)).toEqual(b.hand);
    expect(n.hand).toHaveLength(8);
    expect(end(n).draw).toEqual(n.draw);
  },
  cistern() {
    const b = play(staged('cistern', ['guard']));
    expect(end(b).energy).toBe(5);
    expect(end(end(b)).energy).toBe(8);
    expect(end({ ...b, powers: ['poolPact'] }).energy).toBe(5);
    expect(end(b).stats.wastedEnergy).toBe(0);
  },
  twig() {
    const b = staged('twig', ['flying']);
    const n = play(b);
    expect(n.hand).toHaveLength(1);
    expect(n.hand[0].temporary).toBe(true);
    expect(CARDS[n.hand[0].id].form).toBe(b.form);
    expect(CARDS[n.hand[0].id].signature).toBeFalsy();
    expect(collectDeck(n)).toEqual(collectDeck(b));
    expect(play(JSON.parse(JSON.stringify(b)))).toEqual(n);
  },
  bamboo() {
    let b = staged('bamboo', ['strike'], { deck: copies('strike', 15) });
    for (let i = 1; i <= 3; i++) {
      b = play(b);
      expect(b.hand.length).toBe(i === 3 ? 0 : 1);
      expect(b.emptyDraws).toBe(Math.min(i, 2));
    }
    expect(end(b).emptyDraws).toBe(0);
  },
  twins() {
    const b = staged('twins', ['sunder', 'finish', 'chasm', 'chasm', 'guard']);
    b.enemy.poise = 1;
    const n = play(b);
    expect(n.freeUid).toBe(b.hand[2].uid);
    expect(info(n, 1).cost).toBe(0);
    expect(info(n, 2).cost).toBe(3);
    expect(end(n).freeUid).toBeUndefined();
  },
  sheath() {
    let b = staged('sheath', Array<string>(6).fill('breath'));
    const startPoise = b.enemy.poise;
    for (let i = 1; i <= 6; i++) {
      b = play(b);
      expect(b.enemy.poise).toBe(startPoise - (i === 6 ? 7 : 0));
    }
  },
  inkstone() {
    const b = staged('inkstone', ['windPact', 'snowPact']);
    expect(info(b).cost).toBe(Math.floor(CARDS.windPact.cost / 2));
    const n = play(b);
    expect(n.hand).toHaveLength(2);
    expect(info(n).cost).toBe(CARDS.snowPact.cost);
    expect(play(n).hand).toHaveLength(1);
  },
  wedge() {
    const b = start('wedge');
    expect(b.energy).toBe(4);
    expect(end(b).energy).toBe(4);
    expect([...b.draw, ...b.hand].filter(c => c.id === 'ember' && c.borrowed)).toHaveLength(2);
    expect(collectDeck(b).some(c => c.id === 'ember')).toBe(false);
    expect(collectDeck(end(b))).toEqual(collectDeck(b));
  },
  inversion() {
    const b = staged('inversion', ['sunder', 'sunder'], { enemyRank: 3, hp: 50 });
    expect(b.enemy.intent.damage).toBe(44); // 首手锁魂后为三十二，再加三成五，向上取整。
    expect(end(b).hp).toBe(6);
    const n = play(play(b));
    expect(n).toMatchObject({ hp: 60, lamps: 4, enemy: { intent: { damage: 0 } } });
    expect(end(n).hp).toBe(60);
  },
  willow() {
    const b = start('willow', { deck: copies('breath', 20) });
    expect(b.hand).toHaveLength(7);
    expect(handLimit(b)).toBe(7);
    expect(start('willow', { spirits: ['lone'] }).hand).toHaveLength(6);
    expect(playLimit(b)).toBe(8);
    let n = b;
    for (let i = 1; i <= 8; i++) {
      n = play(n);
      expect(n.turn).toBe(i === 8 ? 2 : 1);
    }
    expect(n.stats.overheats).toBe(0);
  },
  cloak() {
    const b = staged('cloak', ['guard']);
    expect(b.block).toBe(14);
    expect(play(b).block).toBe(25);
    let r = enterTomb(createTomb({ ...base, depth: 6, hp: 50, relics: ['cloak'] }), 0);
    for (let i = 0; i < 200 && r.phase === 'battle' && r.battle; i++) r = actTomb(r, decide(r.battle, 'read'));
    expect(r.phase).toBe('reward');
    expect(r.hp).toBeLessThan(r.maxHp);
    for (const pick of [-1, 0]) expect(rewardTomb(r, pick).hp).toBe(r.hp);
  },
  rattle() {
    const b = start('rattle', { secondary: 'heavy_melee' });
    const n = stepBattle(b, { type: 'switch' });
    expect(n.hand).toHaveLength(b.hand.length + 1);
    expect(stepBattle(n, { type: 'switch' })).toBe(n);
  },
  candle() {
    const b = staged('candle', ['finish']);
    expect(play({ ...b, lamps: 5 }).lamps).toBe(2);
    expect(play(b).lamps).toBe(0);
  },
  silk() {
    const b = staged('silk', ['frost', 'comet', 'strike']);
    expect(end(b).block).toBe(4);
    expect(end({ ...b, relics: [] }).block).toBe(0);
  },
  jar() {
    const b = staged('jar', ['sunder']);
    b.enemy.poise = 1;
    expect(play(b).enemy.poison).toBe(3);
    b.enemy.poison = 17;
    expect(play(b).enemy.poison).toBe(18);
  },
  kite() {
    const b = staged('kite', ['shock']);
    expect(play(b).block).toBe(0);
    b.enemy.shock = 3;
    expect(play(b).block).toBe(2);
  },
  pearl() {
    const b = staged('pearl', ['flying']);
    expect(play(b).enemy.poise).toBe(b.enemy.poise - 4);
    expect(play(staged('pearl', ['strike'])).enemy.poise).toBe(b.enemy.poise - 5);
  },
};

describe('古器逐件实触发', () => {
  it('目录每一件均有可执行钩子对照', () => {
    expect(Object.keys(probes).sort()).toEqual(Object.keys(RELICS).sort());
    expect(Object.keys(probes).length).toBeGreaterThanOrEqual(24);
  });
  for (const [id, probe] of Object.entries(probes)) it(RELICS[id]?.name ?? id, probe);
});

it('照影反击破定既已截断蓄力，不能仍受原蓄力伤害或同时记两次后相实证', () => {
  const b = start('mirror', { enemyRank: 3, proofGap: 2 });
  b.proof = { phase: 2, hit: true, gap: 2, count: 0 };
  b.enemy.poise = 5;
  b.parry = 8;
  const n = end(b);
  expect(n.stats).toMatchObject({ interrupts: 1, breaks: 1, parries: 1, taken: 0 });
  expect(n.proof?.count).toBe(1);
  expect(n.hp).toBe(b.hp);
});

it('第六十合仍能获胜，但拖至回合末未分胜负必败，不开启下一合', () => {
  const b = staged('cistern', ['strike']);
  b.turn = 59;
  const last = end(b);
  expect(last.turn).toBe(60);
  expect(last.result).toBe('playing');
  const lost = end(last);
  expect(lost).toMatchObject({ turn: 60, result: 'lost' });
  expect(legalActions(lost)).toEqual([]);
  expect(end(lost)).toBe(lost);
  const win = end({ ...last, enemy: { ...last.enemy, hp: 1, poison: 2 } });
  expect(win).toMatchObject({ turn: 60, result: 'won' });
});
