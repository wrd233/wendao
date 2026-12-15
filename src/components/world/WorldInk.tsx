import type { WorldLandmark, WorldTrail } from './worldProjection';

/** 画中五种印记：重檐、山门、晶脉、演武台与纸鹤。 */
export function WorldSeal({ kind }: { kind: WorldLandmark['kind'] }) {
  return <svg className="wm-seal" viewBox="0 0 48 48" fill="#101f21" stroke="currentColor"
    strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {kind === 'home' ? <>
      <path d="M24 2v6M24 6Q17 14 8 13q4 4 16 4t16-4Q31 14 24 6ZM15 16v8h18v-8M21 17v5m6-5v5" />
      <path d="M24 18Q14 26 3 24q4 5 21 5t21-5q-11 2-21-6ZM11 28v10m26-10v10M16 30v8h5v-6h6v6h5v-8M8 38h32M5 41h38" />
      <path d="M21 41h6l3 4H18Z" fill="currentColor" />
    </> : kind === 'school' ? <>
      <path d="M24 4v6m-5 0h10M19 10Q11 19 4 16q3 5 20 5t20-5q-7 3-15-6ZM13 21v17m22-17v17M10 24h28m-20-1v7h12v-7m-26 17h40M13 36h22M22 27h4" />
      <path d="M8 23v7L5 27m35-4v7l3-3M15 40l-4 4m22-4 4 4" fill="none" />
    </> : kind === 'vein' ? <>
      <path d="M15 32 4 17l10 4 4 7M33 32l11-15-10 4-4 7M24 4 14 19l10 16 10-16Z" />
      <path d="m24 5-3 13 3 16 3-16Z" fill="currentColor" />
      <path d="M8 33q-12 8 16 8t16-8M16 33q-5 4 8 4t8-4M7 10l3 3m28 0 3-3" fill="none" />
    </> : kind === 'arena' ? <>
      <path d="M5 33q20-7 38 0v5q-19 7-38 0ZM5 33q20 8 38 0M9 7l1 10 16 14 3-4L15 10ZM39 7l-1 10-16 14-3-4 14-17Z" />
      <path d="m16 31 6-7m4 0 6 7M24 4v9m-4-4h8" />
    </> : <>
      <path d="M3 29 15 18l7 5L13 4l14 12L43 8l-9 15-10 9-8-9Z" />
      <path d="m14 5 13 11-3 16-2-9ZM24 32l20 8-10-17Z" fill="currentColor" />
      <path d="M5 36q5-3 11 0m-5 5q7 2 13-2" fill="none" />
    </>}
  </svg>;
}

/** The moving light follows the same quadratic as the dotted ink line.
 * Movement is driven by actual elapsed travel, never an independent animation. */
export function trailPosition(trail: WorldTrail) {
  const { from, to, progress: t } = trail;
  const u = 1 - t;
  const cx = (from.x + to.x) / 2;
  const cy = (from.y + to.y) / 2 - Math.min(80, Math.abs(to.x - from.x) * .28 + 26);
  const x = u * from.x + t * to.x;
  const y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
  const d = `M${from.x} ${from.y} Q${cx} ${cy} ${to.x} ${to.y}`;
  return { x, y, d };
}

function Trail({ trail }: { trail: WorldTrail }) {
  const { x, y, d } = trailPosition(trail);
  return <g data-world-trail={trail.id} fill="none">
    <path d={d} stroke="#0b191d" opacity=".5" strokeWidth="2.4" />
    <path d={d} stroke="#e9dbac" strokeWidth="1.65" strokeDasharray="3 6" strokeLinecap="round" />
    <circle cx={x} cy={y} r="11" fill="url(#wm-travel-glow)" />
    <path transform={`translate(${x},${y})`} d="M0-5 3 0 0 5-3 0Z" fill="#fff5c7" />
  </g>;
}

export function Weather({ points, trails, fadeTrails }: {
  points: WorldLandmark[]; trails: WorldTrail[]; fadeTrails: boolean;
}) {
  return <svg className="wm-weather" viewBox="0 0 1200 660" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id="wm-fog">
        <stop stopColor="#95a9a4" stopOpacity=".45" />
        <stop offset=".6" stopColor="#788c89" stopOpacity=".38" />
        <stop offset="1" stopColor="#648080" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="wm-travel-glow">
        <stop stopColor="#ffffcf" /><stop offset=".55" stopColor="#eebb55" stopOpacity=".65" />
        <stop offset="1" stopColor="#ffbd58" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g className="wm-clouds">
      {points.filter(p => p.locked).map(({ id, x, y }) =>
        <g key={id} transform={`translate(${x},${y})`} fill="url(#wm-fog)">
          <ellipse rx="196" ry="112" />
          <ellipse cx="40" cy="16" rx="181" ry="27" />
          <ellipse cx="-47" cy="-27" rx="128" ry="24" />
        </g>)}
    </g>
    <g opacity={fadeTrails ? .22 : 1}>
      {trails.filter(t => t.active).map(t => <Trail key={t.id} trail={t} />)}
    </g>
  </svg>;
}
