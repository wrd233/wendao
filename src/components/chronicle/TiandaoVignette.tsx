import type { TiandaoMood } from '../../engine/chronicle/tiandaoProtocol';

export const moodName = {
  mist: '江雾', lantern: '孤灯', rain: '夜雨', snow: '落雪', blade: '孤锋', incense: '炉香',
} satisfies Record<TiandaoMood, string>;

// The same six small woodcuts mark the spine, the cover and the open letter.
// Only the theatre animates the weather. No downloaded images or script URLs.
function Ferry({ rain }: { rain: boolean }) {
  return <>
    <g className="td-boat">
      <path d="M78 98q41 8 94 4l64-12-15 13-28 7-98-3z" fill="#0a181c" />
      <path d="M83 99q75 11 150-8M98 104l62 3 46-5" fill="none" stroke="#dbbd84" />
      <path d="M100 100l8-16 41-6 21 6 12 17-20 2-3-11-4-3-5 4-2 11z" fill="#112329" />
      <path d="M98 101l10-18 43-6 19 6 13 17m-36 0 2-10 6-4 7 4 2 11" stroke="#93aca3" fill="none" />
      <path d="M115 83l-6 17m12-18-6 19m13-19-5 19m12-19-4 20m12-21-3 19" stroke="#647770" />
      <path d="M198 99l-5-13 4-9 5-2 3 4 3 15 6-1-6 4zm-7-20 9-9 12 6z" fill="#0b171d" />
      <path d="M186 61l41 50" stroke="#09171a" strokeWidth="1.7" />
      <path d="M189 78l11-8 13 6m-26-14 14 18" stroke="#ebce92" fill="none" />
      <path d="M95 98V72h12" stroke="#9e8557" strokeWidth="1.4" fill="none" />
      <ellipse cx="104" cy="79" rx="3" ry="5.5" fill="#ffca72" className="td-light" />
    </g>
    <path d="M54 111h81l-38 3 25 1-19 1m33-5 69-1-48 4 27 1m-54 6h58m-73 4h24" stroke="#749591" strokeWidth=".9" opacity=".72" />
    <path d="M97 112h17m-13 4h7m-12 3h9m2 4h3" stroke="#deaa5a" />
    {rain ? <>
      <g className="td-rain" stroke="#cee3df" strokeWidth=".8" strokeLinecap="round">
        {Array.from({ length: 48 }, (_, i) => <path key={i} opacity={.2 + (i % 5) * .085}
          d={'M' + (i * 47 % 274) + ' ' + (i * 71 % 183 - 46) + 'l-' + (2 + i % 4) + ' ' + (7 + i % 12)} />)}
      </g>
      <g stroke="#adcac6" fill="none" strokeWidth=".75" opacity=".75">
        <ellipse cx="78" cy="128" rx="18" ry="2" /><ellipse cx="75" cy="128" rx="9" ry="1" />
        <ellipse cx="221" cy="120" rx="19" ry="2.2" /><ellipse cx="179" cy="136" rx="33" ry="3" />
      </g>
    </> : <g className="td-mist">
      <path d="M-15 50q25 18 95 9t114 9q-68-7-117 3t-92 2zM93 79q71-15 129-3t90 5l-10 11-129-7z" fill="#e1eee7" opacity=".32" />
      <path d="M70 39q10-4 16 3 3-9 16-10-9 3-15 13-11-6-17-6m36 11q7 0 11 5 4-7 13-7-9 2-13 10z" fill="#122831" />
    </g>}
  </>;
}

function Eaves() {
  return <>
    <path d="M8 0q44 17 91 10L199-3h96v46l-74-9-92-10-31 1-50-8z" fill="#0b151b"/>
    <path d="M67 19l153 18 19 26 56-5v-9l-47 3-12-17 59 4v-7z" fill="#121e24" />
    <path d="M54 16l171 17 58 1M203 36l22 26 57 4m-41 2-3 52" fill="none" stroke="#9f7048" />
    <path d="M161 26v19m-16 3 31-2" stroke="#cc954e" strokeWidth="2" />
    <g className="td-lantern">
      <path d="M151 43h19l4 5-5 5h-18l-4-5zM150 91h20v7h-20z" fill="#352016" stroke="#ce9350" />
      <path d="M151 51h19q21 8 11 31l-11 10h-19q-25-19 0-41" fill="#d36a31" stroke="#efa65d" />
      <ellipse cx="161" cy="72" rx="14" ry="21" fill="#f5aa4d" className="td-light" />
      <path d="M154 52q-17 21 1 39m11-39q18 21-1 39m-6-40v40m-20-20h44" stroke="#a44f23" fill="none" opacity=".8" />
      <path d="M161 98v12m0-6q9 21-14 33l8-14-11 9 10-14z" fill="#b84430" stroke="#ce6040" />
      <circle cx="161" cy="105" r="3.8" fill="#ffd885" />
    </g>
    <path d="M193 117q17-22 24-38m-29 49 47-21m-19-29 13 40m-18-29-14-13m-11 29 26-12m18 17 16-16" stroke="#182022" strokeWidth="3" />
  </>;
}

function Pavilion() {
  return <>
    <path d="M40 136 88 126l37-23 45-7 34-11 27 6 75-39v97H24z" fill="#1c3942" />
    <path d="M88 126l36-24 41-9 37-8 32 2 63-35-47 34-23 9-34 1-17 7-41 2z" fill="#c3d6d4" />
    <path d="M121 69q41-3 53-27 11 21 48 21l-21 13-57 3z" fill="#0c1f2a" />
    <path d="M120 68q41-4 54-28 11 21 49 22l-10 6-19-4-18-11-13 10-31 9z" fill="#e8e9dd" />
    <path d="M141 78v25m10-24v22m24-27v23m23-23v21m-66 3 74-10" stroke="#0f212a" strokeWidth="4" />
    <path d="M174 44V33" stroke="#0f212a" strokeWidth="2" />
    <path d="M153 78h20v16h-20z" fill="#f5be6b" className="td-light"/>
    <path d="M153 83h20m-12-5v17" stroke="#503523" />
    <path d="M253 128q-11-30-6-49l-10-33 13-31-4 28 10 22 7-14 19-6-17 11-13 24 4 34z" fill="#142229" />
    <path d="M245 52l-22-9-13-20m13 19-21-6m50-13 17-13" stroke="#142229" fill="none" strokeWidth="2" />
    <g className="td-snow" fill="#f4f7ec">
      {Array.from({ length: 43 }, (_, i) => <circle key={i} cx={i * 113 % 287} cy={i * 17 % 174 - 33}
        r={.6 + i % 4 * .4} opacity={.45 + i % 6 * .1} />)}
    </g>
  </>;
}

function Brazier() {
  return <>
    <path d="M16 123h265l-42 12H73z" fill="#142125" />
    <path d="M67 123h190m-152 7h86" stroke="#a1895d" />
    <g fill="none" className="td-smoke" strokeLinecap="round">
      <path d="M165 82c27-22-46-25-10-45s25-29 23-36" stroke="#d5eadd" strokeWidth="4" opacity=".32" />
      <path d="M165 81c38-29-70-26-1-60 19-9 21-15 17-21m-14 78c3-17-49-26-29-38s19-34-17-35" stroke="#f8eecb" opacity=".75" />
    </g>
    <path d="M129 93q-26 4-21-20l10-1 9 11m76 10q30 1 20-20l-10-1-10 10" fill="none" stroke="#b7a36f" strokeWidth="4" />
    <path d="M135 106l-8 15 7 1 14-8h32l11 9 9-2-6-19" fill="#28302b" stroke="#bea675" />
    <path d="M122 81h84l-5 6q14 19-17 25h-45q-28-9-12-24z" fill="#384d46" stroke="#d2ae75" strokeWidth="2" />
    <path d="M125 87h76m-81 8q47 4 84-2m-82 6q47 4 81-2m-64 11h50" stroke="#c1a975" fill="none" />
    <path d="M161 80l-7-34m12 34 9-32" stroke="#997154" strokeWidth="1.8" />
    <circle cx="154" cy="46" r="2" fill="#f69558" className="td-light" />
    <circle cx="175" cy="48" r="2" fill="#f69558" />
    <path d="M204 127q17-18 66-32l-43 23 25-7-23 12 36-1zM248 123l-26-38 11 42" fill="#547461" />
  </>;
}

function Edge() {
  return <>
    <path d="M35 138Q105 100 227 29L92 122Z" fill="#b7e0e2" opacity=".18" className="td-glint" />
    <path d="M67 121l31-24 93-49 6 10-111 59z" fill="#d8e6de" />
    <path d="M67 121 193 53l5 5-112 59z" fill="#7c9eab" />
    <path d="M190 43l32-19 9 10-36 18z" fill="#192b33" stroke="#dcbc75" />
    <path d="M179 39l18 8 7 20-10-10-6-9z" fill="#d5bb7d" />
    <path d="M200 39l5 6m3-11 4 7m4-11 4 7" stroke="#d4c59e" />
    <path d="M226 29q24 6 26 30t-19 28l12-19-8 8q6-16-10-44z" fill="#ab473a" />
    <path d="M269 73q-59 34-79 51t-17 6l18-19-69 15 52-17 32-6z" fill="#0d1920" />
    <path d="M133 133l44-12m12 7 43-27M96 80l93-48" stroke="#e5c486" strokeWidth=".7" />
  </>;
}

export function Vignette({ mood = 'mist' }: { mood?: TiandaoMood }) {
  return <svg className="td-vignette" viewBox="0 0 288 148" fill="none" aria-hidden="true">
    <circle cx="145" cy="51" r="31" fill="currentColor" opacity={mood === 'blade' ? .8 : .19} />
    <path d="M0 87 45 73l15-12 8 1 23-20 17 14 11-3 43 18 37-27 8 3 39-23 43 35v45H0z" fill="currentColor" opacity=".17" />
    <path d="M0 99l36-15 10 2 26-19 31 17 52-19 23 4 45 19 40-29 25-5v50H0z" fill="#152b32" opacity=".8" />
    <path d="M0 92h113L82 95l48 2H45m134-9h109l-60 5 37 2-65-3z" fill="currentColor" opacity=".25" />
    {mood === 'lantern' ? <Eaves /> : mood === 'snow' ? <Pavilion /> :
      mood === 'incense' ? <Brazier /> : mood === 'blade' ? <Edge /> : <Ferry rain={mood === 'rain'} />}
  </svg>;
}
