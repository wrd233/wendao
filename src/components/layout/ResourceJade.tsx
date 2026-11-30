import { Droplets, Eye } from 'lucide-react';
import { formatNumber } from '../../utils/format';

export function ResourceJade({ kind, value, cap, rate }: {
  kind: 'qi' | 'spirit';
  value: number;
  cap: number;
  rate?: number;
}) {
  const label = kind === 'qi' ? '灵气' : '神识';
  const Icon = kind === 'qi' ? Droplets : Eye;
  const full = value >= cap;
  return (
    <div className={`resource-jade num-tabular ${full ? 'is-full' : ''}`} data-kind={kind}
      role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={Math.min(value, cap)}
      aria-valuetext={`${formatNumber(value)} / ${formatNumber(cap)}${full ? '，已满' : ''}`}>
      <span className="resource-liquid" style={{ transform: `scaleX(${Math.min(1, value / cap)})` }} />
      <span className="resource-jade-label"><Icon size={15} aria-hidden="true" /> {label}{full && <b>满</b>}</span>
      <strong>{formatNumber(value)} <span>/ {formatNumber(cap)}</span></strong>
      {rate !== undefined && <span className="resource-rate" aria-hidden="true">+{formatNumber(rate)}/秒</span>}
    </div>
  );
}
