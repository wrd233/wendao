import { useState } from 'react';
import { isStock, stocks, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { HERB_MAP } from '../../data/herbs';
import type { OriginalAction23 } from '../../store/natalCraft';
import type { Piece } from './reading';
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
export function Smith({ o, quote }: { o: Piece; quote: (label: string, a: OriginalAction23) => void }) {
  const [target, aim] = useState('');
  const [keep, change] = useState(true);
  const { species } = o;
  if (!isStock(species)) return null;
  const material = HERB_MAP[ore[species]];
  const name = species === 'relic_wooden_sword' ? '青竹剑' : o.fullName;
  const label = target ? '求「' + trait(target) + '」' : '随炉铸造';
  return (
    <details>
      <summary>选材另铸 · {name}</summary>
      <label>
        所求
        <select value={target} onChange={(e) => aim(e.target.value)}>
          <option value="">随炉</option>
          {stocks[species].map((t) => (
            <option key={t} value={t}>
              {trait(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={keep} onChange={(e) => change(e.target.checked)} />
        全部入袋
      </label>
      <p>
        灵石 {target ? 80 : 40} · {material.name} {target ? 2 : 1}。所求未必得，开炉才知先天。
      </p>
      {!keep && <em>{target ? '仅留所求' : '仅留未有的特殊先天及双生'}，其余新坯当场化为 2 器魄。</em>}
      <button
        onClick={() =>
          quote(label + ' · ' + name + (keep ? ' · 全收' : ' · 不合者化为器魄'), {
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
