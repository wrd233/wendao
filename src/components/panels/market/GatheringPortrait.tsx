import { memo, useId } from 'react';

// A few brush planes shared between four silhouettes; the guests carry their trade with them.
export const GatheringPortrait = memo(function GatheringPortrait({ host }: { host: string }) {
  const id = useId();
  const herbalist = host === 'herbalist';
  const smith = host === 'smith';
  const taoist = host === 'taoist';
  const elder = herbalist || smith;
  const robe = herbalist ? '#65876c' : smith ? '#a2573f' : taoist ? '#4a8c88' : '#62768e';
  return <svg viewBox="0 0 300 260" className="nm-portrait" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={id} x1="0" y1=".5" x2="1" y2=".75">
        <stop stopColor="#142125"/><stop offset=".6" stopColor={robe}/><stop offset="1" stopColor="#253535"/>
      </linearGradient>
      <linearGradient id={id + 'face'} x1="0" y1=".72" x2="1" y2=".18">
        <stop stopColor="#3e3934"/><stop offset=".6" stopColor="#ad8159"/><stop offset="1" stopColor="#f2d59b"/>
      </linearGradient>
      <pattern id={id + 'silk'} width="31" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)">
        <path d="M-6 15q8-13 16-5 2-10 10-6 8 5 0 9-5 1-3-4m1 5q11 3 16-6M-3 5q5-4 11 0" fill="none" stroke="#f1dba0" strokeWidth=".55"/>
      </pattern>
      <linearGradient id={id + 'mist'} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="#d8e9d1" stopOpacity="0"/><stop offset="1" stopColor="#dcebc7" stopOpacity=".37"/>
      </linearGradient>
      <linearGradient id={id + 'table'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#392b20"/><stop offset=".58" stopColor="#735d41"/><stop offset="1" stopColor="#423828"/>
      </linearGradient>
      <linearGradient id={id + 'hat'} x1="0" y1=".15" x2=".9" y2=".24">
        <stop stopColor="#30362a"/><stop offset=".53" stopColor="#72633d"/><stop offset="1" stopColor="#b2955b"/>
      </linearGradient>
      <g id={id + 'cup'}>
        <ellipse cx="0" cy="3" rx="21" ry="3" fill="#201814" opacity=".6" stroke="none"/>
        <path d="M-6-4h12v5q-6 2-12 0Z" fill="#6d897a" stroke="#b9af7d"/>
        <path d="M-16-16q1 16 16 15t16-15Z" fill="#b5cabb" stroke="#ccb678"/>
        <ellipse cy="-16" rx="16" ry="3" fill="#3d594f" stroke="#dbd9b8"/>
        <ellipse cy="-15" rx="13" ry="2" fill="#ab7837" stroke="none"/>
        <path d="M-13-10q13 5 26 0M-10-7q5 3 7 3" fill="none" stroke="#558a7a"/>
        <path d="M-1-22c7-12-9-10-1-20t0-14m6 27q5-6 2-10" fill="none" stroke="#e6ecde" opacity=".5"/>
      </g>
    </defs>
    <g stroke="#172022" strokeWidth="2">
      {herbalist ? <>
        <path d="M51 231 32 128 112 113 121 219Z" fill="#655939"/>
        <path d="M29 128 106 114M32 142 107 129M36 160 111 145M42 180 111 168M45 200 111 187M42 128l12 72m3-75 12 75m3-75 12 65" fill="none" stroke="#c2a65d"/>
        <path d="M64 121Q42 85 19 76q4 39 45 45ZM63 124Q52 68 72 66l-2 53q14-37 42-41-9 24-45 47Z" fill="#5d896c"/>
      </> : smith ? <>
        <path d="m66 104 13-6 80 117-13 8z" fill="#956343"/>
        <path d="m33 115 55-38 19 26-55 38Z" fill="#2a3637" stroke="#edc172"/>
        <path d="m44 117 39-27m-35 34 39-27" stroke="#9b8c68"/>
      </> : taoist ? <>
        <path d="M103 178Q54 143 73 69t58-32Q96 83 96 100Z" fill="#171f27"/>
        <path d="M126 46Q77 21 136 13q20 0 21 29Z" fill="#203032" stroke="#deb772"/>
        <path d="M122 46 96 23l43 14 13-23 13 18 21 2-30 13Z" fill="#2b5456" stroke="#cca665"/>
        <path d="M99 24q-33 12-1 64m4-65q-24 22 4 65" fill="none" stroke="#e2bd71"/>
      </> : <>
        <path d="M121 56Q66-4 67 72 61 120 27 118 72 135 90 80 97 42 120 64Z" fill="#1f252f"/>
        <path d="M126 51Q95 22 69 58t-46 26q22 15 58-15l45-8Z" fill="#693632"/>
        <path d="M53 55 165 195" strokeWidth="13" stroke="#172122"/>
        <path d="m64 58 12-10m-8 18 14-11m-7 18 13-11m-8 18 13-11M63 105l54-43" stroke="#d6ae68" strokeWidth="4"/>
      </>}
      <path d="M127 98Q137 130 91 143l44 43 56-28-18-53Z" fill="#67503e"/>
      <path d={taoist
        ? 'M121 88Q111 58 138 47q31-11 48 8l6 26-4 11 5 9q0 2-6 3l-2 6-6 11q-4 7-11 5l-25-8-12-12Z'
        : 'M121 88Q111 58 138 47q31-11 48 8l6 29-5 7 8 12-8 3-4 13q-7 14-16 10l-24-9-12-14Z'} fill={`url(#${id}face)`}/>
      <path d="M104 129Q94 97 104 61 134 20 173 41 192 48 196 69 181 61 175 58 168 69 141 77 136 85 136 101l-8-9q-8 7 1 17l-6 22Z" fill={elder ? '#57574c' : '#18212a'}/>
      <path d="M140 66q29-9 32-18m-45 12q8-14 33-17m-44 46q8-14 16-17" fill="none" stroke="#b9b99a" opacity=".6"/>
      {taoist ? <>
        <path d="M163 83q8-3 19 2m-18 6q9 4 16 0" stroke="#301f1a" strokeWidth="1.5" fill="none"/>
        <path d="M174 110q6 3 11-1l-5 3Z" stroke="#7d3b30" strokeWidth="1"/>
        <path d="M168 94q6 2 10 0" fill="none" stroke="#e1ad7d"/>
      </> : <>
        <path d={herbalist ? 'M164 88q5-6 19-1M166 95q8-4 14-1m-7 16q4 4 10 2' : 'm165 87 19 3-7 2-6-2ZM174 96l9-2m-1 18-7 1'} fill="none"/>
        {elder && <path d="M162 98q7 2 12 0m-6 3 3-1m5-20 7 2" stroke="#734835" strokeWidth="1" fill="none"/>}
      </>}
      {herbalist && <>
        <path d="M39 75Q77 54 132 23l13-1 95 43Q126 84 39 75Z" fill={`url(#${id}hat)`} stroke="#dbb468"/>
        <path d="M57 72 141 24 94 70l47-46-4 46 4-46 41 43-41-43 76 40M73 71l67-47 20 44m-45 3 25-47 62 41" stroke="#ddba6e" strokeWidth="1" fill="none"/>
        <path d="M64 64q88 1 150-10M103 42q37 3 70-7M39 75q111 2 201-10" stroke="#3c3e2d" strokeWidth="1.5" opacity=".8" fill="none"/>
      </>}
      {smith && <path d="M104 59q32 9 81-3l6 18-85 5-34-23 32 12Z" fill="#94392d" stroke="#b48157"/>}
      <path d="M117 122q17 19 40 29l22-18 44 26 38 67H28l37-74Z" fill={`url(#${id})`}/>
      <path d="M117 122q17 19 40 29l22-18 44 26 38 67H28l37-74Z" fill={'url(#' + id + 'silk)'} opacity=".25" stroke="none"/>
      <path d="m36 217 28-50 38-23-27 37 17-3-8 18 11 27Zm160-59 20 7 34 54-30-13 4-27-38 23Z" fill="#112428" opacity=".35" stroke="none"/>
      <path d="M119 113q12 27 61 52l-14 18-55-49ZM180 127l19 12-66 87h-20Z" fill={taoist ? '#bfd0b9' : '#223331'} stroke="#d5ab6c"/>
      <path d="M102 137q-15 28 21 67M65 166l37-16-52 51m125-24 21-17-16 29m39-10-8 33-31-14" fill="none" stroke={robe} strokeWidth="3"/>
      <path d="M93 148q-2 22 27 50M63 167l21-10-34 40m184-7-9 17m-119-11-16-16 10 17" stroke="#152927" fill="none" opacity=".55" strokeWidth="1.5"/>
      <path d="M106 140q23 25 52 47m44-42-54 70m60-56-30 43" stroke="#d4bc89" fill="none" opacity=".6" strokeWidth=".9"/>
      {elder ? <>
        <path d={herbalist ? 'M137 97q13 21 38 21l13-6q-9 55-48 67l6-12-14 5q19-31 5-75Z' : 'M136 100q13 21 38 18l13-4-11 23-13 5-23-16Z'} fill={herbalist ? '#ccd1b9' : '#1a2326'}/>
        <path d="M163 121q9 2 19 0m-33-2 11 13m-6-12 12 9" stroke={herbalist ? '#929e89' : '#736a5f'}/>
      </> : <path d="M167 53q18 18-10 34l-8 19q-3-22 15-37Z" fill="#18212a"/>}
      {taoist && <path d="m123 95 1 13-4 7 5 5 4-6-5-5" fill="#73bbab" stroke="#f5d291"/>}
    </g>
    <path d="M6 229v15q144 31 288 0v-15Z" fill="#201917" stroke="#907448"/>
    <ellipse cx="150" cy="229" rx="144" ry="19" fill="#0e171a" stroke="#b38d55"/>
    <ellipse cx="150" cy="229" rx="142" ry="16" fill={`url(#${id}table)`}/>
    <ellipse cx="84" cy="232" rx="41" ry="4" fill="#191912" opacity=".6"/>
    <g stroke="#e6c68c" strokeWidth="1.4" fill="#1d423b">
      <path d="M55 206c-32-18-33 19 3 16v-4c-26 2-30-23-3-7Zm45 1 20-7-16 21Z"/>
      <path d="M55 228q-13-28 26-29 34 1 26 28-17 8-52 1ZM64 201q16-14 30 0ZM74 193h10"/>
      <path d="M54 209q23-5 52 0M61 226q30 5 42-1M77 224q4-10 14-11-1 6-14 11Z" stroke="#91b3a1" strokeWidth="1" fill="none"/>
      <g stroke={'url(#' + id + 'mist)'} fill="none">
        <path d="M109 201q18-8-5-23t10-34m107 68c14-20-22-19-11-46s35-39 13-61" strokeWidth="2.4"/>
        <path d="M110 197q10-5-2-17T98 155m119 40q-14-12 4-31c14-16 31-30 10-56" strokeWidth=".9"/>
      </g>
      <use href={'#' + id + 'cup'} x="148" y="232"/>
      <use href={'#' + id + 'cup'} x="222" y="230"/>
    </g>
  </svg>;
});
