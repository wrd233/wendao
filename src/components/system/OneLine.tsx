import type { ReactNode } from 'react';

export type OneLineKind = 'blocker' | 'risk' | 'progress' | 'unlock' | 'info';

export interface OneLineProps {
  /** Priority order: blocker > risk > progress > unlock > info */
  kind: OneLineKind;
  value: ReactNode;
  reason?: string;
  inspect?: () => void;
  inspectLabel?: string;
  /** Companion inline action (only when inspect is not set, avoiding nested interactive controls) */
  action?: ReactNode;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
  className?: string;
}

const KIND_MARK: Record<OneLineKind, string> = {
  blocker: '▲',
  risk: '◇',
  progress: '◆',
  unlock: '○',
  info: '·',
};

/**
 * P04 · OneLine — Single-line micro-status strip (32px static, 44px clickable).
 * Never steals focus; conveys blocker > risk/price > progress > next unlock.
 */
export function OneLine({
  kind,
  value,
  reason,
  inspect,
  inspectLabel,
  action,
  testId,
  dataAttrs,
  className,
}: OneLineProps) {
  const classes = className ? `wd-oneline ${className}` : 'wd-oneline';

  if (inspect && !action) {
    return (
      <button
        type="button"
        className={classes}
        data-primitive="P04"
        data-kind={kind}
        data-testid={testId}
        aria-label={inspectLabel}
        onClick={inspect}
        {...dataAttrs}
      >
        <span className="wd-oneline-mark" aria-hidden="true">{KIND_MARK[kind]}</span>
        <span className="wd-oneline-text">
          {value}
          {reason ? <span className="wd-oneline-reason"> · {reason}</span> : null}
        </span>
        <span className="wd-oneline-mark" aria-hidden="true">▸</span>
      </button>
    );
  }

  return (
    <div
      className={classes}
      role="status"
      aria-live="polite"
      data-primitive="P04"
      data-kind={kind}
      data-testid={testId}
      {...dataAttrs}
    >
      <span className="wd-oneline-mark" aria-hidden="true">{KIND_MARK[kind]}</span>
      <span className="wd-oneline-text">
        {value}
        {reason ? <span className="wd-oneline-reason"> · {reason}</span> : null}
      </span>
      {action && <span className="wd-oneline-action">{action}</span>}
    </div>
  );
}
