import { memo, useEffect, useRef } from 'react'
import type { Beat, Relic, Spell } from '../../../engine/marketDao/pokerTypes'
import type { PowerMode } from '../../../utils/powerProfile'
import { sound } from './inkSound'
import './antique.css'

// Four transparent sheets. Cell addresses are independent of shop order,
// resale value, random draw, and the current finish after a craftsman's work.
const sheets = [
  new URL('./antiqueWares.webp', import.meta.url).href,
  new URL('./antiqueCurios.webp', import.meta.url).href,
  new URL('./antiqueTools.webp', import.meta.url).href,
  new URL('./antiqueSeals.webp', import.meta.url).href,
]
const goods = ['jade', 'bronze', 'porcelain', 'charm', 'odd']
  .flatMap(kind => Array.from({ length: 8 }, (_, i) => kind + '-' + (i + 1)))
const tools = [
  'bell', 'ink', 'dew', 'bowl', 'pure', 'glaze', 'bridge', 'mirror', 'black', 'seal',
  'crowd', 'mask', 'bank', 'abacus', 'vault', 'debt', 'cash', 'lamp', 'pearl', 'solitary',
  'stamp', 'trim', 'first', 'last', 'left', 'twin', 'ring', 'oath', 'scar', 'blade',
  'bone', 'pact', 'scroll', 'host', 'lantern', 'tide',
]

// Atlas coordinates in 800 × 640 design space. A few contours extend
// over the nominal 160-unit guides (notably the red ribbon of the open
// coffer). Cut on the transparent gutters, not the nearest grid line.
const gutters: Partial<Record<number, [number, number, number, number]>> = {
  10: [0, 320, 160, 156], 12: [320, 320, 160, 155], 15: [0, 476, 160, 164],
  17: [320, 475, 149, 165], 18: [469, 480, 171, 160],
  23: [480, 0, 154, 160], 24: [634, 0, 166, 160],
  31: [160, 320, 160, 155], 34: [640, 320, 160, 154],
  36: [160, 475, 160, 165], 39: [640, 474, 160, 166],
  51: [160, 320, 160, 156], 56: [160, 476, 160, 164],
  69: [640, 160, 160, 151], 70: [0, 320, 158, 151], 71: [158, 320, 160, 158],
  72: [318, 320, 172, 160], 73: [490, 320, 150, 160], 74: [640, 311, 160, 166],
  75: [0, 471, 153, 169], 76: [153, 478, 162, 162], 77: [315, 480, 158, 160],
  78: [473, 480, 158, 160], 79: [631, 477, 169, 163],
}

function Portrait({ cell, grade }: {
  cell: number; grade?: Relic['rarity']
}) {
  const [x, y, w, h] = gutters[cell] ?? [160 * (cell % 5), 160 * Math.floor(cell % 20 / 5), 160, 160]
  const scale = 100 / Math.max(w, h)
  return <svg viewBox="0 0 100 100" className="aq-object" aria-hidden="true">
    {grade && <g className="aq-halo" fill="none" stroke="currentColor">
      <circle cx="50" cy="50" r="47" opacity=".54" />
      <circle cx="50" cy="50" r="43" opacity=".64" strokeDasharray="1 5" />
      <circle className="aq-glint" cx="50" cy="50" r="47" strokeWidth="2" strokeLinecap="round"
        pathLength="100" strokeDasharray="18 4 1 27" strokeDashoffset="14" />
    </g>}
    <svg x={(100 - w * scale) / 2} y={(100 - h * scale) / 2} width={w * scale} height={h * scale}
      viewBox={[x, y, w, h].join(' ')} overflow="hidden">
      <image href={sheets[Math.floor(cell / 20)]} width="800" height="640" preserveAspectRatio="none" />
    </svg>
    {grade && <g className="aq-jewels" fill="currentColor" stroke="#281b0d" strokeWidth="1.4">
      {Array.from({ length: grade }, (_, i) =>
        <path key={i} transform={'rotate(' + (i - (grade - 1) / 2) * 14 + ' 50 50)'} d="M50 89l4 5-4 5-4-5Z" />)}
    </g>}
  </svg>
}

function atlasCell(art: string) {
  const i = goods.indexOf(art)
  if (i !== -1) return i
  const j = tools.indexOf(art)
  return j === -1 ? 76 : j + 40
}

export const AntiqueSpell = memo(function AntiqueSpell({ spell }: { spell: Spell }) {
  return <Portrait cell={atlasCell(spell.art)} />
})

export const AntiqueSeal = memo(function AntiqueSeal({ relic }: { relic: Relic }) {
  return <Portrait cell={atlasCell(relic.art)} grade={relic.rarity} />
})

export function AntiqueCoffer({ state }: { state: 'sealed' | 'won' | 'lost' }) {
  return <Portrait cell={{ sealed: 77, won: 78, lost: 79 }[state]} />
}

export const AntiqueScene = memo(function AntiqueScene({ power }: { power: PowerMode }) {
  return <div aria-hidden="true" className="aq-scene" data-power={power}>
    <div className="aq-river" />
    <div className="aq-board" />
  </div>
})

export function AntiqueGauge({ score, target, burst }: { score: number; target: number; burst: boolean }) {
  const pct = Math.max(0, Math.min(1, score / Math.max(1, target)))
  const fill = { transform: 'scaleX(' + pct + ')' }
  const rang = useRef(false)
  useEffect(() => {
    if (burst && !rang.current) sound('gold')
    rang.current = burst
  }, [burst])
  return <div className="aq-gauge" data-burst={burst} role="progressbar" aria-label="压舱估价"
    aria-valuenow={Math.round(pct * 100)} aria-valuetext={score + '，目标' + target}>
    <div className="aq-wake" style={fill} />
    <div className="aq-flash" style={fill} />
    <div className="aq-mark" />
    {burst && <div className="aq-burst" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ rotate: (i * 22.5 + 7) + 'deg' }} />)}
    </div>}
  </div>
}

export function AntiqueRise({ beat, power, fast }: { beat: Beat; power: PowerMode; fast: boolean }) {
  // Show only the striking number near its source. The entire receipt is
  // printed below the abacus, so long mirror and shatter labels never clip.
  const bumps = beat.label.match(/[+×][.\d]+[眼底]?/g)
  const label = bumps?.join(' · ') ?? beat.label.split(' · ').at(-1) ?? ''
  return <output className="aq-rise" data-times={beat.label.includes('×')} data-power={power} data-fast={fast}>
    {label.split(' · ').map((s, i) => <span key={i}>{s}</span>)}
  </output>
}
