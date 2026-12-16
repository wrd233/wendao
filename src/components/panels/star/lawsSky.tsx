import { memo } from 'react';
import { LAWS, type LawConfig } from '../../../data/laws';
import { LAW_SEALS, lawName } from '../../../data/starDao/laws';
import { orbit } from './skyOrbit';
import { useTurningSky } from './useTurningSky';

const glyphs: Readonly<Record<string, string>> = {
  reverse_venom: 'M8 7Q18 11 28 7M12 8V13C12 19 5 21 7 26Q17 34 29 26C31 21 24 19 24 13V8M11 22Q18 18 25 22M18 16V27',
  inverted_elements: 'M18 3L27 28 4 13H32L9 28ZM18 10L13 21H23Z',
  double_pupil: 'M4 18Q18 2 32 18Q18 34 4 18ZM17 13Q12 19 17 23M20 13Q25 19 20 23M10 31L27 4',
  sumeru_wheel: 'M28 23A14 14 0 1 1 20 4A12 12 0 0 0 28 23ZM26 5V17M20 11H32M8 23Q15 22 19 27',
  incense_mandate: 'M4 18H32M8 22Q18 31 28 22M12 26L9 31M24 26L27 31M15 15Q9 12 15 8M21 15Q26 11 20 8T21 2',
  wall_word: 'M4 7H16L12 19 19 17 9 30H4V7ZM22 6H32V29H19L25 15 17 15ZM5 13H12M26 23H31',
  emerald_rebirth: 'M8 30Q16 16 27 8M17 20Q9 16 15 8Q21 4 31 4Q30 23 17 20ZM14 23Q7 22 6 15M18 25Q22 28 30 20',
  return_journey: 'M4 23Q17 27 32 21L26 29H11ZM17 22V3Q27 12 27 17H17M14 7L6 18H13M6 32H18M21 32H30',
  astral_echo: 'M18 3L21 14 31 18 21 21 18 32 15 21 5 18 15 14ZM5 7Q32 9 32 28M4 11Q5 29 29 30',
  thunder_reprise: 'M19 3L6 20 16 18 12 33 30 13 20 15 26 3ZM5 13L9 7M25 28L31 21',
  mirror_imprint: 'M3 8H25L22 14H6ZM8 14V24M20 14V18M5 24H16M14 28H3M13 4L18 8M25 18L27 23 33 25 27 27 25 33 23 27 17 25 23 23Z',
  life_guard: 'M18 3Q22 9 30 8Q31 25 18 32Q5 25 6 8Q13 9 18 3ZM18 10V25M12 18H24M14 14L22 22M22 14L14 22',
};

const clock = Array.from({ length: 120 }, (_, i) =>
  <path d={'M240 9v' + (i % 10 === 0 ? 14 : i % 5 === 0 ? 8 : 3)} key={i} transform={'rotate(' + i * 3 + ' 240 240)'} />);

const sky = LAWS.map((law, index) => ({ law, ...orbit(index, LAWS.length, 40.7) }));
const gates = ['合体', '合体', '大乘', '飞升'];

// Each constellation is mirrored by a ripple: a paper-thin line, not a blur or particle layer.
const Engraving = memo(function Engraving() {
  return <svg className="law-engraving" viewBox="0 0 480 480" aria-hidden="true">
    <defs>
      <radialGradient id="law-well">
        <stop stopColor="#376879" stopOpacity=".42" />
        <stop offset=".68" stopColor="#122430" stopOpacity=".88" />
        <stop offset="1" stopColor="#0c151e" stopOpacity=".52" />
      </radialGradient>
      <linearGradient id="law-eclipse" x2=".58" y2="1">
        <stop stopColor="#d8ebf4" />
        <stop offset=".55" stopColor="#eac58f" />
        <stop offset="1" stopColor="#ad9576" />
      </linearGradient>
      <radialGradient id="law-moonlight">
        <stop stopColor="#ead4a8" stopOpacity=".32" />
        <stop offset="1" stopColor="#e6cfc0" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="law-crags" x2="0" y2="1">
        <stop stopColor="#88b9bc" stopOpacity=".54" />
        <stop offset="1" stopColor="#192933" stopOpacity="0" />
      </linearGradient>
    </defs>
    <circle cx="240" cy="240" r="233" fill="url(#law-well)" />
    <g className="law-time-marks">
      {clock}
      <circle cx="240" cy="240" r="233" />
      <circle cx="240" cy="240" r="222" strokeDasharray="130 7 16 7" />
      <circle cx="240" cy="240" r="162" />
      <circle cx="240" cy="240" r="157" strokeDasharray="1 7" />
      <path d="M233 78L240 89 247 78M240 89V106M234 402L240 394 246 402" />
    </g>
    <g className="law-orbital-lines">
      <ellipse cx="240" cy="240" rx="212" ry="95" transform="rotate(33 240 240)" />
      <ellipse cx="240" cy="240" rx="212" ry="95" transform="rotate(-33 240 240)" />
      <circle cx="240" cy="240" r="130" strokeDasharray="41 2 5 11" />
      <path d="M168 171L312 308M168 308L312 171" />
    </g>
    <g>
      <circle cx="237" cy="136" r="60" fill="url(#law-moonlight)" />
      <circle cx="240" cy="136" r="32" fill="#1b2a39" stroke="#b1c7ca" strokeOpacity=".52" />
      <path d="M231 105.3a32 32 0 1 0 28.1 56.4a32 32 0 0 1-28.1-56.4Z" fill="url(#law-eclipse)" />
      <path d="M266 108q0 9 8 10q-8 0-8 10q-1-9-9-10q8-1 9-10" fill="#fae1b5" />
      <path d="M188 143q10 2 36 1l27 1m-18-5l18 1m-48 9l19 1" stroke="#dce6ee" strokeOpacity=".47" fill="none" />
    </g>
    <g fill="url(#law-crags)">
      <path d="M119 286l15-11 6 3 12-12 6 3 9-6 20 22 11-8 3 6 12-4 16 21 9 5 24-8 12-22 8 4 23-24 8 13 9-7 22 26-16 34H143Z" />
      <path d="M133 293q21-3 39-24l5 9 11 2 14 21 14 3 23 15 29-15 7-9 5-1 10-21 7 8 9-2 13 8 10-7 13 16-22 38H148Z" />
    </g>
    <g fill="none" stroke="#c6dad1" strokeOpacity=".52">
      <path d="M179 317q35 3 55 2l12 1 31-1m-53 7l35-1m-55 5h21m21 3h19" />
      <path d="M192 337q39-2 93 1m-75 5l23-1 39 2m-50 5h28m-13 6h16" stroke="#f1cb87" />
    </g>
    <g fill="#c1eeee">
      <circle cx="122" cy="241" r="2" /><circle cx="159" cy="127" r="2.2" /><circle cx="136" cy="173" r="1.6" />
      <circle cx="192" cy="108" r="1.6" /><circle cx="284" cy="119" r="1.6" /><circle cx="352" cy="248" r="2" />
      <circle cx="322" cy="213" r="2.4" /><circle cx="303" cy="152" r="1.9" /><circle cx="326" cy="228" r="1.1" />
    </g>
  </svg>;
});

type Props = {
  selected: number;
  onSelect: (i: number) => void;
  onOpen: (law?: LawConfig) => void;
  capacity: number;
  equipped: LawConfig[];
  next?: LawConfig;
  learned: string[];
  verified?: string[];
  echoed: string[];
};

export function LawSky({ selected, onSelect, onOpen, capacity, equipped, next, learned, verified, echoed }: Props) {
  const turn = useTurningSky(sky.length, selected, onSelect);
  return <div className="law-well">
    <div className="law-sky" role="group" aria-label="十二法则，轻拨转星，或用左右键切换" {...turn}>
      <Engraving />
      <div className="law-rotor">
        {sky.map(({ law, x, y }, i) => {
          const woven = equipped.includes(law);
          const known = learned.includes(law.id);
          const echo = echoed.includes(law.id);
          const witness = verified?.includes(law.id);
          return <button type="button" className="law-star" key={law.id}
            aria-label={lawName(law.id) + (woven ? '，已织入' : known ? '，已悟' : '，需道韵 ' + law.cost) +
              (witness ? '，真法' : '') + (echo ? '，星兆相应' : '')}
            aria-pressed={selected === i}
            data-seat={i} data-law={law.id} data-woven={woven} data-known={known} data-echo={echo}
            style={{ left: x + '%', top: y + '%' }} onClick={() => onSelect(i)}>
            <svg viewBox="0 0 36 36" aria-hidden="true"><path d={glyphs[law.id]} /></svg>
            <span>{LAW_SEALS[law.id].mark}</span>
          </button>;
        })}
      </div>
      <div className="law-heavens" role="group" aria-label="已织法则">
        {gates.map((gate, i) => {
          const law = equipped[i];
          const shut = i >= capacity;
          const candidate = next ? '看' + LAW_SEALS[next.id].mark : '缺道韵';
          return <button key={i} type="button" disabled={shut} data-law-seat={law?.id ?? (shut ? 'closed' : 'empty')}
            aria-label={law ? lawName(law.id) + (verified?.includes(law.id) ? '，真法' : '，初悟') :
              shut ? gate + '时开放第' + (i + 1) + '席' :
                '空席 ' + (i + 1) + '，' + (next ? '查看' + lawName(next.id) : '查道韵来处')}
            onClick={() => onOpen(law ?? next)}>
            <span>{law ? LAW_SEALS[law.id].mark : shut ? gate : '空席'}</span>
            <small>{law ? verified?.includes(law.id) ? '真法' : '初悟' : shut ? '未开' : candidate}</small>
          </button>;
        })}
      </div>
      <span className="law-count" aria-label={'已织入 ' + equipped.length + ' 道，共 ' + capacity + ' 席'}>
        已织 {equipped.length} / {capacity}
      </span>
    </div>
  </div>;
}
