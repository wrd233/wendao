import type { OmenId } from '../../../engine/starDao/model';

// Seven seals hand drawn on one 56-unit grid. Fine double lines read at a glance
// but avoid shipping a set of thumbnails whenever the sky changes.
const marks: Record<OmenId, string> = {
  well: 'M7 31Q25 13 49 31Q30 49 7 31ZM11 35Q28 51 45 35M13 31Q27 21 43 31Q28 41 13 31ZM20 31Q28 28 36 31Q28 35 20 31ZM26 23C26 20 28 16 29 12Q34 21 30 23M28 6v2',
  garden: 'M13 43Q32 41 39 14Q24 13 17 23Q11 31 17 37M16 42L33 22M21 35L21 25M26 30L33 29M10 46Q20 38 30 42T47 39M40 21Q50 31 40 33Q33 31 40 21Z',
  kiln: 'M11 25H45L42 29H14ZM17 29Q11 40 24 41H32Q45 40 39 29M21 42L17 46M35 42L39 46M15 32Q7 25 8 34L17 38M41 32Q49 25 48 34L39 38M22 23Q15 19 25 11Q24 16 28 17Q34 14 31 6Q46 14 34 23M27 24L30 19L32 24',
  tower: 'M8 44L48 44M15 44V38H41V44M10 38Q28 29 46 38H10ZM18 34V26H38V34M12 26Q28 19 44 26H12ZM21 23V16H35V23M15 16Q24 14 28 8Q31 13 41 16H15ZM28 4V8M26 43V40H30V43M25 30H31',
  ferry: 'M6 35Q22 39 50 32L44 40H16L6 35ZM18 35Q24 21 36 33M22 32V26M33 35V26M27 26L28 10L41 5L23 23M8 44H24M34 44H47M20 47H32M38 17Q44 20 48 16M10 23L14 18',
  bell: 'M13 37Q18 33 18 22C18 6 38 6 38 22Q38 33 43 37ZM18 25Q28 22 38 25M16 32H40M25 39Q28 44 31 39M28 42Q29 46 35 48M25 10Q28 2 31 10M10 17L6 26M46 17L50 26',
  star: 'M5 28H15M41 28H51M28 5V13M28 41V51M28 10L32 24L45 28L32 32L28 46L24 32L11 28L24 24ZM40 13Q57 30 39 43M16 13Q0 28 16 43M31 12Q38 13 40 19M15 38Q20 44 25 44',
};

export function OmenMark({ id }: { id: OmenId }) {
  return <svg className="omen-mark" viewBox="0 0 56 56" aria-hidden="true">
    <circle cx="28" cy="28" r="27" stroke="currentColor" opacity=".3" fill="none" />
    <path d={marks[id]} stroke="currentColor" fill="none" strokeWidth="1.35"
      strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

/** Only the reflection is moving. A quiet eclipse still leaves a legible ripple. */
export function OmenMoon({ eclipse = false }: { eclipse?: boolean }) {
  return <svg className="omen-moon" viewBox="0 0 210 108" aria-hidden="true" data-dark={eclipse}>
    <g fill="none" stroke="currentColor">
      <circle cx="105" cy="41" r="37" strokeOpacity=".22" strokeDasharray="65 5 2 4 37 4" />
      <circle cx="105" cy="41" r="31" strokeOpacity=".54" strokeDasharray="1 4" />
      <circle cx="105" cy="41" r="23" strokeWidth="1.3" fill={eclipse ? '#111e2a' : '#f7e5c7'} />
      <path d="M8 33L45 18L65 39L91 32M125 54L147 44L168 50L200 18" strokeOpacity=".42"/>
      <path d="M15 74Q45 71 77 75M133 75Q153 77 201 72M38 93L85 95M125 95L164 93" opacity=".5"/>
      <ellipse className="omen-ripple" cx="105" cy="85" rx="79" ry="11" strokeWidth=".8"/>
      <ellipse cx="105" cy="85" rx="45" ry="6.5" strokeDasharray="45 3 50 5"/>
      <ellipse cx="105" cy="85" rx="19" ry="3" />
    </g>
    <path fill="currentColor" d="M102 74h9l-4 3h-9zm-8 6h23l-6 2H92zm4 5h16l-13 2z"/>
    <g fill="#fff0c8">
      <path d="M45 10q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8M168 44q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6"/>
      <circle cx="8" cy="33" r="1.3"/><circle cx="65" cy="39" r="1.7"/>
      <circle cx="147" cy="44" r="1.8"/><circle cx="200" cy="18" r="1.7"/>
    </g>
  </svg>;
}
