import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { Check, Flag, Flame, LockKeyhole, ShieldAlert } from 'lucide-react';
import { SPIRIT_VEINS } from '../../data/sect';
import type { SectState } from '../../types/longLife';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import { InkGlyph } from './InkGlyph';

const VIEW = { width: 600, height: 240 };

const LOCATIONS: Readonly<Record<string, readonly [number, number]>> = {
  jade_spring: [60, 62], ember_valley: [112, 104], bamboo_glen: [60, 154], misty_ford: [112, 196],
  dragon_crown: [211, 65], eastern_tide: [257, 109], western_gold: [211, 156], vermilion_steppe: [257, 198],
  cloud_seat: [357, 60], thunder_ridge: [405, 104], nine_horizons: [357, 154], emerald_abyss: [405, 196],
  broken_tide: [504, 65], sword_grave_rift: [552, 109], nether_crossroads: [504, 156], taixuan_apex: [552, 198],
};

const TIER_BANDS = [
  { label: '近山', x: 86 },
  { label: '九州', x: 234 },
  { label: '仙脉', x: 381 },
  { label: '祖脉', x: 528 },
] as const;

export function SpiritVeinMap({
  sect,
  selected,
  invadedVeinId,
  canContest,
  onSelect,
}: {
  sect: SectState;
  selected: string;
  invadedVeinId?: string | null;
  canContest: (id: string) => boolean;
  onSelect: (id: string) => void;
}) {
  const id = useId();
  const mapRef = useRef<HTMLDivElement>(null);
  const flash = useMilestoneFlash(sect.controlledVeins.join('|'));
  const owned = new Set(sect.controlledVeins);
  const available = new Set(SPIRIT_VEINS.filter(({ id }) => canContest(id)).map(({ id }) => id));

  useEffect(() => {
    const map = mapRef.current;
    const scroller = map?.parentElement;
    if (!map || !scroller || scroller.scrollWidth <= scroller.clientWidth + 4) return;
    const focusId = invadedVeinId ?? (selected || SPIRIT_VEINS.find((v) => available.has(v.id))?.id) ?? 'jade_spring';
    const loc = LOCATIONS[focusId];
    if (!loc) return;
    const targetX = (loc[0] / VIEW.width) * map.scrollWidth - scroller.clientWidth * 0.45;
    scroller.scrollLeft = Math.max(0, Math.min(scroller.scrollWidth - scroller.clientWidth, targetX));
  }, []);

  return (
    <div ref={mapRef} className="vein-map vein-map-v6" data-guide="sect-map" aria-label="九州灵脉版图" tabIndex={-1}>
      <svg className="vein-landscape" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-ridge`} x2="0" y2="1">
            <stop stopColor="#5d807a" stopOpacity=".34" />
            <stop offset="1" stopColor="#253e42" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <circle cx="512" cy="70" r="40" fill="#c59d68" fillOpacity=".12" />
        <path
          d="M0 170 Q28 159 50 133 Q54 126 62 130 L93 144 Q126 115 153 91 Q160 83 168 93 L190 112 226 93 Q253 110 274 131 L343 64 Q361 69 378 93 L398 77 Q418 53 444 15 Q450 9 459 23 L493 65 517 50 Q563 83 600 149 V240 H0Z"
          fill={`url(#${id}-ridge)`}
          stroke="#99b6a4"
          strokeOpacity=".21"
        />
        <path
          d="M0 199 Q35 181 61 157 Q66 154 74 161 L104 178 141 163 167 186 Q203 150 231 124 L263 147 290 135 Q314 161 335 187 L373 171 416 190 Q446 161 474 134 L536 169 551 157 600 192 V240 H0Z"
          fill="#345a55"
          fillOpacity=".20"
          stroke="#8cc0a8"
          strokeOpacity=".21"
        />
        <path
          d="M0 214q100-25 199-5t191-6 210 2M22 225q79-17 157-4t192-4 203 3M141 234q154-9 270-4"
          fill="none"
          stroke="#a7c2aa"
          strokeOpacity=".23"
          strokeLinecap="round"
        />
      </svg>
      <svg className="vein-routes" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="none" aria-hidden="true">
        {SPIRIT_VEINS.flatMap((vein) =>
          vein.prerequisite.map((prior) => {
            const from = LOCATIONS[prior];
            const to = LOCATIONS[vein.id];
            return (
              <path
                key={`${prior}-${vein.id}`}
                className="vein-route"
                data-open={owned.has(prior) && available.has(vein.id)}
                data-held={owned.has(prior) && owned.has(vein.id)}
                d={`M${from[0]} ${from[1]} Q${from[0] * 0.35 + to[0] * 0.65} ${from[1]} ${to[0]} ${to[1]}`}
              />
            );
          }),
        )}
      </svg>

      <div className="vein-tier-headers" aria-hidden="true">
        {TIER_BANDS.map((band) => (
          <span key={band.label} style={{ left: `${(band.x / VIEW.width) * 100}%` }}>{band.label}</span>
        ))}
      </div>

      {SPIRIT_VEINS.map((vein) => {
        const [x, y] = LOCATIONS[vein.id];
        const invaded = invadedVeinId === vein.id;
        const contested = sect.expedition?.veinId === vein.id && sect.expedition.contested;
        const marching = sect.expedition?.veinId === vein.id;
        const held = owned.has(vein.id);
        const variant = invaded
          ? 'contested'
          : held
            ? 'held'
            : contested
              ? 'contested'
              : marching
                ? 'marching'
                : available.has(vein.id)
                  ? 'available'
                  : 'closed';
        const label = invaded
          ? '外宗来犯'
          : { held: '已占', contested: '强敌', marching: '出征', available: '可争', closed: '未通' }[variant];
        const Icon = invaded ? Flame : held ? Check : contested ? ShieldAlert : marching ? Flag : variant === 'available' ? null : LockKeyhole;
        return (
          <button
            type="button"
            key={vein.id}
            data-guide={`sect-node-${vein.id}`}
            data-state={variant}
            data-tier={vein.tier}
            className={`vein-node ${invaded ? 'is-invaded' : ''} ${held && vein.id === sect.controlledVeins.at(-1) ? flash : ''}`}
            style={{ left: `${(x / VIEW.width) * 100}%`, top: `${(y / VIEW.height) * 100}%` } as CSSProperties}
            aria-pressed={vein.id === selected}
            onClick={() => onSelect(vein.id)}
          >
            <span className="vein-crest">
              <InkGlyph kind="peak" tone={invaded || contested ? 'red' : held ? 'gold' : 'jade'} />
              {Icon && <Icon size={12} className="vein-state-icon" aria-hidden="true" />}
            </span>
            <strong>{vein.name}</strong>
            <span className="vein-status">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
