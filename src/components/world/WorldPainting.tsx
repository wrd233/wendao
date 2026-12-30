// A handscroll built from a few washes, ridge outlines and reused woodcuts.
// The dry-brush marks are fixed geometry, computed once in the lazy map chunk.
type XY = [number, number];

function ink(index: number) {
  const s = Math.sin(index * 183.19 + 33.7) * 30751.31;
  return s - Math.floor(s);
}

function ridge(vertices: XY[]) {
  const outline: string[] = [];
  const woods: XY[] = [];
  const creases: string[] = [];
  const snow: string[] = [];
  let n = vertices[0][1];
  function edge([x, y]: XY, [u, v]: XY, depth: number) {
    const span = Math.hypot(x - u, y - v);
    if (span > 7 && depth < 6) {
      const offset = span * .26;
      const mid: XY = [(x + u) / 2 + (ink(n++) - .5) * offset, (y + v) / 2 + (ink(n++) - .5) * offset];
      edge([x, y], mid, depth + 1);
      edge(mid, [u, v], depth + 1);
      return;
    }
    const p = Math.round(x), q = Math.round(y);
    outline.push(`${p} ${q}`);
    if (u > x + 2 && q > 90 && q < 631 && ink(p * 2 + q) < .23) woods.push([p, q + 2]);
    if (v < y && ink(n++) > .44) {
      const w = 3 + Math.round(ink(n++) * 9);
      const h = 13 + Math.round(ink(n++) * 56);
      creases.push(`M${p} ${q}l-${w} ${h / 2} 3 -5 -4 ${h / 2} 4 -9 -1 8 7 -${h / 2}Z`);
    }
    if (v < y && ink(n++) > .32) snow.push(`M${p} ${q}l${Math.round(u - x) + 1} ${Math.round(v - y)} -2 6Z`);
  }
  for (let i = 1; i < vertices.length; i++) edge(vertices[i - 1], vertices[i], 0);
  const [endX, endY] = vertices[vertices.length - 1];
  return {
    face: `M${outline.join(' ')} ${endX} ${endY}Z`,
    creases: creases.join(''), snow: snow.join(''), woods,
  };
}

const ranges = [
  // Thin far peaks seen across the water.
  ridge([[-5, 260], [-5, 67], [64, 102], [148, 47], [190, 115], [237, 91], [290, 126], [371, 29], [395, 64], [414, 55], [494, 157], [554, 62], [582, 110], [643, 35], [669, 95], [684, 82], [736, 139], [768, 114], [803, 165], [837, 151], [857, 173], [929, 81], [980, 147], [1030, 49], [1069, 91], [1124, 56], [1205, 99], [1205, 260]]),
  ridge([[-5, 301], [-5, 135], [89, 61], [168, 168], [218, 141], [245, 162], [315, 89], [362, 191], [417, 137], [483, 205], [560, 139], [595, 176], [628, 97], [681, 199], [715, 175], [757, 208], [806, 159], [851, 206], [912, 144], [1027, 197], [1108, 115], [1205, 154], [1205, 301]]),
  // West and east banks: the negative space between them is the river.
  ridge([[-10, 415], [-10, 72], [29, 90], [54, 118], [72, 161], [96, 169], [130, 215], [203, 103], [229, 94], [258, 156], [260, 187], [282, 170], [323, 225], [377, 147], [396, 224], [418, 210], [440, 232], [513, 183], [543, 250], [561, 229], [604, 267], [649, 196], [683, 265], [736, 291], [647, 294], [783, 322], [713, 335], [655, 361], [477, 384], [316, 390]]),
  ridge([[1205, 428], [1058, 403], [984, 385], [931, 383], [973, 359], [1081, 333], [933, 303], [785, 282], [856, 250], [913, 201], [939, 225], [980, 156], [1002, 147], [1014, 184], [1061, 101], [1098, 183], [1125, 137], [1161, 48], [1179, 79], [1205, 27]]),
  ridge([[-10, 503], [-10, 179], [43, 219], [67, 202], [117, 275], [133, 240], [180, 217], [204, 294], [279, 230], [308, 284], [323, 276], [331, 314], [363, 344], [434, 299], [477, 369], [492, 390], [539, 348], [583, 281], [612, 246], [622, 295], [633, 291], [645, 342], [662, 358], [693, 349], [769, 411], [886, 435], [772, 449], [556, 452], [491, 472], [290, 482]]),
  ridge([[1205, 637], [1004, 627], [903, 603], [770, 590], [679, 543], [601, 537], [651, 513], [683, 519], [731, 490], [746, 460], [794, 479], [881, 451], [932, 464], [996, 412], [1028, 426], [1098, 311], [1114, 339], [1128, 290], [1143, 327], [1205, 224]]),
  ridge([[-72, 706], [-72, 316], [55, 255], [83, 363], [126, 329], [175, 403], [212, 380], [269, 475], [301, 416], [322, 441], [336, 480], [364, 443], [413, 524], [452, 540], [482, 566], [563, 602], [402, 600], [468, 629], [402, 658], [525, 700]]),
  ridge([[1255, 700], [660, 697], [716, 662], [776, 652], [826, 639], [912, 662], [1003, 590], [1042, 611], [1083, 544], [1107, 550], [1166, 432], [1255, 422]]),
];

const washes = ['#598380', '#345b5d', '#203f46', '#1b3b41', '#102d32', '#133338', '#0a2228', '#091c22'];
const ripples = Array.from({ length: 840 }, (_, i) => {
  const x = Math.round(ink(i) * 1200);
  const y = Math.round(264 + ink(i + 122) * 401);
  const w = Math.round(6 + (y - 230) / 8 * ink(i + 11));
  return `M${x} ${y}q${w / 2} -1 ${w} 0l-${w} 1Z`;
}).join('');

function Range({ index }: { index: number }) {
  const { face, creases, snow, woods } = ranges[index];
  const id = `jiuzhou-rock-${index}`;
  const href = `#${id}`;
  return <g>
    <defs>
      <path id={id} d={face} />
      <clipPath id={id + '-bank'}><use href={href} /></clipPath>
    </defs>
    <use href={href} fill={washes[index]} />
    <g clipPath={`url(${href}-bank)`}>
      <path d={creases} fill="#06151b" opacity=".32" />
      <path d={snow} fill="#aec9ac" opacity=".26" />
      <use href={href} fill="url(#jiuzhou-wash)" />
    </g>
    {index > 1 && woods.map(([x, y], i) => {
      const size = (.09 + .08 * index) * (.35 + .85 * ink(x + y));
      return <use key={i} href="#jiuzhou-pine" opacity=".8"
        transform={`translate(${x} ${y}) scale(${i % 3 ? size : -size} ${size})`} />;
    })}
  </g>;
}

// Short, broken strokes; using a small repeat tile avoids full-screen noise filters.
const fibre = Array.from({ length: 620 }, (_, i) => {
  const x = Math.floor(ink(i) * 112), y = Math.floor(ink(i + 483) * 121);
  return `M${x} ${y}l${1 + Math.round(ink(x + i) * 3)} -1 -1 2Z`;
}).join('');

const needles = Array.from({ length: 87 }, (_, i) => {
  const x = 12 * (ink(2 * i) - .5);
  const y = Math.abs(x) * .32 + ink(i + 99) * 2;
  return `M${x.toFixed(1)} ${y.toFixed(1)}l${(ink(i + 12) - .5).toFixed(1)} -1.1 1 .4 -.3 -.6 1 1 .4 -.6 .8 1.2 -1.8 -.5Z`;
}).join('');

function Haze({ x, y, w, h, opacity = .45 }: { x: number; y: number; w: number; h: number; opacity?: number }) {
  return <ellipse cx={x} cy={y} rx={w} ry={h} fill="url(#jiuzhou-haze)" opacity={opacity} />;
}

export function WorldPainting() {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 1200 660" preserveAspectRatio="none"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    <defs>
      <linearGradient id="jiuzhou-ground" x2="0" y2="1">
        <stop stopColor="#0a1722" /><stop offset=".19" stopColor="#355054" /><stop offset=".34" stopColor="#99a790" />
        <stop offset=".47" stopColor="#578080" /><stop offset=".72" stopColor="#386464" /><stop offset="1" stopColor="#214748" />
      </linearGradient>
      <radialGradient id="jiuzhou-haze">
        <stop stopColor="#bcd0b8" /><stop offset="1" stopColor="#a2bbb0" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="jiuzhou-wash" x2=".09" y2="1">
        <stop stopColor="#103134" stopOpacity=".04" /><stop offset=".55" stopColor="#0b242c" stopOpacity=".32" />
        <stop offset=".94" stopColor="#85a999" stopOpacity=".21" /><stop offset="1" stopColor="#c5d4c4" stopOpacity=".3" />
      </linearGradient>
      <radialGradient id="jiuzhou-gold">
        <stop stopColor="#ffe7ac" /><stop offset=".42" stopColor="#ffcf7a" stopOpacity=".48"/><stop offset="1" stopColor="#dfab6a" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="jiuzhou-moon" x1="0" y1="0" x2=".3" y2="1">
        <stop stopColor="#feefc1" /><stop offset=".65" stopColor="#e5c789" /><stop offset="1" stopColor="#d5af75" />
      </linearGradient>
      <radialGradient id="jiuzhou-vignette" r=".7">
        <stop offset=".5" stopColor="#04111c" stopOpacity="0"/><stop offset=".88" stopColor="#04111c" stopOpacity=".35"/>
        <stop offset="1" stopColor="#030a0d" stopOpacity=".85"/>
      </radialGradient>
      <pattern id="jiuzhou-fibres" patternUnits="userSpaceOnUse" width="112" height="121">
        <path d={fibre} fill="#ebe6c3" fillOpacity=".047"/>
        <path d={fibre} transform="translate(6 -3)" fill="#010e15" fillOpacity=".064" />
      </pattern>
      <g id="jiuzhou-bough">
        <path d={needles} opacity=".9" />
        <path d="M-4 2 0 .8 5 2 1 2.5 3 4-1 2-6 3Z" />
      </g>
      <g id="jiuzhou-pine" fill="#071b1e">
        <path d="M-1 1C1-8-7-10-4-17L-12-21 -16-23 -9-21 -4-19 -2-26 -5-31 -7-32 -5-33 -1-28 3-36 1-40H3L4-35 2-29 8-33 13-33 8-32 1-27Q-8-18 4-23L11-28 16-27 11-26C6-21 2-21-2-19Q-5-14 2-7L4 0Z"/>
        <path d="M-2-15Q2-7 0-1M-2-21 1-29M-13-22 -6-20" stroke="#6b8773" strokeWidth=".26" opacity=".62" fill="none" />
        <use href="#jiuzhou-bough" transform="translate(1 -40) scale(1.26 .87)" />
        <use href="#jiuzhou-bough" transform="translate(10 -34) scale(.9 .9)" />
        <use href="#jiuzhou-bough" transform="translate(-7 -34)" />
        <use href="#jiuzhou-bough" transform="translate(14 -29) scale(1.1 .88)" />
        <use href="#jiuzhou-bough" transform="translate(7 -25) scale(.65 .8)" />
        <use href="#jiuzhou-bough" transform="translate(-13 -25) scale(1.4 .84)" />
        <use href="#jiuzhou-bough" transform="translate(-18 -21) scale(.75 .75)" />
      </g>
      <g id="jiuzhou-roof">
        <path d="M-15 0H15V14H-15Z" fill="#15282a"/>
        <path d="M-12 3v6m5-6v6m5-6v6m4-6v6m5-6v6m5-6v6" stroke="#e6b25e" strokeWidth="2"/>
        <path d="M-28-6Q-19-2-7-10L0-18 6-11Q20-2 28-6L22-1Q0 5-22-1Z" fill="#0a191f" stroke="#aa956c" strokeWidth=".8"/>
      </g>
      <g id="jiuzhou-tower">
        <path d="M-21 1H21L15-7H-15Z" fill="#142328"/>
        {[0, 1, 2, 3, 4].map(n => <use key={n} href="#jiuzhou-roof" transform={`translate(0 ${-19 - 14 * n + .55 * n * n}) scale(${1 - .08 * n})`}/>)}
        <path d="M0-75v-11" stroke="#101f20" strokeWidth="2"/>
        <circle cy="-86" r="2" fill="#ffc572"/>
      </g>
      <g id="jiuzhou-skiff">
        <path d="M-45-9Q-39-4-14-5H32L47-11 37 0Q0 6-34 0Z M-30-6Q-18-34 10-6Z" fill="#08191f"/>
        <path d="M-29-7Q-20-30 10-7M-23-7Q-17-27 4-7" fill="none" stroke="#aa9470"/>
        <path d="M26-5L23-22 18-23 16-7M20-19 33-13 45-19M17-23l1-5h5l2 5" fill="#121e22" stroke="#121e22" strokeWidth="2"/>
        <ellipse cx="38" cy="-12" rx="21" ry="20" fill="url(#jiuzhou-gold)" opacity=".7"/>
        <circle cx="38" cy="-12" r="2.7" fill="#ffdf8e"/>
        <path d="M-45 7H30L1 9M-24 12H10L-5 14M-63 16H-20L-29 17" fill="#142425" opacity=".6"/>
      </g>
    </defs>
    <rect width="1200" height="660" fill="url(#jiuzhou-ground)" />
    <g transform="translate(-7 38)">
      <circle cx="844" cy="76" r="173" fill="url(#jiuzhou-gold)" opacity=".4"/>
      <circle cx="844" cy="76" r="44" fill="url(#jiuzhou-moon)" />
      <circle cx="844" cy="76" r="49" fill="none" stroke="#f7d59c" strokeWidth=".7" strokeDasharray="32 5 77 7 109 3 64 7" opacity=".7"/>
      <path fill="#2f4848" opacity=".48" d="M723 89Q775 81 814 89L934 90Q876 94 723 89M769 102Q856 96 959 101C901 101 887 113 769 102M401 62Q482 54 714 57Q601 64 401 62"/>
      <path fill="#102529" d="M782 67q7-3 11 1 5-5 13-4-9 1-12 7-6-5-12-4m-21 8q6-2 8 1 4-4 10-3-5 2-9 6-5-4-9-4m41 5q9-5 14 1 6-6 15-3-8-1-15 6-6-5-14-4"/>
    </g>
    <Range index={0} />
    <Haze x={770} y={170} w={700} h={65} />
    <Range index={1} />
    <Haze x={580} y={228} w={850} h={73} />
    <Haze x={260} y={209} w={256} h={17} />
    <path d={ripples} fill="#ced6b5" opacity=".24" />
    <Range index={2} /><Range index={3} />
    <use href="#jiuzhou-tower" transform="translate(228 109) scale(.67)"/>
    <use href="#jiuzhou-tower" transform="translate(1062 132) scale(.54)"/>
    <Haze x={401} y={286} w={491} h={67} />
    <Haze x={987} y={249} w={253} h={36} />
    <Haze x={753} y={262} w={306} h={13} />
    <path d="M609 319Q757 211 913 316L899 322Q824 247 772 305L767 335H750L745 307Q722 249 629 322Z" fill="#173137"/>
    <path d="M631 296Q764 210 890 297" stroke="#243c3e" strokeWidth="3" strokeDasharray="2 5" fill="none"/>
    <path d="M638 290Q760 216 888 296M747 277l5 49M769 275l-6 51" stroke="#203233" strokeWidth="1.5" fill="none"/>
    <path d="M733 336Q748 333 766 334L792 335M740 340h34" stroke="#cfcc98" strokeWidth="1" fill="none" opacity=".65"/>
    <path d="M636 299Q766 222 886 299" stroke="#dec998" strokeWidth="1.5" fill="none" opacity=".66"/>
    <path d="M858 317L877 309 894 287 898 291 919 279 929 281 934 270 955 278 977 251 1002 270 1019 252 1056 278 1090 337 1066 336 1014 329 967 332 991 336 938 337 912 324 879 322Z" fill="#234347" />
    <path d="M889 318l10-23-2 11 11-14-6 21-4-5-6 13M921 292l13-21-8 26 2-3-10 17M978 255l-22 41 4-3-8 30 15-28-2 8Z" fill="#132a33" opacity=".42"/>
    <use href="#jiuzhou-pine" transform="translate(913 289) scale(.66)" />
    <use href="#jiuzhou-pine" transform="translate(968 277) scale(-.55 .56)" />
    <use href="#jiuzhou-skiff" transform="translate(816 328) scale(-.32 .32)" />
    <Haze x={998} y={313} w={169} h={21} opacity={.32} />
    <Range index={4} /><Range index={5} />
    <use href="#jiuzhou-tower" transform="translate(615 270) scale(.72)"/>
    <use href="#jiuzhou-roof" transform="translate(652 347) scale(.9)"/>
    <use href="#jiuzhou-roof" transform="translate(676 353) scale(.61)"/>
    <use href="#jiuzhou-skiff" transform="translate(925 415) scale(.66)" />
    <Haze x={234} y={390} w={392} h={73} />
    <Haze x={592} y={434} w={309} h={49} opacity={.28}/>
    <Haze x={1084} y={488} w={345} h={53} opacity={.28}/>
    <Haze x={654} y={665} w={419} h={97} opacity={.31}/>
    <Range index={6} /><Range index={7} />
    <use href="#jiuzhou-pine" transform="translate(16 395) scale(-3.7 3.8)" />
    <use href="#jiuzhou-pine" transform="translate(1181 530) scale(3.8)" />
    <path d="M0 434 18 396 41 424 66 412 83 440 87 479 123 505 130 554 152 559 161 606 187 612 234 625 255 660H0ZM1200 484 1178 493 1164 523 1147 521 1126 540 1117 571 1076 620 1062 615 1033 626 1021 653 991 660H1200Z" fill="#07191c" />
    <path d="M1174 525l4-20-3 6-16 23 12-6-11 22-6-7-19 28 10-5-13 26 25-32M37 435l-11-24 8 6 14 12-8 2 11 24-8-13-4 7-14-23Z" fill="#264744" opacity=".44" />
    <use href="#jiuzhou-skiff" transform="translate(584 627) scale(.93)" />
    <path d="M466 622h79l-50 2m-52 8h53l-25 2m147 1h105l-75 2m52-18h82l-39 2m-78 21h41l-22 1m-116 10h88l-49 2" fill="#d3dabe" opacity=".52" />
    <rect width="1200" height="660" fill="url(#jiuzhou-fibres)" />
    <rect width="1200" height="660" fill="url(#jiuzhou-vignette)" />
  </svg>;
}
