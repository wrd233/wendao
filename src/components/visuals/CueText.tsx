export type CueToken = { kind: 'plain' | 'action' | 'term' | 'num'; text: string };
const isDigit = (c = '') => c >= '0' && c <= '9';

export function parseCueTokens(text: string): CueToken[] {
  const out: CueToken[] = [];
  let plain = '';
  const flush = () => { if (plain) { out.push({ kind: 'plain', text: plain }); plain = ''; } };
  for (let i = 0; i < text.length; ) {
    const ch = text[i];
    const close = ch === '【' ? '】' : ch === '「' ? '」' : ch === '{' ? '}' : '';
    const end = close ? text.indexOf(close, i + 1) : -1;
    if (end > i + 1) {
      flush();
      out.push({
        kind: ch === '【' ? 'action' : ch === '「' ? 'term' : 'num',
        text: ch === '{' ? text.slice(i + 1, end) : text.slice(i, end + 1),
      });
      i = end + 1;
    } else if (isDigit(ch) || ('+-−×'.includes(ch) && isDigit(text[i + 1]))) {
      flush();
      let j = i + 1;
      while (j < text.length && (isDigit(text[j]) || '.,/%×'.includes(text[j]))) j++;
      out.push({ kind: 'num', text: text.slice(i, j) });
      i = j;
    } else {
      plain += ch;
      i++;
    }
  }
  flush();
  return out;
}

export function CueText({ text }: { text: string }) {
  return <>{parseCueTokens(text).map((t, i) => t.kind === 'plain' ? t.text
    : t.kind === 'action' ? <strong key={i} className="cue-action">{t.text}</strong>
    : <span key={i} className={t.kind === 'term' ? 'cue-term' : 'cue-num num-tabular'}>{t.text}</span>)}</>;
}
