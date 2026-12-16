import { describe, expect, it } from 'vitest';
import { castAt } from '../../components/chronicle/InkAvgBlocking';
import { PORTRAIT_NAMES } from '../../engine/chronicle/tiandaoBeats';
import { SWORD_GRIMOIRE, SWORD_TOMB_STAGES } from '../swordDao';
import { CARDS, STARTERS } from './cards';
import { EXAMINERS, EXAMINER_PORTRAITS } from './examiners';
import { RELICS, SCROLLS, SPIRITS } from './relics';
import { CAMP_CHOICES, ROUTES } from './routes';
import { campScene, examinerScene, type SwordScene } from './stories';

function checkScene(scene: SwordScene) {
  const { title, beats } = scene;
  expect(beats.length, title).toBeGreaterThanOrEqual(4);
  expect(beats.length, title).toBeLessThanOrEqual(8);
  expect(beats[0].portrait, title).toBeDefined();
  const cast = castAt(beats, beats.length - 1).filter(actor => actor.visible);
  expect(cast.map(actor => actor.mark).sort(), title).toEqual(['left', 'right']);
  for (const beat of beats) {
    expect(Array.from(beat.text).length, title).toBeLessThanOrEqual(42);
    expect(beat.text, title).not.toMatch(/[A-Za-z]|账本|结算|数值|属性/);
    if (beat.portrait) {
      const player = beat.portrait === 'traveler';
      expect(beat.speaker, title).toBe(player ? '你' : PORTRAIT_NAMES[beat.portrait]);
      expect(beat.side, title).toBe(player ? 'right' : 'left');
    }
  }
}

describe('隔溪一瞬 · 剑谱与分镜校样', () => {
  it('七道剑影不冒认见证人，先递剑、再由本场评语入戏', () => {
    const comment = '你肯等风停，手便稳了。';
    const titles = new Set<string>();
    for (const exam of EXAMINERS) {
      const before = examinerScene(exam.rank, 'before');
      const after = examinerScene(exam.rank, 'after', comment);
      checkScene(before);
      checkScene(after);
      titles.add(before.title);
      expect(before.beats[0].portrait).toBe(EXAMINER_PORTRAITS[exam.rank - 1]);
      expect(before.beats.at(-1)?.speaker).toBe(exam.name);
      expect(after.beats.filter(b => b.text === comment)).toEqual([
        expect.objectContaining({ speaker: exam.name }),
      ]);
      expect(before.beats.map(b => b.text)).not.toContain(comment);
    }
    expect(titles.size).toBe(7);
    expect(() => examinerScene(8, 'before')).toThrow(RangeError);
  });

  it('浅层沿用六关，深层每幕守关；每处火都可赴约，不会只有一条死路', () => {
    expect(ROUTES.shallow.map(row => row[0].name.split('·')[0])).toEqual(SWORD_TOMB_STAGES.map(s => s.name));
    expect(ROUTES.deep).toHaveLength(15);
    const stories = new Set<number>();
    for (const [depth, rows] of Object.entries(ROUTES)) {
      rows.forEach((row, floor) => {
        expect(row.map(n => n.lane)).toEqual([0, 1, 2]);
        const boss = depth === 'deep' ? (floor + 1) % 5 === 0 : floor === 5;
        for (const node of row) {
          expect(node.kind === 'boss').toBe(boss);
          expect(EXAMINERS[node.rank - 1]).toBeDefined();
          if (node.kind !== 'camp') continue;
          if (node.story === undefined) throw new Error('火边失约：' + node.name);
          stories.add(node.story);
          const scene = campScene(node.story);
          checkScene(scene);
          expect(scene.choiceLabel).toBeTruthy();
          const choices = CAMP_CHOICES[node.story];
          expect(new Set(choices.map(c => c.kind)).size).toBe(2);
          expect(choices.some(c => c.kind === 'heal' || c.kind === 'relic')).toBe(true);
          expect(choices[0].after).not.toBe(choices[1].after);
        }
      });
    }
    expect([...stories].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(() => campScene(-1)).toThrow(RangeError);
  });

  it('五门只借共通招和自家剑；八卷均有真招，古器与剑格不以暗号见人', () => {
    for (const [form, ids] of Object.entries(STARTERS)) {
      const cards = ids.map(id => CARDS[id]);
      expect(cards.every(c => c.form === form || c.form === 'common')).toBe(true);
      expect(cards.some(c => c.form === form && c.kind === 'core')).toBe(true);
      expect(cards.every(c => !c.exhaust && c.kind !== 'wound')).toBe(true);
    }
    for (const [id, entry] of Object.entries(SWORD_GRIMOIRE)) expect(SCROLLS[id].name).toBe(entry.name);
    for (const book of Object.values(SCROLLS)) expect(CARDS[book.card]).toBeDefined();
    for (const group of [CARDS, SCROLLS, RELICS, SPIRITS]) {
      for (const [id, entry] of Object.entries(group)) {
        expect(entry.id).toBe(id);
        expect(entry.name + entry.description).not.toMatch(/[A-Za-z]|账本|遥测/);
      }
    }
  });
});
