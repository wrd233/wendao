import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import {
  actTomb, campTomb, cardInfo, collectDeck, createBattle, createTomb, enterTomb,
  rewardHeal, rewardTomb, stepBattle, type BattleOptions, type Card,
} from './index';

const base = { mode: 'tomb', seed: 8001, enemyRank: 1, form: 'thunder_cast', playerRank: 6 } satisfies BattleOptions;
const slip = (id: string, uid: number): Card => ({ uid, id, warmth: 0, upgraded: false });
const bladeDeck = Array.from({ length: 8 }, (_, i) => slip('tempered', i + 1));

// Compare offer rolls across foe strengths with the same sword case of
// forged blades. Fight the actual guardian; never fabricate a winning flag.
function reward(seed: number, floor: number, lane: number, deck = bladeDeck) {
  let r = enterTomb(createTomb({ ...base, depth: 15, seed, floor, deck, hp: 50, secondary: 'orbit_array' }), lane);
  for (let i = 0; i < 10 && r.phase === 'battle' && r.battle; i++) {
    const c = r.battle.hand.find(x => x.id === 'tempered');
    if (!c) throw new Error('剑匣无锋');
    r = actTomb(r, { type: 'play', uid: c.uid });
  }
  if (r.phase !== 'reward') throw new Error('未见择简');
  return r;
}

describe('古剑冢 · 有所取舍', () => {
  it('首战教一心法，择简不赠名器、套印或借来的招式，第三关兼通用池', () => {
    const opening = reward(912, 0, 0);
    expect(opening.rewards.slice(0, 2).some(id => CARDS[id].kind === 'power')).toBe(true);
    expect(CARDS[opening.rewards[2]].form).toBe('orbit_array');
    const lead = opening.rewards.findIndex(id => CARDS[id].kind === 'power');
    const taken = rewardTomb(opening, lead);
    expect(taken.deck.at(-1)?.id).toBe(opening.rewards[lead]);
    expect(rewardTomb(taken, lead)).toBe(taken);
    expect(CARDS[reward(912, 2, 1).rewards[2]].form).toBe('common');
    expect(reward(912, 0, 0)).toEqual(opening);
  });

  it('固定五百一十二种各走常、精、镇三关，稀有度分层且同次不重号', () => {
    const seen = new Set<string>();
    const secrets = [0, 0, 0];
    const bosses = new Set<string>();
    const picks = [[2, 1], [2, 0], [4, 0]];
    for (let i = 0; i < 512; i++) {
      const seed = Math.imul(i + 333, 0x9e3779b1) >>> 0;
      for (const [j, [floor, lane]] of picks.entries()) {
        const r = reward(seed, floor, lane);
        if (new Set(r.rewards).size !== 3) throw new Error('择简重名');
        for (const id of r.rewards) {
          seen.add(id);
          if (CARDS[id].tier === '秘') secrets[j]++;
        }
        if (j === 1 && RELICS[r.relics[0]].tier !== '精英') throw new Error('精英掉落错档');
        for (const id of r.relicChoices) bosses.add(id);
      }
    }
    for (const id of seen) {
      expect(CARDS[id].signature || CARDS[id].seal).toBeFalsy();
      expect(['flying', 'ember', 'tempered']).not.toContain(id);
    }
    const rates = secrets.map(n => n / (512 * 3));
    expect(rates[0]).toBeCloseTo(.06, 1);
    expect(rates[1]).toBeCloseTo(.2, 1);
    expect(rates[2]).toBeCloseTo(.45, 1);
    expect([...bosses].sort()).toEqual(['cloak', 'inversion', 'wedge', 'willow']);
  });

  it('镇冢奇器先择后取，弃器仍可捡简；孤舟从本次即断回血，非法下标或过期不生效', () => {
    const r = Array.from({ length: 20 }, (_, i) => reward(i, 4, 0)).find(x => x.relicChoices.includes('cloak'))!;
    expect(new Set(r.relicChoices).size).toBe(2);
    expect(r.relics).toEqual([]);
    const cloak = r.relicChoices.indexOf('cloak');
    expect(rewardHeal(r, -1, cloak)).toBe(0);
    expect(rewardTomb(r, -1, cloak).hp).toBe(r.hp);
    const take = rewardTomb(r, 1, cloak);
    expect(take.relics).toEqual(['cloak']);
    expect(take.relicChoices).toEqual([]);
    expect(take.deck.at(-1)?.id).toBe(r.rewards[1]);
    expect(rewardTomb(take, 1, 1 - cloak)).toBe(take);
    expect(rewardTomb(r, -1, 1 - cloak).hp).toBe(r.hp + 8);
    expect(rewardTomb(r, 0, -1).hp).toBe(r.hp + 4);
    for (const invalid of [-2, .5, 2, NaN]) expect(rewardTomb(r, 0, invalid)).toBe(r);
  });

  it('不可易兵时不摸拨浪鼓；流派奇遇指定古器，重拾只取同档另一件', () => {
    const ordinary = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const run = createTomb({ ...base, depth: 6, seed, floor: 4 });
      const n = campTomb(enterTomb(run, 1), 'relic');
      ordinary.add(n.relics[0]);
    }
    expect(ordinary.has('rattle')).toBe(false);
    expect(ordinary.size).toBeGreaterThan(5);
    const fork = enterTomb(createTomb({ ...base, depth: 6, floor: 2, relics: ['twig'] }), 0);
    const other = campTomb(fork, 'relic');
    expect(new Set(other.relics).size).toBe(2);
    expect(RELICS[other.relics[1]].tier).toBe(RELICS.twig.tier);
    expect(campTomb(fork, 'learn').deck.at(-1)?.id).toBe('windPact');
  });
});

describe('引雷之烬与借火之烬', () => {
  it('引子只入古剑冢，最多两枚；温养跨过关口不重添，引子只在炼成那一步烧掉一次', () => {
    const opts = { ...base, depth: 6 as const, embers: 17, lockId: 'ember' };
    const practice = createBattle({ ...opts, mode: 'exam' });
    expect(collectDeck(practice).some(c => c.id === 'ember')).toBe(false);
    const start = createTomb(opts);
    const seeds = start.deck.filter(c => c.seedEmber);
    expect(seeds.map(c => c.warmth)).toEqual([1, 1]);
    const battle = enterTomb(start, 0);
    const feed = { type: 'play', uid: seeds[0].uid } as const;
    const n = actTomb(battle, feed);
    expect(n).toMatchObject({ seedTempered: 1, tempered: 1, byCard: { ember: 1 } });
    expect(actTomb(JSON.parse(JSON.stringify(battle)), feed)).toEqual(n);
    const slash = n.battle!.hand.find(c => c.uid === feed.uid)!;
    expect(slash.id).toBe('tempered');
    expect(cardInfo(n.battle!, slash).cost).toBe(0);
    const struck = actTomb(n, feed);
    expect(struck.byCard).toEqual({ ember: 1, tempered: 1 });
    expect(struck.seedTempered).toBe(1);
    expect(start.deck.filter(c => c.seedEmber)).toHaveLength(2);
    const carry = collectDeck(struck.battle!);
    const replay = createBattle({ ...opts, deck: carry });
    expect(collectDeck(replay).filter(c => c.seedEmber)).toHaveLength(1);
    expect(collectDeck(replay).filter(c => c.id === 'tempered')).toHaveLength(1);
  });

  it('营火实温与主动出简同算，进入守关不再重记；不消耗额外的第二枚或借刃', () => {
    const start = createTomb({ ...base, depth: 15, floor: 5, embers: 2, relics: ['wedge', 'flint'] });
    const camp = enterTomb(start, 0);
    const forged = campTomb(camp, 'warm');
    expect(forged).toMatchObject({ phase: 'battle', seedTempered: 1, tempered: 1 });
    expect(forged.deck.filter(c => c.seedEmber)).toHaveLength(1);
    expect(forged.battle!.stats.seedTempered).toBe(0);
    expect(forged.battle!.flintReady).toBe(true);
    expect(campTomb(forged, 'warm')).toBe(forged);
    expect(actTomb(forged, { type: 'end' }).seedTempered).toBe(1);
    const second = camp.deck.filter(c => c.seedEmber)[1];
    const warm = campTomb(camp, 'warm', second.uid);
    expect(warm.seedTempered).toBe(0);
    expect(warm.deck.find(c => c.uid === second.uid)?.warmth).toBe(2);
  });

  it('双焰所召的余烬能多次回匣、温至成剑；借来的不随身过关，更不能扣除真正引子', () => {
    const start = createBattle({ ...base, deck: [slip('burn', 1)], playerRank: 4, relics: ['flint'] });
    let b = stepBattle(start, { type: 'play', uid: 1 });
    expect(b.hand.map(c => c.id)).toEqual(['ember', 'ember']);
    const ids = b.hand.map(c => c.uid);
    for (let round = 0; round < 3; round++) {
      for (const uid of ids) {
        if (b.hand.some(c => c.uid === uid && c.id === 'ember')) b = stepBattle(b, { type: 'play', uid });
      }
      if (!round) expect(b.discard.map(c => c.warmth)).toEqual([2, 1]);
      if (round < 2) b = stepBattle(b, { type: 'end' });
    }
    expect(b.stats).toMatchObject({ seedTempered: 0, tempered: 2 });
    expect(collectDeck(b)).toEqual(collectDeck(start));
  });
});
