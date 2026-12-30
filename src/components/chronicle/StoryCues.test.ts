import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { actLives, readLives, type LivesAction } from '../../engine/chronicle/lives';
import { elapseLives, INTERVAL_YEARS, YEAR_SEC } from '../../engine/chronicle/livesClock';
import { nextLives } from '../../engine/chronicle/livesCarry';
import { answerTiandao, pendingTiandao } from '../../engine/chronicle/tiandaoProtocol';
import { checkTiandaoBeats } from '../../engine/chronicle/tiandaoSchema';
import { numeral } from '../../engine/chronicle/chronology';
import type { GameState } from '../../types/game';
import { answerSheet, audience, counsel, parting, reunion, type Direction } from './StoryCues';

function act(state: GameState, action: LivesAction): GameState {
  const patch = actLives(state, action);
  expect(patch).not.toBeNull();
  return { ...state, ...patch };
}

const text = ({ beats }: Direction) => beats.map(b => b.text).join('');

describe('亲传演绎只取当事人的话', () => {
  it.each(['qingxuan', 'asheng', 'zhiyao'] as const)('%s：初见、来信、三种回书与辞山，换世后不冒用旧人姓名', persona => {
    const s = { ...createInitialState(1000), realmIndex: 6 };
    const visitor = readLives(s).candidates.find(p => p.persona === persona)!;
    const intro = audience(visitor);
    expect(intro.beats[0].text).toBe(visitor.opening);
    if (persona === 'qingxuan') expect(intro.mood).not.toBe('rain');
    if (persona === 'asheng') expect(text(intro)).toContain('爹背我');
    expect(intro.beats.at(-1)).toMatchObject({ speaker: visitor.name, portrait: persona });
    checkTiandaoBeats(intro.beats);

    const admitted = act(s, { type: 'admit', id: visitor.id });
    const after = { ...admitted, lives: elapseLives(admitted, YEAR_SEC) };
    const letter = pendingTiandao(after, visitor.id)!;
    const seen = JSON.stringify(letter);
    const show = counsel(letter);
    checkTiandaoBeats(show.beats);
    expect(text(show)).toBe(letter.body.replaceAll('\n', ''));
    expect(JSON.stringify(letter)).toBe(seen);
    const forms = new Set<string>();
    for (const choice of letter.choices) {
      const answer = answerTiandao(after, letter.token, choice.id);
      expect(answer.ok).toBe(true);
      const [pupil] = readLives({ ...after, ...answer.patch }).students;
      const reply = answerSheet(pupil);
      checkTiandaoBeats(reply.beats);
      expect(text(reply)).toContain(pupil.reply);
      expect(text(reply)).toContain(pupil.form);
      forms.add(pupil.form!);
    }
    expect(forms.size).toBe(3);
    const farewell = parting(visitor, undefined, numeral(INTERVAL_YEARS) + '年');
    checkTiandaoBeats(farewell.beats);
    expect(text(farewell)).not.toContain('留给了');
    const later = { ...after, lives: nextLives(after), reincarnationCount: 1 };
    const successor = readLives(later).candidates.find(p => p.persona === persona)!;
    expect(successor.name).not.toBe(visitor.name);
    expect(audience(successor).beats.at(-1)?.speaker).toBe(successor.name);
  });

  it('以白发作引，入门的旧影迟至故人开口才浮现，纸背的线索成句而读', () => {
    const base = { ...createInitialState(1000), realmIndex: 6 };
    const hosted = act(base, { type: 'admit', id: '1:zhiyao' });
    const next = { ...hosted, lives: nextLives(hosted), reincarnationCount: 1 };
    const stage = reunion(readLives(next).echoes[0]);
    checkTiandaoBeats(stage.beats);
    expect(text(stage)).toMatch(/白发.*湿布/);
    expect(stage.beats.find(b => b.portrait)).toMatchObject({ speaker: '芷药', portrait: 'zhiyao' });
    expect(stage.beats.at(-1)?.text).toBe('不添药。你把火往外撤半寸，闻一闻。');
  });

  it('按真实去处分开旧山门与未寄信；前文、临赠物、原话不改，重看不替玩家学招', () => {
    const raw = createInitialState(1000);
    const item = 'relic_silk_sword';
    const senior = { ...raw, realmIndex: 6, ownedRelics: [...raw.ownedRelics, item] };
    const one = act(senior, { type: 'admit', id: '1:qingxuan' });
    const two = act(one, { type: 'admit', id: '1:asheng' });
    const plan = act(two, { type: 'plan', plan: { gift: { id: '1:asheng', item } } });
    const later = { ...plan, reincarnationCount: 1, lives: nextLives(plan) };
    const views = readLives(later).echoes;
    expect(views.map(e => e.dead)).toEqual([false, true]);
    for (const e of views) {
      const met = act(later, { type: 'visit', id: e.id });
      const saved = JSON.stringify(met.lives);
      const seen = readLives(met).echoes.find(v => v.id === e.id)!;
      const scene = reunion(seen);
      checkTiandaoBeats(scene.beats);
      expect(scene.memory).toBe(e.dead ? 'absent' : 'aged');
      expect(text(scene)).toContain(e.opening);
      const entry = scene.beats.findIndex(b => b.portrait === e.student.persona);
      expect(entry).toBeGreaterThan(0);
      const turn = scene.beats[entry - 1];
      expect(turn.portrait).toBeUndefined();
      if (e.dead) {
        expect(scene.title).toContain('未寄遗札');
        expect(turn.text).toContain('纸');
      } else {
        expect(scene.title).toContain('旧影');
        expect(scene.subtitle).toContain(numeral(e.age) + '岁');
        expect(turn.text).toMatch(/白发.*湿.*剑/);
      }
      expect(text(scene)).toContain(e.voice);
      expect(scene.beats.at(-1)?.speaker).toBe(e.student.name + (e.dead ? '的遗札' : ''));
      if (e.student.gift) {
        expect(text(scene)).toContain(e.student.gift.name);
        expect(text(parting(e.student, e.student.gift.name, '六十一年'))).toContain(e.student.gift.name + '留给了阿生');
      }
      expect(JSON.stringify(met.lives)).toBe(saved);
      expect(seen.learned).toBeUndefined();
    }
  });
});
