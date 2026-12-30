import { describe, expect, it, vi } from 'vitest';
import { cardInfo, legalActions, stepBattle } from './battle';
import { projectCard, projectGuard } from './projection';
import { startTutorial, stepTutorial, tutorialGuide, type Tutorial } from './tutorial';
import type { BattleAction } from './types';

const path: BattleAction[] = [
  { type: 'play', uid: 1 }, { type: 'play', uid: 2 }, { type: 'end' },
  { type: 'play', uid: 3 }, { type: 'play', uid: 4 },
];

describe('问剑初演', () => {
  it('四张真牌逐招预演；收剑挡下十点、重斩被截，最后一剑在破防后取胜', () => {
    let s = startTutorial();
    expect(s.battle).toMatchObject({
      turn: 1, energy: 3, block: 0, hp: 80, playerRank: 1,
      enemy: { name: '陆青松', hp: 43, poise: 13, intent: { kind: 'attack', damage: 10 } },
    });
    expect(projectGuard(s.battle)).toMatchObject({ fullyBlocked: false, damageTaken: 10 });
    const cast = (id: string, uid: number) => {
      const { battle } = s;
      const action = { type: 'play', uid } as const;
      const raw = JSON.stringify(battle);
      expect(tutorialGuide(s)).toMatchObject({ id, target: uid });
      expect(battle.hand.find(c => c.uid === uid)?.id).toBe(id);
      expect(legalActions(battle)).toContainEqual(action);
      const preview = projectCard(battle, uid);
      s = stepTutorial(s, action);
      expect(s.battle).toEqual(stepBattle(battle, action));
      expect(preview?.next).toEqual(s.battle);
      expect(JSON.stringify(battle)).toBe(raw);
      return preview;
    };
    const guard = s.battle.hand[0];
    expect(cardInfo(s.battle, { ...guard, upgraded: false }).block).toBe(9);
    expect(cast('guard', 1)).toMatchObject({ incoming: 10, shieldGain: 12, fullyBlocked: true, damageTaken: 0 });
    expect(s.battle).toMatchObject({ block: 12, energy: 2 });
    expect(cast('strike', 2)).toMatchObject({ enemyHpLoss: 6, stanceLoss: 5, fullyBlocked: true });
    expect(s.battle).toMatchObject({ energy: 1, enemy: { hp: 37, poise: 8 } });
    expect(tutorialGuide(s)?.target).toBe('end');
    const ordinary = stepBattle(s.battle, { type: 'end' });
    s = stepTutorial(s, { type: 'end' });
    // The mentor's next declaration is the sole scripted input at this boundary.
    expect(s.battle).toEqual({ ...ordinary, enemy: { ...ordinary.enemy, intent: s.battle.enemy.intent } });
    expect(s.battle).toMatchObject({
      turn: 2, energy: 3, hp: 80, block: 0, stats: { taken: 0, blocked: 10 },
      enemy: { poise: 8, hp: 37, intent: { kind: 'charge', damage: 18 } },
    });
    expect(projectGuard(s.battle)).toMatchObject({ damageTaken: 18, endHp: 62 });
    expect(cast('sunder', 3)).toMatchObject({ breaks: true, interrupts: true, enemyHpLoss: 3, stanceLoss: 8 });
    expect(s.battle).toMatchObject({
      energy: 3, enemy: { open: true, poise: 0, hp: 34, intent: { damage: 0 } },
    });
    expect(projectGuard(s.battle)).toMatchObject({ incoming: 0, fullyBlocked: false, endHp: 80 });
    expect(cast('finish', 4)).toMatchObject({ enemyHpLoss: 34, stanceLoss: 0 });
    expect(s.battle).toMatchObject({
      result: 'won', turn: 2, hp: 80, energy: 1, enemy: { hp: 0 },
      stats: { plays: 4, blocked: 10, taken: 0, breaks: 1, interrupts: 1, openKill: true, openDamage: 34 },
    });
    expect(tutorialGuide(s)).toBeUndefined();
  });

  it('每步只认当前亮起的一招：误触、重复松手、越过收剑、额外动作都不前进', () => {
    let s = startTutorial();
    const invalid: BattleAction[] = [
      { type: 'play', uid: 0 }, { type: 'switch' }, { type: 'soul' }, { type: 'domain' }, { type: 'potion', slot: 0 },
    ];
    for (const right of path) {
      const raw = JSON.stringify(s);
      for (const other of [...path.filter(a => a !== right), ...invalid]) {
        expect(stepTutorial(s, other)).toBe(s);
      }
      expect(JSON.stringify(s)).toBe(raw);
      s = stepTutorial(s, right);
      expect(stepTutorial(s, right)).toBe(s);
    }
    for (const action of path) expect(stepTutorial(s, action)).toBe(s);
    const empty = startTutorial();
    empty.battle.energy = 0;
    expect(stepTutorial(empty, path[0])).toBe(empty);
  });

  it('中途退出、通关、重新演练互不相干，不读写浏览器存档或借用全局随机', () => {
    const active = startTutorial();
    const initial = structuredClone(active);
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', storage);
    const random = vi.spyOn(Math, 'random');
    try {
      const results: Tutorial[] = [];
      for (let n = 0; n <= path.length; n++) {
        const paused = path.slice(0, n).reduce(stepTutorial, startTutorial());
        const untouched = structuredClone(paused);
        results.push(path.reduce(stepTutorial, startTutorial()));
        expect(paused).toEqual(untouched);
        expect(active).toEqual(initial);
      }
      expect(random).not.toHaveBeenCalled();
      for (const access of Object.values(storage)) expect(access).not.toHaveBeenCalled();
      expect(results[0].battle.result).toBe('won');
      for (const replay of results) expect(replay).toEqual(results[0]);
      results[0].battle.enemy.intent.damage++;
      expect(results[1].battle.enemy.intent.damage).toBe(0);
      expect(startTutorial()).toEqual(initial);
    } finally {
      random.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
