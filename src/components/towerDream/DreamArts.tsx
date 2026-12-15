import { useId } from 'react';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import type { RoguelikeBoon } from '../../types/combat';
import { InkGlyph, archetypeTones } from '../visuals/InkGlyph';
import { RANK_NAMES } from '../visuals/ItemTile';

const kinds = { sword: 'sword', poison: 'gourd', formation: 'disc', thunder: 'thunderPillar', universal: 'lotus' } as const;

// Three carved slips, bound to one red thread. No downloaded art or pre-rendered scenes.
export function DreamFan() {
  const ink = useId();
  return <svg className="dream-fan" viewBox="0 0 340 222" aria-hidden="true">
    <defs>
      <linearGradient id={ink} x1="0" x2="1" y2=".45">
        <stop stopColor="#1b4042" /><stop offset=".5" stopColor="#163437" /><stop offset="1" stopColor="#0b1c28" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="#78c9ad">
      <path opacity=".44" d="M79 163C32 77 118 -16 207 14c67 23 78 111 38 152M74 157C37 75 122 0 203 21" />
      <circle cx="170" cy="104" r="87" strokeDasharray=".75 7" strokeWidth="3" opacity=".62" />
      <path opacity=".48" d="M16 171Q47 155 115 164T311 162M238 110q25 4 54-5l-23-4q51-6 59-2M36 95q67-7 91-1l-50 3q-23 4 25 7" />
    </g>
    {[ -30, 30, 0 ].map((angle, i) =>
      <g key={angle} transform={`rotate(${angle},170,177)`}>
        <path fill={`url(#${ink})`} stroke="#be9d67" strokeWidth="1.4" d="M146 41q.5-11 24-14 23 3 24 14v136l-24 15-24-15Z" />
        <path fill="none" stroke="#ddbf78" opacity=".58" d="M150 46l20-13 20 13v128l-20 12-20-12Z M155 62h30 M154 136h32" />
        <path stroke="#d5b477" fill="none" opacity=".7" d="m163 52 7-7 7 7-7 6Z m6 88v17m-7-12 7 6 8-6" />
        <g strokeLinecap="round" strokeLinejoin="round" fill="none" strokeWidth="1.6" stroke={['#99d2c2', '#c7b4ec', '#f5d796'][i]}>
          {i === 0 && <path d="M169 71 157 94l12 1-9 24 23-29-13-1 7-18M154 125h30" />}
          {i === 1 && <path d="M170 69q16 7 5 23 22 25-5 34-27-9-5-34-10-16 5-23zm-9 24h18m-16 15 7-5 7 5-7 9Z" />}
          {i === 2 && <path d="M170 68 164 81l3 30h6l3-30zm-11 39 5 6h12l5-6m-11 8v12m-3 1h6m-3-50v24" />}
        </g>
      </g>)}
    <g stroke="#da7560" fill="none" strokeLinecap="round">
      <path strokeWidth="3" d="M133 163Q176 180 209 154M136 156Q158 165 209 163M172 173l-5 25m9-26 6 21" />
      <path d="M170 170Q140 140 146 170q1 12 26 0 32-24 27-1-4 10-29 1Z" />
      <circle cx="171" cy="166" r="5" fill="#b34138" stroke="#f5d494" />
      <path strokeWidth="2" d="m168 196-6 13 3-13v14m15-19-2 15 4-13 2 13" />
    </g>
    <path fill="#d9c48c" d="m65 53 2 6 7 2-7 2-2 6-2-6-7-2 7-2zm206-14 1 4 5 1-5 1-1 4-1-4-4-1 4-1zM42 128l2 2-2 2-2-2zm237 7 2 2-2 2-2-2zm-31-79 2 2-2 2-2-2z" />
  </svg>;
}

export function BoonFace({ boon, next }: { boon: RoguelikeBoon; next?: boolean }) {
  return <>
    <InkGlyph kind={kinds[boon.archetype]} tone={archetypeTones[boon.archetype]} />
    <span className="dream-inscription">
      <small>{boon.form ? COMBAT_FORMS[boon.form].name : ARCHETYPE_LABEL[boon.archetype]} · {RANK_NAMES[boon.rarity]}{next && ' · 神识看好'}</small>
      <strong>{boon.name}</strong>
      <span>{boon.description}</span>
    </span>
  </>;
}
