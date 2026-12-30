import { RarityFrame, type FrameRank } from './RarityFrame';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { InkGlyph, type GlyphSpec } from './InkGlyph';

export const RANK_NAMES = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };
type Rank = FrameRank;

export function ItemStars({ stars, max = 5, compact = false }: { stars: number; max?: number; compact?: boolean }) {
  const count = Math.max(0, Math.min(max, Math.floor(stars)));
  if (!count) return null;
  const full = count >= max;
  return (
    <span className={`item-stars ${compact ? 'is-compact' : ''}`} data-max={full ? 'true' : undefined}
      aria-label={`${count} 星${full ? '（已满星）' : ''}`}>
      {'★'.repeat(count)}
      {!compact && count < max && <span className="item-stars-empty">{'☆'.repeat(max - count)}</span>}
    </span>
  );
}

export function ItemTile({ name, short, roleLabel, glyph, artwork, badge, stars, rank, marked, phantom, className = '', ...button }: {
  name: string;
  short?: string;
  artwork?: ReactNode;
  roleLabel?: string;
  glyph: GlyphSpec;
  badge?: ReactNode;
  stars?: number;
  rank?: Rank;
  marked?: 'active' | 'ready' | 'locked';
  phantom?: boolean;
} & Omit<ComponentPropsWithoutRef<'button'>, 'children'>) {
  const accessibleName = button['aria-label'] ?? (stars ? `${name} · ${stars}星${phantom ? '（虚影）' : ''}` : phantom ? `${name}（虚影）` : name);
  return (
    <button {...button} type="button" aria-label={accessibleName} title={button.title ?? accessibleName}
      className={`item-tile ${phantom ? 'is-phantom' : ''} ${className}`} data-rank={rank} data-mark={marked} data-phantom={phantom ? 'true' : undefined}>
      <RarityFrame rank={rank} />
      {artwork ?? <InkGlyph {...glyph} />}
      <span className="item-name">{short ?? [...name].slice(0, 5).join('')}</span>
      {roleLabel && <span className="item-role">{roleLabel}</span>}
      {stars !== undefined && stars > 0 && <ItemStars stars={stars} compact />}
      {badge !== undefined && <span className="item-badge">{badge}</span>}
    </button>
  );
}

export function SheetItem({ glyph, children }: { glyph: GlyphSpec; children: ReactNode }) {
  return <div className="sheet-item"><InkGlyph {...glyph} /><div>{children}</div></div>;
}
