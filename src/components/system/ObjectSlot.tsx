import { useState, type ReactNode } from 'react';

export type ObjectGrade = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type ObjectSlotState =
  | 'owned'
  | 'equipped'
  | 'unowned'
  | 'borrowed'
  | 'locked'
  | 'pending'
  | 'preview'
  | 'empty';

export interface ObjectSlotProps {
  id: string;
  name: string;
  shortName?: string;
  art?: string | ReactNode;
  grade?: ObjectGrade;
  size?: 48 | 64 | 80;
  count?: number | string;
  owner?: string;
  selected?: boolean;
  compare?: 'up' | 'down' | 'mixed' | 'same';
  state?: ObjectSlotState;
  stateLabel?: string;
  disabled?: boolean;
  onSelect?: () => void;
  testId?: string;
  className?: string;
}

const DEFAULT_STATE_LABEL: Partial<Record<ObjectSlotState, string>> = {
  equipped: '已佩',
  borrowed: '试借',
  locked: '未开',
  pending: '待择',
  preview: '预览',
  empty: '空席',
};

const COMPARE_SYMBOL: Record<NonNullable<ObjectSlotProps['compare']>, string> = {
  up: '▲ 升',
  down: '▼ 降',
  mixed: '▲▼ 互有升降',
  same: '— 持平',
};

/**
 * P08 · ObjectSlot — Single item/guardian visual frame with unique grade pigment + semantic state badges.
 * Read-only slots render non-interactive containers (no fake focus); selectable slots render native <button>.
 */
export function ObjectSlot({
  id,
  name,
  shortName,
  art,
  grade = 'common',
  size = 64,
  count,
  owner,
  selected = false,
  compare,
  state = 'owned',
  stateLabel,
  disabled = false,
  onSelect,
  testId,
  className,
}: ObjectSlotProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const badge = stateLabel ?? DEFAULT_STATE_LABEL[state];
  const displayName = shortName ?? name;
  const accessibleName = [
    name,
    badge,
    count !== undefined ? `数量 ${count}` : undefined,
    owner,
    compare ? COMPARE_SYMBOL[compare] : undefined,
  ].filter(Boolean).join('，');

  const content = (
    <>
      <span className="wd-slot-frame">
        {typeof art === 'string' && !imgFailed ? (
          <img
            src={art}
            alt=""
            aria-hidden="true"
            className="wd-slot-art"
            draggable={false}
            onError={() => setImgFailed(true)}
          />
        ) : typeof art !== 'string' && art ? (
          art
        ) : (
          <span className="wd-slot-fallback" aria-hidden="true">
            {displayName.slice(0, 1)}
          </span>
        )}
        {badge && <span className="wd-slot-state-tag">{badge}</span>}
        {count !== undefined && <span className="wd-slot-count wd-num">{count}</span>}
      </span>
      <span className="wd-slot-name">{displayName}</span>
      {compare && (
        <span className="wd-slot-compare" data-dir={compare}>
          {COMPARE_SYMBOL[compare]}
        </span>
      )}
    </>
  );

  const classes = className ? `wd-slot ${className}` : 'wd-slot';

  if (onSelect) {
    return (
      <button
        type="button"
        className={classes}
        disabled={disabled || state === 'locked'}
        data-primitive="P08"
        data-object-id={id}
        data-grade={grade}
        data-size={size}
        data-state={state}
        data-selected={selected ? 'true' : undefined}
        aria-pressed={selected}
        aria-label={accessibleName}
        data-testid={testId}
        onClick={onSelect}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={classes}
      data-primitive="P08"
      data-object-id={id}
      data-grade={grade}
      data-size={size}
      data-state={state}
      data-selected={selected ? 'true' : undefined}
      aria-label={accessibleName}
      data-testid={testId}
    >
      {content}
    </div>
  );
}
