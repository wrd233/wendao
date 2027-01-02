import { useState, type ReactNode } from 'react';
import { Action } from './Action';

export type LootBucket = 'settled' | 'pending' | 'converted';

export interface LootTrayEntry {
  id: string;
  label: string;
  amount: string;
  bucket?: LootBucket;
  negative?: boolean;
  icon?: ReactNode;
  note?: string;
}

export interface LootTrayProps {
  receiptKey: string;
  title?: string;
  settled: readonly LootTrayEntry[];
  pending?: readonly LootTrayEntry[];
  converted?: readonly LootTrayEntry[];
  emptyText?: string;
  /** Maximum visible slots before routing overflow to inspect. Defaults to 10 (2 rows x 5). */
  maxVisible?: number;
  reveal?: 'animated' | 'instant';
  onSkip?: () => void;
  onInspectMore?: () => void;
  className?: string;
  testId?: string;
  inline?: boolean;
}

const BUCKET_TAG: Record<LootBucket, string> = {
  settled: '已收好',
  pending: '待择',
  converted: '折算',
};

/**
 * P10 · LootTray — Settled vs pending vs converted gains display.
 * Non-blocking 720ms unseal motion with instant skip (skips animation only, never replays settlement).
 */
export function LootTray({
  receiptKey,
  title = '此番所得',
  settled,
  pending = [],
  converted = [],
  emptyText = '此番无净变',
  maxVisible = 10,
  reveal = 'animated',
  onSkip,
  onInspectMore,
  className,
  testId,
  inline,
}: LootTrayProps) {
  const [skippedKey, setSkippedKey] = useState<string | null>(null);
  const effectiveReveal = reveal === 'instant' || skippedKey === receiptKey ? 'instant' : 'animated';

  const allEntries: Array<LootTrayEntry & { resolvedBucket: LootBucket }> = [
    ...settled.map((item) => ({ ...item, resolvedBucket: item.bucket ?? ('settled' as const) })),
    ...pending.map((item) => ({ ...item, resolvedBucket: 'pending' as const })),
    ...converted.map((item) => ({ ...item, resolvedBucket: 'converted' as const })),
  ];
  const visible = allEntries.slice(0, maxVisible);
  const overflowCount = Math.max(0, allEntries.length - visible.length);

  return (
    <section
      key={receiptKey}
      className={className ? `wd-loot-tray ${className}` : 'wd-loot-tray'}
      data-primitive="P10"
      data-inline={inline || undefined}
      data-receipt-key={receiptKey}
      data-reveal={effectiveReveal}
      data-testid={testId}
      aria-label={title}
    >
      {!inline && <header className="wd-loot-head">
        <span className="wd-loot-title">{title}</span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
          {effectiveReveal === 'animated' && onSkip && (
            <Action
              tone="link"
              size="compact"
              verb="跳过演出"
              onIntent={() => {
                setSkippedKey(receiptKey);
                onSkip();
              }}
            />
          )}
          {overflowCount > 0 && onInspectMore && (
            <Action
              tone="link"
              size="compact"
              verb={`余 ${overflowCount} 项`}
              onIntent={onInspectMore}
            />
          )}
        </div>
      </header>}

      {visible.length === 0 ? (
        <p className="wd-loot-empty">{emptyText}</p>
      ) : (
        <div className="wd-loot-grid">
          {visible.map((entry) => (
            <div
              key={entry.id}
              className="wd-loot-chip"
              data-bucket={entry.resolvedBucket}
              data-negative={entry.negative ? 'true' : undefined}
              style={effectiveReveal === 'instant' ? { animation: 'none' } : undefined}
            >
              {entry.icon}
              <span className="wd-t1">{entry.label}</span>
              <strong className="wd-t2 wd-num">{entry.amount}</strong>
              {!inline && <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                {entry.note ?? BUCKET_TAG[entry.resolvedBucket]}
              </span>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
