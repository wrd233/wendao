import { useId } from 'react'

type Setting = 'dao' | 'people' | 'council'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const noise = (n: number) => .5 + .5 * Math.sin(n * 37.915 + Math.cos(n * .57) * 13)

function Hills({ depth, fill }: { depth: number; fill: string }) {
  const steps = range(149).map(i => {
    const x = i * 5, t = i + depth * 37
    const edge = Math.pow(Math.abs((x - 360) / 380), .68)
    const fold = Math.sin(t * .16) * 37 + Math.sin(t * .37) * 10 + Math.sin(t * .7) * 8 + noise(t) * 12
    return [x, 269 + depth * 34 - edge * (150 - depth * 19 + fold) - fold * .28]
  })
  return <g>
    <path fill={fill} d={'M0 389L' + steps.map(p => p.join(' ')).join('L') + 'L740 389Z'} />
    {steps.map(([x, y], i) => (
      <path key={i} d={'M' + x + ' ' + y + ' q-3 18 ' + (-6 + 10 * noise(i)) + ' ' + (18 + 60 * noise(i + 3)) +
        ' l-12 17'} opacity={.026 + noise(i + 1) * .04} fill="none" stroke="#a9d1bb" strokeWidth={noise(i) * 6} />
    ))}
  </g>
}

function Hall({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} fill="#081a19">
    <path d="M-43 1H43L40 -6H30V-30H-30V-6H-39Z" />
    <path d="M-50 -37 Q-27 -27 0 -65 Q24 -28 51 -37 Q46 -25 25 -24 H-25 Q-45 -25 -50 -37"
      stroke="#a99a6a" strokeWidth="1.2" />
    <path d="M-31 -28V0M-21 -27V0M21 -27V0M31 -28V0M0 -60V-74" stroke="#061514" strokeWidth="4" />
    <path d="M-17 -21H16V-7H-17Z" fill="#b8874a" />
    <path d="M-12 -21V-7M-6 -21V-7M0 -21V-7M6 -21V-7M12 -21V-7M-17 -16H16" stroke="#33281b" strokeWidth="2" />
    <path d="M-49 -1H49M-45 3H45" stroke="#465146" strokeWidth="2" />
  </g>
}

function Skiff({ rescue }: { rescue: boolean }) {
  return <g fill="#041916" stroke="#071b18" transform="translate(357 346)">
    <path d="M-118 -6 Q0 9 103 -13 L85 4 Q0 15 -99 5Z"/>
    <path d="M-109 -5 Q-5 7 100 -11" stroke="#bb9a5f" strokeWidth="2" fill="none" />
    <path d="M-48 -3 Q-44 -62 13 -20 L24 -4" />
    <path d="M-47 -4 Q-42 -47 -21 -37 Q-4 -35 -1 -4" fill="#6f6741" strokeWidth="3" />
    <path d="M-38 -5Q-35 -43 -17 -31L-8 -4Z" />
    <path d="M37 -6L36 -33L44 -52L49 -37L59 -11L61 -7Z" />
    <circle cx="44" cy="-55" r="6"/>
    <path d="M34 -55L44 -62L54 -55Z" fill="#a88552" />
    <path d={rescue ? 'M36 -40L61 -27L85 -28' : 'M39 -42L54 -32L66 -44'} fill="none" strokeWidth="6" />
    <path d={rescue ? 'M58 -35L120 -7' : 'M49 -64L95 15'} stroke="#90754c" strokeWidth="2.5"/>
    <path d="M-76 -32 V-4M-83 -32H-68" strokeWidth="2.5"/>
    <rect x="-80" y="-29" width="9" height="13" rx="3" fill="#f4c679" strokeWidth="1.5" />
    <path d="M-73 12L-82 19L-67 22L-77 30" fill="none" stroke="#c4995b" strokeWidth="2" />
  </g>
}

/** An original, self-contained ink landscape. It carries no scene hitboxes. */
export function Ink({ setting, rescue }: { setting: Setting; rescue: boolean }) {
  const id = useId().replace(/:/g, '')
  const url = (s: string) => 'url(#' + id + s + ')'
  return <svg aria-hidden="true" viewBox="0 0 740 480" className="g14-scene" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id={id + 'sky'} cx="57%" cy="47%" r="73%">
        <stop stopColor="#80a497" /><stop offset=".47" stopColor="#35605c" /><stop offset="1" stopColor="#0b2524" />
      </radialGradient>
      <linearGradient id={id + 'water'} x2="0" y2="1">
        <stop stopColor="#769386"/><stop offset=".16" stopColor="#43756a"/><stop offset="1" stopColor="#0a2423"/>
      </linearGradient>
      <linearGradient id={id + 'mist'} x2="0" y2="1">
        <stop stopColor="#b3cabb" stopOpacity="0"/><stop offset="1" stopColor="#99beae" stopOpacity=".6"/>
      </linearGradient>
      <radialGradient id={id + 'veil'} r=".68">
        <stop stopColor="#071d1d" stopOpacity=".01"/><stop offset="1" stopColor="#031514" stopOpacity=".72"/>
      </radialGradient>
      <radialGradient id={id + 'halo'}>
        <stop stopColor="#ffdfa0" stopOpacity=".42"/><stop offset="1" stopColor="#ffdfa0" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <rect width="740" height="480" fill={url('sky')} />
    <circle cx="464" cy="135" r="146" fill={url('halo')} />
    <circle cx="464" cy="135" r="43" fill="#f9e6b1" opacity=".95" />
    {range(17).map(i => <path key={i} d={`M${noise(i) * 740} ${80 + noise(i + 2) * 220} q60 -7 135 -1`}
      stroke="#bed4bd" opacity=".11" strokeWidth={noise(i + 1) * 6} fill="none" />)}
    <Hills depth={0} fill="#41685e" /><rect y="183" width="740" height="130" fill={url('mist')} />
    <Hills depth={1} fill="#2c534d" /><rect y="203" width="740" height="142" fill={url('mist')} />
    <Hills depth={2} fill="#112f2d" />
    <rect y="316" width="740" height="164" fill={url('water')} />
    <path d="M0 251Q104 217 169 294L287 317H0ZM740 246Q619 234 545 293L464 317H740Z" fill="#102b28" />
    {range(104).map(i => <path key={i} d={`M${noise(i + 1) * 740} ${317 + noise(i + 4) * 163} l${noise(i) * 56 + 5} 0`}
      stroke="#9ec7ac" opacity={.03 + noise(i + 9) * .3} strokeWidth={.3 + noise(i) * 1.3} />)}
    {range(16).map(i => <path key={i} d={`M${458 - noise(i) * 33} ${319 + 5.5 * i} h${noise(i + 2) * 55}`}
      stroke="#efd396" opacity={.79 - i * .04} strokeWidth={1 + noise(i)} />)}
    {range(5).map(i => <path key={i} transform={`translate(${276 + 20 * i} ${114 + i * 6 + noise(i) * 12}) scale(${.5 + noise(i) * .5})`}
      d="M-10 0Q-4 -1 0 5Q6 -1 13 -3" stroke="#142d27" fill="none" strokeWidth="1.5" />)}
    <Hall x={195} y={287} size={.66} /><Hall x={560} y={292} size={.4} />
    {setting === 'council' ? <g transform="translate(365 305)">
      <path d="M-202 23Q-100 -7 8 -9Q128 3 201 22Z" fill="#0c2523"/>
      <Hall x={-120} y={5} size={.82}/><Hall x={122} y={4} size={.85}/>
      <Hall x={0} y={5} size={1.7}/><Hall x={0} y={-63} size={1}/>
      <path d="M-32 7H32L44 19H-46Z" fill="#7d8069" />
      <path d="M-37 10H35M-40 14H39M-45 18H43" stroke="#1d322b" strokeWidth="2"/>
    </g> : <Skiff rescue={rescue} />}
    {range(23).map(i => <path key={i} d={`M${20 + i * 6} 446 q-3 -36 ${-14 + 24 * noise(i)} ${-36 - 80 * noise(i + 4)}`}
      fill="none" stroke="#061a18" strokeWidth={2 + noise(i)} />)}
    <path d="M0 398Q85 405 165 430L376 474L740 422V480H0Z" fill="#071b19"/>
    <rect width="740" height="480" fill={url('veil')} />
  </svg>
}
