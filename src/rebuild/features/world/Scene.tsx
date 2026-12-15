import { useId } from 'react'

// Different strata share a seeded brush profile. No external assets, clock
// or random source: a reload never changes the scene behind the paper.
const ridges = [
  [225, 150, 184, 202, 162, 211, 194, 222, 167, 192, 135, 85, 167, 143, 150, 194, 143],
  [140, 187, 135, 91, 122, 185, 214, 251, 244, 226, 203, 217, 181, 193, 158, 116, 171],
  [170, 225, 207, 186, 230, 245, 271, 256, 277, 290, 264, 220, 240, 175, 129, 154, 113],
  [224, 249, 273, 300, 284, 318, 338, 359, 351, 345, 309, 334, 287, 263, 228, 265, 201],
]
function ridge(points: number[], layer: number) {
  const result: string[] = []
  for (let i = 0; i <= 320; i++) {
    const n = Math.floor(i / 20)
    const a = points[n]
    const b = points[n + 1] ?? a
    const y = a + (b - a) * ((i % 20) / 20) + Math.sin(i * 0.38 + layer) * 5
      + Math.sin(i * 1.59 + layer * 18) * 2.8 + Math.sin(i * 4.11 - layer) * 2
    result.push((i ? 'L' : 'M') + (i * 3) + ',' + Math.round(y))
  }
  return result.join('') + ' V435 H0 Z'
}
const profiles = ridges.map(ridge)
const foliage = 'M0 0Q-8 -55 6 -119M0 -15L-24 -31L-43 -33M0 -25L22 -45L33 -46M0 -53L-16 -66L-28 -67M0 -68L16 -82L27 -81M0 -89L-12 -101'
const needles = [[-45, -35], [-28, -29], [29, -46], [-25, -68], [20, -82], [-13, -103], [6, -116]]
const pines = [[46, 380, 1.45], [96, 392, 0.9], [130, 414, 1.1], [879, 362, 1.05], [916, 361, 1.5], [960, 358, 1.15]]
const cairns = [[380, 236, 0.38], [489, 242, 0.3], [548, 216, 0.35]]

export function Scene({ stele = false }: { stele?: boolean }) {
  const uid = useId()
  const ref = (name: string) => 'url(#' + uid + name + ')'
  return <svg className="wd-scene" viewBox="0 0 960 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id={uid + 'sky'} x2="0" y2="1">
        <stop stopColor="#102c31" /><stop offset=".43" stopColor="#42635b" />
        <stop offset=".7" stopColor="#244449" /><stop offset="1" stopColor="#071d24" />
      </linearGradient>
      <linearGradient id={uid + 'lake'} x2="0" y2="1">
        <stop stopColor="#456b64" /><stop offset=".45" stopColor="#16383a" /><stop offset="1" stopColor="#0c2426" />
      </linearGradient>
      <radialGradient id={uid + 'moon'}>
        <stop stopColor="#f1c98b" stopOpacity=".5" /><stop offset="1" stopColor="#d4c493" stopOpacity="0" />
      </radialGradient>
      {['#405c57', '#2a4a49', '#1a3738', '#0c282c'].map((color, i) =>
        <linearGradient id={uid + 'ridge' + i} x2="0" y2="1" key={color}>
          <stop stopColor={color}/><stop offset=".66" stopColor={color} stopOpacity=".85"/>
          <stop offset="1" stopColor="#648477" stopOpacity=".01"/>
        </linearGradient>)}
      <g id={uid + 'pine'} stroke="#071e21">
        <path d={foliage} strokeWidth="3" fill="none" />
        {needles.map(([x, y]) => <g key={x + ':' + y} transform={`translate(${x} ${y})`}>
          <path d="M-23 2l12 -9l-4 4l14 -7l-3 3l9 -5l15 11l-12 -1l9 6l-17 -3l-10 4l4 -4z" fill="#061e20"/>
          <path d="M-18 4l9 -6l-4 4l7 -6m7 -3l9 7m-5 -10l8 4" fill="none"/>
        </g>)}
      </g>
    </defs>
    <rect width="960" height="600" fill={ref('sky')} />
    <circle cx="653" cy="115" r="158" fill={ref('moon')} />
    <circle cx="653" cy="115" r="40" fill="#e2c78f" opacity=".88" />
    {profiles.map((path, i) => <path key={i} d={path} fill={ref('ridge' + i)}/>)}
    {cairns.map(([x, y, s]) => <g transform={`translate(${x} ${y}) scale(${s})`} fill="#152f31" key={x}>
      <path d="M-6 0v-30h-8q13 -7 14 -19q7 15 15 19h-8V0Z"/>
    </g>)}
    <path d="M306 115q7 -1 11 4q4 -7 13 -7m4 12q5 0 8 4q4 -5 9 -5m-8 -23q8 0 11 4q5 -7 13 -7"
      fill="none" stroke="#0c2a2b" strokeWidth="1.7" />
    <path d="M0 351Q337 366 532 342T960 345V600H0Z" fill={ref('lake')} />
    {Array.from({ length: 77 }, (_, i) =>
      <path key={i} d={`M${(i * 139) % 921} ${358 + (i * 43) % 190}h${10 + i % 60}`} stroke="#a3beb0" opacity={0.06 + (i % 3) / 30}/>)}
    <path d="M0 271Q96 316 143 313L311 380H0ZM960 230L812 290L654 342Q849 360 960 337Z" fill="#0d292c"/>
    <path d="M435 409q22 9 74 -2l-14 8q-36 4 -55 0zM467 407l2 -45l-24 36zM473 397l15 -4l-15 -22z" fill="#102b2c"/>
    <path d="M469 364v46m-24 -10l21 5" stroke="#102b2c" strokeWidth="2" />
    <path d="M440 422h56m-24 7h15m-45 5h26" stroke="#abc2a5" opacity=".3"/>
    <path d="M0 332q101 33 201 103q100 60 240 60L0 532ZM960 301Q798 386 691 463Q622 513 540 519l420 13Z" fill="#0a2326"/>
    {pines.map(([x, y, s]) => <use key={x} href={'#' + uid + 'pine'} transform={`translate(${x} ${y}) scale(${s})`}/>)}
    {stele && <g>
      <path d="M628 463L641 258L663 241L701 242L718 253L725 463Z" fill="#0c2425" stroke="#738779" strokeWidth="2"/>
      <path d="M636 455L649 267L704 264L713 450ZM608 461H741L751 475H593Z" fill="#132f30" stroke="#405047" />
      <path d="M647 264L672 287L668 308L691 321M723 427L695 440L690 457" fill="none" stroke="#647663"/>
      {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M674 ${315 + i * 17}l15 -2l-10 4l7 5l-15 -1`} stroke="#a0a283" fill="none"/>)}
    </g>}
    <path d="M0 432Q248 460 392 538Q555 586 960 422V600H0Z" fill="#071e22" opacity=".87"/>
  </svg>
}
