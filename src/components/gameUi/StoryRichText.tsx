import { Fragment, type ReactNode } from 'react';
import {
  parseStoryRichText,
  stripRichText,
  type StorySegment,
  type StoryTone,
} from '../../engine/richText';

export type StoryRichTone = StoryTone;
export type StoryRichToken = StorySegment;

export function stripStoryRichTokens(text: string): string {
  return stripRichText(text);
}

export function parseStoryRichTokens(text: string, autoHighlight = true): StoryRichToken[] {
  return parseStoryRichText(text, { autoHighlight });
}

interface StoryRichTextProps {
  text: string;
  autoHighlight?: boolean;
  className?: string;
}

/**
 * 统一语义富文本渲染器（直接消费 engine/richText.ts）：
 * - `**关键机制**` -> 暖鎏金加粗
 * - `++正收益数值++` -> 翠玉加粗
 * - `--代价与风险--` -> 朱红加粗
 * - `[[触发条件/境界]]` -> 群青加粗
 * 无显式标记时自动识别数字、增益、消耗与境界词，让大段说明一眼抓住重点。
 */
export function StoryRichText({ text, autoHighlight = true, className }: StoryRichTextProps) {
  const tokens = parseStoryRichText(text, { autoHighlight });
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
      data-surface={surface === 'wood' ? 'lacquer' : 'paper'}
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
