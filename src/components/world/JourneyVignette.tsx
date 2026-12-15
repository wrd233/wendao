import { memo, useId } from 'react';
import type { CloneJob } from '../../types/longLife';

/**
 * Small ink washes for the three dispatch seals and the arena invitation.
 * Palette is inherited from the surrounding scroll. Nothing here owns a clock,
 * reads the store or starts another game loop.
 */
export const JourneyVignette = memo(function JourneyVignette({ scene }: { scene: CloneJob | 'duel' }) {
  const id = useId();
  const duel = scene === 'duel';
  const moon = scene === 'tower' ? 89 : scene === 'furnace' ? 178 : 160;
  return (
    <svg className="river-vignette" viewBox="0 0 300 170" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id + '-mist'} cx=".5" cy=".68" r=".59">
          <stop stopColor="currentColor" stopOpacity=".9"/>
          <stop offset=".56" stopColor="currentColor" stopOpacity=".33"/>
          <stop offset="1" stopColor="currentColor" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id + '-moon'} x1="0" x2=".18" y1="0" y2="1">
          <stop stopColor="#fff0c7"/><stop offset="1" stopColor="currentColor" stopOpacity=".28"/>
        </linearGradient>
        <g id={id + '-pilgrim'} fill="#0a181e">
          <path d="M0-66l5 3 2 6-2 7 8 6 6 14 12 17-12-4-6-8 6 19 8 5-19-3 2 4-23-1 4-4-16 2 9-9 6-19-10 5-16 3 13-10 12-11 8-4-1-4-2-6 2-6Z"/>
          <path d="M-3-58c-11 9-17 2-28 9 12-2 16 4 28-4l-7 10 12-6m-11 15c-7 24-31 10-40 30 14-15 28-2 39-21M4-60l-3-11-5 1 2 11m-8-9 19 1-4 1-13-1"/>
          <path d="M2-48l-6 14-12 22m11-18 14-2-5 19m-12-32-10 11 8-3" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".58"/>
        </g>
      </defs>
      <rect width="300" height="162" fill={'url(#' + id + '-mist)'}/>
      <circle cx={moon} cy="65" r="39" fill={'url(#' + id + '-moon)'}/>
      <circle cx={moon} cy="65" r="44" stroke="currentColor" strokeWidth=".5" fill="none" opacity=".54" strokeDasharray="66 14 27 7"/>
      <path fill="currentColor" opacity=".39" d="M6 109l47-19 21-29 8 4 14-16 9 18 5-3 21 22 23 3 9 9 32-25 4 1 15-24 8 11 5-14 11 21 8-4 17 26 27 25Z"/>
      <path fill="#102329" opacity=".57" d="M0 78l32 8 7-8 14-27 10 4 1 11 12 4 10 20 4-5 12 14 38 12 16 1 38-24 5-1 8-12 8 4 18-14 6 16 8-6 16-24 4 18 12 22 21 6v22l-136-1-43-2-92 7L0 117Z"/>
      <path fill="#ebe0b9" opacity=".43" d="M46 77l12-20 5 12-6-7m156 19 18-14-13 16 11-7-1 4-21 9M75 85l27-2 32 2-17 1-19-1m70 12 17-2 53 1-30 2 9 1-29 2 12-3M53 116l51-3 12 3-8 .2 21 1-65 1m103-9 48-4 39 3-18 1 20 1Z"/>
      <path fill="#0e2024" d="M0 89l29-4-3 5 11 2 14 10 20 2-6 2 8 4-29-1 11 5-55 5m300-36-31 7-13 18-19 4 7 2-46 6 102-1Z"/>
      <path fill="#0a191d" d="M0 28q28 13 44 11l20-11-14 10 29 2-4 2-24-1q-14 11-31 6l6 10 13 4-19-3-20-17M3 10l28 12 16 1-13 1 11 4-32-5m15 43 12-4 2-3 14-3 5 4 15 3-18-1 6 2-17 1M46 28l10-6 7 1 3-4 17 5-7 1 10 2-19-1 6 3m-2 14 6-7 10-4 7 3 11 2-9 2 16 4-32-2 7 3Z"/>
      <path fill="none" stroke="#0c1b20" strokeWidth="1.5" d="M203 41q5-1 8 3 3-6 9-7m-16-7 6 2 5-5m17 2 4 2 5-4"/>
      <path fill="currentColor" opacity=".66" d="M40 125l102-5 60 4-47 1-22 2m-52 2 78-2 64 1-12 2-56-1m18 3 60 2-47 1Z"/>
      {scene === 'tower' && (
        <g fill="#0b1a20">
          <path d="M195 109V91l-13-4q20-1 25-10V65h6v12q5 9 25 10l-13 4v18M200 73V59l-10-4q18 0 20-15 2 15 20 15l-10 4v14"/>
          <path d="M185 74q22 0 25-14 4 12 25 14l-17 3h-20Z"/>
          <path stroke="#f7d699" strokeWidth="2" d="M205 59v6m8-6v6m-8 13v4m8-4v4m-10 9v6m10-6v6"/>
        </g>
      )}
      {duel ? <>
        <use href={'#' + id + '-pilgrim'} transform="translate(98 136) scale(.94)"/>
        <use href={'#' + id + '-pilgrim'} transform="translate(208 136) scale(-1.1 1.1)"/>
        <path stroke="#fff1cb" strokeWidth="1.6" d="M109 101l67 19m18-22-64 24"/>
        <path fill="#fff6d2" d="M152 98l1 11 10 3-10 1-1 15-1-15-12-2 12-1Z"/>
      </> : <>
        <use href={'#' + id + '-pilgrim'} transform={scene === 'tower' ? 'translate(125 136)' : 'translate(152 136)'}/>
        {scene === 'travel' && <path fill="#09171b" d="M132 82l20-14 22 14m-3 15 11-36 2 1-12 63-2 11-2-2 6-38Z"/>}
        {scene === 'furnace' && <>
          <path fill="#07151b" d="M184 111h36l-6 5 5 7-9 7 3 7h-4l-4-6h-8l-5 6h-4l3-8-7-6 5-7Z"/>
          <path fill="#ffd28a" d="M196 108q-12-7 0-21-2 9 4 7 8-6 5-19 18 18-1 33l-2-9m-10 21h18l-7 3Z"/>
        </>}
      </>}
      <path fill="#0a171c" d="M0 138l35-8 36 2 18-6 7 5 24-1 15 6 49-3 4-4 22 2 19-5 11 2 17-6 19 4 24-12v56H0Z"/>
      <path fill="currentColor" opacity=".37" d="M23 137l43-2 23-6-16 7-29 1m133 6 67-15-6 5-38 6 14 1-29 1m-109 4 59-6 16 2-42 2 8 2Z"/>
    </svg>
  );
});
