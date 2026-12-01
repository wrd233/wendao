import { memo, useId, type CSSProperties } from 'react';
import type { SystemId } from '../../types/game';

type ArtScene = SystemId | 'ascension';

const PIGMENTS: Record<ArtScene, { wash: string; ink: string; moss: string; light: string }> = {
  talents: { wash: '#263b3d', ink: '#0e1e25', moss: '#52716b', light: '#ecc17e' },
  school: { wash: '#34414a', ink: '#152530', moss: '#63808b', light: '#e2cb9c' },
  meridian: { wash: '#263b3d', ink: '#0e1e25', moss: '#52716b', light: '#ecc17e' },
  arena: { wash: '#352c3b', ink: '#151321', moss: '#746175', light: '#cf7765' },
  combat: { wash: '#352c3b', ink: '#151321', moss: '#746175', light: '#cf7765' },
  cave: { wash: '#203c36', ink: '#0f211f', moss: '#4f816d', light: '#9acbb4' },
  gear: { wash: '#273845', ink: '#101e2a', moss: '#4b6a80', light: '#c9d9da' },
  market: { wash: '#3e2b28', ink: '#21171e', moss: '#875246', light: '#f3ac6e' },
  alchemy: { wash: '#3e2b28', ink: '#21171e', moss: '#875246', light: '#f3ac6e' },
  clones: { wash: '#2b3148', ink: '#141b2d', moss: '#66678d', light: '#afb5df' },
  sect: { wash: '#34414a', ink: '#152530', moss: '#63808b', light: '#e2cb9c' },
  refining: { wash: '#343047', ink: '#171726', moss: '#686083', light: '#d9bd8d' },
  laws: { wash: '#2a3048', ink: '#141a2d', moss: '#554e81', light: '#dcc38d' },
  prestige: { wash: '#322c41', ink: '#1c1a2c', moss: '#695b81', light: '#d3adc3' },
  ascension: { wash: '#38344a', ink: '#211c30', moss: '#726187', light: '#ebcc98' },
  codex: { wash: '#373b36', ink: '#181e24', moss: '#6f7565', light: '#d2b482' },
};

const FAR_RIDGES = 'M-20 304 42 254 74 264 135 216 156 227 220 166 259 193 292 159 322 181 375 123 438 176 463 157 522 217 555 184 601 218 639 198 697 245 742 222 824 270V430H-20Z';
const NEAR_RIDGES = 'M-20 285 48 258 103 297 151 280 218 335 276 324 341 359 401 330 476 350 532 321 590 341 633 289 684 305 728 261 765 277 824 246V430H-20Z';
const CLOUD_RIBBON = 'M-30 300C93 257 165 281 262 282S414 226 514 248 699 270 832 211C708 294 620 292 507 271S368 303 278 306 138 286-30 327Z';

function Ridges() {
  return <>
    <path d={FAR_RIDGES} className="landscape-mid" opacity=".52" />
    <path d={CLOUD_RIBBON} className="landscape-mist" opacity=".14" />
    <path d={NEAR_RIDGES} className="landscape-ink" opacity=".88" />
    <path d="M-12 380C138 348 194 394 309 367S482 376 586 349 721 381 824 346M63 400q100-15 182 0t179-5 167-4" className="landscape-line" opacity=".28" />
  </>;
}

function Bamboo({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 212Q17 125 9 0M21 209Q34 127 44 30M-21 220Q-31 140-43 42M0 148l12 2M3 107l12 1M7 67l9 1M27 140l10 2M34 100l10 2M-35 114l12-3M-28 157l12-2"
      className="landscape-line" strokeWidth="3" />
    <path d="M7 78q-32-4-55-27 38 7 55 27m11 36q24-33 66-35-26 24-66 35m17-32q24-19 50-14-19 15-50 14M-28 149q-38-9-57-30 33 6 57 30M33 164q30-29 62-22-23 19-62 22M-35 99q9-21 36-38-4 22-36 38"
      className="landscape-light" />
  </g>;
}

function Eaves({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-51 15Q-17 6 0-12 20 7 50 15L37 23H-39ZM-35 25h69v31h-69Z" className="landscape-ink" />
    <path d="M-48 17h96M-29 24v32m16-32v32m26-32v32m16-32v32M-32 51h64" className="landscape-line" opacity=".66" />
    <path d="M-4 31h8v15h-8Z" className="landscape-light" opacity=".58" />
  </g>;
}

function Lotus({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 3Q-32 4-42-19-13-20 0 0Q-11-23 0-42 12-26 0 0 13-24 39-28 34-6 0 3Z" className="landscape-mid" />
    <path d="M-42 8q42 16 84-1M0 4q3 20-10 32" className="landscape-line" opacity=".53" />
  </g>;
}

function ScenePainting({ scene, glow }: { scene: ArtScene; glow: string }) {
  switch (scene) {
    case 'meridian':
      return <>
        <circle cx="600" cy="126" r="93" fill={glow} opacity=".46" />
        <path d="M0 317q128-50 258-19 174-47 312-23 136-37 230-13v158H0Z" className="landscape-mid" opacity=".30" />
        <Ridges />
        <path d="m550 348 40-15 41 9 39 18-31 14h-96Z" className="landscape-ink" />
        <circle cx="614" cy="326" r="47" fill={glow} opacity=".8" />
        <path d="M599 327h30l-5 5h-21Zm13-10h5v12h-5Z" className="landscape-ink" />
        <path d="M614 327q-6-8 2-15 4 11-2 15" className="landscape-light" />
        <path d="M713 344q3-41-9-79m-42 28 50 14 46-29m-52 5-32-19m25-19 14 23 24-5" className="landscape-line" opacity=".38" strokeWidth="2" />
      </>;
    case 'arena':
    case 'combat':
      return <>
        <circle cx="580" cy="173" r="152" fill={glow} opacity=".55" />
        <path d="M-5 215 59 189 134 243 151 232 221 305 298 293 361 343H-5Zm805-23-55 19-42 55-49-4-69 91 215 25Z"
          className="landscape-mid" opacity=".45" />
        <path d="M70 421 183 336l45 4 22-42 52 38-35 16 29 24-102 44Zm655 0-106-59 33-37-30-31 65 32 22-12 91 25v81Z"
          className="landscape-ink" />
        <path d="m430-10-48 90 53 31-57 98 42 38-66 182" className="landscape-line" opacity=".24" strokeWidth="4" />
        <path d="M510 379V190h123v189m-141 0h167v41H492z" className="landscape-ink" />
        <Eaves x={573} y={257} scale={1.58} /><Eaves x={573} y={199} scale={1.43} />
        <Eaves x={573} y={145} scale={1.13} /><Eaves x={573} y={98} scale={.8} />
        <path d="m570 88 7-44 4 44m-76 286h132" className="landscape-line" opacity=".55" />
      </>;
    case 'cave':
      return <>
        <circle cx="472" cy="116" r="132" fill={glow} opacity=".35" />
        <path d="M-5 105 126 67 170 103 221 70 299 100 357 164 312 205 343 253 269 301 169 285 142 425H-5ZM804 75 693 89 663 141 600 120 562 186 594 216 545 255 606 310 638 420h166Z"
          className="landscape-mid" opacity=".65" />
        <path d="M343 153c19 41-6 79-10 113s35 73 115 83 111 38 132 76H319c57-31 94-27 100-47-79-23-151-42-152-105 0-47 64-84 76-120Z"
          className="landscape-mist" opacity=".28" />
        <path d="M352 167c-2 41-54 89-45 124s82 69 154 78m-114-177c-23 39-65 68-52 107" className="landscape-line" opacity=".53" />
        <path d="M-2 351 109 301l82 32 78 5-46 82H0Zm800-17-90-33-92 22-67 97h251Z" className="landscape-ink" />
        <Bamboo x={84} y={72} scale={1.35} /><Bamboo x={184} y={167} scale={.83} />
        <Bamboo x={734} y={125} scale={1.1} />
      </>;
    case 'gear':
      return <>
        <ellipse cx="494" cy="248" rx="190" ry="130" fill={glow} opacity=".46" />
        <path d="M-20 343 96 261 194 268 280 326 346 317 422 381 546 341 607 268 700 295 823 238V430H-20Z" className="landscape-mid" opacity=".46" />
        <path d="M210 420 305 339l121 13 66-51 94 34 70 85Z" className="landscape-ink" />
        <g transform="translate(484 219) rotate(-28)">
          <path d="M-12 109-18-91 0-147 19-91 10 109 0 134Z" className="landscape-mid" />
          <path d="M0-135 1 96m-28 16h55m-36 2v47h17v-47" className="landscape-line" strokeWidth="3" opacity=".72" />
        </g>
        <ellipse cx="383" cy="360" rx="230" ry="23" className="landscape-line" opacity=".24" />
        <path d="M77 381q207-27 299 3t358-32" className="landscape-line" opacity=".25" />
      </>;
    case 'market':
    case 'alchemy':
      return <>
        <ellipse cx="461" cy="339" rx="250" ry="144" fill={glow} opacity=".68" />
        <path d="M-5-5H803v106l-78-30-52 22-71-29-106 68-72-34-93 44-91-26-76 45-79-16-90 63Z"
          className="landscape-ink" />
        <path d="M-10 84 141 156 91 259 242 321 182 420H-10ZM812 110 653 139 685 244 547 310 625 420H812Z"
          className="landscape-mid" opacity=".54" />
        <path d="M-10 345 139 315l96 52 95-15 77 35 109-55 81 7 89-51 116 30v105H-10Z" className="landscape-ink" />
        <path d="m248 423 125-52-7-28 76-31 37 2 51-26m-151 80 89-7 91 24m-195-43-81 3-87-25"
          className="landscape-line" strokeWidth="3" opacity=".46" />
        <path d="M316 272h4v5h-4zm117-71h3v6h-3zm76 50h6v5h-6zm59-99h4v8h-4zm-198 61h4v4h-4zm145-97h2v7h-2Z"
          className="landscape-light" opacity=".84" />
      </>;
    case 'clones':
      return <>
        <Ridges />
        <circle cx="400" cy="180" r="144" fill={glow} opacity=".51" />
        <circle cx="400" cy="180" r="112" className="landscape-line" opacity=".32" />
        <circle cx="400" cy="180" r="95" className="landscape-line" strokeDasharray="2 9" opacity=".52" />
        <path d="M219 333c32-22 42-41 46-72-19-13-19-48 8-60 33-15 47 24 28 53 12 42 34 59 77 76-48 19-112 25-159 3Zm366 0c-32-22-42-41-46-72 19-13 19-48-8-60-33-15-47 24-28 53-12 42-34 59-77 76 48 19 112 25 159 3Z"
          className="landscape-mid" opacity=".74" />
        <path d="M160 284Q285 244 400 280T640 266M206 309q102-28 200-7t203-5" className="landscape-line" opacity=".42" />
      </>;
    case 'school':
    case 'sect':
      return <>
        <circle cx="533" cy="103" r="123" fill={glow} opacity=".41" />
        <path d="m0 289 108-57 52-76 38 5 79-92 62 58 35-1 28 32 79 22 50 34 68-64 35 19 56-66 110 151v166H0Z"
          className="landscape-mid" opacity=".63" />
        <Ridges />
        <path d="m441 333 59-32 27 2 33-26 69 41 54 17-52 85H471Z" className="landscape-ink" />
        <Eaves x={557} y={256} scale={.94} /><Eaves x={649} y={293} scale={.61} />
        <path d={CLOUD_RIBBON} transform="translate(28 80)" className="landscape-mist" opacity=".23" />
      </>;
    case 'refining':
      return <>
        <Ridges />
        <ellipse cx="411" cy="203" rx="179" ry="188" fill={glow} opacity=".45" />
        <path d="m512-18-85 104 48 5-78 111 41-13-38 107 10-79-43 16 69-116-46-8Z"
          className="landscape-light" opacity=".66" />
        <path d="M414 108 319 156l20 14-58 43m187-120 78 20-12 17 61 41"
          className="landscape-line" strokeWidth="2" opacity=".56" />
        <ellipse cx="400" cy="352" rx="183" ry="34" className="landscape-mid" />
        <ellipse cx="400" cy="345" rx="151" ry="25" className="landscape-line" opacity=".43" />
        <ellipse cx="400" cy="345" rx="99" ry="15" className="landscape-line" opacity=".36" />
      </>;
    case 'talents':
    case 'laws':
      return <>
        <circle cx="407" cy="210" r="204" fill={glow} opacity=".42" />
        <path d="M113 83h4v4h-4zm68 64h3v3h-3zm94-46h4v4h-4zm35-44h3v3h-3zm207 39h4v4h-4zm108-43h3v3h-3zm49 80h3v3h-3zm-57 140h4v4h-4zm86 65h5v5h-5zM135 319h4v4h-4zm79 37h3v3h-3z"
          className="landscape-light" opacity=".79" />
        <g transform="translate(405 203)">
          <circle r="165" className="landscape-line" opacity=".28" />
          <circle r="151" className="landscape-line" opacity=".47" strokeDasharray="2 8" />
          <ellipse rx="247" ry="93" transform="rotate(-19)" className="landscape-line" opacity=".42" />
          <ellipse rx="204" ry="66" transform="rotate(39)" className="landscape-line" opacity=".27" />
          <circle r="95" className="landscape-ink" stroke="var(--art-light)" strokeOpacity=".46" />
          <path d="M0-95A95 95 0 0 1 0 95 47.5 47.5 0 0 1 0 0 47.5 47.5 0 0 0 0-95Z" className="landscape-mid" />
          <circle cy="-47.5" r="12" className="landscape-mid" />
          <circle cy="47.5" r="12" className="landscape-ink" />
        </g>
      </>;
    case 'prestige':
    case 'ascension':
      return <>
        <circle cx="567" cy="122" r="147" fill={glow} opacity=".54" />
        <path d="M-9 283C145 258 237 271 345 250s206 32 463-31v201H-9Z" className="landscape-ink" />
        <path d="M-9 298c158-51 290 34 432 4s236-34 389-43M0 321c149-29 310 23 448 1 110-32 225-17 352-51M83 372c123-26 242 7 363-6s226-27 344-18"
          className="landscape-line" opacity=".39" />
        <Lotus x={152} y={337} scale={1.28} /><Lotus x={230} y={359} scale={.76} />
        <Lotus x={687} y={298} scale={.62} />
        <path d="M430 326q84 22 198-10l-44 31q-83 8-154-21Z" className="landscape-mid" />
        <path d="M508 334q-9-33 10-44 20 9 15 39m-9-21 54 25-3 13" className="landscape-line" strokeWidth="3" opacity=".72" />
        <path d="M547 244v-90l73-46 73 46v90m-122 2v-78l49-35 49 35v74"
          className="landscape-line" opacity={scene === 'ascension' ? '.65' : '.20'} strokeWidth={scene === 'ascension' ? 3 : 1.5} />
      </>;
    case 'codex':
      return <>
        <circle cx="424" cy="193" r="167" fill={glow} opacity=".31" />
        <path d="M113 331q167-114 286-52 120-57 288 47v55q-179-88-288-37-100-51-286 37Z"
          className="landscape-mid" opacity=".55" />
        <path d="M399 283v62m-249-5q157-65 226-29m-207 49q126-52 207-36m44-13q80-44 223 24m-222-7q104-25 215 20"
          className="landscape-line" opacity=".39" />
      </>;
  }
}

export const SceneBackdrop = memo(function SceneBackdrop({ scene, card = false }: { scene: ArtScene; card?: boolean }) {
  const id = useId();
  const { wash, ink, moss, light } = PIGMENTS[scene];
  const glow = `url(#${id}-glow)`;
  return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className={card ? 'scene-backdrop-card' : 'scene-backdrop'}
      data-ink-scene={scene} aria-hidden="true" focusable="false"
      style={{ '--art-ink': ink, '--art-mid': moss, '--art-light': light } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}-paper`} x2="0" y2="1">
          <stop stopColor={wash} /><stop offset="1" stopColor={ink} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop stopColor={light} stopOpacity=".58" /><stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}-grain`} width="54" height="47" patternUnits="userSpaceOnUse">
          <path d="M6 4h2m9 16h1m16-3h2m6-14h1M9 34h4m11-5h1m12 13h2m11-9h3m-26 10h2"
            stroke="#eee0c5" strokeOpacity=".14" strokeWidth=".65" />
        </pattern>
      </defs>
      <rect width="800" height="420" fill={`url(#${id}-paper)`} />
      <ScenePainting scene={scene} glow={glow} />
      <rect width="800" height="420" fill={`url(#${id}-grain)`} />
    </svg>
  );
});
