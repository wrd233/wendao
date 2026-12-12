import { memo, useId } from 'react';
import type { RelicConfig } from '../../types/game';

const finishes: Record<string, string> = {
  wooden_sword:'#7db790', iron_cleaver:'#ac6755', silk_sword:'#9cded9', cloud_sword:'#91c9fc',
  roaring_sword:'#eeb352', taichu_edge:'#e8cf98', jiuyou_blade:'#97d66a', zhoutian_ruler:'#84ceec',
  jiuxiao_spear:'#c995ff', mingwang_staff:'#d69d66', danhuo_fan:'#ff9369', tianji_sword:'#f5c777',
  shennian_sword:'#9ae5e7', taixu_blade:'#afa3ff',
};

export const Armament = memo(function Armament({ item }: { item: RelicConfig }) {
  const uid = useId();
  const kind = item.id.slice(6);
  const accent = finishes[kind] ?? '#d8bb89';
  const bronze = `url(#${uid}gold)`;
  const steel = `url(#${uid}steel)`;
  const gloss = `url(#${uid}gloss)`;
  const wood = kind === 'wooden_sword';
  const cleaver = kind === 'iron_cleaver';
  const fine = kind === 'silk_sword' || kind === 'jiuyou_blade';
  const grand = item.rarity === 'mythic';
  const width = fine ? 9 : grand ? 24 : 16;
  const staff = kind === 'mingwang_staff';
  const spear = kind === 'jiuxiao_spear';
  const fan = kind === 'danhuo_fan';
  const ruler = kind === 'zhoutian_ruler';
  return <svg viewBox="-180 0 360 560" className="armament" aria-hidden="true">
    <defs>
      <linearGradient id={uid+'gold'} x2=".9" y2=".24">
        {['#693920','#f0c77a','#fff4c7','#ac7132','#fbd690','#65401e'].map((c,i)=><stop key={i} offset={i/5} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={uid+'steel'}>
        {(wood?['#48311f','#d8a45d','#825432','#e8c78e','#69411f','#a87848','#452813']:
          ['#e3f7ff','#7092a0','#2b4357','#fff','#172c41','#537889','#deffff']).map((c,i)=><stop key={i} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={uid+'gloss'} x2=".7" y2="1">
        <stop stopColor="#04131f"/><stop offset=".31" stopColor={accent}/><stop offset=".43" stopColor="#fff"/>
        <stop offset=".46" stopColor={accent}/><stop offset=".76" stopColor="#112535"/><stop offset="1" stopColor="#fff"/>
      </linearGradient>
    </defs>
    {fan ? <g>
      {Array.from({length:15},(_,i)=><g key={i} transform={`rotate(${(i-7)*6} 0 370)`}>
        <path d="M0 411 -18 119 0 32 22 111Z" fill={gloss} stroke={bronze} strokeWidth="3"/>
        <path d="M0 411V86" stroke={bronze} strokeWidth="4"/>
      </g>)}
      <circle cy="370" r="15" fill={bronze}/><path d="M0 388 -14 503H13Z" fill="#a03729"/>
    </g> : staff || spear ? <g>
      <path d="M-7 120H7V500L0 533-7 500Z" fill={steel} stroke={bronze}/>
      {staff ? <>
        <path d="M-11 206Q-102 93 0 27Q102 93 11 206Z" fill="none" stroke={bronze} strokeWidth="12"/>
        {[-51,0,51].map(x=><ellipse key={x} cx={x} cy={x?128:94} rx="19" ry="38" stroke={bronze} strokeWidth="6" fill="none"/>)}
      </> : <path d="M0 13 22 126 13 161 42 109 25 185 0 226-25 185-42 109-13 161-22 126Z" fill={steel} stroke={accent} strokeWidth="3"/>}
      <path d="M-15 194H15V225H-15Z" fill={bronze}/><path d="M-6 209Q-57 219-61 327L-38 289-42 305 0 210" fill={accent}/>
    </g> : <g>
      <path d="M0 40C85 26 55 109 94 123Q63 121 59 74Q50 28 0 45" fill={accent}/>
      <path d="M92 119Q121 133 106 201L96 165 94 193 84 154Z" fill={gloss}/><circle cx="92" cy="123" r="8" fill={bronze}/>
      <path d="M-10 28H10V153H-10Z" fill="#14232c" stroke={bronze} strokeWidth="3"/>
      {Array.from({length:10},(_,i)=><path key={i} transform={`translate(0 ${43+i*9})`} d="M-10 0 10 8M10 0-10 8" stroke={accent} opacity=".8" strokeWidth="2"/>)}
      <path d="M0 10 19 27 12 44H-12L-19 27Z" fill={bronze} stroke="#633e24"/>
      <path d="M0 16 9 28 0 38-9 28Z" fill={accent} stroke="#213036"/>
      {cleaver ? <>
        <path d="M-19 157 35 143 49 185 40 186 51 220 39 222Q68 480-60 532Q-5 435-19 157Z" fill={steel} stroke="#cbe5ec" strokeWidth="3"/>
        <path d="M-12 171 25 154 35 228Q49 419-32 500Q8 408-12 171" fill={gloss}/>
        {[219,254,289].map(y=><circle key={y} cx="23" cy={y} r="6" fill="#071721" stroke={bronze}/>)}
      </> : <g transform={`scale(${width/16} 1)`}>
        <path d={ruler?'M-23 151H23V496H-23Z':'M-17 145H17L13 462 0 534-13 462Z'} fill={steel} stroke={wood?'#d3b575':'#cff3ff'} strokeWidth="1.6"/>
        <path d="M-14 153H14L10 452 0 495-10 452Z" fill={gloss} opacity={wood ? .24 : .65}/>
        <path d="M0 166V489" stroke="#fff8cc" strokeWidth="1.6"/>
        {ruler && Array.from({length:22},(_,i)=><path key={i} d={`M-22 ${190+i*13}h${i%4?6:15}`} stroke="#ffe4a5" strokeWidth="2"/>)}
        {wood ? <path d="M-5 185 7 202-3 264 4 322-7 380M7 321 3 423" stroke="#744525" fill="none"/> :
          <path d="M0 166 -10 217 0 241 10 217ZM0 255 -5 268 0 282 5 268Z" stroke={bronze} fill={accent}/>}
      </g>}
      {[-1,1].map(x=><g key={x} transform={`scale(${x} 1)`}>
        {grand && <path d="M7 158 23 98 34 134 81 77 61 144 23 176 38 226Z" fill={gloss} stroke={bronze} strokeWidth="3"/>}
        <path d={wood?'M0 136 46 142 52 156 0 153Z':'M0 132Q31 150 65 117L51 152 28 152 10 183 0 171'} fill={bronze} stroke="#563c2c" strokeWidth="1.5"/>
        <path d="M9 144 41 141 13 151" fill="#253b41"/>
      </g>)}
      <path d="M0 120 22 149 0 178-22 149Z" fill={bronze}/><path d="M0 128 14 149 0 168-14 149Z" fill={accent} stroke="#283a35" strokeWidth="3"/>
      <path d="M-9 148 0 133V152Z" fill="#fffde1"/>
    </g>}
  </svg>;
});
