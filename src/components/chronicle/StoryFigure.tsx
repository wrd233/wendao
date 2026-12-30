import type { Student } from '../../engine/chronicle/livesTypes';

/** The same shoulder, satchel and knot echo across two lives. No portraits to fetch. */
export function StoryFigure({ person, old, absent }: { person: Student; old?: boolean; absent?: boolean }) {
  const ash = person.persona === 'asheng';
  const herb = person.persona === 'zhiyao';
  const hair = old ? '#e4dfcf' : '#17252a';
  const cloak = ash ? '#885944' : herb ? '#497265' : '#345a70';
  return <svg className="st-figure" viewBox="0 0 128 160" aria-hidden="true">
    <circle cx="74" cy="57" r="35" fill="#f9dd9c" opacity=".78" />
    <path fill="#d6b775" opacity=".65" d="M10 70q72-13 93-6L38 67zm10 8q22-9 104-9L74 74zM42 48h70l-36 2z" />
    <path fill="#395c5a" opacity=".78" d="M0 103l19-11 13 5 13-12 8 3 19-13 14 3 17-15 25-8v83H0z" />
    <path d="m86 93 13-18 8 4 16-16-8 18-4 3-6-1zM6 99l14-8 8 7-10-3z" fill="#aeaa86" opacity=".4" />
    <path fill="#193137" d="M0 90l16-14 10 5 28 25 21-10 7 1 23-8 23 5v62H0z" />
    <path fill="#0b1e22" d="M0 140l23-6 37 3 13-1 55-11v35H0z" />
    {absent ? <g fill="#0d2024">
      <path d="M42 88h47l16 6-11 2H37l-14-2zm3-3q19-23 17-25c5 14 24 24 24 24l9 3H34z" />
      <path d="M40 93h7v44h-7zm40 0h7v41h-7z" />
      <rect x="50" y="100" width="22" height="32" fill="#c7aa6a" opacity=".34" />
    </g> : <g transform={old ? 'rotate(-3 65 127)' : undefined}>
      {!ash && !herb && <path d="m26 129 57-73 3 2-56 73zM72 63l11 8" fill="#0a191f" stroke="#d2bb81" />}
      <ellipse cx="65" cy="143" rx="41" ry="3" fill="#0c171a" />
      <path fill={cloak} stroke="#d2ba85" strokeWidth=".75"
        d="M62 60q-5 6-15 8l-12 39 12 5-14 26q29 5 61-1l-11-33 11-2q-7-30-19-36l-5-6z" />
      <path fill="#0f2029" opacity=".73" d="M48 73q12 22 6 38l-15 26 9 1 16-29-7 28 20 1-5-31 12 27-11-41-19-17zm31 2 7 24-10 1z"/>
      <path stroke="#d7ba7d" strokeWidth="2" fill="none" d="M52 94q13 3 25-1M60 96l-4 18" />
      <path fill="#e1c9a3" d="M58 51q3 12 6 16l8-8 2-12z" />
      <path fill={hair} d="M61 41c-8 4-4 16-3 20l-9 18q13-5 19-18l5-10 4 2c-1-9-4-13-10-14 10-8-9-12-6 2z" />
      <path fill={hair} d="m59 35 9 1v8l-6 2z" />
      <path stroke="#edc882" strokeWidth="1.5" d="m57 39 16 1" />
      <path d="M47 74q5 12 20 18M58 98l-7 29m16-28 8 31m-14-27 1 23" stroke="#d2dbca" strokeWidth=".7" opacity=".65" fill="none" />
      {old && <path fill={hair} d="M67 59q7 2 8-4-1 16-5 22z"/>}
      {herb && <g stroke="#d1bb80" fill="#6c8764">
        <path d="m39 87-6-23 10 9-1-19 7 16 5-8-4 23" />
        <path d="M32 74h23l-4 25H38z" fill="#6d4f3c" />
      </g>}
      {ash && <path fill="#cab581" d="M40 49q12-1 25-16l29 14q-17 9-54 2M30 84l13-14 14 10-6 17H35z" />}
    </g>}
    <path d="M8 140q11-13 9-44l4 29 6-9-3 11 7-3-11 18zM104 146l3-35 5 22 10-17-9 26z" fill="#778270" />
  </svg>;
}
