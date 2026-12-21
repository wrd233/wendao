import { useWorldStore } from '../../store/worldStore';
import { forgeCost27 } from '../../engine/hunt27/encounters';
import { ItemMark } from '../ItemMark';
import { useState, lazy, Suspense } from 'react';
import { isStock, stocks, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { HERB_MAP } from '../../data/herbs';
import type { OriginalAction23 } from '../../store/natalCraft';
import type { Piece } from './reading';
const Materials=lazy(()=>import('./Routes').then(m=>({default:m.Materials})));
export const trait = (name: string) =>
  (
    ({
      ordinary: '素身',
      stout: '厚节',
      swift: '轻疾',
      'storm-knot': '雷节',
      twin: '双生',
      linger: '留丝',
      reach: '长引',
      anvil: '沉锋',
      lunge: '突进',
      near: '近照',
      far: '远照',
      still: '凝露',
      spray: '散雾',
      pin: '镇钉',
      field: '布阵',
    }) as Record<string, string>
  )[name];
const aspects: Record<string, [string,string]> = {
  relic_wooden_sword: ['定步出剑','移步回锋'],
  relic_silk_sword: ['牵丝连敌','移身引丝'],
  relic_iron_cleaver: ['立定迎击','突进追击'],
  relic_venom_gourd: ['留毒待敌','追击同敌'],
  relic_earth_seal: ['离印牵制','印前截招'],
  relic_jiuxiao_armor: ['护身反震','受击还招'],
  relic_water_mirror: ['近身映照','远身映照'],
};
export function bodyTrait(species:string,innate:string,aspect?:1|2) {
  const mark = aspect && aspects[species]?.[aspect-1];
  return [innate !== 'ordinary' && trait(innate), mark && '异相 · '+mark].filter(Boolean).join(' · ') || '素身';
}
export function Smith({ o, quote }: { o: Piece; quote: (label: string, a: OriginalAction23) => void }) {
  const [target, aim] = useState('');
  const [keep, change] = useState(true);
  const [expanded,expand]=useState(false);
  const state=useWorldStore();
  const { species } = o;
  if (!isStock(species)) return null;
  const price=expanded?forgeCost27(state,species,{method:target?'directed':'field',keep:keep?'all':'special',target:target||undefined}):null;
  const material = HERB_MAP[ore[species]];
  const name = species === 'relic_wooden_sword' ? '青竹剑' : o.fullName;
  const targetName = (key:string) => species==='relic_jiuxiao_armor'
    ? aspects[species][key==='near'?0:1] : trait(key);
  const label = target ? '求「' + targetName(target) + '」' : '随炉铸造';
  return (
    <details onToggle={e=>expand(e.currentTarget.open)}>
      <summary>选材另铸 · {name}</summary>
      <label>
        所求
        <select value={target} onChange={(e) => aim(e.target.value)}>
          <option value="">随炉</option>
          {stocks[species].map((t) => (
            <option key={t} value={t}>
              {targetName(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={keep} onChange={(e) => change(e.target.checked)} />
        全部入袋
      </label>
      {price && <>
        <p>灵石 {price.cost.stones} · <ItemMark kind="herb" id={price.material}/> {material.name} {price.stock}/{price.cost.units} 株。开炉才知先天。</p>
        {price.gap.stones>0 && <p>还差 {price.gap.stones} 灵石</p>}
        {price.gap.units>0 && <p>还差 {price.gap.units} 株{material.name}</p>}
        <Suspense fallback={null}><Materials id={price.material}/></Suspense>
      </>}
      {!keep && <em>{target ? '保留所求及异相' : '保留异相、双生及未有的特殊先天'}，其余新坯当场化为 2 器魄。</em>}
      <button
        onClick={() =>
          quote(label + ' · ' + name + (keep ? ' · 全收' : ' · 异相必留'), {
            type: 'growth',
            action: {
              kind: 'smith',
              species,
              method: target ? 'directed' : 'field',
              keep: keep ? 'all' : 'special',
              ...(target ? { target } : {}),
            },
          })
        }
      >
        {label}
      </button>
    </details>
  );
}
