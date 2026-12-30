import { lazy, Suspense } from 'react';
import type { ItemRef } from '../../engine/itemCatalog';
import { useId, type CSSProperties, type ReactNode } from 'react';
import type { ArchetypeTag, CaveBuildingConfig, HerbConfig, RelicConfig } from '../../types/game';

const PIGMENTS = {
  jade: ['#c4ecd1', '#5fa695', '#1f4848'],
  gold: ['#fae2a4', '#ba8b4d', '#54392a'],
  frost: ['#e2edf1', '#7da9c0', '#334765'],
  red: ['#ffd2a2', '#b65f4e', '#582f37'],
  violet: ['#e9cdff', '#a17cbf', '#49345e'],
  bone: ['#ede6ca', '#a2a589', '#384d4b'],
};

export type InkTone = keyof typeof PIGMENTS;

const ART = {
  grass: <><path d="M31 52c1-14 5-32 15-42-1 15-4 24-12 31M31 46C22 38 13 33 11 21c13 0 21 9 22 17M33 43c9-10 15-12 23-11-6 10-14 14-24 16" /><path className="glyph-detail" d="M29 51q0-16-13-25m17 18 10-28m-8 27 15-7M18 53q13-4 27 0" /></>,
  vine: <><path d="M17 52q2-14 20-20t7-17q-7-7-14 1-4 5 2 10 7 4 16-5" fill="none" strokeWidth="3.8" /><path d="M23 43Q10 44 8 32q12-3 17 7zm12-10q-3-13 8-17 5 9-4 15zm5 1q11-8 17-2-3 10-17 7z" /><path className="glyph-detail" d="m17 49-7 4m27-20-1 10m14-25 7 1" /></>,
  root: <><path d="M28 25q-7 4-7 15t-7 11q13 1 17-10 1 9-2 15 11-3 11-14 6 8 12 7-5-6-6-14-2-8-9-9zM32 27Q19 24 16 15q13-1 16 9 0-11 9-16 5 9-4 17 8-8 16-4-5 7-17 7" /> <path className="glyph-detail" d="M26 31q6 5 7 10m3-11 4 6m-12 7 7-3" /></>,
  lotus: <><path d="M12 33q10-3 20 5 10-8 21-5-4 12-21 13-16-1-20-13zM32 39Q18 27 31 11q15 14 1 28zm-4-3Q12 32 16 19q11 1 15 14m5 3q16-4 12-17-10 1-15 14" /><path className="glyph-detail" d="M32 44v7m-15 1q16-5 29 0M32 20v13" /></>,
  bell: <><path className="glyph-detail" d="M23 55c2-18 0-37 13-41q11-3 12 11M24 45q-7-12-13-12m14 13q10-6 16-5" /><path d="M36 22q4-7 11-3l7 11q-10 7-18-3zM14 24q6-8 13-4l2 11q-10 7-16-1zM17 48q8-1 8 5-9 1-12-5z" /><path className="glyph-detail" d="m17 30 8 1m15-4 9 4" /></>,
  fungus: <><path d="M24 32h17l-4 18q-4 5-10 1l-2-9zM10 33q4-16 22-20 15-2 24 14l-3 9q-22-7-43 3z"/><path className="glyph-detail" d="M30 35v13m-9-23 2-5m10 6 3-8m7 10 3-5M14 33q16-6 37 0" /></>,
  reed: <><path d="M31 54V16q13 0 15-10 7 12-8 20v10q11-12 17-8-3 10-19 16l-2 10zM30 41q-13-5-18-19 14 6 20 14" /><path className="glyph-detail" d="m33 34 6-14m-6 19-16-14m26-8 6-6" /></>,
  bottle: <><path d="M25 8h14l3 7-4 3v10q13 7 13 16-1 10-18 11T13 44q0-9 13-16V18l-4-3z" /><path className="glyph-detail" d="M26 17h12m-12 9h12m-20 14q13-6 28 0M19 46q2 5 10 6" /><path d="m32 37 7 7-7 7-7-7z" className="glyph-rune" /></>,
  sword: <><path d="m25 38 9 8-4 4-5-3-8 9-5-1 1-6 8-7-3-5 4-4zM29 38 47 13l10-6-4 12-23 23z" /><path className="glyph-detail" d="M31 36 49 16m-34 37 9-11M39 17q10-7 18-9" /><path className="glyph-rune" d="m49 14 4-3-2 5z" /></>,
  gourd: <><path d="M28 13q1-5 10-7l1 4-5 5q13 4 11 13l-3 8q11 9 6 16-9 9-26 4-11-4-6-15l9-10q-9-10 3-18z" /><path className="glyph-detail" d="M24 18q9 2 14-1m-14 13q12 4 19-3m-18 6q10 5 17 1m-23 13q3 8 12 8M38 7q-2-4-7-3" /><path className="glyph-rune" d="M32 39q8 6 1 13-6-3-5-7z" /></>,
  disc: <><ellipse cx="32" cy="35" rx="24" ry="17" /><path d="m32 17 19 18-19 18-19-18z" fill="none" /><circle cx="32" cy="35" r="10" className="glyph-detail" /><path className="glyph-detail" d="M8 35h48M32 18v34m-17-7 35-20m-35 0 34 20" /><path className="glyph-rune" d="m32 29 6 6-6 6-6-6z" /></>,
  seal: <><path d="m13 37 29-5 12 8-30 7zM13 37v11l11 8V47m0 9 30-7v-9M24 33q-5-9 0-14c3-3 3-7 8-8 8-2 10 6 7 12 5 2 5 6 2 10z" /><path className="glyph-detail" d="m28 24 2-7 6-2m-14 24 8 4 15-4m-18 12 22-5" /></>,
  cosmos: <>
    <path d="m11 42 22-9 20 9-20 9zM11 42v9l22 8 20-9v-8M33 51v8" />
    <circle cx="32" cy="25" r="16" fillOpacity=".72" />
    <ellipse cx="32" cy="24" rx="25" ry="8" transform="rotate(-25 32 24)" className="glyph-detail" />
    <path d="m32 16 2.5 6.5L41 25l-6.5 2.5L32 34l-2.5-6.5L23 25l6.5-2.5z" className="glyph-rune" />
    <path d="m13 17 3 1.5-3 1.5-1.5-1.5zm36 13 4 1-2 3-2-1zM21 8l2 1-1 3-2-2z" className="glyph-rune" />
    <path d="m19 48 7 3m14 0 6-3" className="glyph-detail" />
  </>,
  sigil: <>
    <path d="M32 7 52 18v28L32 57 12 46V18z" fillOpacity=".7" />
    <path d="m32 14 13 8v20l-13 8-13-8V22zm0 4v28m-12-18h24" className="glyph-detail" />
    <path d="m32 21 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" className="glyph-rune" />
    <path d="m12 18 7 4m26 0 7-4m-7 24 7 4m-40 0 7-4" className="glyph-detail" />
  </>,
  heavenGate: <>
    <path d="M5 45 15 31l5 4 6-20 7 12 7-16 9 23 5-3 5 14-7 8H12z" fillOpacity=".52" />
    <path d="M15 24h34l-5-5-6 1-6-9-6 9-6-1zM18 26h5v22h-5zm23 0h5v22h-5zM13 49h38l4 6H9z" />
    <path d="M26 48V34a6 6 0 0 1 12 0v14zm3 1v-13m6 13v-13M13 45h6m27 0h6" className="glyph-detail" />
    <path d="m32 4 2 4-2 3-2-3zm15 5 4 2-4 1-1-1zm-29-1 2 2-2 3-2-3z" className="glyph-rune" />
  </>,
  book: <><path d="m13 14 33-5 8 7-4 35-32 5-7-6zM13 14l7 7 34-5M20 21l-2 35" /><path className="glyph-detail" d="m23 25 22-4-2 25-22 4zm5 7 11-2m-11 7 6-1m-19-12-6-1m6 9-6-1m5 9-6-1m16 11 21-3" /></>,
  spring: <><path d="M8 41q1-16 24-19 19-1 25 15-1 13-25 15-20 0-24-11z" /><path className="glyph-detail" d="M11 40q20-8 41-3m-33 5q15-4 22 0m-29 3q20 7 39-4M24 35l-3-20 10 6 6-12 5 21" /><path d="m25 34 6-16 9 13-8 8z" /></>,
  field: <><path d="m7 37 25-15 25 15-25 15zM7 37v7l25 13 25-13v-7" /><path className="glyph-detail" d="m14 34 26 14m-19-19 26 15m-24 3 26-16M32 44V27" /><path d="M32 33q-12-4-11-14 10 0 11 10 2-11 11-12-1 11-11 16" /></>,
  hearth: <><path d="m10 31 23-12 21 13-22 13zM10 31v10l22 15 22-13V32M32 45v10" /><path d="M22 34q-3-9 8-14 6-3 7-12 8 8 3 17 8-1 8 7-9 10-26 2z" /><path className="glyph-detail" d="m16 38 15 10 17-9M30 35q10-5 7-12" /></>,
  mat: <><path d="M11 32q17-17 43 0v9q-9 14-40 8-7-3-3-17zM10 34q10 13 44-1" /><path className="glyph-detail" d="M17 30q13 7 30-1m-27 13 3 9m8-8v9m8-9-1 8m7-11-1 9" /><path className="glyph-rune" d="m26 31 6-5 7 4-7 5z" /></>,
  pool: <><path d="m10 39 22-11 23 12-23 13zM10 39v7l22 11 23-11v-6" /><path className="glyph-detail" d="m18 41 16 8 13-8m-24-2 10 5 9-4" /><path d="m29 41 2-22-4-1 1-4 5 2 8-11 2 9-7 7 5 2-2 4-4-2-3 17z" /></>,
  pavilion: <>
    <path d="M9 27q11-5 23-16 12 11 23 16l-6 4H15zm4 10q9-3 19-9 10 6 19 9l-5 3H18z" />
    <path d="M19 40h26v13H19zM14 53h36l3 4H11z" />
    <path className="glyph-detail" d="M23 40v13m18-13v13M32 11V6m-19 25 2 6m36-6-2 6" />
    <path className="glyph-rune" d="m32 23 3 12-3 11-3-11zM14 38l2 4-2 2-2-2zm36 0 2 4-2 2-2-2z" />
  </>,
  thunderPillar: <>
    <path d="M23 54 27 18h10l4 36zm-8 0h34l3 4H12zM25 18l7-11 7 11z" />
    <path className="glyph-detail" d="M25 28h14m-15 9h16m-17 9h18M17 18l-6 7 7 3-6 8m35-18 6 7-7 3 6 8" />
    <path className="glyph-rune" d="m34 15-7 13h6l-5 14 11-16h-6z" />
  </>,
  observatory: <>
    <path d="M12 50h40l4 6H8zm6-7h28l3 7H15z" />
    <circle cx="32" cy="26" r="14" fillOpacity=".35" />
    <ellipse cx="32" cy="26" rx="20" ry="7" transform="rotate(-24 32 26)" className="glyph-detail" />
    <ellipse cx="32" cy="26" rx="18" ry="6" transform="rotate(28 32 26)" className="glyph-detail" />
    <path className="glyph-detail" d="M32 10v32M22 43l10-5 10 5" />
    <path className="glyph-rune" d="m32 20 2.5 4.5L39 26l-4.5 2L32 33l-2.5-5L25 26l4.5-1.5zM13 13l2 1-1 3-2-2zm37 3 2 1-1 3-2-2z" />
  </>,
  basin: <>
    <path d="M11 31h42q-2 17-13 21H24Q13 48 11 31zm7 21h28l3 5H15z" />
    <path d="M17 31q4-9 11-9t8 9m-4-2q5-11 13-9 6 2 6 11" />
    <path className="glyph-detail" d="M10 31q-4 3-1 8 3 3 6 1m39-9q4 3 1 8-3 3-6 1M17 39q15 5 30 0" />
    <path className="glyph-rune" d="m32 11 3 5-3 5-3-5zm-11 6 2 3-2 3-2-3zm22 0 2 3-2 3-2-3z" />
  </>,
  stele: <>
    <path d="M20 50V17q12-9 24 0v33zm-6 0h36l4 6H10z" />
    <path className="glyph-detail" d="M24 21v24m16-24v24M24 21q8-4 16 0m-11 7h6m-7 6h8m-7 6h6" />
    <path className="glyph-rune" d="m32 14 3 4-3 4-3-4zM14 36q-5-5 0-10m36 10q5-5 0-10" />
  </>,
  monolith: <>
    <path d="M23 53 27 11l5-5 5 5 4 42zm-9 0h36l3 4H11z" />
    <circle cx="32" cy="27" r="19" className="glyph-detail" strokeDasharray="3 3" />
    <circle cx="32" cy="27" r="12" className="glyph-detail" />
    <path className="glyph-rune" d="m32 16 4 11-4 11-4-11zm-19 11 4-2 2 2-2 2zm38 0-4-2-2 2 2 2z" />
  </>,
  banner: <>
    <path d="M17 9h4v48h-4zM21 13l28 6-9 10 10 11-29-2z" />
    <path className="glyph-detail" d="M19 6v5M25 22q9 2 15-1m-15 7q10 3 17 0M13 55h12" />
    <path className="glyph-rune" d="m31 20 4 5-4 6-4-6zm16-6 3 2-2 4-2-2zm4 28 3 2-3 3-2-2z" />
  </>,
  jadePool: <>
    <path d="M9 39q2-13 23-15 21 2 23 15-3 13-23 15-20-2-23-15z" />
    <path d="M16 37q8-7 16-7t16 7q-8 7-16 7t-16-7z" fillOpacity=".55" />
    <path className="glyph-detail" d="M22 25q-2-7 3-11m7 9q-2-8 3-13m7 15q-2-7 3-11M15 44q17 6 34 0" />
    <path className="glyph-rune" d="m32 31 5 6-5 5-5-5z" />
  </>,
  moonPool: <>
    <path d="M7 43q4-11 25-12 21 1 25 12-4 11-25 12Q11 54 7 43z" />
    <path d="M36 11a12 12 0 1 0 10 18 9 9 0 1 1-10-18z" />
    <path className="glyph-detail" d="M14 42q18-5 36 0m-28 5q10 3 20 0M16 35q7-5 15 0 8-5 16 0" />
    <path className="glyph-rune" d="m20 17 2 4 4 2-4 2-2 4-2-4-4-2 4-2zm28 24 4 2-4 2-4-2z" />
  </>,
  baguaFurnace: <>
    <path d="M17 26h30l4 11-7 11H20l-7-11zm4 22-4 8h5l3-8zm17 0 3 8h5l-4-8zm-8 0v8h4v-8zM21 26l4-7h14l4 7z" />
    <path className="glyph-detail" d="M14 32q-5 0-5 5t6 5m35-10q5 0 5 5t-6 5M24 34h16m-14 6h12" />
    <path className="glyph-rune" d="M32 7q6 5 3 11-3-3-3-6-3 3-3 6-3-6 3-11zm0 23 5 5-5 5-5-5z" />
  </>,
  swordTomb: <>
    <path d="M7 53q11-18 25-20 14 2 25 20z" />
    <path d="m30 41 1-29 2-5 2 5 1 29zm-11 4-6-23 3-4 4 3 5 22zm26 0 6-23-3-4-4 3-5 22z" />
    <path className="glyph-detail" d="M25 26h14M13 29l9-2m29 2-9-2M15 49q17-7 34 0" />
    <path className="glyph-rune" d="m32 6 3 4-3 4-3-4zm-17 9 2 3-2 3-2-3zm34 0 2 3-2 3-2-3z" />
  </>,
  figure: <><path d="M22 24q4-5 6-12h9l7 11-4 4-15 1zM24 26q-4 8 9 13 10-4 8-12M30 15v-7l7 2 1 8zM24 35l-13 8-6 10q23 9 53 0l-9-11-14-7-5 7z" /><path className="glyph-detail" d="M23 24q10 3 20 0m-13 18 6 4-8 10m-5-14-5 10m23-10 4 10" /></>,
  charm: <><path className="glyph-detail" d="M32 13q-10-6 1-10 10 6-1 10m0 39v8m-3-5-3 5m9-5 3 5" /><path d="M32 11q17 3 19 20-1 14-19 23Q13 44 13 29q3-14 19-18z" /><path className="glyph-detail" d="M32 18q11 2 13 13-2 10-13 16-12-7-13-18 3-9 13-11z" /><path className="glyph-rune" d="m32 22 3 7 7 3-7 3-3 8-3-8-7-3 7-3z" /></>,
  peak: <><path d="M7 46 21 25l7 5 10-19 19 36-7 6-39-1z" /><path className="glyph-detail" d="m18 44 9-14 7 2 4-21m0 21 4-6 10 17M12 50q17-6 39 1" /></>,
  scroll: <><path d="M15 14h34l5 6-1 23-6 6H17l-7-6V20z" /><path className="glyph-detail" d="M15 16q9 4 0 10m32-10q-7 4 1 10M19 27h22m-23 5h21m-21 6h14m-16 8h31" /><path className="glyph-rune" d="M37 34h8v8h-8z" /></>,
} satisfies Record<string, ReactNode>;

export type GlyphKind = keyof typeof ART;
const ItemMark = lazy(()=>import('../ItemMark').then(m=>({default:m.ItemMark})));
export interface GlyphSpec { item?: ItemRef; kind: GlyphKind; tone: InkTone }

const herbKinds: Readonly<Record<string, GlyphKind>> = {
  corrosive_vine: 'vine', crimson_ginseng: 'root', scorpion_grass: 'vine', ancient_star_lotus: 'lotus',
  jade_dew_orchid: 'bell', nether_lotus: 'lotus', star_purple_lingzhi: 'fungus', snowbell: 'bell',
  thunder_fungus: 'fungus', black_jade_scales: 'root', frost_pollen: 'lotus',
  moon_spirit_rice: 'reed',
};
const elementTones = { metal: 'bone', wood: 'jade', water: 'frost', fire: 'red', earth: 'gold', none: 'bone' } as const;
export const archetypeTones: Record<ArchetypeTag, InkTone> = { sword: 'frost', poison: 'violet', formation: 'jade', thunder: 'red', universal: 'gold' };
const buildings: Record<CaveBuildingConfig['role'], GlyphKind> = { qi: 'spring', farm: 'field', furnace: 'hearth', spirit: 'mat', pool: 'pool', pocket: 'cosmos' };
const buildingById: Readonly<Record<string, GlyphSpec>> = {
  wind_bell_pavilion: { kind: 'pavilion', tone: 'frost' },
  thunder_pavilion: { kind: 'thunderPillar', tone: 'red' },
  celestial_observatory: { kind: 'observatory', tone: 'gold' },
  treasure_basin: { kind: 'basin', tone: 'gold' },
  soul_stele: { kind: 'stele', tone: 'violet' },
  aura_monolith: { kind: 'monolith', tone: 'gold' },
  bane_banner: { kind: 'banner', tone: 'violet' },
  jade_temper_pool: { kind: 'jadePool', tone: 'jade' },
  taiyin_pool: { kind: 'moonPool', tone: 'frost' },
  bagua_furnace: { kind: 'baguaFurnace', tone: 'red' },
  sword_tomb: { kind: 'swordTomb', tone: 'bone' },
};

export function herbGlyph(herb: HerbConfig): GlyphSpec {
  return { item: { kind: 'herb', id: herb.id }, kind: herbKinds[herb.id] ?? 'grass', tone: elementTones[herb.element] };
}

export function relicGlyph(relic: RelicConfig): GlyphSpec {
  return { item: { kind: 'relic', id: relic.id }, kind: 'charm', tone: archetypeTones[relic.archetype] };
}

export function buildingGlyph(building: CaveBuildingConfig): GlyphSpec {
  const base = buildingById[building.id] ?? {
    kind: buildings[building.role],
    tone: building.role === 'pocket' ? 'violet' : elementTones[building.element],
  };
  return { ...base, item: { kind: 'blueprint', id: building.id } };
}

export function InkGlyph({ item, kind, tone, className = '' }: GlyphSpec & { className?: string }) {
  const id = useId();
  if(item) return <Suspense fallback={<span className={'ink-glyph '+className}/>}>
    <ItemMark {...item} size={48} className={'ink-glyph '+className}/>
  </Suspense>;
  const [light, ink, shade] = PIGMENTS[tone];
  return (
    <svg viewBox="0 0 64 64" className={`ink-glyph ${className}`} aria-hidden="true" style={{ '--glyph-highlight': light } as CSSProperties}>
      <defs>
        <linearGradient id={id} x1=".1" x2=".85" y1=".08" y2="1">
          <stop stopColor={light} /><stop offset=".48" stopColor={ink} /><stop offset="1" stopColor={shade} />
        </linearGradient>
      </defs>
      <path d="M6 47q6-12 17-23T52 14m-3 41q7-1 10-9M9 53q9 4 19 6" fill="none" stroke={ink} opacity=".24" strokeWidth="1.2" strokeLinecap="round" />
      <g fill={`url(#${id})`} stroke={light} strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">{ART[kind]}</g>
    </svg>
  );
}
