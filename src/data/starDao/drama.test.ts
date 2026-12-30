import { describe, expect, it } from 'vitest';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { castAt } from '../../components/chronicle/InkAvgBlocking';
import { sceneDuration } from '../../components/chronicle/InkAvgTiming';
import { starPlays } from './dramaIndex';
import { starPlay } from './drama';

const choices = [0, 1] as const;
const acts = ['well', 'ferry', 'river'] as const;
const lines = (play: ReturnType<typeof starPlay>) => play.beats.map(b => b.text).join('\n');

describe('星修三折', () => {
  it('八种归处皆能按旧剧场的分镜与气口演出；没有沉默的空签', () => {
    for (const well of choices) for (const ferry of choices) for (const river of choices) {
      const memory = Object.freeze({ well, ferry, river });
      for (const act of acts) {
        const play = starPlay(act, memory);
        checkTiandaoBeats(play.beats);
        expect(sceneDuration(play.beats)).toBeGreaterThan(30_000);
        expect(sceneDuration(play.beats)).toBeLessThan(95_000);
        expect(play.beats.every(beat => beat.text.length <= 42)).toBe(true);
        expect(new Set(starPlays[act].choices).size).toBe(2);
        expect(new Set(play.endings).size).toBe(2);
        expect(play.endings[memory[act]].length).toBeGreaterThan(14);
      }
    }
  });
  it('保留月相推得的日期，只划去必有月华，地脉未下定论', () => {
    const scene = starPlay('well', {});
    expect(lines(scene)).toMatch(/月食[^]*井水仍动[^]*下月十五/);
    expect(scene.prompt).toContain('必有月华');
    expect(scene.endings[1]).toContain('疑');
    expect(scene).toEqual(starPlay('well', { well: 0, ferry: 1, river: 1 }));
  });
  it('渡工自己下令上岸，洪水并未退去；首折只改变报汛的来处', () => {
    const first = starPlay('ferry', { well: 0 });
    const second = starPlay('ferry', { well: 1 });
    expect(lines(first)).not.toEqual(lines(second));
    for (const scene of [first, second]) {
      const cast = castAt(scene.beats, 4).filter(x => x.visible);
      expect(cast.map(x => x.id).sort()).toEqual(['ferryman-guest', 'liu-tingchao']);
      const call = scene.beats.findIndex(b => b.speaker === '柳听潮' && b.text.includes('上岸'));
      expect(call).toBeGreaterThan(4);
      expect(lines(scene).split('\n').slice(call + 1).join('')).toMatch(/山洪[^]*岸上/);
    }
    expect(first).toEqual(starPlay('ferry', { well: 0, ferry: 1, river: 0 }));
  });
  it('千里先断后验，陆青禾只写亲见，重温只取该折以前的旧迹', () => {
    const cuts = new Set<string>();
    for (const well of choices) for (const ferry of choices) {
      const scene = starPlay('river', { well, ferry });
      const seeing = lines(scene);
      expect(seeing).toMatch(/一滴[^]*明日[^]*断流[^]*封[^]*次日[^]*河床[^]*拆/);
      expect(scene.beats.some(b => b.portrait === 'keeper')).toBe(true);
      expect(scene.beats.some(b => b.portrait === 'lu-qinghe')).toBe(true);
      expect(scene).toEqual(starPlay('river', { well, ferry, river: 0 }));
      expect(scene).toEqual(starPlay('river', { well, ferry, river: 1 }));
      cuts.add(seeing);
    }
    expect(cuts.size).toBe(4);
  });
});
