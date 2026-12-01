import { useId, type CSSProperties } from 'react';
import { Check, Flag, LockKeyhole, ShieldAlert } from 'lucide-react';
import { SPIRIT_VEINS } from '../../data/sect';
import type { SectState } from '../../types/longLife';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import { InkGlyph } from './InkGlyph';

const VIEW = { width: 600, height: 240 };
const LOCATIONS: Readonly<Record<string, readonly [number, number]>> = {
  jade_spring: [108, 144], ember_valley: [270, 54], bamboo_glen: [282, 166], dragon_crown: [482, 105],
};

export function SpiritVeinMap({ sect, selected, onSelect }: { sect: SectState; selected: string; onSelect: (id: string) => void }) {
  const id = useId();
  const flash = useMilestoneFlash(sect.controlledVeins.join('|'));
  const owned = new Set(sect.controlledVeins);
  return (
    <div className="vein-map" data-guide="sect-map" aria-label="灵脉版图" tabIndex={-1}>
      <svg className="vein-landscape" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-ridge`} x2="0" y2="1">
            <stop stopColor="#5d807a" stopOpacity=".48" />
            <stop offset="1" stopColor="#253e42" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <circle cx="487" cy="70" r="40" fill="#c59d68" fillOpacity=".12" />
        <path d="M0 166 55 127l39 15 65-55 31 25 36-19 49 39 68-68 35 29 20-16 49-66 46 54 24-15 83 99v93H0z"
          fill={`url(#${id}-ridge)`} stroke="#99b6a4" strokeOpacity=".21" />
        <path d="M0 199 63 155l41 23 37-15 26 23 64-63 32 24 27-12 45 52 38-16 43 19 57-59 63 38 15-12 49 34v52H0z"
          fill="#345a55" fillOpacity=".28" stroke="#8cc0a8" strokeOpacity=".21" />
        <path d="M0 214q100-25 199-5t191-6 210 2M22 225q79-17 157-4t192-4 203 3M141 234q154-9 270-4"
          fill="none" stroke="#a7c2aa" strokeOpacity=".23" strokeLinecap="round" />
        {SPIRIT_VEINS.flatMap((vein) => vein.prerequisite.map((prior) => {
          const from = LOCATIONS[prior];
          const to = LOCATIONS[vein.id];
          return <path key={`${prior}-${vein.id}`} className="vein-route" data-open={owned.has(prior)} data-held={owned.has(vein.id)}
            d={`M${from[0]} ${from[1]} Q${from[0] * .35 + to[0] * .65} ${from[1]} ${to[0]} ${to[1]}`} />;
        }))}
      </svg>
      {SPIRIT_VEINS.map((vein) => {
        const [x, y] = LOCATIONS[vein.id];
        const contested = sect.expedition?.veinId === vein.id && sect.expedition.contested;
        const marching = sect.expedition?.veinId === vein.id;
        const held = owned.has(vein.id);
        const available = vein.prerequisite.every((prior) => owned.has(prior));
        const variant = held ? 'held' : contested ? 'contested' : marching ? 'marching' : available ? 'available' : 'closed';
        const label = { held: '已占领', contested: '强敌拦路', marching: '出征中', available: '可争夺', closed: '待开路' }[variant];
        const Icon = held ? Check : contested ? ShieldAlert : marching ? Flag : available ? null : LockKeyhole;
        return (
          <button type="button" key={vein.id} data-guide={`sect-node-${vein.id}`} data-state={variant}
            className={`vein-node ${held && vein.id === sect.controlledVeins.at(-1) ? flash : ''}`}
            style={{ left: `${x / VIEW.width * 100}%`, top: `${y / VIEW.height * 100}%` } as CSSProperties}
            aria-pressed={vein.id === selected} onClick={() => onSelect(vein.id)}>
            <span className="vein-crest">
              <InkGlyph kind="peak" tone={held ? 'gold' : contested ? 'red' : 'jade'} />
              {Icon && <Icon size={13} className="vein-state-icon" aria-hidden="true" />}
            </span>
            <strong>{vein.name}</strong><span className="vein-status">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
