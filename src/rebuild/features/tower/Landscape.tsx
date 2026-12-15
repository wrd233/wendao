import { useId } from 'react'
import type { GearForm } from '../../../game/treasures'
import type { Tab } from './journey'

// Original paper-cut silhouettes. Every tint and mark belongs to this
// component; no screenshot, external font or classic-version asset is used.
const ridges = [
  'M0 300 51 314 97 255 108 264 145 205 157 208 166 195 209 259 229 246 297 332 410 301 481 215 488 224 504 210 590 285 645 198 720 230V495H0Z',
  'M0 345 80 309 106 312 178 269 194 287 216 282 281 369 352 360 386 319 408 328 442 291 462 302 512 271 550 232 612 290 720 260V462H0Z',
  'M0 212 43 270 58 310 87 320 136 371 178 374 190 384 235 388 273 409 377 420 495 370 530 373 609 296 651 276 681 206 720 199V462H0Z',
  'M0 317 20 329 57 385 84 404 123 411 129 420 188 430 258 442 240 449 0 471ZM720 279 661 363 611 397 563 412 532 423 470 429 482 441 720 463Z',
]
const particles = Array.from({ length: 65 }, (_, i) => [i * 227 % 711, i * i * 83 % 365, .55 + (i * 29 % 8) / 10])

function Pine({ x, y, size }: { x: number; y: number; size: number }) {
  return <g transform={`translate(${x},${y}) scale(${size})`} fill="currentColor">
    <path d="M-1 0 0-87 2 0M0-89-5-76-2-78-9-69-3-71-12-58-4-60-15-49-3-51-17-39-11-40-20-32-6-35-22-22-8-25-25-14-3-17 0-19 20-14 15-19 24-19 6-30 18-27 5-39 16-36 4-48 15-46 5-57 11-54 4-66 9-63 2-76 5-75Z" />
  </g>
}

function Pagoda({ lit }: { lit: number }) {
  return <g fill="#0c2428" stroke="#9e916d" strokeWidth=".9" strokeLinejoin="round">
    <path d="M-113 134-65 113 0 97 75 117 116 134ZM-69 115V101H69V115M0-175V-141" />
    <path d="M-17-129 0-164 17-129" />
    <circle r="3.7" cy="-168" fill="#f7ce83" />
    {Array.from({ length: 6 }, (_, i) => <g key={i} transform={`translate(0,${-120 + i * 37}) scale(${.58 + i * .09},1)`}>
      <path d="M-50 5H50V39H-50ZM-68 8H68V13H-68Z" />
      <path d="M-89-7Q-72 5 0-26 72 5 89-7L81-1 56 9H-56L-81-1Z" stroke="#d6b984" />
      <path d="M-53 8-47-1-34-9M53 8 47-1 34-9M-24 8-22-3-14-16M24 8 22-3 14-16M0-23V8"
        fill="none" opacity=".5" />
      {[-38, -23, -8, 8, 23, 38].map(x => <path key={x} d={`M${x - 3} 16v13h6V16Z`}
        fill={i >= 5 - lit ? '#f5c886' : '#2c4749'} stroke="none" />)}
      <path d="M-77 1V13M77 1V13" />
    </g>)}
    <path d="M-60 108V75H60V108M-12 108V80H12V108" />
    <path d="M-9 108V84H9V108Z" fill="#efc488" />
  </g>
}

function Insignia({ form, blade }: { form: GearForm; blade: string }) {
  switch (form) {
    case '御剑':
    case '斩岳':
      return <g transform="rotate(25)">
        <path fill={blade} d={form === '御剑'
          ? 'M0-150 11-106 9 65H-9L-11-106Z'
          : 'M-7-145Q56-126 43-56L28 59 5 69H-14L-12-96Z'} />
        <path d="M0-139V44L5 53H-5L0 44" fill="none" />
        <path d="M-7 63-47 51-30 67-8 76H8L30 67 47 51 7 63Z" fill="#8b6e42" />
        <path d="M-6 75H6V130H-6ZM-9 131H9V137H-9Z" fill="#163133" />
        <path d="M-6 83 6 89-6 95 6 101-6 107 6 113-6 119 6 125" />
        <circle cy="68" r="7" fill="#42938c" />
        <path d="M0 138Q23 157 52 142T114 143M-3 139Q34 177 71 147L85 144" stroke="#ba6147" strokeWidth="3.5" fill="none" />
      </g>
    case '引雷':
      return <g>
        <circle r="76" fill={blade} />
        <path d="M33-140-51 7H-6L-29 133 61-25H14Z" fill="#d5eece" stroke="#f6de94" />
        <path d="M-72-112-46-80-58-67-34-21M83 93 55 65 68 50 42 14" fill="none" />
      </g>
    case '千蛊':
      return <g transform="rotate(18)">
        <path d="M-14-103C-13-70-88-62-39-3-108 29-99 110 0 114 99 110 108 29 39-3 88-62 13-70 14-103Z" fill={blade} />
        <path d="M-40-6Q0 9 40-6M-42 0Q0 14 42 0M-16-121V-99H16V-121Z" fill="#ad8442" />
        <path d="M-41-5Q-95-26-112 40T-58 62Q-26 41-31 5M-114 35-136 90" fill="none" stroke="#dc785a" strokeWidth="3" />
        <path d="M0 30Q43 62 0 87-43 62 0 30M0 88V45M-19 55 0 71 19 55" fill="#244541" />
      </g>
    case '星轨':
      return <g>
        <circle r="100" fill="#162d32" strokeWidth="6" />
        <circle r="80" fill="none" strokeDasharray="1 8" strokeWidth="8" />
        <path d="M48-46A66 66 0 1 0 27 62 63 63 0 0 1 48-46" fill={blade} />
        <path d="M-66 19-14-25 19 15 60-5 108 47M10-140-1-99-15-130Z" fill="none" />
        {[[-66, 19], [-14, -25], [19, 15], [60, -5], [108, 47]].map(([x, y]) =>
          <circle key={x} cx={x} cy={y} r="5" fill="#ecdbab" />)}
      </g>
  }
}

function Lotus({ cut, blade }: { cut: boolean; blade: string }) {
  return <g>
    <path d="M-96 109Q-25 89 57 106L24 122Q124 123 105 142-1 158-96 109" fill="#285c56" stroke="#639d89" />
    <path d="M-8 105Q13 64 0 32" fill="none" stroke="#84b499" strokeWidth="4" />
    {!cut && [0, -64, 64, -35, 35, -13, 13].map(d =>
      <path key={d} transform={`rotate(${d} 0 42)`} d="M0 42Q-65-17 0-98 65-17 0 42Z"
        fill={blade} fillOpacity=".88" stroke="#e7d9ad" />)}
    <path d="M-145 143Q39 172 160 132M-82 170Q1 182 82 164" fill="none" stroke="#b6cebe" />
  </g>
}

export function Landscape({ tab, form, cleared, cut }: {
  tab: Tab; form: GearForm; cleared: number; cut: boolean
}) {
  const id = 'paper-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const url = (what: string) => `url(#${id}-${what})`
  return <div className="tw-paint" aria-hidden="true">
    <svg className="tw-river" viewBox="0 0 720 596" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id + '-sky'} x2="0" y2="1">
          <stop stopColor="#0c1c22" /><stop offset=".39" stopColor="#19383e" />
          <stop offset=".67" stopColor="#4f716c" /><stop offset=".77" stopColor="#294d4f" /><stop offset="1" stopColor="#0c1d21" />
        </linearGradient>
        <linearGradient id={id + '-veil'} x2="0" y2="1">
          <stop stopColor="#bfddc2" stopOpacity="0" /><stop offset=".74" stopColor="#a2c1ae" stopOpacity=".34" />
          <stop offset="1" stopColor="#e0e5c6" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + '-moon'}>
          <stop stopColor="#f3dfa3" stopOpacity=".5" /><stop offset="1" stopColor="#efcc80" stopOpacity="0" />
        </radialGradient>
        <filter id={id + '-grain'}>
          <feTurbulence baseFrequency=".66" numOctaves="3" stitchTiles="stitch" type="fractalNoise" />
        </filter>
      </defs>
      <path d="M0 0H720V596H0Z" fill={url('sky')} />
      <circle cx="540" cy="181" r="140" fill={url('moon')} />
      <circle cx="540" cy="181" r="40" fill="#dcd3aa" opacity=".77" />
      {particles.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#f2d7a1" opacity=".53" />)}
      {ridges.map((path, i) => <g key={path}>
        <path d={path} fill={['#4f6e65', '#345358', '#203e41', '#0b2229'][i]} />
        {i === 3 && [18, 60, 84, 130, 155, 578, 600, 649, 687, 709].map((x, n) =>
          <Pine key={x} x={x} y={Math.min(425, 324 + Math.min(x, 720 - x) * .9)} size={.35 + (n * 13) % 5 * .18} />)}
        {i < 3 && <rect y={260 + i * 34} width="720" height="130" fill={url('veil')} />}
      </g>)}
      <path d="M0 400Q230 460 480 425T720 425L720 479H0Z" fill={url('veil')} />
      {Array.from({ length: 55 }, (_, i) => {
        const x = (i * 131) % 700, y = 450 + (i * 19) % 122
        return <path key={i} d={`M${x} ${y}h${3 + i * 17 % 80}`} stroke="#b7c9ae" opacity={i % 2 ? .13 : .25} />
      })}
      <path d="M0 445Q113 459 172 510L86 518 262 555 310 596H0ZM720 473 570 526 613 535 410 596H720Z" fill="#0b2025" />
      {[[-8, -6], [48, -36], [80, -16]].map(([x, y]) =>
        <path key={x} d="M464 237q8-4 13 5 3-9 15-11-11 7-14 14Q471 238 464 237"
          transform={`translate(${x} ${y})`} fill="#172e33" />)}
      <rect width="720" height="596" opacity=".13" filter={url('grain')} />
    </svg>
    <svg className="tw-emblem" viewBox="-200 -200 400 400">
      <defs>
        <linearGradient id={id + '-blade'} x1=".1" x2=".94" y2=".6">
          <stop stopColor="#1c4648" /><stop offset=".47" stopColor="#b9ebd8" /><stop offset=".53" stopColor="#619892" />
          <stop offset=".96" stopColor="#184241" />
        </linearGradient>
      </defs>
      {tab === 'kit' && <g fill="none" stroke="#eac889" opacity=".72">
        <circle r="148" strokeDasharray="2 9" strokeWidth="4" />
        <circle r="136" /><circle r="122" strokeDasharray="51 6 3 6" />
        {[45, 135, 225, 315].map(i => <path key={i} d="M0-144 6-133 0-126-6-133ZM0-158V-104" transform={`rotate(${i})`} />)}
      </g>}
      {tab === 'kit' ? <g stroke="#ecd9a3" strokeWidth="1.5" strokeLinejoin="round">
        <Insignia form={form} blade={url('blade')} /></g>
        : tab === 'explore' ? <Lotus cut={cut} blade={url('blade')} />
          : <Pagoda lit={Math.floor(cleared / 10)} />}
      {tab === 'route' && <g fill="none" stroke="#f5cf85" strokeWidth="1.6">
        <path d="M-164 128Q-162-72 0 8T164-34" strokeDasharray="6 5" />
        {[[-161, 104], [0, 8], [164, -34]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#26605b" />)}
      </g>}
    </svg>
  </div>
}
