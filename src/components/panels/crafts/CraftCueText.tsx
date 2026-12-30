import type { CSSProperties, ReactNode } from 'react';

type CueKind = 'number' | 'benefit' | 'risk' | 'action';

// Keep these four static marks with the lazy scenes. A highlighted number is
// not another animated call to action. On light paper the ink shades invert.
const ink: Record<CueKind, CSSProperties> = {
  number: { color: 'var(--craft-gold, #f5cf82)', fontVariantNumeric: 'tabular-nums', fontWeight: 600 },
  benefit: { color: 'var(--craft-jade, #81dfc0)' },
  risk: { color: 'var(--craft-red, #ff9a87)' },
  action: {
    color: 'var(--craft-jade, #81dfc0)', background: '#56b59b20', borderRadius: '1em',
    padding: '.08em .48em', whiteSpace: 'nowrap', fontSize: '.94em',
  },
};

export function CraftCueText({ kind, children, className }: {
  kind: CueKind;
  children: ReactNode;
  className?: string;
}) {
  return <span className={className} data-craft-cue={kind} style={ink[kind]}>{children}</span>;
}
