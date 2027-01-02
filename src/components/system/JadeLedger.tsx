import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Action } from './Action';
import { SilkScroll } from './SilkScroll';

export interface JadeLedgerSection {
  id: string;
  title: string;
  content: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  triggerTestId?: string;
}

export interface JadeLedgerProps {
  /** 'dialog' renders inside P06 SilkScroll; 'inline' renders as desktop right desk or embedded card. */
  mode?: 'dialog' | 'inline';
  open?: boolean;
  subject: string;
  snapshot?: string;
  sections?: readonly JadeLedgerSection[];
  source?: string;
  stale?: boolean;
  staleReason?: string;
  onRefresh?: () => void;
  onClose?: () => void;
  origin?: HTMLElement | null;
  footer?: ReactNode;
  sheetId?: string;
  testId?: string;
  className?: string;
  children?: ReactNode;
}

function LedgerSectionItem({ section }: { section: JadeLedgerSection }) {
  const [expanded, setExpanded] = useState(section.defaultOpen ?? !section.collapsible);
  const panelId = useId();

  if (!section.collapsible) {
    return (
      <section className="wd-ledger-section" aria-label={section.title}>
        <h3 className="wd-ledger-section-title">{section.title}</h3>
        <div>{section.content}</div>
      </section>
    );
  }

  return (
    <section className="wd-ledger-section">
      <button
        type="button"
        className="wd-ledger-toggle"
        aria-expanded={expanded}
        aria-controls={panelId}
        data-testid={section.triggerTestId}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span>{section.title}</span>
        {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
      </button>
      {expanded && (
        <div id={panelId} className="wd-t2">
          {section.content}
        </div>
      )}
    </section>
  );
}

/**
 * P07 · JadeLedger — Layer-2 inspection ledger (mobile half/full drawer or desktop right desk).
 * Carries formulas, sources, before/after comparisons, and stale read-only states without creating fake purchase buttons.
 */
export function JadeLedger({
  mode = 'dialog',
  open = true,
  subject,
  snapshot,
  sections,
  source,
  stale = false,
  staleReason = '条件已变动，请再看一遍最新情形',
  onRefresh,
  onClose,
  origin,
  footer,
  sheetId,
  testId,
  className,
  children,
}: JadeLedgerProps) {
  const body = (
    <div
      className={mode === 'inline' ? (className ? `wd-ledger-card ${className}` : 'wd-ledger-card') : 'wd-ledger-sections'}
      data-primitive="P07"
      data-stale={stale ? 'true' : undefined}
      data-testid={mode === 'inline' ? testId : undefined}
    >
      {mode === 'inline' && (
        <header className="wd-ledger-head">
          <div>
            <h2 className="wd-ledger-subject">{subject}</h2>
            {snapshot && <p className="wd-ledger-snapshot wd-num">{snapshot}</p>}
          </div>
          {onClose && (
            <Action tone="link" size="compact" verb="收起" onIntent={onClose} />
          )}
        </header>
      )}

      {mode === 'dialog' && snapshot && (
        <p className="wd-ledger-snapshot wd-num">{snapshot}</p>
      )}

      {stale && (
        <div className="wd-ledger-stale" role="status">
          <span>{staleReason}</span>
          {onRefresh && (
            <Action tone="secondary" size="compact" verb="再看一遍" onIntent={onRefresh} />
          )}
        </div>
      )}

      {sections && sections.length > 0 && (
        <div className="wd-ledger-sections">
          {sections.map((section) => (
            <LedgerSectionItem key={section.id} section={section} />
          ))}
        </div>
      )}

      {children}

      {source && <p className="wd-ledger-source">出处：{source}</p>}
      {mode === 'inline' && footer}
    </div>
  );

  if (mode === 'inline') {
    return open ? body : null;
  }

  return (
    <SilkScroll
      open={open}
      title={subject}
      eyebrow="玉简明细"
      purpose="brief"
      sheetId={sheetId}
      origin={origin}
      onClose={onClose}
      actions={footer}
      testId={testId}
      className={className}
    >
      {body}
    </SilkScroll>
  );
}
