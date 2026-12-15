import { useId } from 'react'

// The distant ridges and the brush lines use fixed geometry. Nothing on this
// decorative layer reads a clock or touches the world's random stream.
const ridges = [
  'M-5 292 35 225 78 262 103 244 149 300 188 183 211 210 228 203 274 317 322 350 365 417 420 440 500 378 538 294 553 310 602 218 620 256 650 179 741 319 780 259 807 302',
  'M-5 341 43 281 90 338 132 294 185 374 208 351 251 425 296 382 348 446 382 437 431 471 474 426 492 440 520 375 550 401 593 300 613 314 643 281 674 356 711 247 802 355',
  'M-5 485 42 365 94 431 108 421 160 482 201 412 224 423 254 471 270 455 347 509 415 536 479 475 533 509 571 446 615 467 652 375 694 405 723 327 752 365 801 265',
]
const veils = [
  'M-25 282Q67 254 167 292T377 306Q255 319 219 308T49 301Z',
  'M375 353Q497 355 625 331T843 352L831 378Q699 349 601 363T375 353',
  'M-20 429Q138 387 244 429T433 441Q380 466 240 441T-20 465',
  'M16 486Q189 459 300 493T596 484T832 465L811 504Q687 480 551 510T294 507T16 486',
]
const sparks = Array.from({ length: 26 }, (_, i) => ({
  x: 97 + ((i * 173) % 573), y: 128 + ((i * 99) % 377), size: (i % 4 + 1) * 0.44,
}))

function Pine({ x, y, scale }: { x: number; y: number; scale: number }) {
  return <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'} fill="currentColor">
    <path d="M-12 0Q3-10-3-45L8-90L3-52Q4-25 12-7L19 0Z"/>
    {[1, -1, 1, -1, 1, -1].map((sign, i) => <g key={i}
      transform={'translate(' + (7 - i) + ' ' + (-82 + 10 * i) + ') scale(' + sign * (0.43 + i / 8) + ' .84)'}>
      <path d="M-2 1Q21-1 38-13L42-10Q21 3 2 6Z"/>
      <path d="M8-7 17-12 19-17 25-15 29-20 31-16 38-25 43-18 47-20 51-14 56-17 64-8 78-4 58-5 63-2 38-6 29-5 12-3 20-7Z"/>
    </g>)}
  </g>
}

export function Mountain({ rank, holes, thunder, returner }: {
  rank: number; holes: number; thunder: boolean; returner: boolean
}) {
  const id = useId().replace(/:/g, '')
  const url = (name: string) => 'url(#' + id + name + ')'
  const glow = returner ? '#c8e6d4' : '#f9da9a'
  return <svg className="g11-land" viewBox="0 0 800 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id={id + 'sky'} cx=".5" cy=".48" r=".62">
        <stop stopColor="#83b7a7"/><stop offset=".44" stopColor="#375e5c"/>
        <stop offset=".8" stopColor="#132f34"/><stop offset="1" stopColor="#0a1c22"/>
      </radialGradient>
      <linearGradient id={id + 'moon'} x1=".34" y1="0" x2=".75" y2="1">
        <stop stopColor="#fff7dc"/><stop offset=".58" stopColor={glow}/><stop offset="1" stopColor="#cda666" stopOpacity=".65"/>
      </linearGradient>
      <radialGradient id={id + 'halo'}>
        <stop stopColor={glow} stopOpacity=".6"/><stop offset="1" stopColor={glow} stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id + 'fade'} x2="0" y2="1">
        <stop stopColor="#0a191e" stopOpacity="0"/><stop offset=".66" stopColor="#0a191e" stopOpacity="0"/>
        <stop offset="1" stopColor="#08191f"/>
      </linearGradient>
      <linearGradient id={id + 'robe'} x2=".34" y2="1">
        <stop stopColor="#324947"/><stop offset=".85" stopColor="#0d2023"/>
      </linearGradient>
      <filter id={id + 'ink'} x="-8%" width="116%" y="-12%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency=".029 .09" numOctaves={3} seed={21} result="fibers"/>
        <feDisplacementMap in="SourceGraphic" in2="fibers" scale="24" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id={id + 'paper'}>
        <feTurbulence type="fractalNoise" baseFrequency=".52" numOctaves={3} seed={11} stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <filter id={id + 'mist'}><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <rect width="800" height="760" fill={url('sky')}/>
    <circle cx="399" cy="313" r="304" fill={url('halo')}/>
    <circle cx="399" cy="296" r="124" fill={url('moon')}/>
    <g fill="none" stroke={glow}>
      <circle cx="399" cy="296" r="137" strokeOpacity=".68" strokeWidth=".8"/>
      <circle cx="399" cy="296" r="157" strokeOpacity=".5" strokeDasharray="221 11 19 26 2 19" strokeWidth="1"/>
      <path d="M237 264A166 166 0 0 1 543 217M533 205A166 166 0 0 1 560 330" strokeOpacity=".6"/>
      <path d="M399 107V166M393 135H405"/><path d="M399 115l4 10-4 10-4-10Z" fill={glow}/>
      <path d="M162 281Q263 305 414 272T628 250" strokeOpacity=".52"/>
      <path d="M73 258Q127 264 188 252T380 262" strokeWidth="2.6" strokeOpacity=".3"/>
    </g>
    <g fill="#182c2d">
      <path d="M312 225q12-5 25 4 8-8 21-8-15 4-20 14-12-10-26-10m37 18q7-4 14 1 6-6 17-5-9 2-17 9-5-5-14-5"/>
      <path d="M270 252q10-2 16 5 10-7 18-5-10 1-18 10-6-8-16-10"/>
    </g>
    {ridges.map((ridge, i) => <g key={ridge}>
      <path d={ridge + 'V762H-5Z'} fill={['#426963', '#294d4e', '#17393e'][i]} opacity={i === 0 ? .68 : .89} filter={url('ink')}/>
      <path d={ridge + 'V762H-5Z'} fill={['#426963', '#294d4e', '#17393e'][i]} opacity=".37"/>
      <path d={veils[i]} fill="#d5eed6" opacity=".29" filter={url('mist')}/>
    </g>)}
    <g color="#173336">
      <Pine x={196} y={427} scale={.4}/><Pine x={214} y={443} scale={.24}/>
      <Pine x={660} y={389} scale={.57}/><Pine x={636} y={407} scale={.27}/>
    </g>
    <path d={veils[3]} fill="#c2dccc" opacity=".5" filter={url('mist')}/>
    <g fill="none" stroke="#b3cdb8" strokeWidth="1.4" opacity=".42">
      <path d="M5 397Q215 381 291 424T546 417Q652 388 729 407M101 407Q191 399 229 416"/>
      <path d="M38 497Q134 446 302 486T611 486T839 434M555 505Q662 464 719 475"/>
    </g>
    <path d="M-4 409L24 422 73 491 152 477 207 555 443 621 563 533 638 508 695 463 742 489 809 342V767H-5Z"
      fill="#0e292e" filter={url('ink')}/>
    <g color="#0b2227"><Pine x={93} y={512} scale={1.58}/><Pine x={163} y={516} scale={.86}/>
      <Pine x={708} y={528} scale={1.46}/><Pine x={660} y={541} scale={.7}/></g>
    <path d="M-4 477l138 53 51 38 49-14 53-40 59 20 96-16 54 8 49 40 84 24 182-97v270H-4Z"
      fill="#0a1b22" filter={url('ink')}/>
    <path d="M240 544l50-30 82-6 103 2 52 18 27 22-101-14-141 11-74 21Z" fill="#496763"/>
    <path d="M223 565l86-30 68 5 70-13 64 5 45 24-25 15-45-12-71 13-71-9-47 12Z" fill="#132a2d"/>
    <g stroke="#9ec8ac" fill="none" opacity=".7">
      <path d="m282 523 40-9 123-3 50 4 38 19M242 556l67-21 55 3m43-1 44-7 45 3"/>
      <path d="m305 544-32 14 22-3-35 26M491 546l32 2-24 4 34 12" opacity=".4"/>
    </g>
    {rank >= 2 && <path d="m241 546 35-28 14 3 24-6-6 9-23 2-6 5Zm232-32 28-2 31 18-15-2-17-7Z" fill="#99b68d"/>}
    <g fill="none" stroke={glow} className="g11-aura">
      <ellipse cx="400" cy="516" rx="131" ry="16" opacity=".48"/>
      <ellipse cx="400" cy="516" rx="148" ry="23" strokeDasharray="144 38 12 21" opacity=".65"/>
      <path d="M300 482C185 436 303 365 455 394S584 483 480 493M333 460C221 434 355 361 502 411" opacity=".72"/>
      <path d="M282 414C348 343 459 319 509 354S512 416 486 437" opacity=".43"/>
    </g>
    <g transform="translate(400 509)">
      {rank === 5 && <path d="M-110-2q0-24 43-44l19-62 26-19q-11-23 4-41t35 7l-5 38 18 8 49 95Z" fill={glow} opacity=".36"/>}
      <path d="M-101 0q12-23 49-28l22-55 17-20-1-17q-10-32 14-36 23 3 15 34l-3 17 27 21 17 57q30 4 43 24L80 6-78 6Z"
        fill={url('robe')} stroke="#e7ca87" strokeWidth="1.5"/>
      <path d="M-14-159q13-17 28 0l-4 9-18 1Zm-6 30q1-26 20-26 18 0 19 28l-8 21q-1 30 20 55-19-6-26-28 1 26 19 56-34-18-33-53l-11 28 7-44Z" fill="#0a1c23"/>
      <path d="M-35-149l71-6m-46 3 24-2M-15-136q-2-10 11-14m-12 26-3 20-20 18m53-45q3 13-1 24l22 23" stroke="#e8c878" fill="none" strokeWidth="1.7"/>
      <path d="M-31-88q-13 9-27 45L-88-20q42 0 70-26m48-42Q53-60 55-44l35 29q-30 0-61-29M-71-12q34-4 52-24m42 7q20 17 47 19" stroke="#7c9e8c" fill="none" strokeWidth="2.2"/>
      <path d="M-39-19q-2-26 17-53-6 30-3 63m35-40Q26-21 41-8l-26-4Z" fill="#355153"/>
      <path d="M-103 0q55-21 115-9T109-4Q41 11 6 7l-88 2Z" fill="#102326"/>
      {rank >= 4 && <circle cy="-64" r="34" fill={url('halo')}/>}
    </g>
    <g fill={glow}>
      {sparks.map(({ x, y, size }) => <circle key={x} cx={x} cy={y} r={size}/>)}
      <path d="M279 380Q210 427 277 470M521 380Q590 427 523 470" fill="none" stroke={glow} opacity=".58"/>
      {[[279, 380], [244, 425], [277, 470], [523, 470], [556, 425], [521, 380]].map(([x, y], i) =>
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <circle r="7" stroke={glow} fill="#143239" strokeWidth="1.5"/>
          {i < holes && <><circle r="20" fill={url('halo')}/><path d="M-4 0 0-6 4 0 0 6Z"/></>}
        </g>)}
    </g>
    {thunder && <g stroke="#f4e2b5" fill="none" strokeWidth="2">
      <path d="M253 98l-38 42 35-8-24 44 17-5 20 30-14-42-7 3 28-47-30 10Z"/>
      <path d="M595 151l-40 47 25-7-39 78 55-88-27 8Z"/>
    </g>}
    <rect width="800" height="760" fill={url('fade')}/>
    <rect width="800" height="760" filter={url('paper')} opacity=".105" style={{ mixBlendMode: 'soft-light' }}/>
  </svg>
}
