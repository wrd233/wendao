import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { REALMS } from '../../data/realms';
import { RealmBadge, TitleBadge, TowerBadge } from './Badges';
import { RarityFrame } from './RarityFrame';
import { GameSlotGrid } from '../gameUi/GameSlotGrid';
import { VictoryLootTray } from '../gameUi/VictoryLootTray';

it('境界章依十二境 ID 一一对应，七塔域按真实分段切换', () => {
  expect(REALMS).toHaveLength(12);
  REALMS.forEach(({ id }, index) => expect(render(<RealmBadge index={index} />)).toContain('/realm/' + id + '.webp'));
  const biomes = ['verdant', 'forest', 'iron', 'glaze', 'king', 'chaos', 'abyss'];
  [1, 21, 36, 56, 76, 101, 116].forEach((floor, i) =>
    expect(render(<TowerBadge floor={floor} />)).toContain('/tower/' + biomes[i] + '.webp'));
  for (const title of ['tribulation', 'true_immortal', 'golden_immortal'] as const)
    expect(render(<TitleBadge title={title} />)).toContain('/title/' + title + '.webp');
});

it('五档包边、仙品共用天品框，首破托盘保留掉落本身的品阶', () => {
  const ranks = ['common', 'rare', 'epic', 'legendary', 'mythic'] as const;
  const items = ranks.map(rank => ({ id: rank, name: rank, rank, icon: '剑', detail: '剑' }));
  const html = render(<GameSlotGrid items={items} onPick={() => {}} label="器匣" />);
  for (const rank of ranks) expect(html).toContain('/rarity/' + rank + '.webp');
  expect(render(<RarityFrame rank="immortal" />)).toContain('/rarity/mythic.webp');
  const tray = render(<VictoryLootTray first bossFirst floor={5} home={() => {}} time="三息" items={items.slice(0, 1)} />);
  expect(tray).toContain('/rarity/common.webp');
  expect(tray).toContain('/rarity/legendary.webp');
});
