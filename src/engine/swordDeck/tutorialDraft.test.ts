import { describe, expect, it, vi } from 'vitest';
import { CARDS } from '../../data/swordDeck/cards';
import { SAVE_KEY } from '../../saveKey';
import { collectDeck } from './pack';
import { createTomb, enterTomb, rewardTomb, tombChoices } from './tomb';
import { startLesson, stepLesson } from './tutorial';
import { startTutorialDraft, stepTutorialDraft, tutorialShield } from './tutorialDraft';
import type { BattleAction } from './types';

const duel: BattleAction[] = [
  { type: 'play', uid: 1 }, { type: 'play', uid: 2 }, { type: 'end' },
  { type: 'play', uid: 3 }, { type: 'play', uid: 4 },
];
const examples = [
  { index: 0, id: 'cloud', before: 7, after: 9 },
  { index: 1, id: 'volley', before: 3, after: 5 },
  { index: 2, id: 'ford', before: 6, after: 8 },
  { index: -1, id: 'guard', before: 9, after: 11 },
];

describe('问剑初演 · 战后组牌', () => {
  it.each(examples)('挑牌 $index：$id 由真牌组进入下一关，佩上古器只加一次护盾', ({ index, ...result }) => {
    const start = startTutorialDraft();
    const initial = structuredClone(start);
    expect(start.run.rewards).toEqual(['cloud', 'volley', 'ford']);
    expect(start.run.rewards.map(id => CARDS[id].form)).toEqual(['flying_sword', 'flying_sword', 'common']);
    const picked = stepTutorialDraft(start, { type: 'pick', index });
    if (picked.phase !== 'relic') throw new Error('没有进入古器演练');
    expect(picked.run.deck).toHaveLength(index === -1 ? 11 : 12);
    expect(picked.run.deck.slice(0, 11)).toEqual(start.run.deck);
    if (index !== -1) expect(picked.run.deck.at(-1)).toMatchObject({ id: result.id, uid: 12 });
    expect(tutorialShield(picked)).toEqual({ ...result, after: result.before });
    expect(stepTutorialDraft(picked, { type: 'map' })).toBe(picked);
    const worn = stepTutorialDraft(picked, { type: 'equip' });
    if (worn.phase !== 'relic') throw new Error('未佩上古器');
    expect(worn.run).toEqual(rewardTomb(initial.run, index, 0));
    expect(worn.run.deck).toEqual(picked.run.deck);
    expect(tutorialShield(worn)).toEqual(result);
    expect(stepTutorialDraft(worn, { type: 'equip' })).toBe(worn);
    expect(stepTutorialDraft(worn, { type: 'pick', index })).toBe(worn);
    const fork = stepTutorialDraft(worn, { type: 'map' });
    expect(tombChoices(fork.run).map(n => n.kind)).toEqual(['camp', 'battle', 'elite']);
    let selected = fork;
    for (const lane of [0, 1, 2, 0]) {
      selected = stepTutorialDraft(selected, { type: 'route', lane });
      if (selected.phase !== 'route' || !selected.choice) throw new Error('未选路');
      const { choice } = selected;
      expect(choice).toEqual(enterTomb(fork.run, lane));
      expect(choice.path).toEqual([1, lane]);
      expect(choice.floor).toBe(1);
      expect(choice.relics).toEqual(['river']);
      expect(stepTutorialDraft(selected, { type: 'route', lane })).toBe(selected);
      if (!lane) {
        expect(choice.phase).toBe('camp');
        expect(choice.battle).toBeUndefined();
      } else {
        expect(choice.battle?.elite).toBe(lane === 2);
        expect(choice.battle?.relics).toEqual(['river']);
        if (!choice.battle) throw new Error('剑卫缺席');
        expect(collectDeck(choice.battle)).toEqual(picked.run.deck);
      }
    }
    expect(fork.run.path).toEqual([1]);
    expect(start).toEqual(initial);
  });

  it('拒绝越步、失效点击和虚构的第四条岔路', () => {
    const start = startTutorialDraft();
    expect(stepTutorialDraft(start, { type: 'equip' })).toBe(start);
    expect(stepTutorialDraft(start, { type: 'map' })).toBe(start);
    expect(stepTutorialDraft(start, { type: 'route', lane: 1 })).toBe(start);
    for (const index of [-2, 0.5, 3, NaN]) expect(stepTutorialDraft(start, { type: 'pick', index })).toBe(start);
    const picked = stepTutorialDraft(start, { type: 'pick', index: 0 });
    const worn = stepTutorialDraft(picked, { type: 'equip' });
    const fork = stepTutorialDraft(worn, { type: 'map' });
    expect(stepTutorialDraft(fork, { type: 'route', lane: 3 })).toBe(fork);
    expect(stepTutorialDraft(fork, { type: 'equip' })).toBe(fork);
    expect(stepTutorialDraft(fork, { type: 'pick', index: 1 })).toBe(fork);
  });

  it('辨盘四步、两合后组牌、单段重入、半途退出不读写主档与剑冢进度，也不借用真实对局', () => {
    const active = enterTomb(createTomb({
      seed: 546, depth: 15, floor: 4, form: 'heavy_melee', mode: 'tomb', playerRank: 6, enemyRank: 5,
    }), 1);
    const before = JSON.stringify(active);
    const bytes = new Map([[SAVE_KEY, JSON.stringify({ version: 21, swordTrials: { tombCleared: 4 } })],
      ['wendao:sword-deck:v1', JSON.stringify({ version: 2, active })]]);
    const saved = [...bytes];
    const storage = {
      getItem: vi.fn((key: string) => bytes.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => bytes.set(key, value)),
      removeItem: vi.fn((key: string) => bytes.delete(key)),
      clear: vi.fn(() => bytes.clear()),
    };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', storage);
    try {
      let lesson = startLesson();
      for (const area of ['enemy', 'player', 'energy', 'piles'] as const) {
        lesson = stepLesson(lesson, { type: 'read', area });
      }
      expect(lesson.chapter).toBe('duel');
      const win = duel.reduce(stepLesson, lesson);
      expect(win.chapter).toBe('draft');
      expect(win.duel.battle.result).toBe('won');
      const won = JSON.stringify(win);
      for (const { index } of examples) {
        const rehearse = () => {
          const picked = stepTutorialDraft(startTutorialDraft(), { type: 'pick', index });
          const worn = stepTutorialDraft(picked, { type: 'equip' });
          if (worn.phase === 'relic') tutorialShield(worn);
          const fork = stepTutorialDraft(worn, { type: 'map' });
          return stepTutorialDraft(fork, { type: 'route', lane: 2 });
        };
        const paused = rehearse();
        expect(rehearse()).toEqual(paused);
        paused.run.deck[0].warmth++;
        expect(rehearse().run.deck[0].warmth).toBe(0);
      }
      expect(JSON.stringify(win)).toBe(won);
      expect(JSON.stringify(active)).toBe(before);
      for (const access of Object.values(storage)) expect(access).not.toHaveBeenCalled();
      expect([...bytes]).toEqual(saved);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
