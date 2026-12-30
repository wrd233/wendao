import { RELICS, RELIC_MAP } from '../../data/relicsAndTechniques';
import { towerRelicFloor } from '../../engine/battleRewards/tower';
import type { GameState, RelicConfig } from '../../types/game';
import { ItemMark } from '../ItemMark';

export const grades = { common: '凡兵', rare: '灵器', epic: '秘宝', mythic: '仙器' };
const ranks = { common: 0, rare: 1, epic: 2, mythic: 3 };
const floor = (r: RelicConfig) => Math.min(towerRelicFloor(r.id) ?? Infinity, r.sweepMinWave ?? Infinity);

export function relicOrigin(r: RelicConfig) {
  const wave = towerRelicFloor(r.id);
  const sources = [
    wave && '锁妖塔第 ' + wave + ' 层掉落',
    r.sweepMinWave && '扫荡第 ' + r.sweepMinWave + ' 层起',
    r.acquisition,
  ].filter(Boolean);
  return sources.join(' · ') || (r.id === 'relic_wooden_sword' ? '初入仙山时所得' : '问剑寻宝');
}

export function nextRelic(s: GameState, slot: RelicConfig['slot'], selected?: string) {
  const current = RELIC_MAP[selected ?? s.equippedBySlot[slot] ?? ''];
  const rank = current ? ranks[current.rarity] : -1;
  return RELICS.filter(r => r.slot === slot && ranks[r.rarity] > rank && !s.ownedRelics.includes(r.id))
    .sort((a,b) => floor(a) - floor(b) || ranks[a.rarity] - ranks[b.rarity])[0];
}

export function NextRelic({ item, inspect }: { item?: RelicConfig; inspect: (id: string) => void }) {
  if (!item) return null;
  return <button type="button" className="gb-next" data-preview={item.id} onClick={() => inspect(item.id)}>
    <ItemMark id={item.id} size={42} />
    <span><small>下一阶 · {grades[item.rarity]}</small><b>{item.name}</b>
      <small>{relicOrigin(item).split(' · ')[0]}</small></span>
  </button>;
}
