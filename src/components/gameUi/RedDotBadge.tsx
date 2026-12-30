import type { CSSProperties } from 'react';

interface RedDotBadgeProps {
  /** 数量 > 0 时显示数字，否则显示醒目 "!" */
  count?: number;
  /** 设为 false 时隐藏 */
  show?: boolean;
  /** 轻量小圆点（无文字） */
  compact?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** 剑与远征式高辨识朱红提示徽章：一眼看清哪里有事可做、有奖可领 */
export function RedDotBadge({
  count,
  show = true,
  compact = false,
  label,
  className = '',
  style,
}: RedDotBadgeProps) {
  if (!show) return null;
  const text = compact ? '' : typeof count === 'number' && count > 0 ? (count > 99 ? '99+' : String(count)) : '!';
  return (
    <span
      className={`afk-red-dot ${compact ? 'is-compact' : ''} ${className}`.trim()}
      aria-label={label}
      aria-hidden={!label}
      style={style}
    >
      {text}
    </span>
  );
}
