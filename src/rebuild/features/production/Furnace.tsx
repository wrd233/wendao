import { useId } from 'react'

export function Furnace({ burning, complete }: { burning: boolean; complete: boolean }) {
  const id = useId()
  const accent = burning ? '#ff9a42' : complete ? '#e6c56a' : '#9ec7b7'
  return <svg className="furnace" viewBox="0 0 400 345" aria-hidden="true">
    <defs>
      <linearGradient id={id + "-bronze"} x1="0" y1="0" x2="1" y2="0.35">
        <stop stopColor="#435550" /><stop offset=".32" stopColor="#293e40" />
        <stop offset=".7" stopColor="#13292e" /><stop offset="1" stopColor="#0b191d" />
      </linearGradient>
      <linearGradient id={id + "-brass"}><stop stopColor="#876339" /><stop offset=".32" stopColor="#efd49b" />
        <stop offset=".67" stopColor="#9d7744" /><stop offset="1" stopColor="#6a4724" /></linearGradient>
      <radialGradient id={id + "-light"}><stop stopColor={accent} stopOpacity=".6" /><stop offset="1" stopColor={accent} stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="200" cy="298" rx="155" ry="20" fill="#090d10" opacity=".8"/>
    <circle cx="200" cy="166" r="142" fill="none" stroke={accent} opacity=".38" />
    <circle cx="200" cy="166" r="134" fill="none" stroke={accent} strokeDasharray="2 10" opacity=".5" />
    <ellipse cx="200" cy="243" rx="153" ry="108" fill={'url(#' + id + '-light)'} opacity={burning ? 1 : .28} />
    {burning && <path fill="#f79845" d="M139 266q22-40 13-56 12 14 20 32 31-40 24-78 32 23 28 79 29-11 40-37 3 55-33 76-59 12-92-16Z"/>}
    <g stroke={'url(#' + id + '-brass)'} fill={'url(#' + id + '-bronze)'} strokeWidth="3">
      <path d="M133 231 116 294q16 10 26-7l26-39M267 231l17 63q-16 10-26-7l-26-39"/>
      <path d="M122 152C80 90 44 123 79 164l32 22-1-15q-63-61 9-6Zm156 0c42-62 78-29 43 12l-32 22 1-15q63-61-9-6Z"/>
      <path d="M131 122C136 147 83 147 102 201Q117 254 200 256T298 201C317 147 264 147 269 122Z"/>
      <path d="M124 124Q200 135 276 124L284 115Q200 121 116 115Z"/>
      <path d="M132 114Q159 108 189 85L210 85Q243 107 268 114Q200 119 132 114Z"/>
      <path d="M191 87Q171 65 200 60Q229 65 209 87Z"/>
      <ellipse cx="200" cy="191" rx="39" ry="45"/>
      <path d="M102 182q32 9 59 8m78 0q32 0 59-8M112 215q38 9 57 6m62 0q27 2 57-6" fill="none" />
    </g>
    <path d="M200 155q4 17 23 33-2 21-23 36-19-11-23-36 18-19 23-33Z" stroke={accent} fill="none"/>
    <path d="M201 170c11 18 23 26 0 42-24-13-7-26 0-42Z" fill={accent}/>
    <ellipse cx="200" cy="193" rx="60" ry="60" fill={'url(#' + id + '-light)'} />
    <path d="M137 142q64 9 126 0" fill="none" stroke={accent} strokeWidth="2" />
  </svg>
}
