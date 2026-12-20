import { useId } from 'react';
import type { Piece } from './reading';

// A pair of engraved halves share a vertical seam. The central gem and the cord
// record the actual object. Off-hand pieces never inherit a weapon silhouette.
export function Regalia({o,bound}:{o:Piece;bound:boolean}) {
  const id=useId();
  const mask=o.species==='relic_shennian_mask', vessel=o.species==='relic_venom_gourd';
  const coat=o.species==='relic_jiuxiao_armor';
  const cold=mask?'#9883bc':vessel?'#80b952':coat?'#668fc6':'#e39d56';
  const metal='url(#'+id+'m)', enamel='url(#'+id+'e)';
  const gemY=coat?222:mask?195:vessel?252:285;
  const cord=bound?'#d14a32':'#8ca791';
  return <svg viewBox="-180 0 360 500" className="heirloom regalia" aria-hidden="true">
    <defs>
      <linearGradient id={id+'m'} x2=".72" y2=".85">
        {['#824828','#ffe3a6','#af753a','#ffebae','#49281b'].map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}
      </linearGradient>
      <radialGradient id={id+'e'} cx=".28" cy=".25" r=".86">
        {['#f8edd5',cold,'#17343c','#0b1622',cold].map((c,i)=><stop key={i} offset={[0,.25,.68,.89,1][i]} stopColor={c}/>)}
      </radialGradient>
    </defs>
    {vessel&&<g fill={enamel} stroke={metal} strokeWidth="5">
      <path d="M-22 71H22L18 119Q120 181 47 235C28 260 126 280 105 365Q89 426 0 418Q-89 426-105 365C-126 280-28 260-47 235Q-120 181-18 119Z"/>
      <path d="M-27 68H27V90H-27Z M-42 236H42L53 258H-53Z" fill={metal}/>
      <path d="M-31 172Q-12 138 29 153Q-16 153-9 206Z" fill="#ffecc5" stroke="none" opacity=".54"/>
    </g>}
    {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'} stroke={metal} strokeWidth="3" strokeLinejoin="round" fill={enamel}>
      {coat?<><path d="M0 131L56 65L71 115L142 136L153 228L87 208L65 277L136 390L22 432L0 387"/>
        {[0,1,2,3].map(i=><path key={i} transform={'translate(0 '+(i*32)+')'} d="M0 280L71 249L94 290L0 328Z"/>)}
        <path d="M0 154L66 97L89 189L58 254L0 284M0 195L78 141L57 224L0 260Z"/>
        {[32,16,0].map(i=><path key={i} transform={'translate(0 '+i+')'} d="M60 134Q112 166 163 95L138 164L77 178Z"/>)}
        <path d="M25 202L51 182L37 210L63 197L21 246L35 216Z" fill={metal}/>
      </>:mask?<><path d="M0 132L52 150Q99 137 140 65L125 195L104 270L75 295L26 370L0 387"/>
        <path d="M8 215Q38 180 139 156Q118 230 12 244Z"/>
        <path d="M19 232Q97 173 111 205Q64 253 19 232Z" fill="#050e19"/>
        <path d="M61 216L69 204L65 226Z" fill="#ffd890"/>
        <path d="M18 342Q111 270 78 258Q47 247 39 273Q39 285 59 272M8 166L45 184L90 142" fill="none"/>
      </>:vessel?<path d="M0 398Q72 362 71 319Q65 277 31 304Q22 332 44 326Q62 324 49 311M9 392Q74 388 86 343Q37 356 9 392" fill="none"/>:
        <><path d="M0 98L38 145L90 125Q110 183 54 199L116 224L139 345L0 380"/>
          <path d="M0 162L62 145Q64 174 0 194M0 234L115 210L133 322L0 347Z"/>
          <path d="M19 254L92 241L100 301L67 307L60 273L77 269M23 265V316L45 311L43 289" fill="none" strokeWidth="8"/></>}
    </g>)}
    <g transform={'translate(0 '+gemY+')'}>
      <path d="M0-29L24 0L0 35L-24 0Z" fill={metal}/>
      <path d="M0-18L13 0L0 21L-13 0Z" fill={cord}/>
      {o.scars.map((s,i)=><circle key={s.id} cx={12*i-48} cy="45" r="4" stroke={metal} fill={s.choice==='taken'?'#ffce72':'#162537'}/>)}
    </g>
  </svg>;
}
