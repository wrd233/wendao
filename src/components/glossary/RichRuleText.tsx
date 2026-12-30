import { Fragment, type ReactNode } from 'react';
import './richRuleText.css';

export type RuleTone = 'number' | 'gain' | 'cost' | 'action' | 'plain';
export interface RulePart { text: string; tone: RuleTone }

// Longer phrases precede their opposites: “不消耗” must never flash red.
// Deliberately do not match bare 点 / 花 / 开: those are common in names too.
const rules = new RegExp([
  /冲开穴位|自动领奖|增产|越快|越多|不消耗|不花费|不扣除|免消耗|免费|消耗降低|消耗减少|降低消耗|减少消耗|解锁|开启|领悟|获得|赠送|提高|提升|增加|增强|加快|加速|翻倍|更快|更强|更高|更容易|额外|恢复|返还|可用|点亮|保留|自动续炼/.source,
  /未解锁|耗尽|还差|需(?=\s*\d)|用完|要花|涨得慢|更贵|尚未开启|消耗|需要|需用|花费|耗费|扣除|损失|代价|风险|失去|受损|加重|下降|降低|减少|不足|失效|清空|消失/.source,
  /「[^「」\n]{1,12}」|【[^【】\n]{1,12}】|前往|点击|轻点|长按|切换|选择|打开|进入|查看|装上|穿上|换上|按住|拖动|领取/.source,
  /[+＋−\-×]?\d(?:\d|,\d{3})*(?:\.\d+)?(?:[%％倍万亿]|[×](?!\d))?/.source,
].map(source => `(${source})`).join('|'), 'gu');

/** Pure decoration: the text, punctuation and order always survive verbatim. */
export function parseRichRuleText(text: string): RulePart[] {
  const parts: RulePart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(rules)) {
    const [word, gain, cost, action] = match;
    if (cursor < match.index) parts.push({ text: text.slice(cursor, match.index), tone: 'plain' });
    parts.push({ text: word, tone: gain ? 'gain' : cost ? 'cost' : action ? 'action' : 'number' });
    cursor = match.index + word.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), tone: 'plain' });
  return parts;
}

interface RuleProps {
  text?: string | number;
  children?: ReactNode;
  /** Explicitly colour a known outcome instead of guessing from a signed value. */
  tone?: RuleTone;
}

export function RichRuleText({ text, children, tone }: RuleProps) {
  const value = text ?? children;
  if (tone && tone !== 'plain') return <span className="ink-rule" data-rule={tone}>{value}</span>;
  if (tone || (typeof value !== 'string' && typeof value !== 'number')) return <>{value}</>;
  return <>{parseRichRuleText(String(value)).map((part, index) => part.tone === 'plain'
    ? <Fragment key={index}>{part.text}</Fragment>
    : <span key={index} className="ink-rule" data-rule={part.tone}>{part.text}</span>)}</>;
}
