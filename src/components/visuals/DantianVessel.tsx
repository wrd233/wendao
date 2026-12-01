import { useId, useState, type CSSProperties, type Ref } from 'react';
import { CornerDownLeft } from 'lucide-react';
import { formatNumber } from '../../utils/format';

const MOTES = [[-85, -22], [83, -24], [-61, 61], [71, 48], [-24, -87], [19, 86]];

export function DantianVessel({ fill, gain, ready, buttonRef, onMeditate }: {
  fill: number;
  gain: number;
  ready: boolean;
  buttonRef: Ref<HTMLButtonElement>;
  onMeditate: () => void;
}) {
  const id = useId();
  const [ripple, setRipple] = useState(0);
  const overflow = fill > 1;
  const waterline = 65 - Math.min(1, fill) * 130;
  return (
    <button type="button" ref={buttonRef} data-guide="dantian" className="dantian-vessel" data-ready={ready} data-overflow={overflow}
      aria-label={`吐纳引气，增加 ${formatNumber(gain)} 灵气${overflow ? '，当前灵气溢辉，可前往灵力淬体' : ''}`}
      onClick={() => { onMeditate(); setRipple((value) => value + 1); }}>
      <svg viewBox="0 0 216 216" className="dantian-ink" aria-hidden="true">
        <defs>
          <clipPath id={`${id}-bowl`}><circle cx="108" cy="108" r="65" /></clipPath>
          <radialGradient id={`${id}-ink`}>
            <stop stopColor={overflow ? '#3b331d' : '#1d3c3b'} />
            <stop offset="1" stopColor="#0a151d" />
          </radialGradient>
          <linearGradient id={`${id}-jade`} x2="0" y2="1">
            <stop stopColor={overflow ? '#fae09b' : '#77c6b1'} />
            <stop offset=".27" stopColor={overflow ? '#c49844' : '#387a73'} />
            <stop offset="1" stopColor={overflow ? '#4d3a1c' : '#153e44'} />
          </linearGradient>
        </defs>
        <circle cx="108" cy="108" r="96" fill="none" stroke={overflow ? '#f1ca74' : '#a78e5c'} strokeOpacity={overflow ? '.42' : '.22'} strokeDasharray="1 5" />
        <circle cx="108" cy="108" r="84" fill="none" stroke={overflow ? '#f5d68c' : '#b0d4ba'} strokeOpacity={overflow ? '.34' : '.18'} />
        <g className="dantian-orbit">
          <path d="M108 21a87 87 0 0 1 80 53M108 195a87 87 0 0 1-79-51" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M108 16l3 5-3 5-3-5zm0 174 3 5-3 5-3-5z" fill="currentColor" />
        </g>
        <circle cx="108" cy="108" r="72" fill={overflow ? '#2a2618' : '#132b30'} stroke={overflow ? '#e9c474' : '#94b5a1'} strokeOpacity={overflow ? '.7' : '.5'} />
        <circle cx="108" cy="108" r="65" fill={`url(#${id}-ink)`} stroke="#111d25" strokeWidth="2" />
        <g clipPath={`url(#${id}-bowl)`}>
          <path d="M34 129c17-5 20-22 36-27l12 7 23-19 18 17 13-3 26 18 18 3v51H34z" fill={overflow ? '#f0c770' : '#7bc0af'} fillOpacity=".15" />
          <path d="M36 116l27 14 17-4 20 8 13-9 18 3 23-14 26 7v56H36z" fill={overflow ? '#e5bd6c' : '#8cbeae'} fillOpacity=".13" />
          <g className="dantian-level" style={{ transform: `translateY(${waterline}px)` }}>
            <path className="dantian-wave-back" d="M0 109q18-7 36 0t36 0t36 0t36 0t36 0t36 0t36 0v133H0z" fill={overflow ? '#d9ab50' : '#62af9b'} opacity=".48" />
            <path className="dantian-wave" d="M-40 109q19 8 38 0t38 0t38 0t38 0t38 0t38 0t38 0t38 0v133H-40z" fill={`url(#${id}-jade)`} opacity=".86" stroke={overflow ? '#fce19e' : '#8bd6bc'} strokeWidth="1" />
          </g>
        </g>
        <path d="M53 78a64 64 0 0 1 49-33m60 94a64 64 0 0 1-43 30" fill="none" stroke={overflow ? '#ffe7ad' : '#b5e4ce'} strokeOpacity=".6" strokeLinecap="round" />
        {MOTES.map(([x, y], index) => (
          <circle key={x} className="dantian-mote" cx="108" cy="108" r={index % 2 ? 1.8 : 1.25}
            style={{ '--mote-x': `${x}px`, '--mote-y': `${y}px`, animationDelay: `${index * -.6}s` } as CSSProperties} />
        ))}
        {ripple > 0 && <circle key={ripple} className="dantian-ripple" cx="108" cy="108" r="48" fill="none" />}
      </svg>
      <span className="dantian-percent num-tabular">
        {overflow
          ? (fill >= 10 ? <><b>溢</b>{formatNumber(fill)}<small>×</small></> : <><b>溢</b>{Math.floor(fill * 100)}<small>%</small></>)
          : <>{Math.floor(Math.min(1, fill) * 100)}<small>%</small></>}
      </span>
      <span className="dantian-label"><CornerDownLeft size={15} aria-hidden="true" /> 吐纳引气</span>
    </button>
  );
}
