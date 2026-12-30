import { ArrowUpRight, Lock, Sparkles } from 'lucide-react';
import type { CapOverrideLine, EffectiveCapsSnapshot } from '../../data/playerLoopContract';
import { formatCapOverrideCopy } from '../../data/v11StoryCopy';
import './playerLoop.css';

export interface CapOverrideBadgeProps {
  /** 直接接收来自 realmCapEngine / EffectiveCapsSnapshot 的单维度破限行 */
  line: CapOverrideLine;
  /** 当前境界名（如「金丹大道」），用于拼接直观的破限等式 */
  realmName?: string;
  /** 紧凑单行胶囊模式（适合嵌入藏剑阁、护道人、丹房顶栏） */
  compact?: boolean;
  /** 底面配色：暖宣纸弹窗内用 parchment，深漆主舞台内用 ink */
  theme?: 'parchment' | 'ink';
  /** 点击跳转到对应大道或突破面板 */
  onClick?: () => void;
  className?: string;
}

export function CapOverrideBadge({
  line,
  realmName,
  compact = false,
  theme = 'parchment',
  onClick,
  className = '',
}: CapOverrideBadgeProps) {
  const copy = formatCapOverrideCopy(line, realmName);
  const interactive = Boolean(onClick);
  const rootClass = [
    'pl-cap-badge',
    `is-${theme}`,
    line.lifted ? 'is-lifted' : 'is-capped',
    compact ? 'is-compact' : '',
    interactive ? 'is-clickable' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <span className="pl-cap-seal" aria-hidden="true">
        {line.lifted ? <Sparkles size={14} /> : <Lock size={13} />}
        <span>{copy.daoBadge}</span>
      </span>

      <span className="pl-cap-text">
        <strong className="pl-cap-formula num-tabular">{copy.formula}</strong>
        {!compact && <small className="pl-cap-hint">{copy.hint}</small>}
      </span>

      {interactive && (
        <span className="pl-cap-arrow" aria-hidden="true">
          <ArrowUpRight size={14} />
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={rootClass}
        data-cap-dimension={line.dimension}
        data-cap-lifted={line.lifted ? 'true' : 'false'}
        onClick={onClick}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={rootClass}
      data-cap-dimension={line.dimension}
      data-cap-lifted={line.lifted ? 'true' : 'false'}
      role="status"
    >
      {inner}
    </div>
  );
}

/** 四大主力养成场景（藏剑阁 / 护道人 / 洞府练功阵 / 丹房）破限总览条 */
export function CapOverrideStrip({
  snapshot,
  theme = 'parchment',
  onSelectDimension,
  className = '',
}: {
  snapshot: EffectiveCapsSnapshot;
  theme?: 'parchment' | 'ink';
  onSelectDimension?: (dimension: CapOverrideLine['dimension']) => void;
  className?: string;
}) {
  const coreDims: readonly CapOverrideLine['dimension'][] = [
    'weapon',
    'guardian',
    'formation',
    'alchemy',
  ];

  return (
    <div className={`pl-cap-strip ${className}`} aria-label="境界承载上限与大道破限总览">
      {coreDims.map((dim) => (
        <CapOverrideBadge
          key={dim}
          line={snapshot.lines[dim]}
          realmName={snapshot.realm.realmName}
          theme={theme}
          onClick={onSelectDimension ? () => onSelectDimension(dim) : undefined}
        />
      ))}
    </div>
  );
}
