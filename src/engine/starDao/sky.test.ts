import { describe, expect, it } from 'vitest';
import type { GameState } from '../../types/game';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { elapseLives, YEAR_SEC } from '../chronicle/livesClock';
import { calculateOfflineProgress } from '../offlineEngine';
import { LAWS } from '../../data/laws';
import {
  readStars, starAction, starActStatus, starGuesses, starResonance, starSky, starWait,
  type GuessId, type OmenId, type StarCommand, type StarSign,
} from './index';

const fresh = (): GameState => ({
  ...createInitialState(1000), realmIndex: 9, bestTowerWave: 62,
  unlockedSystems: ['talents', 'combat', 'cave', 'alchemy', 'market', 'laws'],
});
const advance = (s: GameState, seconds = 12) => ({ ...s, lives: elapseLives(s, seconds) });
function move(s: GameState, command: StarCommand): GameState {
  const original = structuredClone(s);
  const patch = starAction(s, command);
  expect(s).toEqual(original);
  expect(patch).not.toBeNull();
  expect(Object.keys(patch!)).toEqual(['lives']);
  const next = { ...s, ...patch };
  expect(starAction(next, command)).toBeNull();
  return next;
}
function predict(s: GameState, guess: GuessId = 'moon', sign: StarSign | null = null, pair?: OmenId[]) {
  const book = readStars(s);
  return move(s, { type: 'predict', revision: book.revision,
    pair: pair ?? starSky(s, book).slice(0, 2).map(o => o.id), guess, sign });
}
const reveal = (s: GameState) => move(s, { type: 'reveal', revision: readStars(s).revision });
const cycle = (s: GameState) => reveal(advance(predict(s)));
const last = (s: GameState) => readStars(s).entries[0];

describe('观兆 · 比对时的世界，不能事后倒签', () => {
  it('任取两处，提供共同预断与三句解释；拒绝同地、旧景、越界或未开盘', () => {
    const s = fresh();
    const book = readStars(s), sky = starSky(s, book);
    expect(sky).toHaveLength(4);
    expect(sky[0].title).toBe('古井微纹');
    expect(new Set(sky.map(o => o.id)).size).toBe(4);
    for (const a of sky) for (const b of sky) {
      const pair = [a.id, b.id];
      const guesses = starGuesses(book, pair);
      expect(guesses).toHaveLength(a === b ? 0 : 3);
      if (a !== b) {
        expect(guesses.map(g => g.explanation)[0]).toBe('必有月华');
        expect(new Set(guesses.map(g => g.prediction)).size).toBe(1);
        expect(readStars(predict(s, 'moon', null, pair)).pending?.omens).toEqual([a, b]);
      }
    }
    const op: StarCommand = { type: 'predict', pair: [sky[0].id, sky[1].id], sign: null, guess: 'moon', revision: 0 };
    for (const pair of [[], ['well'], ['well','well'], ['well', 'ferry'], sky.map(o => o.id)] as OmenId[][]) {
      expect(starAction(s, { ...op, pair })).toBeNull();
    }
    expect(starAction(s, { ...op, sign: 'bad' as StarSign })).toBeNull();
    expect(starAction(s, { ...op, guess: 'bad' as GuessId })).toBeNull();
    expect(starAction(createInitialState(), op)).toBeNull();
    expect(starAction(predict(s), { ...op, revision: 1 })).toBeNull();
  });

  it('仅改保存时刻、切换页签、看过一回或等待不足，均不能令星断成熟', () => {
    const s = predict(fresh()), book = readStars(s);
    const changed = { ...advance(s, 11.95), lastSavedAt: 99_999_999, activeTab: 'cave' as const };
    expect(starWait(changed, book).ready).toBe(false);
    expect(starAction(changed, { type: 'reveal', revision: book.revision })).toBeNull();
    expect(readStars(changed)).toEqual(book);
    expect(starWait(advance(s), book).ready).toBe(true);
    expect(starAction(reveal(advance(s)), { type: 'reveal', revision: 2 })).toBeNull();
  });

  it('亲历闭关后，月食只反驳月华，日子仍可用；未改旧实证或物资', () => {
    const s = predict(fresh());
    const after = { ...s, ...calculateOfflineProgress(s, 30).nextState };
    const seen = reveal(after);
    expect(last(seen)).toMatchObject({
      verdict: 'refuted', title: '破妄星律', guess: { explanation: '必有月华' },
    });
    expect(last(seen).observation).toContain('井');
    expect(last(seen).hidden).toBeTruthy();
    expect(readStars(seen).broken).toBe(true);
    expect(starResonance(readStars(seen), 'sumeru_wheel')?.broken).toBe(true);
    expect(starResonance(readStars(seen), 'bogus')).toBeNull();
    expect(seen.daoEvidence).toEqual(after.daoEvidence);
    expect(seen.starDust).toBe(after.starDust);
    expect(seen.talentPoints).toBe(after.talentPoints);
  });

  it('同夜另立一说，暂存其疑；破妄才见暗笺与深一层的题目', () => {
    const cautious = reveal(advance(predict(fresh(), 'channel')));
    const contradicted = cycle(fresh());
    expect(last(cautious)).toMatchObject({ verdict: 'answered', hidden: null });
    expect(readStars(cautious).broken).toBe(false);
    expect(readStars(predict(cautious)).pending?.guess.prediction)
      .not.toBe(readStars(predict(contradicted)).pending?.guess.prediction);
  });

  it('同一句关于塔的必要条件，真的多上一层与原地吐纳给出不同结论', () => {
    const origin = fresh();
    const s = predict(origin, 'calendar', null, ['well', 'tower']);
    const quiet = reveal(advance(s));
    const climbed = reveal({ ...advance(s), bestTowerWave: 63 });
    expect(last(quiet).verdict).toBe('refuted');
    expect(last(climbed).verdict).toBe('answered');
    expect(last(climbed).guess).toEqual(last(quiet).guess);
    expect(last(climbed).observation).toContain('63');
  });

  it('夜渡、田亩与炉迹按本档显现；已立之断保留原景，下一轮才轮换', () => {
    const s = fresh();
    s.bazaar.ghost = { session: 3, seed: 12, realm: 9, deals: { 0: { inspected: true } }, grudges: [] };
    s.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 300, plantedAt: 12 } };
    s.alchemyBrewCount = 5;
    const ledger = new Map<string, string>();
    let current = s;
    for (let i = 0; i < 6; i++) {
      for (const o of starSky(current, readStars(current))) ledger.set(o.id, o.note);
      current = cycle(current);
    }
    expect([...ledger.keys()]).toEqual(expect.arrayContaining(['well', 'ferry', 'garden', 'tower', 'kiln']));
    const started = predict(s);
    const before = readStars(started).pending;
    const caught = reveal({ ...advance(started), caveGrid: fresh().caveGrid, alchemyBrewCount: 8 });
    expect(last(caught).omens).toEqual(before?.omens);
    expect(last(caught).lawIds.every(id => LAWS.some(l => id === l.id))).toBe(true);
  });

  it.each(['garden', 'kiln', 'tower'] as const)('择时只让相应的本轮实变提前送信：%s', sign => {
    const s = fresh();
    const progress: GameState = { ...s, caveGrid: structuredClone(s.caveGrid) };
    if (sign === 'garden') progress.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: 1 } };
    if (sign === 'kiln') progress.alchemyBrewCount++;
    if (sign === 'tower') progress.towerInk = { ...s.towerInk, bouts: s.towerInk.bouts + 1 };
    const chosen = { ...progress, lives: predict(s, 'channel', sign).lives };
    const noSign = { ...progress, lives: predict(s, 'channel').lives };
    expect(starWait(chosen, readStars(chosen)).ready).toBe(true);
    expect(starWait(noSign, readStars(noSign)).ready).toBe(false);
    const end = reveal(chosen);
    expect(last(end).echo).toBeTruthy();
    expect(last(end).signReceived).toBe(true);
    expect(last(reveal(advance(predict(s, 'channel', sign)))).signReceived).toBe(false);
    const again = predict(end, 'channel', sign);
    expect(starWait(again, readStars(again)).ready).toBe(false);
  });

  it('星盘实变、天年的推移，各自只在立断之后生效', () => {
    const almost = advance(fresh(), YEAR_SEC - 4);
    const s = predict(almost);
    const changed = { ...advance(s), litConstellations: ['ziwei' as const] };
    expect(last(reveal(changed))).toMatchObject({ year: 1, yearEnd: 2 });
    expect(last(reveal(changed)).omens).toEqual(readStars(s).pending?.omens);
  });
});

describe('星修三折 · 只读重温', () => {
  it('顺序与观兆两者都要满足，不重复做主或改写已选，三折可随时只读重看', () => {
    let s = fresh();
    for (const act of ['well', 'ferry', 'river'] as const) {
      expect(starActStatus(readStars(s), act)).toBe('locked');
      s = cycle(s);
      const book = readStars(s);
      expect(starActStatus(book, act)).toBe('ready');
      const op: StarCommand = { type: 'choose', act, choice: 0, revision: book.revision };
      expect(starAction(s, { ...op, choice: 2 as 0 })).toBeNull();
      s = move(s, op);
      expect(starActStatus(readStars(s), act)).toBe('read');
      expect(starAction(s, { ...op, choice: 1, revision: readStars(s).revision })).toBeNull();
      const full = serializeSave(s, 1000);
      for (let i = 0; i < 4; ++i) expect(readStars(s).choices[act]).toBe(0);
      expect(serializeSave(s, 1000)).toBe(full);
    }
    const early = cycle(cycle(cycle(fresh())));
    expect(starActStatus(readStars(early), 'ferry')).toBe('locked');
    expect(readStars(parseSave(serializeSave(s, 1000))!)).toEqual(readStars(s));
  });
});

describe('法则相照 · 岁轮记得井边的那一笔', () => {
  it('三折皆观古井，后来两回相应也不掩去月食的反例', () => {
    const first = cycle(fresh());
    const original = last(first);
    const second = reveal(advance(predict(first, 'channel')));
    const third = reveal(advance(predict(second, 'channel')));
    const book = readStars(parseSave(serializeSave(third, 1000))!);
    expect(book.entries.map(e => e.verdict)).toEqual(['answered', 'answered', 'refuted']);
    expect(starResonance(book, 'sumeru_wheel')).toEqual({
      title: '月食井纹', broken: true, note: original.insight,
    });
    expect(book.entries.at(-1)).toEqual(original);
  });

  it('主观与旁观由人选择，不由奇偶定死：七景俱在时，四次轮候能照见十二法', () => {
    let s = fresh();
    s.bazaar.ghost = { session: 3, seed: 12, realm: 9, deals: {}, grudges: [] };
    s.caveGrid[1][1] = { row: 1, col: 1, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 10, plantedAt: 12 } };
    s.alchemyBrewCount = 1;
    const reachable = new Set<string>();
    for (let round = 0; round < 4; round++) {
      const sites = starSky(s).map(site => site.id);
      for (const id of sites.slice(1)) {
        for (const pair of [['well', id], [id, 'well']] as OmenId[][]) {
          const observed = reveal(advance(predict(s, 'channel', null, pair)));
          const linked = last(observed).lawIds;
          expect(new Set(linked).size).toBe(linked.length);
          linked.forEach(link => reachable.add(link));
        }
      }
      s = cycle(s);
    }
    expect([...reachable].sort()).toEqual(LAWS.map(law => law.id).sort());
    expect(s.learnedLaws).toEqual([]);
    expect(s.equippedLaws).toEqual([]);
    expect(s.daoEvidence).toEqual({});
  });
});
