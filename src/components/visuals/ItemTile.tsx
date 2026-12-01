import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { InkGlyph, type GlyphSpec } from './InkGlyph';

export const RANK_NAMES = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };
type Rank = keyof typeof RANK_NAMES;

export function ItemTile({ name, short, glyph, badge, rank, marked, className = '', ...button }: {
  name: string;
  short?: string;
  glyph: GlyphSpec;
  badge?: ReactNode;
  rank?: Rank;
  marked?: 'active' | 'ready' | 'locked';
} & Omit<ComponentPropsWithoutRef<'button'>, 'children'>) {
  return (
    <button {...button} type="button" aria-label={button['aria-label'] ?? name} title={button.title ?? name}
      className={`item-tile ${className}`} data-rank={rank} data-mark={marked}>
      <InkGlyph {...glyph} />
      <span className="item-name">{short ?? [...name].slice(0, 5).join('')}</span>
      {badge !== undefined && <span className="item-badge">{badge}</span>}
    </button>
  );
}

export function SheetItem({ glyph, children }: { glyph: GlyphSpec; children: ReactNode }) {
  return <div className="sheet-item"><InkGlyph {...glyph} /><div>{children}</div></div>;
}
