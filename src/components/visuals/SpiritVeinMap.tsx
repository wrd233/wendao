import { useId, type CSSProperties } from 'react';
import { Check, Flag, Flame, LockKeyhole, ShieldAlert } from 'lucide-react';
import { SPIRIT_VEINS } from '../../data/sect';
import type { SectState } from '../../types/longLife';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import { InkGlyph } from './InkGlyph';

const VIEW = { width: 600, height: 240 };

const LOCATIONS: Readonly<Record<string, readonly [number, number]>> = {
  // 一阶 · 近山
  jade_spring: [54, 124],
  ember_valley: [154, 56],
  bamboo_glen: [156, 186],
  // 二阶 · 九州
  western_gold: [286, 42],
  dragon_crown: [292, 124],
  eastern_tide: [292, 198],
  // 三阶 · 仙脉
  thunder_ridge: [428, 64],
  cloud_seat: [428, 178],
  nine_horizons: [544, 122],
};

const TIER_BANDS = [
  { label: '近山', x: 105 },
  { label: '九州', x: 292 },
  { label: '仙脉', x: 486 },
] as const;

export function SpiritVeinMap({
  sect,
  selected,
  invadedVeinId,
  onSelect,
}: {
  sect: SectState;
  selected: string;
  invadedVeinId?: string | null;
  onSelect: (id: string) => void;
}) {
  const id = useId();
  const flash = useMilestoneFlash(sect.controlledVeins.join('|'));
  const owned = new Set(sect.controlledVeins);
  return (
    <div className="vein-map vein-map-v6" data-guide="sect-map" aria-label="九州灵脉版图" tabIndex={-1}>
      <svg className="vein-landscape" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-ridge`} x2="0" y2="1">
            <stop stopColor="#5d807a" stopOpacity=".48" />
            <stop offset="1" stopColor="#253e42" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <circle cx="512" cy="70" r="40" fill="#c59d68" fillOpacity=".12" />
        <line x1="215" y1="16" x2="215" y2="226" stroke="#c5a467" strokeOpacity=".13" strokeDasharray="3 5" />
        <line x1="364" y1="16" x2="364" y2="226" stroke="#c5a467" strokeOpacity=".13" strokeDasharray="3 5" />
        <path
          d="M0 166 55 127l39 15 65-55 31 25 36-19 49 39 68-68 35 29 20-16 49-66 46 54 24-15 83 99v93H0z"
          fill={`url(#${id}-ridge)`}
          stroke="#99b6a4"
          strokeOpacity=".21"
        />
        <path
          d="M0 199 63 155l41 23 37-15 26 23 64-63 32 24 27-12 45 52 38-16 43 19 57-59 63 38 15-12 49 34v52H0z"
          fill="#345a55"
          fillOpacity=".28"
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
        {SPIRIT_VEINS.flatMap((vein) =>
          vein.prerequisite.map((prior) => {
            const from = LOCATIONS[prior];
            const to = LOCATIONS[vein.id];
            if (!from || !to) return null;
            return (
              <path
                key={`${prior}-${vein.id}`}
                className="vein-route"
                data-open={owned.has(prior)}
                data-held={owned.has(vein.id)}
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
        const [x, y] = LOCATIONS[vein.id] ?? [300, 120];
        const invaded = invadedVeinId === vein.id;
        const contested = sect.expedition?.veinId === vein.id && sect.expedition.contested;
        const marching = sect.expedition?.veinId === vein.id;
        const held = owned.has(vein.id);
        const available = vein.prerequisite.every((prior) => owned.has(prior));
        const variant = invaded
          ? 'contested'
          : held
            ? 'held'
            : contested
              ? 'contested'
              : marching
                ? 'marching'
                : available
                  ? 'available'
                  : 'closed';
        const label = invaded
          ? '外宗来犯'
          : { held: '已占', contested: '强敌', marching: '出征', available: '可争', closed: '未通' }[variant];
        const Icon = invaded ? Flame : held ? Check : contested ? ShieldAlert : marching ? Flag : available ? null : LockKeyhole;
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
