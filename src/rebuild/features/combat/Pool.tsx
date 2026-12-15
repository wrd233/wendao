import { useId } from 'react'
import { frostPhase, frostSignal, type FrostReport } from '../../../game/combat'
import { starting } from './trial'

/** Ink and light follow the *resolved* contact. No collision, clocks or rewards in the view. */
function PoolArt({ frame }: { frame: FrostReport }) {
  const id = useId()
  const last = frame.events.at(-1)
  const phase = frostPhase(frame.tick)
  const open = phase === '露' || frame.foeHp === 0
  const rim = phase === '冰' ? '#cff6fa' : '#8ccac8'
  const trace = last?.move === '来'
    ? 'M505 172 Q318 148 147 326'
    : last?.move === '回'
      ? 'M179 307 C632 410 635 79 444 150 Q309 151 171 306'
      : 'M172 304 Q279 85 464 178'
  return <svg className="fr-pool" viewBox="0 0 720 460" aria-hidden="true">
    <defs>
      <linearGradient id={id + '-body'} x1="0" y1="0" x2=".22" y2="1">
        <stop stopColor="#a1d1c8" /><stop offset=".44" stopColor="#3e7177" />
        <stop offset="1" stopColor="#102c39" />
      </linearGradient>
      <linearGradient id={id + '-trail'}>
        <stop stopColor="#ffedc7" stopOpacity=".1" /><stop offset=".5" stopColor="#fffbd8" />
        <stop offset="1" stopColor="#ffd485" stopOpacity=".4" />
      </linearGradient>
      <radialGradient id={id + '-mist'}>
        <stop stopColor="#cbe5d6" stopOpacity=".24" /><stop offset="1" stopColor="#99d7de" stopOpacity="0" />
      </radialGradient>
      <g id={id + '-scale'}>
        <path d="M0-122 24-94 0-76-24-94Z" fill="#a8d5d9" fillOpacity=".13" stroke={rim} />
        <path d="M0-149 10-117 0-105-10-117Z" fill={rim} fillOpacity=".52" />
        <path d="M-19-96 0-104 17-96 0-85Z" fill="none" stroke={rim} strokeOpacity=".6" />
      </g>
    </defs>
    <ellipse cx="419" cy="209" rx="325" ry="224" fill={'url(#' + id + '-mist)'} />
    <g fill="#d2ebdb" opacity=".19">
      <path d="M0 187 24 202 85 149 114 171 137 153 246 232 306 204 334 241 412 208 477 264H0Z" />
      <path d="M520 213 582 191 641 142 658 147 695 105 720 132V249H513Z" />
    </g>
    <path d="M0 236 67 203 105 227 123 214 159 239 205 218 283 277 440 285 557 260 597 216 608 228 649 193 686 219 720 174V358H0Z" fill="#112e37" opacity=".76" />
    <g fill="none" stroke="#b2d8d3">
      {Array.from({ length: 19 }, (_, i) => <path key={i} opacity={0.08 + (i % 4) / 20}
        d={'M' + (i * 131 % 527) + ' ' + (286 + i * 7) + ' h' + (60 + i * 37 % 118)} />)}
      <ellipse cx="483" cy="338" rx="189" ry="14" opacity=".46" />
      <ellipse cx="140" cy="362" rx="112" ry="7" opacity=".52" />
      <ellipse cx="140" cy="363" rx="141" ry="13" opacity=".24" />
    </g>
    <g transform="translate(486 190)">
      <g fill="none" stroke={rim}>
        <circle r="154" opacity=".35" /><circle r="162" strokeDasharray="1 7" strokeWidth="3" opacity=".54" />
        <circle r="119" opacity=".64" /><circle r="76" opacity=".36" />
      </g>
      <g className="fr-ice" opacity={open ? .18 : phase === '冰' ? .98 : .57}>
        {Array.from({ length: 12 }, (_, i) =>
          <use key={i} href={'#' + id + '-scale'} transform={'rotate(' + (i * 30) + ') translate(0 ' + (open ? -32 : 0) + ')'} />)}
      </g>
      <g opacity={frame.foeHp === 0 ? .38 : 1} strokeLinejoin="round">
        <path d="M-48 29 Q-121 75-150 152 L-67 123-89 161-36 124 0 161 23 137 73 163 61 128 154 150 Q126 88 48 29Z" fill={'url(#' + id + '-body)'} stroke="#94c9ca" />
        {[1, -1].map(side => <g key={side} transform={'scale(' + side + ' 1)'}>
          <path d="M18-37Q86-65 84-112L97-74 117-96Q103-39 52-15L82-11 34 28 11 8Z" fill="#649398" stroke="#b0d2d1" />
          <path d="M21-19 76-52 42-22 61-18 22 11 8-6Z" fill="#102d38" />
          <path d="M8-6 51-17 27 4 12 1Z" fill={open ? '#fff6c9' : '#efc379'} />
          <path d="M37 18Q100 21 128 60T199 62M24 24Q86 34 115 75T171 93" fill="none" stroke="#b1c9ba" />
          <path d="M38 37 113 116 61 94 50 111 30 51 12 100 0 83Z" fill="#102f39" opacity=".83" />
        </g>)}
        <path d="M0-98 16-59 50-38 18-22 27 35 0 78-27 35-18-22-50-38-16-59Z" fill={'url(#' + id + '-body)'} stroke="#bad9d2" strokeWidth="2" />
        <path d="M0-66 7-33 0-8-7-33ZM0 1 17 30 0 48-17 30Z" fill="#102c34" stroke="#f3d798" />
      </g>
    </g>
    <g fill="#0a2027" stroke="#8cae9e" strokeWidth="1.4">
      <path d="M153 276Q112 284 100 321L130 314 105 354Q136 363 169 356L164 316 196 315 171 280Z" />
      <path d="M139 280Q128 259 145 255L140 247 151 246 166 264 157 280Z" />
      <path d="M139 284Q114 290 88 280L64 282 96 288 128 305" stroke="#d9b16a" />
      <path d="M152 281 146 315 124 352M161 285 173 302 193 302" fill="none" stroke="#c7ac72" />
      <path d="M184 307 254 264 195 307Z" fill="#ffedbf" stroke="#f1ce80" />
    </g>
    <g fill="none" stroke={'url(#' + id + '-trail)'} strokeLinecap="round">
      <path d={trace} strokeWidth={last?.move === '神' ? 9 : 3} />
      <path d={trace} transform="translate(0 6)" opacity=".54" />
    </g>
    <g fill="#fff3c9">
      {Array.from({ length: 28 }, (_, i) => <circle key={i} cx={49 + i * 173 % 636} cy={30 + i * 119 % 340}
        r={i % 4 === 0 ? 1.8 : .9} opacity={.25 + (i % 7) / 12} />)}
    </g>
  </svg>
}

export function Pool({ frame }: { frame: FrostReport }) {
  return <div className="fr-scene">
    <PoolArt frame={frame} />
    <div className="fr-place">
      <span>玄冰寒潭 · 第五十层</span>
      <h2>玄冥妖尊</h2>
      {frame.outcome === '进行中' && <small>{frostSignal(frame.tick)}</small>}
    </div>
    <div className="fr-life">
      {(['沈砚', '妖尊'] as const).map((who, i) => {
        const value = i ? frame.foeHp : frame.selfHp
        return <div key={who}>
          <span>{who}<b>{value}</b></span>
          <meter aria-label={who + '余血'} min={0} max={i ? starting.foeHp : starting.selfHp} value={value} />
        </div>
      })}
    </div>
  </div>
}
