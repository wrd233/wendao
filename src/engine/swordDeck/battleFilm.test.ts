import { describe, expect, it } from 'vitest';
import { stepBattle } from './battle';
import { FilmGate, planBattleFilm, type BattleFilm } from './battleFilm';
import { freshCard, playLimit } from './pack';
import { startTutorial, stepTutorial } from './tutorial';
import type { Battle, BattleAction } from './types';

const guard = { type: 'play', uid: 1 } as const;
const cut = { type: 'play', uid: 2 } as const;
const end = { type: 'end' } as const;
const opener: BattleAction[] = [guard, cut, end, { type: 'play', uid: 3 }, { type: 'play', uid: 4 }];
const rich = { power: 'rich', fast: false } as const;
const steps = (film: BattleFilm) => film.beats.map(beat => beat.name);
const duel = () => startTutorial().battle;
const play = (b: Battle, action: BattleAction) => planBattleFilm(b, action, stepBattle(b, action), rich);

describe('一招一影，游丝不系胜负', () => {
  it('横舟、探溪、格挡、发牌、破定与末击均取真实结算数，最后一击没有还招', () => {
    let s = startTutorial();
    const films = opener.map(action => {
      const next = stepTutorial(s, action);
      const film = planBattleFilm(s.battle, action, next.battle, rich);
      expect(film.beats.at(-1)?.shown).toBe(next.battle);
      s = next;
      return film;
    });
    const [ward, blade, wait, open, win] = films;
    expect(ward.beats.map(b => [b.name, b.ms, b.shown.block])).toEqual([['cast', 132, 0], ['hit', 208, 12]]);
    expect(ward).toMatchObject({ target: 'hero', cast: { guards: true, hero: ['护盾 +12'] } });
    expect(blade).toMatchObject({ target: 'foe', cast: { foe: ['−6', '削定 −5'] } });
    expect(steps(wait)).toEqual(['intent', 'lunge', 'resolve', 'deal']);
    expect(wait).toMatchObject({ spacing: 44, travel: 152, reply: { hero: ['挡下 10'], guards: true, wounded: false } });
    expect(wait.beats.map(b => b.shown.enemy.intent.damage)).toEqual([10, 10, 10, 18]);
    expect(wait.deal).toEqual(wait.beats.at(-1)?.shown.hand.map(c => c.uid));
    expect(wait.deal.slice(0, 2)).toEqual([3, 4]);
    expect(open.cast.foe).toEqual(['−3', '削定 −8', '破定！蓄力已断']);
    expect(steps(win)).toEqual(['cast', 'hit']);
    expect(win.cast.foe).toEqual(['−34']);
    expect(win.beats.at(-1)).toMatchObject({ paintMs: 208, ms: 468 });
    expect(s.battle.result).toBe('won');
  });

  it('两速三档每一步全量同字节；极静立即显示真实结果，不投影另一个局面', () => {
    const expected: string[] = [];
    let golden = startTutorial();
    for (const action of opener) {
      golden = stepTutorial(golden, action);
      expected.push(JSON.stringify(golden.battle));
    }
    for (const power of ['rich', 'eco', 'still'] as const) for (const fast of [false, true]) {
      let s = startTutorial();
      opener.forEach((action, i) => {
        const raw = JSON.stringify(s.battle);
        const next = stepTutorial(s, action);
        const film = planBattleFilm(s.battle, action, next.battle, { power, fast });
        expect(JSON.stringify(film.beats.at(-1)?.shown)).toBe(expected[i]);
        expect(JSON.stringify(s.battle)).toBe(raw);
        expect(JSON.stringify(next.battle)).toBe(expected[i]);
        if (power === 'still') expect(steps(film)).toEqual(['still']);
        else {
          const normal = planBattleFilm(s.battle, action, next.battle, rich);
          expect(steps(film)).toEqual(steps(normal));
          for (const [j, beat] of film.beats.entries()) {
            expect(Math.abs(beat.ms - normal.beats[j].ms * (fast ? .45 : 1))).toBeLessThan(2);
          }
        }
        s = next;
      });
    }
  });

  it('强制收剑分开出简与敌袭，不拿护盾清零当作挡下数；阵亡没有发牌', () => {
    const b = duel();
    b.relics = ['willow'];
    b.plays = playLimit(b) - 1;
    const film = play(b, guard);
    expect(steps(film)).toEqual(['cast', 'hit', 'intent', 'lunge', 'resolve', 'deal']);
    expect(film.cast.hero).toEqual(['护盾 +12']);
    expect(film.reply.hero).toEqual(['挡下 10']);
    expect(film.beats[1].shown.block).toBe(12);
    expect(film.beats.at(-1)?.shown.block).toBe(0);
    b.hp = 3;
    const fall = play(b, cut);
    expect(steps(fall)).toEqual(['cast', 'hit', 'intent', 'lunge', 'resolve']);
    expect(fall.beats.at(-1)).toMatchObject({ paintMs: 205, ms: 468 });
    expect(fall.reply).toMatchObject({ hero: ['−3'], wounded: true });
  });

  it('余烬致死、毒发、弹反制胜、断蓄与纯守势均不可伪造来剑', () => {
    const b = duel();
    b.hand.push(freshCard('ember', 10));
    const ember = play({ ...b, hp: 2 }, end);
    expect(ember.reply.hero).toEqual(['余烬 −2']);
    const poison = play({ ...b, enemy: { ...b.enemy, hp: 1, poison: 8 } }, end);
    const parry = play({ ...b, enemy: { ...b.enemy, hp: 1 }, parry: 8 }, end);
    for (const film of [ember, poison, parry]) {
      expect(steps(film)).toEqual(['intent', 'resolve']);
      expect(film.reply.strikes).toBe(false);
      expect(film.deal).toEqual([]);
    }
    b.enemy.intent = { ...b.enemy.intent, kind: 'charge', damage: 18 };
    b.enemy.poise = 1;
    b.enemy.poison = 4;
    const stopped = play(b, end);
    expect(stopped.reply).toMatchObject({ strikes: false, breaks: true, hero: ['余烬 −2'] });
    expect(stopped.reply.foe).toContain('破定！蓄力已断');
    expect(steps(stopped)).not.toContain('lunge');
    b.enemy.intent = { ...b.enemy.intent, kind: 'defend', damage: 0, block: 10 };
    expect(steps(play(b, end))).not.toContain('lunge');
  });

  it('余烬灼掌和穿盾来剑分行还原，不重复报伤', () => {
    const b = duel();
    b.hand.push(freshCard('ember', 10));
    b.block = 9;
    b.enemy.intent = { ...b.enemy.intent, kind: 'disrupt' };
    const film = play(b, end);
    expect(film.reply).toMatchObject({ guards: true, wounded: true, hero: ['挡下 4', '余烬 −2', '−6'] });
  });

  it('洗回同一张牌仍须收发；留牌与散意不飞入弃牌', () => {
    const b = duel();
    b.hand.push(freshCard('needle', 5), { ...freshCard('flying', 6), temporary: true });
    const film = play(b, end);
    expect(film.discard).toEqual([1, 2]);
    expect(film.deal.slice().sort()).toEqual([1, 2, 3, 4]);
    const reed = play({ ...b, relics: ['reed'] }, end);
    expect(reed.discard).toEqual([2]);
    expect(reed.deal).not.toContain(1);
    const clear = play({ ...b, relics: ['stillCloud'] }, end);
    expect(clear.discard).toEqual([]);
    expect(clear.deal).toEqual([3, 4]);
  });
});

describe('收剑与急点的边界', () => {
  it('同一张牌只提交一次，未落定时最多接一条收剑，旧计时器不能撤掉新拍', () => {
    const gate = new FilmGate(), b = duel();
    const first = gate.request(b, guard, b, 0);
    if (typeof first === 'string') throw Error(first);
    expect(gate.request(b, guard, b, 0)).toBe('deny');
    expect(gate.request(b, end, b, 1)).toBe('queued');
    expect(gate.request(b, end, b, 1)).toBe('deny');
    const after = stepBattle(b, guard);
    expect(gate.land(first, after, 2, 340)).toBe(end);
    expect(gate.land(first, after, 3, 340)).toBeUndefined();
    const second = gate.request(after, end, b, 4);
    if (typeof second === 'string') throw Error(second);
    gate.clear(first);
    expect(gate.owns(second)).toBe(true);
    const next = stepBattle(after, end);
    gate.land(second, next, 8, 803);
    expect(gate.request(next, cut, after, 10)).toBe('fold');
    expect(gate.request(next, end, next, 30)).toBe('fold');
    gate.clear();
    expect(gate.request(next, end, next, 50)).toBe('fold');
    expect(gate.request(next, end, next, 812)).toMatchObject({ before: next, action: end });
  });

  it('疾剑连点虽跨演出末拍也只收一次；静下或实出另一招可再次收剑', () => {
    for (const nextInput of ['quiet', 'card'] as const) {
      const gate = new FilmGate(), before = duel();
      const first = gate.request(before, end, before, 0);
      if (typeof first === 'string') throw Error(first);
      const next = stepBattle(before, end);
      gate.land(first, next, 1, 360);
      // The second touch arrives just before the newly dealt hand appears.
      expect(gate.foldEnd(before, 221)).toBe(false);
      expect(gate.foldEnd(next, 221)).toBe(true);
      expect(gate.owns(first)).toBe(true); // Does not replace a ticket or queue input.
      gate.clear(first);
      // In a busy tab the third release is delivered after the original
      // fast film window, but only 237 ms after the preceding repeat.
      expect(gate.request(next, end, next, 458)).toBe('fold');
      if (nextInput === 'quiet') {
        expect(gate.request(next, end, next, 779)).toMatchObject({ before: next, action: end });
      } else {
        const action = { type: 'play', uid: next.hand[0].uid } as const;
        const ticket = gate.request(next, action, next, 460);
        if (typeof ticket === 'string') throw Error(ticket);
        const nextCard = stepBattle(next, action);
        gate.land(ticket, nextCard, 463, 153);
        expect(gate.request(nextCard, end, nextCard, 465)).toMatchObject({ before: nextCard, action: end });
      }
    }
  });

  it('发牌帧还在绘制且浏览器的计时已晚，收剑视作收拢旧拍而非结束新一合', () => {
    const gate = new FilmGate(), before = duel();
    const ticket = gate.request(before, end, before, 0);
    if (typeof ticket === 'string') throw Error(ticket);
    const next = stepBattle(before, end);
    gate.land(ticket, next, 1, 360);
    expect(gate.request(next, end, next, 480)).toBe('fold');
    gate.clear(ticket);
    expect(gate.request(next, end, next, 709)).toBe('fold');
    expect(gate.request(next, end, next, 1030)).toMatchObject({ before: next, action: end });
  });

  it('自动换合、胜负已分或中途退出均不带出上一拍的收剑', () => {
    for (const branch of ['auto', 'win', 'exit'] as const) {
      const gate = new FilmGate(), b = duel();
      if (branch === 'auto') b.plays = playLimit(b) - 1;
      if (branch === 'win') b.enemy.hp = 1;
      const ticket = gate.request(b, cut, b, 10);
      if (typeof ticket === 'string') throw Error(ticket);
      expect(gate.request(b, end, b, 11)).toBe('queued');
      if (branch === 'exit') gate.clear();
      const next = stepBattle(b, cut);
      expect(gate.land(ticket, next, 12, 0)).toBeUndefined();
      if (branch === 'auto') expect(gate.request(next, end, next, 100)).toBe('fold');
      if (branch === 'win') expect(gate.request(next, end, next, 100)).toBe('deny');
    }
  });
});
