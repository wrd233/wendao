import type { CSSProperties } from 'react';
import type { FireMode } from '../../types/game';

export function BronzeFurnace({
  fire,
  flame,
  burning,
  danger,
  windowOpen,
  progress,
}: {
  fire: FireMode;
  flame?: string;
  burning: boolean;
  danger: number;
  windowOpen: boolean;
  progress: number;
}) {
  const tone = flame ?? { gentle: '#ff9026', fierce: '#ff4712', demonic: '#bc48ff' }[fire];
  return (
    <div
      aria-hidden="true"
      className="crucible"
      data-burning={burning}
      data-mode={fire}
      style={{ '--ember': windowOpen ? '#ffd458' : tone, '--heat': danger / 100 } as CSSProperties}
    >
      <img src="/art/spirit/ding.webp" alt="" draggable={false} />
      {burning && (
        <>
          <div className="firelight" />
          <svg viewBox="0 0 100 100" className="vent">
            {[0, 1, 2, 3, 4].map((i) => (
              <path
                key={i}
                style={{ animationDelay: -i * 0.37 + 's' }}
                d={`M${i * 18} 110 q-10 -36 9 -52 q12 -14 3 -${16 + (i % 3) * 16} q32 36 12 90Z`}
              />
            ))}
          </svg>
          <svg viewBox="0 0 100 100" className="incense">
            {[-1, 1].map((i) => (
              <path
                key={i}
                pathLength="1"
                transform={`translate(50 0) scale(${i} 1)`}
                d="M10 17C-4 -2 42 2 17 -24S12 -46 28 -59"
              />
            ))}
            <circle
              cx="50"
              cy="52"
              r="12.7"
              pathLength="100"
              strokeDasharray={`${progress} 100`}
              transform="rotate(-90 50 52)"
            />
          </svg>
        </>
      )}
    </div>
  );
}
