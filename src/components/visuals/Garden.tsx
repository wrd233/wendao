import { memo } from 'react';
import { resolveBuildingArt, UNIFIED_TILE_ART } from '../../data/unifiedArtManifest';

const baseUrl = import.meta.env.BASE_URL;

function unifiedSrc(path: string) {
  return `${baseUrl}${path.replace(/^\//, '')}`;
}

export const Garden = memo(function Garden({
  id,
  stage,
  level = 1,
}: {
  id: string;
  stage: number;
  level?: number;
}) {
  const isPlot = id === '' || id === 'empty' || id === 'empty_plot';
  const asset = isPlot
    ? UNIFIED_TILE_ART.empty_plot
    : resolveBuildingArt(id, id === 'herb_plot' ? stage : undefined);
  const tierPips = !isPlot ? Math.floor((level - 1) / 3) : 0;

  return (
    <span className={`garden-plot ${isPlot ? 'is-empty-plot' : 'is-unified-building'}`} aria-hidden="true">
      <img
        src={unifiedSrc(asset.src)}
        alt=""
        className="garden-plot-img"
        loading="lazy"
        decoding="async"
      />
      {tierPips > 0 && (
        <span className="garden-tier-pips">
          {Array.from({ length: tierPips }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      )}
    </span>
  );
});

export const Courtyard = memo(function Courtyard() {
  return (
    <svg className="garden-edge" aria-hidden="true" viewBox="0 0 500 500" fill="none">
      <defs>
        <linearGradient id="vein-brass" x1=".15" y1=".08" x2=".86" y2=".92">
          <stop offset="0" stopColor="#fff4c4" />
          <stop offset=".35" stopColor="#f4c868" />
          <stop offset=".75" stopColor="#c4812b" />
          <stop offset="1" stopColor="#7a4614" />
        </linearGradient>
      </defs>
      <g stroke="url(#vein-brass)" opacity=".55">
        {[114, 170, 224, 232, 245].map((r) => (
          <circle
            key={r}
            cx="250"
            cy="250"
            r={r}
            opacity={r < 220 ? 0.2 : 0.68}
            strokeWidth={r === 245 ? 2.4 : 1.2}
          />
        ))}
        <circle cx="250" cy="250" r="238" strokeDasharray="2 7.5" strokeWidth="4.5" />
      </g>
    </svg>
  );
});
