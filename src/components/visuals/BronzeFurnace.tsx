import { useId, type CSSProperties } from 'react';
import type { FireMode } from '../../types/game';

export type FurnaceHeatStage = 'idle' | 'calm' | 'rising' | 'window';

export function furnaceHeatStage(burning: boolean, danger: number, threshold: number, windowOpen: boolean): FurnaceHeatStage {
  if (!burning) return 'idle';
  if (windowOpen || danger >= threshold) return 'window';
  if (danger >= 55) return 'rising';
  return 'calm';
}

export function BronzeFurnace({
  fire,
  burning,
  windowOpen,
  flame,
  danger = 0,
  threshold = 74,
}: {
  fire: FireMode;
  burning: boolean;
  windowOpen: boolean;
  flame?: string;
  danger?: number;
  threshold?: number;
}) {
  const id = useId();
  const heat = furnaceHeatStage(burning, danger, threshold, windowOpen);
  const style: CSSProperties = {
    ...(flame ? { '--furnace-flame': flame, '--furnace-flame-core': flame } : {}),
    '--furnace-heat-ratio': String(Math.min(1, Math.max(0, danger / 100))),
  } as CSSProperties;

  return (
    <div
      className="furnace-art"
      data-fire={fire}
      data-burning={burning}
      data-window={windowOpen}
      data-heat={heat}
      style={style}
      aria-hidden="true"
    >
      <svg viewBox="0 0 270 198">
        <defs>
          <linearGradient id={`${id}-bronze`} x2="1" y2="1">
            <stop stopColor="#c6a269" />
            <stop offset=".26" stopColor="#52644d" />
            <stop offset=".6" stopColor="#2b413b" />
            <stop offset="1" stopColor="#1a2928" />
          </linearGradient>
          <linearGradient id={`${id}-rim`} x2="0" y2="1">
            <stop stopColor="#dcc18a" />
            <stop offset=".53" stopColor="#90794d" />
            <stop offset="1" stopColor="#383b2e" />
          </linearGradient>
          <radialGradient id={`${id}-fire`}>
            <stop stopColor="var(--furnace-flame)" stopOpacity=".54" />
            <stop offset="1" stopColor="var(--furnace-flame)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-aura`}>
            <stop stopColor="var(--furnace-heat-aura, var(--furnace-flame))" stopOpacity=".58" />
            <stop offset=".55" stopColor="var(--furnace-heat-aura, var(--furnace-flame))" stopOpacity=".2" />
            <stop offset="1" stopColor="var(--furnace-heat-aura, var(--furnace-flame))" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse className="furnace-heat-aura" cx="135" cy="158" rx="112" ry="44" fill={`url(#${id}-aura)`} />
        <path d="M15 161q45-16 93-10t147-2M7 172q84-13 130-7t126-9M51 181q74-11 168-3" fill="none" stroke="#9b8b70" strokeOpacity=".17" strokeLinecap="round" />
        <ellipse className="furnace-ember" cx="135" cy="154" rx="79" ry="37" fill={`url(#${id}-fire)`} />
        <g className="furnace-fire">
          <path d="M81 169c-9-20 10-26 8-49 8 4 12 13 11 20 15-6 24-23 18-42 16 11 18 23 16 34 12-9 17-18 16-31 12 14 17 27 14 38 9-1 15-10 18-17 2 20 13 25 8 46z" />
          <path className="furnace-fire-core" d="M119 170c-2-13 9-17 11-28 6 6 5 12 5 15 7-5 10-13 8-22 11 11 11 23 5 35z" />
          <circle cx="105" cy="145" r="2" />
          <circle cx="172" cy="134" r="2" />
        </g>
        <ellipse cx="135" cy="173" rx="83" ry="9" fill="#060d13" fillOpacity=".6" />
        <g className="furnace-bronze" strokeLinejoin="round">
          <path d="M65 100 50 82 52 51 79 47 83 59 66 63 65 78 77 87zM205 100 220 82 218 51 191 47 187 59 204 63 205 78 193 87z"
            fill={`url(#${id}-rim)`} stroke="#c1a56d" strokeWidth="1.3" />
          <path d="m86 124-9 38 13 7 15-32m79-13 9 38-13 7-15-32m-40 5 3 21h15l3-21" fill={`url(#${id}-bronze)`} stroke="#a78a59" strokeWidth="1.1" />
          <path d="M69 80h132l-4 23c-6 25-25 44-62 45-37-1-57-20-62-45z" fill={`url(#${id}-bronze)`} stroke="#c0a273" strokeWidth="1.4" />
          <path d="M77 95q58 18 116 0m-108 22q50 17 100 0" fill="none" stroke="#d1b77b" strokeOpacity=".65" />
          <path d="m89 104 10 5 8-5 9 8 7-5m24 0 7 5 9-8 8 5 10-5" fill="none" stroke="#a9bb98" strokeWidth="1.25" />
          <path d="M135 101l10 11-10 11-10-11zm0 4 6 7-6 7-6-7z" fill="#d0b57d" fillRule="evenodd" />
          <path d="M76 75q16-31 59-29 43-2 59 29z" fill={`url(#${id}-bronze)`} stroke="#b99c66" strokeWidth="1.5" />
          <path d="M82 71q53-21 106 0M97 65q35-20 76 0" fill="none" stroke="#d5bc8b" strokeOpacity=".38" />
          <path d="M129 38h12l4 9h-20z" fill="#91754f" stroke="#cdb680" />
          <circle cx="135" cy="36" r="6" fill="#729a7e" stroke="#d2b67b" />
          <rect x="65" y="75" width="140" height="12" rx="3" fill={`url(#${id}-rim)`} stroke="#d3b679" />
          <path d="M73 78h123" stroke="#efcf95" strokeOpacity=".68" strokeLinecap="round" />
        </g>
        <path className="furnace-vapor" d="M115 40q-9-8 2-15t-2-17m37 34q13-7 3-17t-1-16" fill="none" stroke="var(--furnace-flame)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}
