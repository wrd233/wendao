export type StoryTone = 'plain' | 'gold' | 'gain' | 'cost' | 'trigger';
export interface StorySegment { text: string; tone: StoryTone }
export interface RichTextIssue {
  code: 'unclosed' | 'unexpected-close' | 'empty' | 'nested' | 'long-paragraph';
  index: number;
}

const marks = { '**': 'gold', '++': 'gain', '--': 'cost', '[[': 'trigger' } as const;
const marker = /\*\*|\+\+|--|\[\[|\]\]/g;
const automatic = /(?:不(?:会|再|需(?:要)?)?|无需|免(?:除)?|零|无)(?:额外)?(?:消耗|花费|扣除|耗费|耗)|(?:消耗|花费|扣除|失去|损失|耗费|风险|代价)|(?:获得|增加|提高|提升|恢复|返还|奖励)|[+＋−－-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:万亿|亿|万|兆|[kKMBT])?(?:%|％|倍)?|(?:点击|选择|按住|松开|达到|冲开|装备|炼气|筑基|金丹|元婴|化神|炼虚|合体|大乘|太初真仙)|(?:战力|破境|剑伤|灵气|灵石|神识|丹毒|悟道点|道韵|器魄)/g;

function highlight(text: string): StorySegment[] {
  const parts: StorySegment[] = [];
  let cursor = 0, direction: StoryTone = 'gold';
  for (const match of text.matchAll(automatic)) {
    const word = match[0], gap = text.slice(cursor, match.index);
    if (gap) parts.push({ text: gap, tone: 'plain' });
    if (/[，。；、！？：,;!?\n]/.test(gap)) direction = 'gold';
    let tone: StoryTone;
    if (/^(?:不|无需|免|零|无)/.test(word)) tone = direction = 'gain';
    else if (/^(?:消耗|花费|扣除|失去|损失|耗费|风险|代价)/.test(word)) tone = direction = 'cost';
    else if (/^(?:获得|增加|提高|提升|恢复|返还|奖励)/.test(word)) tone = direction = 'gain';
    else if (/^[−－-]/.test(word)) tone = 'cost';
    else if (/^[+＋]/.test(word)) tone = 'gain';
    else if (/^\d/.test(word)) { tone = direction; direction = 'gold'; }
    else if (/^(?:战力|破境|剑伤|灵气|灵石|神识|丹毒|悟道点|道韵|器魄)$/.test(word)) tone = 'gold';
    else tone = 'trigger';
    parts.push({ text: word, tone });
    cursor = match.index + word.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), tone: 'plain' });
  return parts;
}

// Flat, paragraph-local grammar. Preserve malformed input literally so that even a
// mismatched delimiter cannot swallow a cost or change the rest of the page.
function scan(text: string) {
  const parts: StorySegment[] = [], issues: RichTextIssue[] = [];
  let start = -1, end = '', tone: StoryTone = 'plain', cursor = 0;
  for (const m of text.matchAll(marker)) {
    const token = m[0], index = m.index;
    if (start !== -1) {
      if (token !== end) {
        issues.push({ code: 'nested', index });
        continue;
      }
      const value = text.slice(start + 2, index);
      if (!value.trim()) issues.push({ code: 'empty', index: start });
      if (value.includes('\n')) issues.push({ code: 'unclosed', index: start });
      parts.push({ text: value, tone });
      start = -1;
      cursor = index + 2;
    } else if (token === ']]') issues.push({ code: 'unexpected-close', index });
    else {
      if (index > cursor) parts.push({ text: text.slice(cursor, index), tone: 'plain' });
      start = index;
      end = token === '[[' ? ']]' : token;
      tone = marks[token as keyof typeof marks];
    }
  }
  if (start !== -1) issues.push({ code: 'unclosed', index: start });
  if (cursor < text.length) parts.push({ text: text.slice(cursor), tone: 'plain' });
  return { parts, issues };
}

export function parseStoryRichText(text: string, { autoHighlight = true } = {}): StorySegment[] {
  const { parts, issues } = scan(text);
  if (issues.length) return [{ text, tone: 'plain' }];
  return autoHighlight && !parts.some(p => p.tone !== 'plain') ? highlight(text) : parts;
}

export function stripRichText(text: string): string {
  return parseStoryRichText(text, { autoHighlight: false }).map(p => p.text).join('');
}

export function validateRichText(text: string): RichTextIssue[] {
  const { issues } = scan(text);
  for (const line of text.matchAll(/[^\r\n]+/g)) {
    if (line[0].trim().length > 120 && !parseStoryRichText(line[0], { autoHighlight: false }).some(p => p.tone !== 'plain'))
      issues.push({ code: 'long-paragraph', index: line.index });
  }
  return issues;
}
