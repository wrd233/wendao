import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { SET_POWERS, SIGNATURES } from '../../data/swordDeck/signatures';
import {
  cardInfo, collectDeck, createBattle, handLimit, legalActions, stepBattle,
  type Battle, type BattleOptions, type Card,
} from './index';

const base: BattleOptions = { mode: 'exam', seed: 7181, form: 'flying_sword', enemyRank: 4, playerRank: 6 };
const slip = (id: string, uid: number): Card => ({ uid, id, warmth: 0, upgraded: false });
const piles = (b: Battle) => [...b.hand, ...b.draw, ...b.discard, ...b.exhaust];

// Fixed hands exercise one interaction at a time. The paired combat audit
// uses unmodified deals, no fixtures or injections from this suite.
function table(ids: string[], opts: Partial<BattleOptions> = {}) {
  const b = createBattle({ ...base, ...opts });
  b.hand = ids.map((id, i) => slip(id, 100 + i));
  b.draw = Array.from({ length: 15 }, (_, i) => slip('strike', 200 + i));
  b.nextUid = 300;
  b.energy = 9;
  b.enemy.hp = b.enemy.maxHp = 900;
  b.enemy.poise = b.enemy.maxPoise = b.enemy.basePoise = 100;
  b.enemy.intent = { ...b.enemy.intent, damage: 0, block: 0, kind: 'defend' };
  return b;
}

function play(b: Battle, id: string) {
  const card = b.hand.find(c => c.id === id);
  if (!card) throw new Error('缺简：' + id);
  const after = stepBattle(b, { type: 'play', uid: card.uid });
  expect(after).not.toBe(b);
  return after;
}
const end = (b: Battle) => stepBattle(b, { type: 'end' });
const info = (b: Battle, id: string) => cardInfo(b, b.hand.find(c => c.id === id)!);

describe('名器随身，套印先明', () => {
  it('十印各入真手，携过一战不复制；无关器物、重号与试图混入套印的普通简无效', () => {
    for (const id of Object.values(SIGNATURES)) {
      const options = { ...base, signatures: [id, id, 'strike', 'unknown'], powers: ['strike', 'unknown'] };
      const b = createBattle(options);
      expect(b.powers).toEqual([]);
      expect(b.hand[0].id).toBe(id);
      const next = play(b, id);
      const carry = collectDeck(next);
      expect(carry).toHaveLength(12);
      const again = createBattle({ ...options, deck: carry });
      expect(again.hand[0].id).toBe(id);
      expect(collectDeck(again).filter(c => c.id === id)).toHaveLength(1);
    }
    const cloud = createBattle({ ...base, signatures: ['cloudSplit'], lockId: 'sunder' });
    expect(cloud.hand.slice(0, 2).map(c => c.id)).toEqual(['sunder', 'cloudSplit']);
    const n = play(cloud, 'cloudSplit');
    expect(n.energy).toBe(cloud.energy);
    expect(n.hand.filter(c => c.id === 'flying')).toHaveLength(2);
    expect(n.stats.scattered).toBe(1);
  });

  it('五大套印只在各自节点触发；首剑、首金简、首护身分开，不抢墨砚', () => {
    const powers = [...Object.values(SET_POWERS), 'qingmingSeal'];
    const b = table(['guard', 'guard', 'strike', 'finish', 'finish', 'windPact'], { powers, relics: ['inkstone'] });
    expect(b.powers).toHaveLength(5);
    expect(b.stars).toBe(2);
    const sheltered = play(play(b, 'guard'), 'guard');
    expect(sheltered.enemy.poison).toBe(3);
    const cut = play(sheltered, 'strike');
    expect(cut.enemy.shock).toBe(0);
    const twin = play(play(cut, 'finish'), 'finish');
    expect(twin.block).toBe(24);
    expect(twin.enemy.shock).toBe(2);
    expect(twin.hand.filter(c => c.id === 'flying')).toHaveLength(1);
    expect(info(twin, 'windPact').cost).toBe(0);
    const again = end(play(twin, 'windPact'));
    expect(again.stars).toBe(4);
    expect(again.powers).toContain('windPact');
    expect(play(again, 'strike').hand.some(c => c.id === 'flying')).toBe(true);
  });
});

describe('常驻心法与局中剑理', () => {
  it('十二种心法逐一道破：只在出牌后生效，收剑不散，重学不叠，常驻不占下一场', () => {
    const pacts = Object.values(CARDS).filter(c => c.kind === 'power' && !c.seal);
    expect(pacts).toHaveLength(12);
    for (const { id } of pacts) {
      const b = table([id, id, 'strike']);
      const first = play(b, id);
      expect(b.powers).toEqual([]);
      expect(first.powers).toEqual([id]);
      const duplicate = play(first, id);
      expect(duplicate.hand).toHaveLength(2);
      expect(duplicate.stats.scattered).toBe(0);
      const next = end(JSON.parse(JSON.stringify(duplicate)));
      expect(next.powers).toEqual([id]);
      expect(collectDeck(next)).toEqual(collectDeck(b));
      expect(createBattle({ ...base, deck: collectDeck(next) }).powers).toEqual([]);
    }
  });

  it('游龙：三次散意仅前二次续简；零气伤害只在空门翻倍，散意与连打分开计', () => {
    let b = play(table(['windPact', 'flying', 'flying', 'flying', 'current', 'chase']), 'windPact');
    const before = info(b, 'current');
    for (let i = 0; i < 3; i++) b = play(b, 'flying');
    expect(b.block).toBe(6);
    expect(b.draw).toHaveLength(13);
    expect(info(b, 'current').damage).toBe(Math.floor((10 + 6) * .75));
    expect(info(b, 'current').damage).toBeGreaterThan(before.damage);
    expect(info(b, 'chase').poise).toBe(4 + 2 * 4);
    expect(end(b).scatterCount).toBe(0);
    const s = play(table(['snowPact', 'flying', 'strike']), 'snowPact');
    expect(info(s, 'flying').damage).toBe(3);
    s.enemy.open = true;
    expect(info(s, 'flying').damage).toBe(12);
    expect(info(s, 'strike').damage).toBe(13);
  });

  it('斩岳：按未被来剑消耗的护身留山，反震取出招前的护身；蓄势耗尽余气不能吞破定返气', () => {
    const b = table(['guard', 'toll'], { powers: ['rockPact', 'ironPact'] });
    b.enemy.intent.damage = 3;
    const n = play(b, 'guard');
    expect(n.enemy.poise).toBe(96);
    expect(n.attacked).toBe(false);
    expect(info(n, 'toll')).toMatchObject({ damage: 6, poise: 8 });
    expect(end(n).block).toBe(3);
    const ready = play(table(['focus', 'abyss'], { powers: ['peakPact'] }), 'focus');
    ready.energy = 3;
    ready.enemy.poise = 22;
    expect(info(ready, 'abyss')).toMatchObject({ damage: 30, poise: 22 });
    const finish = play(ready, 'abyss');
    expect(finish.energy).toBe(1);
    expect(finish.stats.breaks).toBe(1);
    expect(finish.focused).toBe(false);
  });

  it('引雷：满五自动落雷才抽牌，主动引爆保留一半；一次野火不会把破定后新抽的伤牌一并温养', () => {
    const b = table(['cloudPact', 'spark', 'thunder']);
    b.enemy.shock = 3;
    const n = play(play(b, 'cloudPact'), 'spark');
    expect(n.enemy.shock).toBe(0);
    expect(n.draw.length).toBe(b.draw.length - 1);
    n.enemy.shock = 4;
    const burst = play(n, 'thunder');
    expect(burst.enemy.shock).toBe(2);
    expect(burst.draw.length).toBe(n.draw.length);
    const fire = table(['wildfire', 'ember', 'ember'], { relics: ['flint'], powers: ['emberPact'] });
    fire.enemy.poise = 1;
    fire.draw[0] = slip('ember', 200);
    fire.hand[1] = { ...fire.hand[1], seedEmber: true, warmth: 1 };
    expect(info(fire, 'wildfire').damage).toBe(18);
    const warmed = play(fire, 'wildfire');
    expect(warmed.hand.map(c => c.warmth)).toEqual([3, 1, 0]);
    expect(warmed.stats).toMatchObject({ seedTempered: 1, tempered: 1 });
    expect(warmed.hand[0].seedEmber).toBeUndefined();
    expect(warmed.enemy.shock).toBe(0);
    const paid = play(warmed, 'ember');
    expect(paid.energy).toBe(warmed.energy);
    expect(paid.enemy.shock).toBe(2);
    expect(paid.stats.seedTempered).toBe(1);
  });

  it('千蛊：满十八毒，破定回六；舍血按实付蓄下剑，未舍血不能白拿剑气', () => {
    const poison = table(['swarm', 'burst'], { powers: ['poisonPact'], hp: 44 });
    poison.enemy.poison = 11;
    poison.enemy.poise = 2;
    const doubled = play(poison, 'swarm');
    expect(doubled.enemy.poison).toBe(18);
    const burst = play(doubled, 'burst');
    expect(burst.enemy.poison).toBe(9);
    expect(burst.hp).toBe(50);
    const blood = table(['ritual', 'molt', 'strike'], { powers: ['shellPact'], hp: 6 });
    const ready = play(play(blood, 'ritual'), 'molt');
    expect(ready).toMatchObject({ hp: 1, energy: 11, bloodEdge: 12 });
    expect(info(ready, 'strike').damage).toBeGreaterThan(info(blood, 'strike').damage);
    expect(play(ready, 'strike').bloodEdge).toBe(0);
    expect(end(ready).bloodEdge).toBe(0);
    const dry = table(['ritual'], { hp: 1, powers: ['shellPact'] });
    expect(info(dry, 'ritual').description).toContain('不舍不回');
    expect(play(dry, 'ritual')).toMatchObject({ hp: 1, energy: dry.energy, bloodEdge: 0 });
  });

  it('周天：留气不翻倍、留简逐合长势但再次洗入须重养；见招照影，敌未出手则改蓄星', () => {
    const b = table(['comet'], { powers: ['moonPact', 'poolPact'], relics: ['cistern'] });
    const n = end(b);
    expect(n.energy).toBe(12);
    expect(info(n, 'comet')).toMatchObject({ cost: 0, damage: 8 });
    const again = end(n);
    expect(info(again, 'comet')).toMatchObject({ cost: 0, damage: 10 });
    expect(collectDeck(again)).toEqual(collectDeck(b));
    expect(play(again, 'comet').discard.find(c => c.id === 'comet')?.held).toBeUndefined();
    const lake = table(['moonlake', 'zenith'], { powers: ['lakePact'] });
    const peace = play(lake, 'moonlake');
    expect(peace.stars).toBe(3);
    expect(info(peace, 'zenith')).toMatchObject({ damage: 17, poise: 15 });
    expect(play(peace, 'zenith').stars).toBe(0);
    lake.enemy.intent.damage = 7;
    const answer = end(play(lake, 'moonlake'));
    expect(answer.enemy.hp).toBe(895);
    expect(answer.enemy.poise).toBe(93);
    expect(answer.hp).toBe(lake.hp);
  });

  it('易兵折价后再破定，双鱼与星轨两次减免的携档顺序也须一致', () => {
    const start = createBattle({ ...base, seed: 17, enemyRank: 1, form: 'heavy_melee', secondary: 'orbit_array',
      relics: ['twins'], deck: Array.from({ length: 10 }, (_, i) => slip('sunder', i + 1)) });
    let b = stepBattle(end(start), { type: 'switch' });
    for (let strike = 0; strike < 2; strike++) {
      const paid = b.hand.find(c => c.uid !== b.discountUid)!;
      const input = { type: 'play', uid: paid.uid } as const;
      const resumed = stepBattle(JSON.parse(JSON.stringify(b)), input);
      b = stepBattle(b, input);
      expect(JSON.stringify(resumed)).toBe(JSON.stringify(b));
    }
    expect(b.discountUid).toBe(8);
    expect(b.freeUid).toBe(4);
    expect(b.hand.filter(c => cardInfo(b, c).cost === 0)).toHaveLength(2);
  });

  it('百十简全量逐招过真实出牌口；无卡号分身、越手或改写原状态，序列化后同手同果', () => {
    expect(Object.keys(CARDS)).toHaveLength(110);
    for (const c of Object.values(CARDS)) {
      const b = table([c.id, 'ember', 'strike', 'guard'], { relics: ['twig', 'wedge', 'stillCloud', 'willow'] });
      const saved = JSON.stringify(b);
      const action = { type: 'play', uid: 100 } as const;
      expect(legalActions(b)).toContainEqual(action);
      const next = stepBattle(b, action);
      expect(JSON.stringify(b)).toBe(saved);
      expect(JSON.stringify(stepBattle(JSON.parse(saved), action))).toBe(JSON.stringify(next));
      expect(new Set(piles(next).map(c => c.uid)).size).toBe(piles(next).length);
      expect(next.hand.length).toBeLessThanOrEqual(handLimit(next));
      expect(next.stats.plays).toBe(1);
    }
  });
});
