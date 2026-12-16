import type { TiandaoBeat } from '../../engine/chronicle/tiandaoSchema';

// The same score drives both the actor's breath in the browser and the
// director's duration check. Count a composed glyph (not a UTF-16 unit) once.
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', { granularity: 'grapheme' })
  : null;

export function beatTiming(beat: TiandaoBeat) {
  const glyphs = segmenter ? Array.from(segmenter.segment(beat.text), x => x.segment) : Array.from(beat.text);
  let t = 0;
  const offsets = glyphs.map((glyph, i) => {
    const at = t;
    t += 74;
    if (i + 1 < glyphs.length && !/[」』”’、，；。？！…]/u.test(glyphs[i + 1])) {
      if (/[，、：；,;:]/u.test(glyph)) t += 165;
      if (/[。？！…!?]/u.test(glyph)) t += 290;
    }
    return at;
  });
  return {
    glyphs, offsets,
    reveal: t + 140,
    hold: Math.min(3900, 1050 + glyphs.length * 50) + (beat.pause ?? 0),
    settle: 320 + (beat.pause ?? 0),
  };
}

export function sceneDuration(beats: readonly TiandaoBeat[]) {
  return beats.reduce((total, beat, index) => {
    const { reveal, hold, settle } = beatTiming(beat);
    return total + reveal + (index === beats.length - 1 ? settle : hold);
  }, 0);
}
