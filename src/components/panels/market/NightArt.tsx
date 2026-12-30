import { memo, useId } from 'react';
import type { GhostForm } from '../../../engine/ghostMarketEngine';

export const NightRiver = memo(function NightRiver() {
  return <div className="nm-river" aria-hidden="true">
    <span className="nm-current" />
    <span className="nm-mist" />
    <svg className="nm-lantern" viewBox="0 0 100 225" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M50 0v70m0 0c-22-16-22 13 0 0 22-16 22 13 0 0v16"/>
      <path d="M30 87q20-6 40 0l14 17-6 43-12 14H34l-12-14-6-43Z" fill="#82e6cd" stroke="#254f49"/>
      <path d="M33 87q17-8 34 0l7 18-4 41-7 13H37l-7-13-4-41Z" fill="#c3f9c9" stroke="#659586"/>
      <path d="M45 89q-12 30 0 69m10-69q12 30 0 69" stroke="#4a8b72" opacity=".65"/>
      <path d="M23 90h54l-7-7H30ZM27 157h46l-8 8H35Z" fill="#132c2e"/>
      <path d="M37 83v-6h26v6M21 99h58m-57 48h56m-28 18v13m-6-2 6-6 6 6-6 6Zm4 5-6 35m9-35v41m2-41 4 32" />
      <path d="m50 105 12 18-12 16-12-16Z" fill="#368472" stroke="#f6e7a6"/>
      <path d="m50 116 4 7-4 8-4-8Z" fill="#fff3c4"/>
    </svg>
  </div>;
});

const artifacts = {
  sword: <g transform="rotate(36 80 80)">
    <path d="M70 104 71 24l5 4 4-16 4 12 6-5v84Z"/>
    <path fill="#d8f3da" d="M80 17v85h-7l1-69 4 1Z"/>
    <path d="m71 49 7 6-4 5 8 8m-2-45v70m3-43 7-10m-6 38 4-5-5-6" className="nm-etch" />
    <path d="m68 105-19 6-4-4 10-3 12-11 13 4 13-4 12 11 10 3-4 4-19-6-12 11Z"/>
    <path fill="#19413c" d="M74 110h12v28H74Z"/>
    <path d="M74 110l12 6-12 6 12 6-12 6m6-36 6 5-6 6-6-6zM69 135h22l-3 7H72Z"/>
    <path fill="none" d="M80 143q-26 12-42-4l-10-2m14 4-13-10m15 11-18-1"/>
  </g>,
  ding: <g>
    <path d="M42 70C22 24 4 68 22 86l23 3m73-19c20-46 38-2 20 16l-23 3" fill="none" strokeWidth="7"/>
    <path d="M47 109 38 138h11l15-24m49-5 9 29h-11l-15-24M74 114l3 22h6l3-22"/>
    <path d="M34 66q-18 58 46 58t46-58ZM31 60q49 7 98 0l-1 11q-48 8-96 0Z"/>
    <path fill="#163331" d="M35 86q44 9 90 0l-3 13q-43 10-84 0Z"/>
    <path d="m39 89 9 7 9-5 9 8 14-6 14 6 9-8 9 5 9-7m-79-11q38 6 76 0m-69 29q31 10 62 0" className="nm-etch"/>
    <path d="M40 59q7-18 31-19l-4-11 13-12 13 12-4 11q24 1 31 19ZM62 40h36"/>
    <path fill="#163331" d="m80 27 4 6-4 5-4-5Zm0 52 12 16-12 13-12-13Z"/>
  </g>,
  slip: <g transform="rotate(-20 80 80)">
    <path d="M39 41 85 17l37 12v98l-56 19-27-12Z"/>
    <path fill="#1c4340" d="M39 41 66 54v92l-27-12ZM66 54l56-25v98l-56 19Z"/>
    <path d="m74 60 40-19v77l-40 16Zm19-2v20m-10-7 20-9m-9 6-11 18m11-17 12 8m-18 31 9-12 5 10-17 9m6-1 7 6" fill="none" />
    <path d="m71 29 9 10-4 18 14 26 14 4-5 9 16 5 7-4M45 59l16 8M45 70l16 8M45 115l16 8" className="nm-etch"/>
  </g>,
  seed: <g>
    <path d="M38 107q-14-22 11-46 46-38 44-48 68 75 14 113-48 35-69-19Z"/>
    <path d="M92 23q-4 33-22 52-26 32 2 58M43 73q-12 42 17 48m42-81q34 67-23 90" className="nm-etch"/>
    <path fill="#1d5147" d="M77 129Q49 94 97 63q23 36-20 66Z"/>
    <path d="M77 129q3-23 17-51m-12 31 14-12m-8 1-3-12" fill="none"/>
    <path d="M73 136q-44 6-61-45 21 13 31 9m43 34q40 9 60-51l-20 14"/>
  </g>,
  star: <g>
    <path d="m80 15 44 31 11 52-55 44-55-44 11-52Z"/>
    <path fill="#163a3b" d="m80 35 31 25 10 39-41 26-41-26 10-39Z"/>
    <path d="M80 15v20m44 11-13 14m24 38-14 1m-41 26v17m-55-44 14 1m-3-53 13 14M80 40l9 32 22 9-22 7-9 30-8-30-23-7 23-9Z"/>
    <path d="M142 65C155 87 4 121 13 91S135 41 142 65Z" fill="none" transform="rotate(-16 80 80)"/>
  </g>,
  map: <g transform="rotate(-17 80 80)">
    <path d="M25 29h101v99H25Z" fill="#52523c"/>
    <path d="M34 36h84v83H34Z" fill="#183534"/>
    <path d="M34 105 50 75l9 4 16-36 14 39 9-15 20 35-24-9-28 13-16-6Z"/>
    <path fill="none" d="m44 113 20-3 17 2 26-11M72 29l8 20 15 3-4 15m-37 8 3 14 9 3m14-18 12 17"/>
    <circle cx="48" cy="55" r="7"/>
    <path d="M20 17h14v120H20ZM118 17h14v120h-14Z"/>
    <path d="M20 31h14m-14 89h14m84 0h14m0-89h-14" className="nm-etch"/>
  </g>,
};

export const NightArtifact = memo(function NightArtifact({ form }: { form: GhostForm }) {
  const id = useId();
  return <svg className="nm-artifact" viewBox="0 0 160 160" fill={`url(#${id})`} aria-hidden="true"
    stroke="#f2cd85" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={id} x1=".1" y1=".22" x2=".88" y2=".72">
        <stop stopColor="#113d39"/><stop offset=".24" stopColor="#91bca0"/><stop offset=".39" stopColor="#386862"/>
        <stop offset=".62" stopColor="#1b343c"/><stop offset=".83" stopColor="#2d6460"/><stop offset="1" stopColor="#b58d50"/>
      </linearGradient>
    </defs>
    {artifacts[form]}
  </svg>;
});
