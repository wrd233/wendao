import { Droplets, Eye } from 'lucide-react';
import { formatNumber } from '../../utils/format';

export function ResourceJade({ kind, value, cap, rate, onClick }: {
  kind: 'qi' | 'spirit';
  value: number;
  cap: number;
  rate?: number;
  onClick?: () => void;
}) {
  const label = kind === 'qi' ? '灵气' : '神识储备';
  const Icon = kind === 'qi' ? Droplets : Eye;
  const full = value >= cap;
  const overflow = value > cap;
  const title = kind === 'qi'
    ? (overflow ? '灵气已越参考线，无损累积中 — 点击前往灵力淬体' : '灵气超过参考线后无损累积 — 点击前往淬体与推演')
    : '神识储备无硬上限累积 — 点击前往万念推演';

  const content = (
    <>
      <span className="resource-liquid" style={{ transform: `scaleX(${Math.min(1, value / Math.max(1, cap))})` }} />
      <span className="resource-jade-label"><Icon size={15} aria-hidden="true" /> {label}{overflow && <b>溢</b>}</span>
      <strong>{formatNumber(value)} <span>/ {formatNumber(cap)}</span></strong>
      {rate !== undefined && <span className="resource-rate" aria-hidden="true">+{formatNumber(rate)}/秒</span>}
    </>
  );

  const className = `resource-jade num-tabular ${full ? 'is-full' : ''} ${overflow ? 'is-overflow' : ''} ${onClick ? 'is-interactive' : ''}`;
  const ariaLabel = `${label} ${formatNumber(value)} / ${formatNumber(cap)}${overflow ? '，已溢出可淬体推演' : full ? '，已达参考线' : ''}`;

  if (onClick) {
    return (
      <button type="button" className={className} data-kind={kind} onClick={onClick} aria-label={ariaLabel} title={title}>
        {content}
      </button>
    );
  }

  return (
    <div className={className} data-kind={kind}
      role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={Math.min(value, cap)}
      aria-valuetext={`${formatNumber(value)} / ${formatNumber(cap)}${full ? '，已达参考线' : ''}`} title={title}>
      {content}
    </div>
  );
}
