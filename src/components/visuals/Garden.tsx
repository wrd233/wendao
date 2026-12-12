import { memo } from 'react';

function Eaves({ y }: { y: number }) {
  return <g transform={`translate(50 ${y})`}>
    <path d="M-28 2h56v25h-56" fill="#543528" stroke="#211d18"/>
    {[-22,-12,5,15].map(x=><path key={x} d={`M${x} 7h6v14h-6z`} fill="#ffcf78"/>)}
    <path d="M-41-5Q-20 3 0-22Q23 3 41-5L32 5H-32Z" fill="#113135" stroke="#c8ae7a" strokeWidth="2"/>
    <path d="M-24 0Q-8-4 0-18L19-1M-10 2 0-17 8 2" fill="none" stroke="#758a80"/>
  </g>;
}

// Each plot keeps the same ground plane so adjacent buildings share a horizon.
export const Garden = memo(function Garden({ id, stage, variant }: { id:string; stage:number; variant:number }) {
  const water = id.includes('pool') || id === 'spirit_spring';
  const blade = id.startsWith('sword');
  const furnace = id.includes('furnace');
  return <svg className="garden-plot" viewBox="0 0 100 100" aria-hidden="true">
    {id && <><ellipse cx="49" cy="78" rx="46" ry="16" fill="#0f231fac"/>
    <path d="M7 69 16 53 43 47 77 49 95 64 84 80 60 87 21 83Z" fill="#576546" stroke="#273a29" strokeWidth="4"/>
    <path d="M9 65 30 50 68 49 89 65 70 78 42 81 17 75" fill={water?'#397d7b':'#758456'} stroke="#b5b78c" strokeWidth="2"/></>}
    {!id && <g transform={variant%2?'translate(100) scale(-1 1)':''}>
      <path d="M16 67 8 48 21 63 25 43 27 62 41 55 29 70M61 73 53 61 66 69 78 55 71 70" fill="#adbf7a"/>
      {variant!==2 && <path d="M38 69 39 63 53 59 60 67 51 71" fill="#bcba95"/>}
      {variant===1 && <path d="M60 51l9-12 9 3 8 15-19 2Z" fill="#798877"/>}
    </g>}
    {water && <g>
      <ellipse cx="50" cy="65" rx="24" ry="7" fill="none" stroke="#cff6dd" strokeWidth="2"/>
      {!blade && id!=='taiji_pool' && <>
        <path d="M14 59 21 33 32 29 37 12 53 6 67 23 74 21 87 57 61 57Z" fill="#344542" stroke="#9caa90" strokeWidth="2"/>
        <path d="M23 46 38 30 33 53M43 16 54 11 63 28M70 34 76 41 75 52" fill="#788779"/>
        <path d="M30 33Q51 36 64 30L59 64Q50 70 35 63Q45 53 41 39Z" fill="#9cdbd6"/>
        <path className="garden-fall" d="M44 37 45 60M53 36 51 63M58 38 55 61" stroke="white" strokeWidth="2" strokeDasharray="8 6"/>
      </>}
      {id==='taiji_pool' && <g transform="translate(50 47) scale(1 .78)">
        <circle r="31" fill="#f7e8ba"/><path d="M0-31a31 31 0 0 0 0 62A15.5 15.5 0 0 0 0 0A15.5 15.5 0 0 1 0-31" fill="#182d32"/>
        <circle cy="-16" r="4" fill="#132434"/><circle cy="16" r="4" fill="white"/>
      </g>}
    </g>}
    {blade && [-23,23,0].map(a=><g key={a} transform={`rotate(${a} 50 68) translate(0 ${a?13:0})`}>
      <path d="M46 20V5h8v15l11-3-5 7H40l-5-7Z" fill="#ffc777" stroke="#483327"/>
      <path d="M45 24h10l-1 31-4 12-5-12Z" fill="#fff8de" stroke="#425359"/><path d="M50 24v37l4-6 1-31" fill="#7ca6ba"/>
    </g>)}
    {id==='herb_plot' && [26,51,74,37,62].map((x,i)=><g key={x} transform={`translate(${x} ${i>2?76:59}) scale(${.45+stage*.19})`}>
      <path d="M0 0Q-2-28-20-31Q-19-11 0-7Q19-16 15-38Q1-30 0 0" fill="#afe181" stroke="#25462d" strokeWidth="2"/>
      <path d="M0 0V-43" stroke="#d4d96c" strokeWidth="3"/>
      {stage>=2 && <path d="M0-37Q-17-46-11-53L-3-49 1-59 7-49 14-53Q13-39 0-37" fill={stage===3?'#ffda7d':'#f4bdad'}/>}
    </g>)}
    {furnace && <>
      <path d="M26 72 32 53H68L75 72M22 34Q7 29 15 47L35 53M77 34Q94 29 85 47L67 53" fill="none" stroke="#51332a" strokeWidth="7"/>
      <path d="M25 33Q9 70 50 66Q91 70 75 33L57 21H43Z" fill="#a75536" stroke="#603427" strokeWidth="3"/>
      <path d="M21 34H79M32 29H68M22 45H77" stroke="#f9c275" strokeWidth="3"/>
      <path d="M50 60Q35 54 50 36Q51 47 58 43Q65 54 50 60M47 22Q38 7 52 2L51 13 60 8 56 22" fill="#ffdf79"/>
    </>}
    {id==='meditation_mat' && <g fill="none" stroke="#e3c181" strokeWidth="4">
      {[29,22,15,8].map(r=><ellipse key={r} cx="50" cy="61" rx={r} ry={r*.55}/>)}
      <path d="M23 56V11M15 19H31M13 29H33" stroke="#554337"/><rect x="17" y="20" width="12" height="9" fill="#ffe586"/>
    </g>}
    {id==='bane_banner' && <><path d="M28 74V7" stroke="#482731" strokeWidth="6"/><path d="M30 11Q44 3 80 21L69 34 83 54 29 46Z" fill="#8f3541" stroke="#dbb67c" strokeWidth="2"/><path d="M48 16 59 28 42 37Z" fill="#f0c890"/></>}
    {(id==='aura_monolith'||id==='soul_stele') && <>
      <path d="M23 65 30 18 51 4 73 21 79 67Z" fill="#3a4848" stroke="#a1b4a1" strokeWidth="3"/>
      <path d="M37 22 60 22 43 39 62 39 41 59M49 15V52" fill="none" stroke={id==='aura_monolith'?'#98efcb':'#e6bb79'} strokeWidth="3"/>
    </>}
    {id==='treasure_basin' && <><path d="M14 36H86L70 71H30Z" fill="#a26a3e" stroke="#f7ce7d" strokeWidth="4"/>
      {[26,41,57,72].map((x,i)=><circle key={x} cx={x} cy={i%2?38:29} r="11" stroke="#ffea8b" strokeWidth="6" fill="#996328"/>)}</>}
    {(id==='pocket_core'||id==='celestial_observatory') && <>
      <circle cx="50" cy="40" r="30" fill="#393a62" stroke="#cfaf7c" strokeWidth="4"/>
      <ellipse cx="50" cy="40" rx="44" ry="12" fill="none" stroke="#f3d098" strokeWidth="3" transform="rotate(-28 50 40)"/>
      <path d="M32 48 49 18 73 47 33 38 50 60 64 20" stroke="#a9dbfd" fill="none" strokeWidth="2"/>
    </>}
    {(id.includes('pavilion') || id==='thunder_hall') && <>
      <Eaves y={49}/>{id.includes('thunder') && <Eaves y={27}/>}
    </>}
  </svg>;
});

export const Courtyard = memo(function Courtyard() {
  return <svg className="garden-edge" aria-hidden="true" viewBox="0 0 500 500" preserveAspectRatio="none">
    <defs>
      <linearGradient id="court-wall" x2="0" y2="1">
        <stop stopColor="#decda2"/><stop offset="1" stopColor="#695840"/>
      </linearGradient>
      <radialGradient id="lantern"><stop stopColor="#ffef95"/><stop offset="1" stopColor="#efa83f" stopOpacity="0"/></radialGradient>
    </defs>
    <path d="M-7 53V-10H506V55" fill="none" stroke="url(#court-wall)" strokeWidth="15"/>
    <path d="M-16-30Q-4-18 53-18H439Q509-18 516-30L508-8H-9Z" fill="#243735" stroke="#b2a986" strokeWidth="3"/>
    {Array.from({length:48},(_,i)=><path key={i} d={`M${10+i*10}-17l-1 8`} stroke="#6f847a" strokeWidth="4"/>)}
    {[-1,1].map(k=><g key={k} transform={`translate(${k===1?0:500}) scale(${k} 1)`}>
      {Array.from({length:26},(_,i)=><g key={i} transform={`translate(${i%2*12-13} ${i*19}) rotate(${Math.sin(i*3)*30}) scale(${.93+.3*Math.sin(i)})`}>
        <path d="M-17 5Q-25-11-8-12Q-2-23 8-11Q22-10 13 4Q18 18 0 15Q-13 21-17 5" fill="#233c32"/>
        <path d="M-17 1Q-8-20 2-7Q18-19 13 4L0-1-6 6Z" fill="#506846"/>
        <path d="M-12-7Q-9-16-1-11L5-6 2-2-6-6Z" fill={i%3?'#84915c':'#acaa72'}/>
      </g>)}
      <path d="M-5 495 190 495 200 518H12Z" fill="url(#court-wall)" stroke="#394739" strokeWidth="3"/>
      <g transform="translate(184 486)">
        <path d="M-13 26H13L8 15V-9H-8V15Z" fill="#444d40"/>
        <circle cy="-16" r="37" fill="url(#lantern)"/>
        <path d="M-9-26H9V-7H-9Z" fill="#ffe596" stroke="#584728" strokeWidth="3"/>
        <path d="M-17-25 0-42 17-25Z" fill="#243735" stroke="#c49860" strokeWidth="2"/>
      </g>
    </g>)}
    {[0,1,2,3].map(i=><path key={i} d={`M${205-6*i} ${493+10*i}h${90+12*i}l5 9h-${100+12*i}Z`} fill="#8b886d" stroke="#474833" strokeWidth="2"/>)}
  </svg>;
});
