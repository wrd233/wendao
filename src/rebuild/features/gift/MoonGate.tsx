// Original ink landscape. The solitary object never duplicates into a second
// blade; the white knot marks temporary custody and is also labelled in text.
export function MoonGate({ borrowed }: { borrowed: boolean }) {
  return <svg className="hc-scene" viewBox="0 0 720 500" aria-hidden="true">
    <defs>
      <radialGradient id="hc-mist" cx=".57" cy=".44" r=".62">
        <stop stopColor="#81a69b" /><stop offset=".55" stopColor="#355e5b" /><stop offset="1" stopColor="#112d2e" />
      </radialGradient>
      <linearGradient id="hc-lake" x2="0" y2="1">
        <stop stopColor="#4c7671" /><stop offset="1" stopColor="#102a2b" />
      </linearGradient>
      <linearGradient id="hc-metal">
        <stop stopColor="#79aea7" /><stop offset=".5" stopColor="#e1eddc" /><stop offset="1" stopColor="#a6ccc2" />
      </linearGradient>
      <linearGradient id="hc-brass" x2="0" y2="1">
        <stop stopColor="#f0dca0" /><stop offset=".45" stopColor="#c19450" /><stop offset="1" stopColor="#79502a" />
      </linearGradient>
      <filter id="hc-wash" x="-20%" y="-25%" width="140%" height="150%">
        <feTurbulence baseFrequency=".044 .015" numOctaves="3" seed="8" result="cloud" />
        <feDisplacementMap in="SourceGraphic" in2="cloud" scale="22" />
      </filter>
    </defs>
    <path fill="url(#hc-mist)" d="M-40-80H760V510H-40Z" />
    <circle fill="#eadbb3" opacity=".92" cx="441" cy="193" r="108" />
    <circle fill="none" opacity=".42" stroke="#f5d59b" cx="441" cy="193" r="116" />
    <g filter="url(#hc-wash)">
      <path fill="#839f92" opacity=".83"
        d="M-10 239 97 174 163 224 208 159 268 221 338 195 414 258 457 230 492 249 594 126 617 142 634 115 703 214 739 187V350H-10Z" />
      <path fill="#376260"
        d="M-10 176 27 140 81 181 100 172 176 239 223 225 316 277 386 295 473 274 530 254 588 176 622 208 710 103 742 136V353H-10Z" />
      <path fill="#1b4646"
        d="M-10 191 29 196 107 264 156 279 234 293 263 285 406 336 515 290 552 300 604 282 655 212 681 232 735 196V367H-10Z" />
    </g>
    <path d="M-10 340Q139 334 318 336T729 334V530H-10Z" fill="url(#hc-lake)" />
    <g fill="none" strokeLinecap="round">
      {[264, 282, 295, 305, 317].map((n, i) => <path key={n} stroke="#b6ccbb" opacity=".23"
        strokeWidth={3 + i} d={`M${158 + i * 31} ${n}Q393 ${n + 18} ${546 + i * 25} ${n - 3}`} />)}
      {Array.from({ length: 19 }, (_, i) => <path key={i} stroke="#ecdba6" opacity={.47 - .022 * i}
        strokeWidth={i % 3 + .5} d={`M${372 + (i * 57) % 63} ${344 + i * 6}h${64 + i % 5 * 10}`} />)}
      <path stroke="#b4d3c2" opacity=".4" d="M66 357h182m-95 8h121m262-6h152m-116 9h40M363 404h-92m42 6h-49" />
      <path stroke="#122e2d" strokeWidth="3" d="M466 139q11 0 14 6 3-8 13-13m-51-7q7-1 10 3 5-7 10-8m31 42q6-1 9 3 3-6 9-8" />
    </g>
    <g transform="translate(526 352)">
      <path fill="#0d2727" d="M-2-8Q59 1 124-12L109 1Q53 6 15 1ZM29-6Q30-31 71-25Q87-23 91-6Z" />
      <path fill="none" stroke="#997340" strokeWidth="2" d="M44-24Q39-19 39-6M64-25Q59-18 60-6M80-20Q77-15 77-7" />
      <path stroke="#102b2b" strokeWidth="2" d="M18-6V-45h13m-5 0v9" />
      <rect fill="#f5c875" x="22" y="-37" width="8" height="12" rx="3" />
      <path stroke="#89b6a8" opacity=".72" d="M7 6h115M26 9h106" />
    </g>
    <g transform="translate(128 356) rotate(-28)">
      <path d="M-14 2Q-75 7-92 46T-160 74" fill="none" stroke="#bb4932" strokeWidth="4" />
      <path d="M-80 19Q-118 66-166 41Q-150 63-200 66Q-120 83-75 34Z" fill="#a53425" />
      <path d="M-76 20Q-107 73-189 69M-76 24Q-110 66-201 50" fill="none" stroke="#e27646" strokeWidth="2" />
      <path d="M117-17H502L551 0 502 17H117Z" fill="url(#hc-metal)" stroke="#ebf8e9" strokeWidth="2" />
      <path d="M134 0H550L497 13H134Z" fill="#548883" />
      <path d="M144-13H497L530-5M146 0H543" fill="none" stroke="#fbf7db" />
      <path d="M142 3H480L463 6H153Z" fill="#235a57" />
      <path d="M152-16V16H128V-16Z" fill="url(#hc-brass)" />
      <path fill="#16413d" stroke="#caaf74" strokeWidth="2" d="M-2-10H113V10H-2Z" />
      {[4, 31, 59, 87].map(x => <path key={x} fill="none" stroke="#8bb19a" strokeWidth="3"
        d={`M${x}-10l18 20m0-20-18 20`} />)}
      {[-8, 24, 52, 80, 108].map(x => <rect key={x} x={x} y="-13" width="7" height="26" rx="2" fill="url(#hc-brass)" />)}
      <path fill="url(#hc-brass)" stroke="#f0d99e" strokeWidth="1.5"
        d="M106-12Q126-28 104-47L118-45Q131-43 139-15L137 15Q129 45 105 47Q126 24 106 12Z" />
      <path fill="#175653" stroke="#f0d99e" strokeWidth="2" d="M103 0 124-13 145 0 124 13Z" />
      <circle cx="124" r="4" fill="#edcf8f" />
      <path fill="#8f3025" stroke="#e9b077" strokeWidth="2" d="M-12-13-26 0-12 13 2 0Z" />
      {borrowed && <path d="M71-11V11Q90 40 75 38T71 10Q48 31 58 39T71 11L84 69M71 11 56 66" fill="none"
        stroke="#fffae4" strokeWidth="5" />}
    </g>
  </svg>
}
