import { RarityFrame, type FrameRank } from '../visuals/RarityFrame';
import type { ReactNode } from 'react';

export interface GameSlot {
  id: string;
  name: string;
  short?: string;
  icon: ReactNode;
  rank?: FrameRank;
  badge?: ReactNode;
  dot?: 'worn' | 'ready';
  label?: string;
  attrs?: Record<string, string>;
}
export function GameSlotGrid({
  items,
  selected,
  onPick,
  label,
  columns = 3,
}: {
  items: GameSlot[];
  selected?: string;
  onPick: (id: string) => void;
  label: string;
  columns?: number;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="ui-grid"
      style={{ gridTemplateColumns: 'repeat(' + columns + ',minmax(44px,1fr))' }}
    >
      {items.map((x, i) => (
        <button
          type="button"
          key={x.id}
          {...x.attrs}
          className="ui-slot"
          data-grade={x.rank ?? 'common'}
          aria-label={
            x.label ??
            [x.name, x.badge, x.dot === 'worn' ? '已佩' : x.dot === 'ready' ? '可操作' : '']
              .filter(Boolean)
              .join(' ')
          }
          aria-pressed={selected === undefined ? undefined : x.id === selected}
          onClick={() => onPick(x.id)}
          onKeyDown={(e) => {
            const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
            if (!delta) return;
            e.preventDefault();
            const target = e.currentTarget.parentElement?.children[i + delta];
            if (target instanceof HTMLElement) target.focus();
          }}
        >
          <RarityFrame rank={x.rank} />
          {x.icon}
          <b>{x.short ?? x.name.slice(0, 5)}</b>
          {x.badge != null && <sup>{x.badge}</sup>}
          {x.dot && <i data-dot={x.dot} />}
        </button>
      ))}
    </div>
  );
}
