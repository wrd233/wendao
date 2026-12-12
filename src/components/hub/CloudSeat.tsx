import { useState, type Ref } from 'react';
import { formatNumber } from '../../utils/format';

export function CloudSeat({ rank, fill, gain, onMeditate, buttonRef }: {
  rank: number; fill: number; gain: number; onMeditate: () => void; buttonRef: Ref<HTMLButtonElement>;
}) {
  const [breath, setBreath] = useState(0);
  const gold = rank >= 4;
  const percent = fill > 0 && fill < .01 ? '<1' : formatNumber(Math.floor(fill*100));
  return <button className="cloud-seat" ref={buttonRef} data-guide="dantian"
    aria-label={`吐纳引气，增加 ${formatNumber(gain)} 灵气，气海 ${percent}%`}
    onClick={() => { setBreath(breath + 1); onMeditate(); }}>
    <svg viewBox="0 0 320 280" aria-hidden="true">
      <defs>
        <radialGradient id="mistSun"><stop stopColor="#ffffd9"/><stop offset=".5" stopColor={gold ? '#ffd78b' : '#c2fdec'} stopOpacity=".56"/><stop offset="1" stopColor="#bceaea" stopOpacity="0"/></radialGradient>
        <linearGradient id="silk" x2=".8" y2=".55"><stop stopColor="#fff2ce"/><stop offset=".24" stopColor="#a6c4c2"/><stop offset=".74" stopColor="#36505c"/><stop offset="1" stopColor="#122132"/></linearGradient>
        <linearGradient id="slate" x2="0" y2="1"><stop stopColor="#34454b"/><stop offset=".4" stopColor="#101f28"/><stop offset="1" stopColor="#0e1725" stopOpacity="0"/></linearGradient>
      </defs>
      <circle className="seat-light" cx="160" cy="123" r="153" fill="url(#mistSun)"/>
      <g fill="none" stroke={gold ? '#ffda86' : '#eaffea'}>
        {rank >= 2 && <g className="seat-sky">
          <circle cx="160" cy="120" r="94" strokeDasharray="1 7"/>
          {Array.from({length:rank >= 6 ? 12 : 4},(_,i)=><path key={i} transform={`rotate(${360*i/(rank >=6?12:4)} 160 120)`} d="M160 17l3 9-3 11-3-11z" fill="#fff1bf"/>)}
          {rank >= 8 && <path d="M160 29 239 165H81ZM160 211 239 75H81Z" opacity=".55"/>}
        </g>}
        <circle cx="160" cy="120" r="78" opacity=".47"/>
        <circle cx="160" cy="120" r="78" strokeWidth="3" transform="rotate(90 160 120)" pathLength="100" strokeDasharray={`${Math.min(fill,1)*100} 100`}/>
        {gold && <circle cx="160" cy="111" r="39" strokeWidth="2" fill="#ffd58255"/>}
      </g>
      {rank>=6 && <g fill="none" stroke="#fff2ca">
        {[-1,1].map(k=><g key={k} transform={`translate(160 0) scale(${k} 1)`}>
          <path d="M17 160Q74 189 126 126T195 99Q151 94 138 121Q118 169 64 172" opacity=".7"/>
          <path d="M10 174Q100 208 151 130T226 96" strokeDasharray="2 6"/>
        </g>)}
      </g>}
      <path d="M-36 244 49 218 43 209 90 197 145 190 216 195 252 204 249 213 226 218 222 236 209 243 215 253 197 302H-80Z" fill="url(#slate)"/>
      <path d="M3 233 65 213 44 209 100 196 173 191 222 198 251 205 197 217 173 213 86 218Z" fill="#617677"/>
      <path d="M59 208 111 197 211 197 245 204 190 210 145 205 76 214 122 204Z" fill="#b6b798"/>
      <path d="M225 219l-33 5-12 32 4-36-42 3 37-8 23 3 43-10M56 215l17 7-47 5" fill="#0b1721"/>
      <ellipse cx="156" cy="200" rx="67" ry="8" fill="#14242b"/>
      <g stroke="#152336" strokeLinejoin="round">
        <path d="M146 118Q117 122 118 149L107 177 82 194Q132 212 157 198Q214 207 231 193L208 177 196 137Q193 121 172 119Z" fill="url(#silk)"/>
        <path d="M137 140 111 185 92 194 142 184 128 196 167 189 201 199 221 194 193 180 182 146 179 173 145 175Z" fill="#1d3545"/>
        <path d="M140 114 151 108 171 110 181 119 176 166 194 188 124 192 145 166Z" fill="url(#silk)"/>
        <path d="M139 162 180 161 179 168 140 169Z" fill="#b9844d"/>
        <path d="M122 149 113 179 95 190M127 155 121 177 135 172M189 138 199 180 219 191M150 175 137 187 160 181" fill="none" stroke="#ece3c5" opacity=".8"/>
        {gold && <path d="M136 124Q118 152 116 176L93 192 133 182M187 124Q199 175 212 186L190 180M151 170 160 179 169 170M160 174V187" stroke="#fbd991" fill="none" strokeWidth="1.6"/>}
        <path d="M160 84c-21 0-15 22-12 28 7 18-14 38-28 41 19 0 31-8 36-18 0 18-11 24-22 27 27-1 31-18 32-36l9 20-4-34c8-20 1-28-11-28" fill="#101c29"/>
        <path d="M154 87q-7-16 5-15t6 15" fill="#17202d"/>
        <path d="M142 89l34-7m-23 4 13-1" stroke="#f4d496" strokeWidth="2"/>
        <path className="seat-ribbon" d="M155 89C131 75 127 109 77 93 115 112 133 87 155 93" fill="#9c4036" stroke="none"/>
        <path d="M155 92Q142 104 157 119T149 146" fill="none" stroke="#627885"/>
      </g>
      {breath > 0 && <g key={breath} className="seat-inhale" stroke="#fffbd3" fill="none">
        <ellipse cx="160" cy="152" rx="124" ry="35" strokeWidth="2"/>
        <ellipse cx="160" cy="135" rx="135" ry="50" strokeDasharray="37 12 2 8"/>
      </g>}
    </svg>
    <span>吐纳引气 <b>{percent}%</b></span>
  </button>;
}

export function Peak({ kind }: { kind: string }) {
  const tower = kind === 'combat';
  return <svg aria-hidden="true" viewBox="0 0 100 110" className="peak">
    <path d="M0 101 19 83 53 78 85 86 99 102 76 98 63 110 23 102" fill="#10202a"/>
    {kind === 'meridian' ? <g stroke="#ffecb1" fill="#ffda86">
      <path d="M20 83 36 50 46 58 73 23 80 64 46 58" fill="none"/>
      {[[20,83],[36,50],[46,58],[73,23],[80,64]].map(([x,y])=><circle key={x} cx={x} cy={y} r="3"/>)}
    </g> : <g stroke="#17212a" fill="#17212a">
      <path d={tower?'M50 10V86':'M50 38V88'} strokeWidth="2"/>
      {Array.from({length:tower?5:kind==='gear'?2:1},(_,i)=>
        <g key={i} transform={`translate(50 ${88-13*i}) scale(${(tower ? .78 : 1)-i*.09} 1)`}>
          <path d="M-25 0V-15H25V0Z" fill="#574234"/>
          <path d="M-21 0v-10h5V0m5 0v-11h5V0M5 0v-11h5V0m5 0v-10h5V0" fill="#ffce78"/>
          <path d="M-40-19Q-25-8 0-34Q26-8 40-19L30-12H-30Z" stroke="#859b9c"/>
        </g>)}
      {kind==='gear' && <path d="M14 74 48 14 19 77M79 77 69 32 84 76" fill="#c1f3ff"/>}
    </g>}
  </svg>;
}
