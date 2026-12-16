import { useId } from 'react';
import type { StarAct } from '../../../engine/starDao';

// The instrument, its reflection, and the ring of water have separate cues.
// The water must still move when even the reflection has disappeared.
function Well() {
  const id = useId();
  return <>
    <div className="ink-avg-wall" style={{ backgroundImage: 'url("' + import.meta.env.BASE_URL + 'art/scene-astral.webp")' }} />
    <svg className="star-well" viewBox="0 0 480 450" fill="none">
      <defs>
        <linearGradient id={id + 'stone'} x2=".18" y2="1">
          <stop stopColor="#719193" /><stop offset=".2" stopColor="#23363b" />
          <stop offset=".78" stopColor="#0f2329" /><stop offset="1" stopColor="#15212a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + 'water'}>
          <stop stopColor="#405968" /><stop offset=".5" stopColor="#1b343e" />
          <stop offset="1" stopColor="#070f18" />
        </radialGradient>
        <radialGradient id={id + 'halo'}>
          <stop stopColor="#ffedb6" stopOpacity=".42" /><stop offset="1" stopColor="#d4d9ed" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id + 'moon'}><circle r="41" /></clipPath>
      </defs>
      <g transform="translate(240 111)">
        <g stroke="#cab681" strokeWidth=".9">
          <circle r="90" opacity=".5" />
          <circle r="85" strokeDasharray="1.5 4.064" />
          <ellipse rx="34" ry="87" transform="rotate(24)" />
          <ellipse rx="101" ry="29" transform="rotate(-26)" />
          <path d="M-98 0h18m160 0h18M0 -99v18m0 162v18" />
        </g>
        <g fill="#e5d5a0">
          <path d="M0 -105l4 9-4 6-4-6ZM0 90l3 6-3 7-3-7Z" />
          <circle cx="68" cy="-51" r="3" /><circle cx="-76" cy="38" r="2.4" />
        </g>
        <circle className="star-well-halo" r="105" fill={'url(#' + id + 'halo)'} />
        <circle r="41" fill="#faefd2" stroke="#c6aa81" />
        <g clipPath={'url(#' + id + 'moon)'}>
          <circle className="star-well-shadow" cx="0" cy="0" r="42" fill="#0e1721" />
        </g>
      </g>
      <g transform="translate(0 7)" strokeLinejoin="round">
        <path d="M54 283l92-43 184-2 98 43-9 128-87 26-186 2-86-28Z" fill={'url(#' + id + 'stone)'} />
        <path d="M51 279l94-44 183-2 102 45-1 20-89 53-202 1-87-52Z" fill="#34434a" stroke="#7c9091" />
        <path d="M51 279l94-44 183-2 102 45-93 52-197 1Z" fill="#5a7178" stroke="#b7caca" />
        <g stroke="#11222e" strokeWidth="2">
          <path d="M156 236l14 35m47-37 3 18m86-18-13 28m92-6-39 13m35 38-48-17m-75 12-8 29 3 19"/>
          <path d="M109 251l21 10m-25 48 36-24m32 22-11 23-4 21M64 361l77 45 195-3 76-44" />
          <path d="M138 352l7 53m188-55-3 51m-112-49-3 51m59-53-1 20 6 10-5 24" />
        </g>
        <path d="M54 278l91-44 183-2 87 41-61-20 5 4-38-12-158 1-43 7 12-7Zm21 18 73 30 81-2-22 6-68 2Z"
          fill="#def2ef" opacity=".8" />
        <ellipse cx="240" cy="281" rx="143" ry="35" fill={'url(#' + id + 'water)'} stroke="#a2b4ac" />
        {/* Broken snow on the near lip, moss just above the waterline. */}
        <path d="M107 269q19-12 60-17l-7 3 27-3-2 4-21 1 8 2-22 4 5-4-18 4-4 5-16-1-7 5Zm227-11 23 5-5 3 21 4 5 6-17-5-13-1 3-3-10-2Z"
          fill="#699388" opacity=".72" />
        <path d="m84 294 34 13 13 7 12 5 11 1 6 4 38 1-15 2-42 1-23-14Zm202 31 41-2 27-12-10 1 17-8 5 2 20-11-41 28-12 4Z"
          fill="#bfcecb" opacity=".64" />
        <g className="star-well-reflection" stroke="#eddca8" strokeLinecap="round">
          <path d="M230 271h17l-9 3 24 1-13 3 19 2-39 1 6 2-18 1 11 4 20 2-12 2" strokeWidth="2" />
          <path d="M212 281h9m25 4h8m-27 7h9" />
        </g>
        <g className="star-well-rings" stroke="#dcf7eb">
          <ellipse cx="240" cy="281" rx="35" ry="7" strokeWidth="1.4" />
          <ellipse cx="240" cy="281" rx="75" ry="14" opacity=".84" />
          <ellipse cx="240" cy="281" rx="115" ry="22" opacity=".58" strokeDasharray="72 5 150 12" />
        </g>
        <path d="M427 278l-92 52-18 1m-2 0-96 1m-77-1-78-44" stroke="#f2ddaf" strokeWidth="1.4" />
      </g>
    </svg>
  </>;
}

export function StarTheatreLand({ act }: { act: StarAct }) {
  if (act === 'well') return <Well />;
  const url = import.meta.env.BASE_URL + 'art/exploration/' + (act === 'ferry' ? 'ferry' : 'star');
  return <picture className="ink-avg-wall star-theatre-plate">
    <source media="(orientation: portrait)" srcSet={url + '-p.webp'} />
    <img src={url + '.webp'} alt="" draggable={false} decoding="async" />
  </picture>;
}
