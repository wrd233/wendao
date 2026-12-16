import { describe, expect, it } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { CAMP_CHOICES } from '../../data/swordDeck/routes';
import {
  actTomb, campTomb, createTomb, enterTomb, rewardTomb, tombChoices,
  type TombRun,
} from './index';
import { decide } from './audit';

function start(depth: 6 | 15, floor = 0) {
  return createTomb({ seed: 42009, mode: 'tomb', form: 'flying_sword', secondary: 'heavy_melee',
    playerRank: depth === 6 ? 4 : 5, enemyRank: 1, spirits: ['blood'], depth, floor });
}

function resolve(initial: TombRun, save = false) {
  let run = initial;
  for (let i = 0; run.phase === 'battle'; ++i) {
    if (!run.battle || i > 300) throw Error('关中未收束');
    const move = decide(run.battle, 'read');
    run = actTomb(save ? JSON.parse(JSON.stringify(run)) : run, move);
  }
  return run;
}

describe('沉潭试炼的路和火', () => {
  it('首战当场逐步恢复，抓牌或弃取只能择一；相邻岔路不能横跨两列', () => {
    const startRun = start(6);
    expect(startRun.route).toHaveLength(6);
    expect(tombChoices(startRun).map(n => n.lane)).toEqual([0, 1, 2]);
    expect(enterTomb(startRun, 3)).toBe(startRun);
    const initial = enterTomb(startRun, 0);
    expect(tombChoices(initial)).toEqual([]);
    const offered = resolve(initial);
    expect(resolve(initial, true)).toEqual(offered);
    expect(offered.phase).toBe('reward');
    expect(offered.floor).toBe(1);
    expect(new Set(offered.rewards).size).toBe(3);
    expect(offered.rewards.map(id => CARDS[id].form)).toEqual(['flying_sword', 'flying_sword', 'common']);
    expect(rewardTomb(offered, 3)).toBe(offered);
    const take = rewardTomb(offered, 0);
    const skip = rewardTomb(offered, -1);
    expect(take.deck.length).toBe(skip.deck.length + 1);
    expect(take.deck.at(-1)?.id).toBe(offered.rewards[0]);
    expect(skip.hp).toBeGreaterThanOrEqual(take.hp);
    expect(rewardTomb(take, 0)).toBe(take);
    expect(tombChoices(take).map(n => n.lane)).toEqual([0, 1]);
    expect(enterTomb(take, 2)).toBe(take);
    expect(take.floor).toBe(1);
    expect(startRun.floor).toBe(0);
  });

  it('深层三幕逐过五关，第五阶副兵形进入抓牌池', () => {
    const run = start(15);
    expect(run.route).toHaveLength(15);
    expect(run.route.every(row => row.length === 3)).toBe(true);
    expect(run.route.flatMap((row, i) => row.every(n => n.kind === 'boss') ? [i + 1] : [])).toEqual([5, 10, 15]);
    const after = resolve(enterTomb(run, 0));
    expect(after.rewards.map(id => CARDS[id].form)).toEqual(['flying_sword', 'flying_sword', 'heavy_melee']);
    expect(after.deck.some(c => c.temporary)).toBe(false);
  });

  it('营火不算通关，原六段与五处流派奇遇各给两种可执行抉择，过期选择不能重收', () => {
    const offered = new Set<number>();
    for (const [floor, row] of start(15).route.entries()) {
      for (const node of row) {
        if (node.kind !== 'camp' || node.story === undefined) continue;
        offered.add(node.story);
        const b = start(15, floor);
        // Include a scar to exercise the "warm" branch; also allow a real rest.
        b.hp = 35;
        b.deck.push({ id: 'ember', warmth: 1, upgraded: false, uid: 912 });
        const waiting = enterTomb(b, node.lane);
        expect(waiting.phase).toBe('camp');
        expect(waiting.campId).toBe(node.story);
        const choices = CAMP_CHOICES[node.story];
        expect(choices).toHaveLength(2);
        for (const { kind, gift } of choices) {
          const uid = kind === 'warm' ? 912 : waiting.deck[0].uid;
          const next = campTomb(waiting, kind, uid);
          expect(next.phase).toBe('battle');
          expect(next.floor).toBe(floor);
          expect(campTomb(next, kind, uid)).toBe(next);
          if (kind === 'remove') expect(next.deck.some(c => c.uid === uid)).toBe(false);
          if (kind === 'warm') expect(next.deck.find(c => c.uid === uid)?.warmth).toBe(2);
          if (kind === 'upgrade') expect(next.deck.find(c => c.uid === uid)?.upgraded).toBe(true);
          if (kind === 'relic') expect(next.relics.length).toBe(1);
          if (kind === 'relic' && gift) expect(next.relics).toEqual([gift]);
          if (kind === 'learn') {
            expect(next.deck.at(-1)?.id).toBe(gift);
            expect(next.deck.length).toBe(waiting.deck.length + 1);
            expect(next.relics).toHaveLength(0);
          }
          if (kind === 'heal') expect(next.hp).toBeGreaterThan(waiting.hp);
          if (kind === 'ember') expect(next.deck.filter(c => c.id === 'ember')).toHaveLength(2);
        }
        expect(waiting.relics.length).toBe(0);
        expect(waiting.deck.find(c => c.uid === 912)?.warmth).toBe(1);
      }
    }
    expect([...offered].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('反例回归：苇岸只守也会受剑压，不能在第一关永远攒护身', () => {
    const base = start(6);
    let run = enterTomb(base, 0);
    for (let i = 0; run.battle && run.phase === 'battle' && i < 200; ++i) {
      run = actTomb(run, decide(run.battle, 'guard'));
    }
    expect(run.battle?.enemy.pressure).toBeGreaterThan(0);
    expect(run.phase).toBe('lost');
    expect(run.floor).toBe(0);
    expect(actTomb(run, { type: 'end' })).toBe(run);
    expect(rewardTomb(run, 0)).toBe(run);
  });
});
