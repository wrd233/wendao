import { Fragment, type ReactNode } from 'react';

export type StoryRichTone = 'plain' | 'gold' | 'gain' | 'cost' | 'trigger';

export interface StoryRichToken {
  text: string;
  tone: StoryRichTone;
}

const EXPLICIT_RE = /\*\*([^*]+)\*\*|\+\+([^+]+)\+\+|--([^-]+)--|\[\[([^\]]+)\]\]/g;

// Smart auto-highlight fallback when plain prose has no explicit markup.
// Negative/exempt phrases ("不消耗", "免消耗") precede cost words so they never flash red.
const AUTO_RE = new RegExp(
  [
    /不消耗|不花费|不扣除|免消耗|免费|无损移渡|消耗降低|消耗减少|降低消耗|解锁|开启|领悟|获得|提高|提升|增加|增强|加快|加速|翻倍|双倍|返还|恢复|暴击|减伤|护体|跃迁|连携/.source,
    /未解锁|耗尽|还差|不足|消耗|需要|花费|扣除|损失|代价|风险|受损|相克|废丹|业障/.source,
    /「[^「」\n]{1,14}」|【[^【】\n]{1,14}】|筑基|金丹|元婴|化神|炼虚|合体|大乘|飞升|渡劫/.source,
    /[+＋−\-×]?\d(?:\d|,\d{3})*(?:\.\d+)?(?:[%％倍万亿级层息秒颗炉道张枚★☆]|×(?!\d))?/.source,
  ]
    .map((src) => `(${src})`)
    .join('|'),
  'gu',
);

export function stripStoryRichTokens(text: string): string {
  return text.replace(EXPLICIT_RE, (_, g, p, c, t) => g ?? p ?? c ?? t ?? '');
}

export function parseStoryRichTokens(text: string, autoHighlight = true): StoryRichToken[] {
  if (!text) return [];
  const hasExplicit = /\*\*[^*]+\*\*|\+\+[^+]+\+\+|--[^-]+--|\[\[[^\]]+\]\]/.test(text);
  const tokens: StoryRichToken[] = [];

  if (hasExplicit) {
    let cursor = 0;
    for (const match of text.matchAll(EXPLICIT_RE)) {
      const idx = match.index ?? 0;
      if (idx > cursor) {
        const plainChunk = text.slice(cursor, idx);
        if (autoHighlight) {
          tokens.push(...parseAutoTokens(plainChunk));
        } else {
          tokens.push({ text: plainChunk, tone: 'plain' });
        }
      }
      const [, gold, gain, cost, trigger] = match;
      if (gold !== undefined) tokens.push({ text: gold, tone: 'gold' });
      else if (gain !== undefined) tokens.push({ text: gain, tone: 'gain' });
      else if (cost !== undefined) tokens.push({ text: cost, tone: 'cost' });
      else if (trigger !== undefined) tokens.push({ text: trigger, tone: 'trigger' });
      cursor = idx + match[0].length;
    }
    if (cursor < text.length) {
      const rest = text.slice(cursor);
      if (autoHighlight) tokens.push(...parseAutoTokens(rest));
      else tokens.push({ text: rest, tone: 'plain' });
    }
    return tokens;
  }

  return autoHighlight ? parseAutoTokens(text) : [{ text, tone: 'plain' }];
}

function parseAutoTokens(text: string): StoryRichToken[] {
  const tokens: StoryRichToken[] = [];
  let cursor = 0;
  for (const match of text.matchAll(AUTO_RE)) {
    const idx = match.index ?? 0;
    const [word, gain, cost, trigger] = match;
    if (idx > cursor) tokens.push({ text: text.slice(cursor, idx), tone: 'plain' });
    tokens.push({
      text: word,
      tone: gain ? 'gain' : cost ? 'cost' : trigger ? 'trigger' : 'gold',
    });
    cursor = idx + word.length;
  }
  if (cursor < text.length) tokens.push({ text: text.slice(cursor), tone: 'plain' });
  return tokens;
}

interface StoryRichTextProps {
  text: string;
  autoHighlight?: boolean;
  className?: string;
}

/**
 * 统一语义富文本渲染器：
 * - `**关键机制**` -> 暖鎏金加粗
 * - `++正收益数值++` -> 翠玉加粗
 * - `--代价与风险--` -> 朱红加粗
 * - `[[触发条件/境界]]` -> 群青加粗
 * 无显式标记时自动识别数字、增益、消耗与境界词，让大段说明一眼抓住重点。
 */
export function StoryRichText({ text, autoHighlight = true, className }: StoryRichTextProps) {
  const tokens = parseStoryRichTokens(text, autoHighlight);
  const content = tokens.map((tok, idx) =>
    tok.tone === 'plain' ? (
      <Fragment key={idx}>{tok.text}</Fragment>
    ) : (
      <strong key={idx} className={`sb-rt sb-rt-${tok.tone}`} data-rt={tok.tone}>
        {tok.text}
      </strong>
    ),
  );
  return className ? <span className={className}>{content}</span> : <>{content}</>;
}

interface StoryDescCardProps {
  title?: ReactNode;
  badge?: ReactNode;
  icon?: ReactNode;
  /** 支持直接传入一段或数组形式的完整富文本段落 */
  paragraphs?: readonly string[];
  children?: ReactNode;
  footer?: ReactNode;
  surface?: 'parchment' | 'wood';
  className?: string;
  'aria-label'?: string;
}

/**
 * 统一绘本风说明阅读卡：
 * 用一整块层次分明、重点加粗标色的顺滑段落替代散装 PPT 碎框。
 */
export function StoryDescCard({
  title,
  badge,
  icon,
  paragraphs,
  children,
  footer,
  surface = 'parchment',
  className = '',
  'aria-label': ariaLabel,
}: StoryDescCardProps) {
  return (
    <div
      role={ariaLabel ? 'region' : undefined}
      className={`sb-desc-card is-${surface} ${className}`.trim()}
      aria-label={ariaLabel}
    >
      {(title || badge || icon) && (
        <header className="sb-desc-head">
          {icon && <span className="sb-desc-icon" aria-hidden="true">{icon}</span>}
          {title && <h4 className="sb-desc-title">{title}</h4>}
          {badge && <span className="sb-desc-badge">{badge}</span>}
        </header>
      )}
      <div className="sb-desc-body">
        {paragraphs?.map((para, i) => (
          <p key={i} className="sb-desc-para">
            <StoryRichText text={para} />
          </p>
        ))}
        {children}
      </div>
      {footer && <footer className="sb-desc-foot">{footer}</footer>}
    </div>
  );
}
