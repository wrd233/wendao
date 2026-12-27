import { Regalia } from './Regalia';
import { useId } from 'react';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { resolveUnifiedAsset, UNIFIED_RELIC_ART } from '../../data/unifiedArtManifest';
import { Armament } from '../visuals/Armament';
import { ItemMark } from '../ItemMark';
import type { Piece } from './reading';

const finishes = {
  relic_wooden_sword: ['#122f28', '#6eac76', '#c3db91', '#345e45', '#93c27c', '#214032'],
  relic_silk_sword: ['#2a375e', '#6c96b4', '#dcfffc', '#689299', '#bbecf9', '#465989'],
  relic_iron_cleaver: ['#1a2024', '#564444', '#af8366', '#3b3436', '#645853', '#211f29'],
  relic_water_mirror: ['#214255', '#559ba7', '#aff9ec', '#2f7080', '#95d8dd', '#1d3f55'],
};
const leaf = 'M0 0Q-4 -19 44 -32Q27 -27 24 -18T0 0';
const bronze = ['#5a3720', '#a06d3b', '#ffe2a3', '#ad7740', '#fed291', '#774525'];
export function Portrait({ o, bound }: { o: Piece; bound: boolean }) {
  const uid = useId();
  const baseUrl = import.meta.env.BASE_URL;
  // 优先使用 V8-41A 统一绘本风厚涂兵器图（青竹剑含 1~5★ 进阶星光形态，其余 49 件法宝全覆盖）
  if (o.form === o.species) {
    if (o.species === 'relic_wooden_sword') {
      const starAsset = resolveUnifiedAsset('sword', Math.max(1, Math.min(5, o.stars ?? 1)));
      return (
        <img
          className="heirloom sb-unified-portrait"
          src={`${baseUrl}${starAsset.src.replace(/^\//, '')}`}
          alt=""
          aria-hidden="true"
          data-bound={bound ? 'true' : undefined}
        />
      );
    }
    if (Object.hasOwn(UNIFIED_RELIC_ART, o.species)) {
      const relicAsset = resolveUnifiedAsset('relic', o.species);
      return (
        <img
          className="heirloom sb-unified-portrait"
          src={`${baseUrl}${relicAsset.src.replace(/^\//, '')}`}
          alt=""
          aria-hidden="true"
          data-bound={bound ? 'true' : undefined}
        />
      );
    }
  }
  const bamboo = o.species === 'relic_wooden_sword',
    silk = o.species === 'relic_silk_sword',
    heavy = o.species === 'relic_iron_cleaver',
    mirror = o.species === 'relic_water_mirror';
  const hue = finishes[o.species as keyof typeof finishes];
  const signature = Array.from(o.id).reduce((n, x) => (n * 31 + x.charCodeAt(0)) >>> 0, 0);
  const knots = (signature % 3) + 1,
    side = signature % 2 ? 1 : -1;
  const link = (name: string) => 'url(#' + uid + name + ')',
    gold = link('metal'),
    wood = link('grain');
  const charged = o.scars
    .filter((s) => s.choice === 'taken' && o.installed?.sources.includes(s.id))
    .map((s) => s.id);
  const rings = Math.min(o.enhance ?? 0, 5);
  const edge = heavy
    ? 'M-22 150L31 144Q30 389 62 452L-39 533Q-11 450 -22 150Z'
    : silk
      ? 'M-9 146Q17 270 -2 403Q-9 484 5 551Q-21 487 -12 396Q5 280 -9 146Z'
      : 'M-19 143H19L14 479L0 550L-15 480Z';
  if (o.form !== o.species)
    return (
      <svg className="heirloom" viewBox="-150 0 300 550" aria-label="炉形">
        <path
          fill="#75482f"
          stroke="#f1cd87"
          strokeWidth="6"
          d="M-90 195H90L59 239Q176 353 49 384L66 424H-66L-49 384Q-176 353-59 239Z"
        />
        <path d="M-81 278H81M-82 342H82" stroke="#e4bd7a" strokeWidth="9" />
      </svg>
    );
  if (['relic_shennian_mask','relic_venom_gourd','relic_jiuxiao_armor','relic_earth_seal'].includes(o.species)) return <Regalia o={o} bound={bound}/>;
  if (!hue)
    return o.nativeSlot === 'weapon' ? (
      <Armament item={RELIC_MAP[o.species]} />
    ) : (
      <ItemMark id={o.species} size={112} />
    );
  return (
    <svg
      className="heirloom"
      viewBox="-200 0 400 568"
      aria-hidden="true"
      data-scars={o.scars.length}
      data-sources={charged.length}
    >
      <defs>
        {[
          [bronze, 'metal'],
          [hue, 'grain'],
        ].map(([colors, key]) => (
          <linearGradient key={String(key)} id={uid + key} x2="1" y2=".02">
            {(colors as string[]).map((c, i) => (
              <stop key={i} offset={i / 5} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <clipPath id={uid + 'clip'}>
          <path d={edge} />
        </clipPath>
        <radialGradient id={uid + 'water'} cx=".32" cy=".32" r=".7">
          <stop stopColor="#d3f2dd" />
          <stop offset=".6" stopColor="#467984" />
          <stop offset="1" stopColor="#102937" />
        </radialGradient>
      </defs>
      <g stroke={gold} strokeWidth="1.2" opacity=".62" fill="none">
        {Array.from({ length: o.quality ?? 0 }, (_, i) => (
          <ellipse
            key={i}
            cx="0"
            cy="285"
            rx={90 + 18 * i}
            ry={215 + 9 * i}
            strokeDasharray="110 14 5 14"
            transform={`rotate(${i * 20 - 20} 0 285)`}
          />
        ))}
      </g>
      <g transform={mirror ? 'translate(0 95)' : ''}>
        <g transform={'scale(' + side + ' 1)'}>
          <path
            d="M-1 26C113 -10 58 97 125 126C57 119 97 19 -1 31"
            fill={bound ? '#c55539' : wood}
            stroke="#dfc78f"
            strokeWidth="1.4"
          />
          <path d="M12 25C112 -12 45 140 139 120" fill="none" stroke="#eddaab" strokeWidth="1.4" />
          <g transform={'translate(123 125) rotate(' + ((signature % 30) - 21) + ')'}>
            <path d="M0 3Q-21 38 -8 106L-3 74L-1 95L7 69L10 85Q23 31 0 3" fill={bound ? '#bb4f38' : wood} />
            {[-9, -5, 0, 6, 10].map((x) => (
              <path
                key={x}
                d={`M0 9Q${x * 2} 40 ${x} ${91 - x}`}
                fill="none"
                stroke={x === 0 ? '#ffcf85' : '#fcf5cc77'}
                strokeWidth="1.6"
              />
            ))}
            {Array.from({ length: knots }, (_, i) => (
              <circle key={i} cy={i * 10} r="6" fill={gold} stroke="#503829" />
            ))}
          </g>
        </g>
        <path d="M-11 24H11V153H-11Z" fill="#172826" stroke={gold} strokeWidth="3" />
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            transform={'translate(0 ' + (36 + i * 9) + ')'}
            d="M-11 0L11 9M11 0L-11 9"
            stroke={wood}
            strokeWidth="4"
          />
        ))}
        {o.used > 0 && (
          <g fill={gold} transform="translate(-12 50)">
            {Array.from({ length: Math.min(4, 1 + Math.floor(Math.log10(o.used))) }, (_, i) => (
              <rect key={i} x="-3" y={i * 13} width="6" height="6" transform={`rotate(45 0 ${i * 13 + 3})`} />
            ))}
          </g>
        )}
        <path d="M0 6L19 23L13 39H-13L-19 23Z" fill={gold} />
        <path d="M0 12L10 23L0 34L-10 23Z" fill={wood} />
        {Array.from({ length: rings }, (_, i) => (
          <rect key={i} x="-14" y={121 - i * 14} width="28" height="7" rx="3" fill={gold} />
        ))}
      </g>
      {mirror ? (
        <g transform="translate(0 325)">
          <circle r="145" fill={gold} />
          <circle r="134" fill={wood} />
          <circle r="115" fill={link('water')} stroke={gold} strokeWidth="6" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + i * 30 + ')'}
              d="M-19 -124Q0 -150 19 -124Q0 -130 -19 -124"
              fill={gold}
            />
          ))}
          <path d="M-99 40Q-60 -7 -14 28L46 -41L104 33Q21 80-99 40" fill="#174654" />
          <path d="M-72 57H65M-33 67H43M13 77H56" stroke="#b3dfc9" strokeWidth="2" />
        </g>
      ) : (
        <>
          <path d={edge} fill={wood} stroke="#fbe5ba" strokeWidth="2" />
          <g clipPath={link('clip')}>
            {bamboo && (
              <>
                {[-14, -10, -8, 3, 5, 11, 15].map((x) => (
                  <path
                    key={x}
                    d={`M${x} 145q${x % 4} 58 0 105t0 130t-2 153`}
                    stroke="#102f2a88"
                    fill="none"
                  />
                ))}
                {[227, 324, 442].map((y) => (
                  <g key={y} transform={'translate(0 ' + y + ')'}>
                    <path d="M-19 -3 Q0 4 19 -3V3Q0 9 -19 3Z" fill={gold} />
                    <path d="M-20 6Q0 12 20 6" stroke="#1d422d" strokeWidth="3" fill="none" />
                  </g>
                ))}
              </>
            )}
            {heavy && (
              <>
                <path fill="#191e27" d="M-19 175L16 190L40 441L-29 519Z" />
                <path stroke={gold} strokeWidth="4" fill="none" d="M-11 218L6 237V404L-8 426Z" />
                {[188, 204, 220].map((y) => (
                  <circle key={y} cx="-11" cy={y} r="6" fill={gold} />
                ))}
              </>
            )}
            <path d="M-2 156L2 168L0 536Z" fill="#faf8cf" opacity=".8" />
          </g>
          {silk &&
            [-1, 1].map((x) => (
              <path
                key={x}
                transform={'scale(' + x + ' 1)'}
                d="M0 141C93 331 -95 327 0 537Q-67 363 19 295Q34 211 0 141"
                fill="#a1ede633"
                stroke="#b8eeef"
                strokeWidth="1.8"
              />
            ))}
          {[-1, 1].map((x) => (
            <g key={x} transform={'translate(0 143) scale(' + x + ' 1)'}>
              <path
                d={heavy ? 'M0 -13L72 -22L89 6L65 16L27 6L0 29Z' : 'M0 -11Q54 -6 78 -33Q65 7 26 11L0 38Z'}
                fill={gold}
                stroke="#472b1a"
              />
              <path d="M7 -4Q52 2 68 -19Q49 9 9 7" fill={wood} />
              {bamboo && <path d={leaf} transform="translate(17 -9)" fill={wood} stroke="#d1dc86" />}
              {Array.from({ length: o.stars - 1 }, (_, i) => (
                <path
                  key={i}
                  d={leaf}
                  transform={`translate(${22 + i * 8} 6) rotate(${115 - i * 15}) scale(.65)`}
                  fill={gold}
                />
              ))}
            </g>
          ))}
        </>
      )}
      <g transform={'translate(0 ' + (mirror ? 325 : 143) + ')'}>
        <path d="M0 -26L24 0L0 33L-24 0Z" fill={gold} stroke="#5d4533" strokeWidth="2" />
        <path d="M0 -18L16 0L0 23L-16 0Z" fill={bound ? '#92362a' : wood} />
        {bound && (
          <g fill="none" stroke="#ffe4a2" strokeWidth="2.5">
            <path d="M0 -13V16M-7 -4H7L-6 7H6" />
            <circle r="31" strokeDasharray="36 13" />
          </g>
        )}
      </g>
      {o.scars.map((s, i) => (
        <g
          key={s.id}
          transform={
            mirror
              ? `translate(0 325) rotate(${i * 40}) translate(0 -85)`
              : `translate(0 ${203 + i * 34}) scale(${i % 2 ? -1 : 1} 1)`
          }
        >
          <path d="M-17 -8L4 0L-4 3L14 9M4 0L8 -5" stroke="#162321" strokeWidth="5" fill="none" />
          <path
            d="M-17 -8L4 0L-4 3L14 9M4 0L8 -5"
            stroke={s.choice === 'taken' ? '#ffcf63' : '#ded7ba'}
            strokeWidth="2.4"
            fill="none"
          />
          {charged.includes(s.id) && (
            <path d="M14 9L39 17L31 8L54 13L43 -8L84 6L45 -1L62 18L35 13L45 23Z" fill="#ffe8a0" />
          )}
        </g>
      ))}
    </svg>
  );
}
