import { memo } from 'react';

// A single set of inlaid minerals for the entire plate. Coordinates stay
// local to the glyph, including when a wonder occupies multiple plots.
const jade = 'url(#vein-jade)';
const brass = 'url(#vein-brass)';
const stone = 'url(#vein-stone)';

function Carving({id, stage}: {id:string; stage:number}) {
  switch(id) {
    case 'spirit_spring': case 'jade_temper_pool': case 'taiyin_pool':
      return <>
        <path fill={stone} d="M5 78 19 55 24 31 31 39 43 11 49 6 57 27 64 21 78 58 91 74 57 69Z"/>
        <path fill={jade} d="M9 74 26 35 22 63 49 6 35 46 46 40 24 72ZM64 21 71 58 63 42 59 49Z"/>
        <path fill={jade} d="M33 34Q48 40 63 34Q54 47 58 61L74 77H33Q51 57 45 39Z"/>
        <path d="M48 39Q55 66 38 76M56 41Q51 70 66 76M17 76Q33 68 52 83T89 74M9 81Q37 94 78 84" stroke="#defdf2" strokeWidth="2"/>
        {id!=='spirit_spring' && <circle cx="72" cy="23" r="14" fill={id==='taiyin_pool'?brass:jade}/>}
      </>;
    case 'herb_plot':
      return <>
        <path d="M14 77Q43 91 85 76M24 84Q54 92 72 84" stroke={brass} strokeWidth="2"/>
        {stage>=0 && <g transform={`translate(50 80) scale(${.4+stage*.17})`}>
          {[-1,1].map(k=><g key={k} transform={`scale(${k} 1)`}>
            <path fill={jade} d="M0 0Q4-38 35-51Q17-41 14-21L32-37 21-17Q32-26 44-25Q10-1 0 0"/>
            <path d="M0 0Q17-11 28-33" stroke="#e3e9c8"/>
          </g>)}
          <path d="M0 0 Q-14-35 3-62" stroke={brass} strokeWidth="3"/>
          {stage>=2 && <path fill={stage===4?'#fff9d0':brass} d="M0-43Q-20-45-24-70L-7-59 2-86 10-61 25-72Q21-47 0-43"/>}
        </g>}
      </>;
    case 'sword_pool': case 'sword_tomb': case 'sword_corridor':
      return <>
        <path d="M6 79Q37 68 88 77L63 80 90 82 31 89 14 85 51 82Z" fill={jade}/>
        {(id==='sword_pool'?[0]:[-28,28,0]).map(a=><g key={a} transform={`rotate(${a} 50 80) translate(0 ${a?17:0})`}>
          <path fill={brass} d="M45 6 50 1 55 6 52 22 74 15 62 27H38L26 15 48 22Z"/>
          <path fill={jade} stroke="#e1eee1" d="M43 28H57L54 69 50 81 45 69Z"/>
          <path fill="#183a42" d="M50 29 55 30 50 72Z"/>
        </g>)}
      </>;
    case 'meditation_mat':
      return <>
        {[-66,66,-36,36,0].map(a=><path key={a} transform={`rotate(${a} 50 75)`} fill={a?stone:jade} stroke={brass} strokeWidth="2" d="M50 77Q25 56 50 26Q75 56 50 77Z"/>)}
        <path d="M14 81H86M28 87H72" stroke={brass} strokeWidth="3"/>
      </>;
    case 'bagua_furnace': case 'pill_furnace_node': case 'treasure_basin':
      return <>
        <path d="M27 44Q1 24 14 56L32 61M73 44Q99 24 86 56L68 61M36 69 27 87M64 69 73 87" stroke={brass} strokeWidth="5"/>
        <path fill={stone} stroke={brass} strokeWidth="3" d="M18 36H82L76 60Q50 96 24 60Z"/>
        <path fill={brass} d="M18 40H82L74 50H26ZM31 59Q50 72 69 59Q49 82 31 59"/>
        {id==='treasure_basin' ? <path d="M22 32 34 18 45 23 57 12 77 32Z" fill={brass}/> :
          <path fill="#edbc83" d="M47 34Q30 29 51 3Q44 23 62 15Q67 28 54 34L53 23ZM42 57 50 40 58 57 50 65Z"/>}
        {id==='bagua_furnace' && <circle cx="50" cy="50" r="44" stroke={brass} strokeDasharray="9 4" strokeWidth="3"/>}
      </>;
    case 'thunder_hall': case 'wind_bell_pavilion': case 'thunder_pavilion':
      return <>
        {[57,37,17].slice(0,id==='thunder_hall'?3:2).map(y=><g key={y} transform={`translate(50 ${y}) scale(${.65+y/160} 1)`}>
          <path fill={stone} stroke={brass} strokeWidth="2" d="M-23 0H23V25H-23Z"/>
          <path fill={id==='wind_bell_pavilion'?jade:brass} d="M-17 6H17V22H-17Z"/>
          <path stroke="#1c3034" strokeWidth="4" d="M-10 5V22M0 5V22M10 5V22"/>
          <path fill={stone} stroke={brass} strokeWidth="2" d="M-39-5Q-16 1 0-19Q16 1 39-5L28 4H-28Z"/>
        </g>)}
      </>;
    case 'taiji_pool':
      return <g transform="translate(50 50)"><circle r="42" stroke={brass} strokeWidth="3" strokeDasharray="26 6"/>
        <circle r="34" fill={stone}/><path d="M0-34a34 34 0 0 0 0 68A17 17 0 0 0 0 0A17 17 0 0 1 0-34" fill={jade}/>
        <circle cy="-17" r="5" fill={jade}/><circle cy="17" r="5" fill={stone}/></g>;
    case 'celestial_observatory': case 'pocket_core':
      return <g transform="translate(50 50)" stroke={brass} strokeWidth="2">
        <circle r="33" fill={stone}/>{[-28,48].map(a=><ellipse key={a} transform={`rotate(${a})`} rx="46" ry="16"/>)}
        {id==='pocket_core'?<path fill={jade} d="M0-25 17 0 0 25-17 0Z"/>:<path d="M-20-10 21 12 0-21-20 15 22-7" stroke="#e7efe1"/>}
      </g>;
    case 'bane_banner':
      return <path d="M24 90V9H29V15L80 25 62 39 78 62 29 50V90Z" fill="#773d32" stroke={brass} strokeWidth="3"/>;
    case 'aura_monolith': case 'soul_stele':
      return <>
        <path fill={stone} stroke={brass} strokeWidth="2" d="M20 83 32 21 51 6 70 23 79 83Z"/>
        <path stroke={id==='soul_stele'?brass:jade} strokeWidth="4" d="M50 17V72M36 30H65L43 50H63L35 69M13 86H87"/>
      </>;
    default: return <path d="M50 39 61 50 50 61 39 50Z" stroke={brass} strokeWidth="2"/>;
  }
}

export const Garden = memo(function Garden({id,stage,level=1}: {id:string;stage:number;level?:number}) {
  return <svg className="garden-plot" viewBox="0 0 100 100" fill="none" aria-hidden="true">
    <Carving id={id} stage={stage}/>
    {Array.from({length:Math.floor((level-1)/3)},(_,i)=>
      <path key={i} d={`M${36+i*10} 94l4-4 4 4-4 4Z`} fill={brass}/>)}
  </svg>;
});

export const Courtyard = memo(function Courtyard() {
  return <svg className="garden-edge" aria-hidden="true" viewBox="0 0 500 500" fill="none">
    <defs>
      {Object.entries({jade:['#527f81','#e4fff1','#75b6b3','#c7f3dd','#397178'],brass:['#855b3c','#fbeac3','#a87740','#ffe2a6','#936038'],stone:['#15252d','#476065','#172a32','#324849','#0a1720']}).map(([id,colors])=>
        <linearGradient key={id} id={'vein-'+id} x2=".82" y2=".36">{colors.map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}</linearGradient>)}
    </defs>
    <g stroke={brass} opacity=".55">
      {[110,167,225,230,245].map(r=><circle key={r} cx="250" cy="250" r={r} opacity={r<220?.26:.65}/>)}
      <circle cx="250" cy="250" r="238" strokeDasharray="1 5.23" strokeWidth="6"/>
      {[0,90,180,270].map(a=><path key={a} transform={`rotate(${a} 250 250)`} d="M-6 65V-6H65M0 44V0H44M-9 17H17V-9M-4 7H7V-4M225 0 250-9 275 0 250 9Z"/>)}
    </g>
  </svg>;
});
