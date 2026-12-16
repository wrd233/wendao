import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { StarEntry } from '../../../engine/starDao/model';
import { OmenReading, pickOmen } from './StarOmenReading';

const entry: StarEntry = {
  round: 1, year: 41, yearEnd: 42,
  omens: [{ id: 'well', title: '古井微纹', note: '水纹到第三块砖。' },
    { id: 'bell', title: '檐下铃', note: '铃舌只动过一回。' }],
  guess: { id: 'moon', prediction: '井水仍动', explanation: '必有月华' },
  sign: 'garden', signReceived: true, verdict: 'refuted', evidence: '出关时见花开。',
  observation: '月食无光，井纹又起。', insight: '留其日，疑其因。',
  title: '破妄星律', echo: '候露', lawIds: ['sumeru_wheel'], hidden: '照见两川',
};

describe('观兆手记 · 不把所疑写作所见', () => {
  it('第一处留作对照；换一处、取消、重选不会有第三景或同景相较', () => {
    const pair = pickOmen(pickOmen([], 'well'), 'ferry');
    expect(pair).toEqual(['well', 'ferry']);
    expect(pickOmen(pair, 'garden')).toEqual(['well', 'garden']);
    expect(pickOmen(pair, 'well')).toEqual(['ferry']);
    expect(pickOmen(pair, 'ferry')).toEqual(['well']);
    expect(pair).toEqual(['well', 'ferry']);
  });
  it('揭晓前不泄露新律；留原断与实见，只有解释被划掉', () => {
    const initial = renderToStaticMarkup(<OmenReading entry={entry} crossing />);
    expect(initial).toContain(entry.observation);
    expect(initial).toContain(entry.evidence);
    expect(initial).not.toContain('<del');
    expect(initial).not.toContain(entry.insight);
    expect(initial).not.toContain(entry.hidden);
    const complete = renderToStaticMarkup(<OmenReading entry={entry} />);
    expect(complete).toContain('<del>必有月华</del>');
    expect(complete).not.toContain('<del>井水仍动');
    for (const field of [entry.guess.prediction, entry.evidence, entry.observation, entry.insight,
      entry.echo, entry.title, entry.hidden!, '须弥岁轮', ...entry.omens.map(o => o.note)]) {
      expect(complete).toContain(field);
    }
  });
  it('井边所见与星签带来的消息分栏；不把药畦写成井纹的来处', () => {
    const initial = renderToStaticMarkup(<OmenReading entry={entry} crossing />);
    expect(initial).toContain('星签来信');
    expect(initial.indexOf('亲见')).toBeLessThan(initial.indexOf(entry.observation));
    expect(initial.indexOf(entry.observation)).toBeLessThan(initial.indexOf('星签来信'));
    expect(initial.indexOf('星签来信')).toBeLessThan(initial.indexOf(entry.evidence));
    const noNews = renderToStaticMarkup(<OmenReading entry={{ ...entry, signReceived: false }} />);
    expect(noNews).not.toContain('星签来信');
    expect(noNews).toContain('候时');
  });
  it('应验也不抹去另一种可能；旧页重读没有可再次落断或领赏的控件', () => {
    const complete = renderToStaticMarkup(<OmenReading entry={{ ...entry, verdict: 'answered', hidden: null }} />);
    expect(complete).not.toContain('<del');
    expect(complete).not.toContain('<button');
    expect(complete).not.toContain('照见两川');
    expect(complete).toContain(entry.guess.explanation);
    expect(complete).toContain(entry.guess.prediction);
  });
});
