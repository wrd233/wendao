import { useId } from 'react';
import type { skyBeat } from '../../../engine/prestige/skyBeat';

function Pilgrim() {
  return <g fill="#101a24" stroke="#e9cca1" strokeWidth=".65" strokeLinejoin="round">
    <path d="M-4 -36q-4 -5 1 -9l1 -3 4 .4 1 3q5 3 1 9l2 2 -7 4Z" />
    <path d="M-2 -36q-9 1 -10 12 -3 6 -8 10l12 -1 -8 13 7 -2 -3 5q13 -3 26 -1l-5 -5 8 1 -8 -13 9 4q-5 -5 -6 -12 -1 -8 -10 -11Z" />
    <path d="M2 -33q-3 12 8 30m-16 -11 -2 5m9 -8 -4 15m-7 -22q5 -2 7 -6" fill="none" stroke="#63848e" />
    <path d="M1 -42Q13 -29 25 -39q-11 14 -27 0" fill="#cc9776" stroke="none" />
  </g>;
}

function GateWing() {
  return <g strokeLinecap="round" strokeLinejoin="round">
    <path d="M36 114h17l4 96H35zm-5 95h29v6H31zM5 115h60l-15 8H8" fill="#15222b" />
    <path d="M40 121v79m9 -67v66m-14 -72h20m-19 76h18m-18 -73 9 9 9 -9" fill="none" opacity=".65" />
    <path d="M-1 85q62 30 114 2l-11 13 -18 8H-1M0 58q40 23 84 9L72 84 32 94 0 88" fill="#15222b" />
    <path d="M0 86q59 29 114 1M1 63q42 21 79 7M0 97h44l-11 -8 17 5m20 12 8 -7M19 86 34 74M2 73l7 8m57 -2 8 -7" />
    <path d="M0 53q49 29 87 8l-4 7m26 22 8 -9" fill="none" strokeWidth="1.6" />
    <path d="M0 101h86l-13 14H0" fill="#142630" />
    <path d="M77 114q5 5 10 -2m-7 4 1 11 2 3m-4 0 2 -3m-18 -18 -8 -8m-16 14 -9 -8 29 1" fill="none" />
    <path d="M100 101v17m-4 6q0 -6 4 -6t4 6z" fill="#e0bf83" />
    <path d="M100 125q-3 11 2 25" stroke="#c17959" />
    <path d="M0 215h65l35 15 48 18 -20 -5 56 31 -114 -27 -70 12" stroke="none" fill="#12222b" />
    <path d="M0 215h63l18 8 16 2 23 10m-11 -2 -36 -9 14 9" fill="none" />
    <path d="M48 231q22 -1 47 7l-12 -6m13 13 57 10 18 -1m-128 2 145 13 -51 -1" strokeWidth="2.2" stroke="#66828b" opacity=".32" fill="none" />
  </g>;
}

/** Paired eaves and the same traveller who will take the lightning. */
export function SkyGate({ crossed = false }: { crossed?: boolean }) {
  const id = useId();
  return <svg viewBox="0 0 520 310" className="sky-gate-art" aria-hidden="true">
    <defs>
      <radialGradient id={id}>
        <stop stopColor="#ffebba" stopOpacity=".92"/>
        <stop offset=".34" stopColor="#ffd38f" stopOpacity=".42"/>
        <stop offset=".75" stopColor="#92dcca" stopOpacity=".12"/>
        <stop offset="1" stopColor="#93dfdf" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <g transform="translate(260 0)" stroke="#d5b47c" fill="none">
      <circle r="153" cy="155" stroke="none" fill={`url(#${id})`}/>
      <g className="sky-halo">
        <circle cy="146" r="121" strokeDasharray="2 6 1 4" opacity=".75"/>
        <path d="M-128 146a128 128 0 0 1 256 0m-15 0a113 113 0 0 0 -226 0" opacity=".56" />
        {Array.from({ length: 9 }, (_, i) => <g key={i} transform={`rotate(${(i - 4) * 18} 0 146)`}>
          <path d="M0 10V2m0 24v10" opacity=".65" />
          <path d="M0 12 3 18 0 24 -3 18Z" fill="#f0d192" />
        </g>)}
      </g>
      <g strokeWidth=".9">
        <GateWing />
        <g transform="scale(-1 1)"><GateWing /></g>
      </g>
      <path d="M-4 54l4 -14 4 14 -4 4Z M-10 102h20v15h-20z" fill="#493a29" />
      <path d="M-5 110l5 -5 5 5 -5 5z" fill="#e5c98d"/>
      <g stroke="#ecd6a4">
        {Array.from({ length: 12 }, (_, i) => {
          const edge = 25 + i * i * .35;
          const y = 216 + i * 2.2 + i * i * .38;
          return <path key={i} d={`M${-edge} ${y}h${edge * 2}`} opacity={.93 - i * .065} strokeWidth={.8 + i * .055}/>;
        })}
      </g>
      {crossed && <g fill="#ffe8aa" stroke="none">
        <path d="M-33 122h66v91l99 62L0 259l-113 13 80-59Z" opacity=".25"/>
        <path d="M-22 141 22 172 47 279 -11 263 -26 270Z" opacity=".27"/>
      </g>}
      <g className={crossed ? 'sky-crossed' : undefined} transform={crossed ? 'translate(0 210) scale(.5)' : 'translate(0 275) scale(.76)'}>
        <Pilgrim />
      </g>
      <path d="M-257 252q67 6 97 -3t101 -3q-25 -1 -41 6t-157 0m489 22q-66 -1 -125 -17l8 4 -43 1 66 15 -62 -4 27 6" fill="#62848e" opacity=".17" stroke="none"/>
    </g>
  </svg>;
}

const streaks = [
  'M211 -4Q228 13 253 27L237 33 251 49 242 55 272 69 263 73 299 96',
  'M336 -4Q317 19 307 25L327 31 296 46 311 50 295 61 302 64 299 96',
  'M262 -4 299 17 289 19 327 32 301 36 313 44 280 66 294 69 299 96',
];

export function SkyWard({ beat }: { beat: ReturnType<typeof skyBeat> }) {
  const ward = beat.guard;
  return <svg className="sky-cloud" viewBox="0 0 600 226" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <g stroke="currentColor" className="sky-lure">
        <path d={streaks[beat.strike % 3]} pathLength={1} strokeDasharray="1" strokeDashoffset={.86 - .86 * beat.charge}/>
        <path d="M113 74q54 -7 91 7l-15 -1 26 6 13 -1 22 12M493 57l-38 -2 -36 11 7 4 -43 4 -24 13" opacity=".6"/>
      </g>
      <g stroke="#d7af74">
        <path d="M203 195q97 15 194 0 -98 -6 -194 0m31 -10 65 4 63 -5" opacity=".68"/>
        <ellipse cx="300" cy="193" rx="116" ry="14" strokeDasharray="1 8 4 3" opacity=".43"/>
      </g>
      <g stroke="currentColor" className="sky-shell">
        <path d="M217 184a83 83 0 0 1 166 0" strokeDasharray="1 4 3 5" opacity=".85"/>
        <path d="M225 182A75 75 0 0 1 375 182" opacity=".4"/>
        {ward && <g className="sky-shield">
          <path d="M211 184a89 89 0 0 1 178 0" strokeWidth="2"/>
          <path d="M218 183a82 82 0 0 1 164 0" fill="currentColor" fillOpacity=".13"/>
          {ward === 'spirit' && <path d="M296 72Q261 108 300 131Q339 108 304 73Q319 99 300 111Q282 98 296 72Z" />}
          {ward === 'law' && <path d="M300 70 329 98 300 128 271 98Z M300 85 313 98 300 111 287 98Z" />}
          {ward === 'relic' && <path d="M270 113q10 -3 10 -19a20 20 0 0 1 40 0q0 16 10 19zm9 -7h42m-26 8q5 12 10 0" />}
          <ellipse className="sky-pulse" cx="300" cy="187" rx="95" ry="10" />
        </g>}
      </g>
      <g transform="translate(300 190) scale(1.18)"><Pilgrim /></g>
      {beat.impact && <g key={beat.strike} className="sky-hit" stroke={beat.lastHit?.absorbed ? '#ffdf9e' : '#d3e9ff'}>
        <path d={streaks[(beat.strike - 1) % 3]} strokeWidth="7" opacity=".23"/>
        <path d={streaks[(beat.strike - 1) % 3]} strokeWidth="2"/>
        <path d="M299 96l-30 21 5 -4 -43 9 -28 21m96 -47 33 -21 -3 -8 31 -18m-61 47 46 32 7 -3 43 22 3 7 39 8" />
        {beat.lastHit?.absorbed ? <path d="M210 185a90 90 0 0 1 180 0" strokeWidth="3" /> :
          <path d="M300 96l12 14 -26 21 14 7 -8 16 7 28" strokeWidth="2" />}
        <ellipse className="sky-pulse" cx="300" cy="187" rx="119" ry="13"/>
      </g>}
    </g>
  </svg>;
}
