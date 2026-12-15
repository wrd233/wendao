// Keep the handscroll's line breaking independent of the browser. Width is
// measured in the caller's actual local font, never estimated by code points.
const startsLineBadly = /^[，。；：？！、…）》」』】’”％,.!?;:%]/u;
const endsLineBadly = /[（《「『【‘“]$/u;

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;

export function sealLines(copy: string, measure: (text: string) => number, available: number): string[] {
  const graphemes = segmenter ? Array.from(segmenter.segment(copy), part => part.segment) : Array.from(copy);
  const result: string[] = [];
  for (let start = 0; start < graphemes.length;) {
    let end = start + 1;
    while (end < graphemes.length && measure(graphemes.slice(start, end + 1).join('')) <= available) end++;
    // Carry a word back with punctuation rather than hanging ink past the border.
    while (end > start + 1 && (endsLineBadly.test(graphemes[end - 1]) || startsLineBadly.test(graphemes[end] ?? ''))) end--;
    // Room permitting, turn before a short book or relic name. Do not
    // split the last word onto a line with only a full stop for company.
    if (end - start > 8 && end < graphemes.length) {
      const line = graphemes.slice(start, end).join('');
      const name = line.match(/[《「][^》」《「]{1,6}$/u);
      if (name) {
        const candidate = end - Array.from(name[0]).length;
        const close = graphemes.indexOf(name[0].startsWith('《') ? '》' : '」', end);
        if (close > 0 && candidate > start + 3 &&
            measure(graphemes.slice(candidate, close + 1).join('')) <= available) end = candidate;
      }
      if (graphemes.length - end < 5) {
        for (let t = end - 1; t > start + 4 && graphemes.length - t <= 10; t--) {
          if (measure(graphemes.slice(t).join('')) > available) break;
          if (startsLineBadly.test(graphemes[t]) || endsLineBadly.test(graphemes[t - 1])) continue;
          if (graphemes.length - t >= 5) {
            end = t;
            if (/[，。；：？！、]/u.test(graphemes[t - 1])) break;
          }
        }
      }
    }
    result.push(graphemes.slice(start, end).join(''));
    start = end;
  }
  return result;
}
