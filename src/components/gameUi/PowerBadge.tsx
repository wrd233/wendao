import { AnimatedNumber } from './AnimatedNumber';
import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../../utils/format';
import { PowerFistIcon } from '../visuals/GameIcons';

interface PowerBadgeProps {
  power: number;
  /** 可选紧凑模式（用于子场景顶栏） */
  compact?: boolean;
  onClick?: () => void;
  label?: string;
  className?: string;
}

/** 全局统一战力锚点：任何变强都即时反馈数字与绿色增幅 */
export function PowerBadge({
  power,
  compact = false,
  onClick,
  label = '总战力',
  className = '',
}: PowerBadgeProps) {
  const rounded = Math.max(0, Math.round(power));
  const prevRef = useRef(rounded);
  const [delta, setDelta] = useState<number>(0);

  useEffect(() => {
    const diff = rounded - prevRef.current;
    prevRef.current = rounded;
    if (diff >= 1) {
      setDelta(diff);
      const timer = window.setTimeout(() => setDelta(0), 1700);
      return () => window.clearTimeout(timer);
    }
  }, [rounded]);

  const inner = (
    <>
      <PowerFistIcon size={compact ? 15 : 18} className="afk-power-icon" />
      <strong className="afk-power-val num-tabular"><AnimatedNumber value={rounded} /></strong>
      {delta > 0 && (
        <em className="afk-power-delta num-tabular" role="status">
          +{formatNumber(delta)}
        </em>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`afk-power-badge ${compact ? 'is-compact' : ''} ${delta > 0 ? 'is-rising' : ''} ${className}`.trim()}
        onClick={onClick}
        aria-label={`${label} ${formatNumber(rounded)}`}
        title={`${label} ${formatNumber(rounded)} · 点击查看战力明细`}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      className={`afk-power-badge ${compact ? 'is-compact' : ''} ${delta > 0 ? 'is-rising' : ''} ${className}`.trim()}
      aria-label={`${label} ${formatNumber(rounded)}`}
      title={`${label} ${formatNumber(rounded)}`}
    >
      {inner}
    </span>
  );
}
