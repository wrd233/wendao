import { describe, expect, it } from 'vitest';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { PORTRAIT_NAMES } from '../../engine/chronicle/tiandaoBeats';
import type { MeridianAct, MeridianBook } from '../../engine/meridianDao/records';
import { FORCE, STRATEGIES } from '../../engine/meridianDao/strategies';
import { replayTrial, TRIALS, type TrialMove } from '../../engine/meridianDao/trial';
import { meridianStory } from './story';

const acts = [1, 2, 3] as const;
function book(count: number, crisis: TrialMove[] = STRATEGIES[3]): MeridianBook {
  const proofs = TRIALS.slice(0, count).map(({ id }) => {
    const result = replayTrial(id, id === 3 ? crisis : STRATEGIES[id]);
    if (!result?.proof) throw new Error('未能亲证第' + id + '试');
    return result.proof;
  });
  return { name: count ? '霜潭照月一息归真' : '', heart: '守神', proofs, choices: {}, actNames: {}, active: null, error: '' };
}

function scene(record: MeridianBook, act: MeridianAct) {
  const play = meridianStory(record, act);
  if (!play) throw new Error('这一折应已开卷');
  return play;
}

describe('一声与回声 · 脉修三折', () => {
  it('只看初试、三试、五试的亲证，前一折不读也不截断后一折', () => {
    const actual = Array.from({ length: 7 }, (_, count) => {
      const page = book(count);
      return acts.filter(act => meridianStory(page, act));
    });
    expect(actual).toEqual([[], [1], [1], [1, 2], [1, 2], [1, 2, 3], [1, 2, 3]]);
  });

  it('全长题名、两条戏路的每句与题签都经天道验词，人物有原画可寻', () => {
    for (const route of [STRATEGIES[3], FORCE]) {
      const page = book(5, route);
      for (const act of acts) {
        const { title, question, beats, options } = scene(page, act);
        checkTiandaoBeats(beats);
        checkTiandaoBeats([{ text: title }, { text: question }]);
        for (const { label, note, coda } of options) checkTiandaoBeats([{ text: label }, { text: note }, { text: coda }]);
        const cast = beats.flatMap(({ portrait, speaker }) => {
          if (!portrait || portrait === 'traveler') return [];
          expect(speaker).toBe(PORTRAIT_NAMES[portrait]);
          return portrait;
        });
        expect([...new Set(cast)]).toEqual([['lu-qingsong'], ['asheng', 'zhiyao'], ['keeper']][act - 1]);
        if (act !== 2) expect(beats.map(beat => beat.text).join('')).toContain('《' + page.name + '》');
      }
    }
  });

  it('石门前的七行空白，只能由真正守神七日的人提笔', () => {
    const saved = scene(book(3), 2);
    const escaped = scene(book(3, FORCE), 2);
    expect(saved.options.map(slip => slip.key)).toEqual(['guard']);
    expect(saved.options[0].note).toBe('第一日惯用气路已断，改道守神七日。第八日，同门来救。');
    expect(JSON.stringify(saved)).not.toMatch(/脱困失败|强冲|断骨/);
    expect(escaped.options.map(slip => slip.key)).toEqual(['force']);
    expect(escaped.options[0].label).toContain('断骨续脉');
    expect(escaped.beats.map(b => b.text).join('')).toContain('当天改了道，第三日，才燃血冲开石门');
    expect(JSON.stringify(escaped)).not.toMatch(/改道守神|七行|七日/);
  });

  it('第一日循惯路、第二日改道、后借寒势，戏词与题记都照实留住这一天', () => {
    const delayed = STRATEGIES[3].slice();
    delayed[0] = { gate: 'main', verb: 'rest' };
    delayed[5] = { gate: 'mind', verb: 'borrow' };
    const page = book(3, delayed);
    expect(page.proofs[2].rerouteDay).toBe(2);
    const play = scene(page, 2);
    expect(play.beats.map(b => b.text).join('')).toContain('第二日，我改了道');
    expect(play.options[0].note).toContain('第二日改道');
    expect(play.options[0].note).not.toContain('改道守神七日');
  });

  it('六种落款重温都只见旧名、原句与所选后文，不再出现可选项，也不改手记', () => {
    const seen = new Set<string>();
    for (const history of [STRATEGIES[3], FORCE]) {
      const page = book(5, history);
      for (const act of acts) {
        const first = scene(page, act);
        for (const slip of first.options) {
          seen.add(slip.key);
          const later = { ...page, name: '一息', actNames: { [act]: page.name }, choices: { [act]: slip.key } };
          const before = structuredClone(later);
          const second = scene(later, act);
          expect(second.options).toEqual([]);
          expect(second.memory).toEqual(slip);
          expect(second.beats).toEqual(first.beats);
          expect(later).toEqual(before);
        }
      }
    }
    expect([...seen].sort()).toEqual(['breath', 'force', 'guard', 'half', 'lend', 'stone']);
  });

  it('强冲的旧证不能配守神题记，即使误传给演出也不开卷', () => {
    const page = book(3, FORCE);
    page.choices[2] = 'guard';
    expect(meridianStory(page, 2)).toBeNull();
  });
});
