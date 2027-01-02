import type { ReactNode } from 'react';
import { Action } from './Action';
import { SilkScroll } from './SilkScroll';

export type RiteOutcome = 'win' | 'loss' | 'withdraw' | 'breakthrough' | 'unseal' | 'practice';

export interface RiteStampProps {
  outcome: RiteOutcome;
  sealText?: string;
  title: string;
  evidence: ReactNode;
  gains?: ReactNode;
  next?: ReactNode;
  modal?: boolean;
  inline?: boolean;
  onSkip?: () => void;
  onClose?: () => void;
  origin?: HTMLElement | null;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
  className?: string;
  children?: ReactNode;
}

const DEFAULT_SEAL: Record<RiteOutcome, string> = {
  win: '破',
  loss: '未破',
  withdraw: '收手',
  breakthrough: '破境',
  unseal: '启匣',
  practice: '试',
};

/**
 * P12 · RiteStamp — Outcome stamp card for win / loss / withdraw / breakthrough / unseal / practice.
 * Distinct stamp shape & pigment per outcome; never triggers duplicate settlement.
 */
export function RiteStamp({
  outcome,
  sealText,
  title,
  evidence,
  gains,
  next,
  modal = false,
  inline,
  onSkip,
  onClose,
  origin,
  testId,
  dataAttrs,
  className,
  children,
}: RiteStampProps) {
  const card = (
    <section
      className={className ? `wd-rite-stamp ${className}` : 'wd-rite-stamp'}
      data-primitive="P12"
      data-inline={inline || undefined}
      data-outcome={outcome}
      data-testid={modal ? undefined : testId}
      aria-label={title}
      {...(!modal ? dataAttrs : undefined)}
    >
      <header className="wd-rite-head">
        <span className="wd-rite-seal" aria-hidden="true">
          {sealText ?? DEFAULT_SEAL[outcome]}
        </span>
        <div className="wd-rite-title-group">
          <h3 className="wd-rite-title">{title}</h3>
          <div className="wd-rite-evidence">{evidence}</div>
        </div>
        {onSkip && (
          <Action tone="link" size="compact" verb="跳过" onIntent={onSkip} />
        )}
      </header>

      {gains}
      {children}

      {next && <div className="wd-rite-actions">{next}</div>}
    </section>
  );

  if (modal) {
    return (
      <SilkScroll
        title={title}
        eyebrow={sealText ?? DEFAULT_SEAL[outcome]}
        purpose="brief"
        origin={origin}
        onClose={onClose}
        testId={testId}
      >
        {card}
      </SilkScroll>
    );
  }

  return card;
}
