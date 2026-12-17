import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { DESTINIES } from '../../../data/destinies';
import { destinyAdvice } from '../../../data/prestige/destiny';
import { DestinyStage } from './DestinyStage';

const stand = vi.hoisted(() => ({
  open: vi.fn(),
  state: {
    pendingDestinyChoices: [] as string[], daoFruits: 0, lifeDoctrine: 'free',
    saveEpoch: 1, rerollDestinyChoices: vi.fn(),
  },
}));
vi.mock('../../../store/worldStore', () => ({
  useWorldStore: (select: (view: typeof stand.state) => unknown) => select(stand.state),
}));
vi.mock('../../layout/SceneUi', () => ({ useSceneUi: () => ({ openSheet: stand.open }) }));

function draw(start: number, balance: number) {
  const cards = [0, 1, 2].map(i => DESTINIES[(i + start) % DESTINIES.length]);
  stand.state.pendingDestinyChoices = cards.map(card => card.id);
  stand.state.daoFruits = balance;
  const html = renderToStaticMarkup(<DestinyStage doctrine={<p>道途细目</p>} />);
  return { cards, html };
}

it('每一签在翻开前就有静态正面：名、路线、逐条实效；不代玩家落定', () => {
  for (let i = 0; i < DESTINIES.length; i += 3) {
    const { cards, html } = draw(i, 15);
    expect(html).toContain('data-guide="destiny-choice"');
    expect(html.match(/data-destiny-id=/g)).toHaveLength(3);
    expect(html).not.toContain('道途细目');
    for (const card of cards) {
      const { line, verses, effect } = destinyAdvice(card.id);
      expect(html).toContain(card.name);
      expect(html).toContain(line);
      expect(verses.join('，')).toBe(effect);
      for (const verse of verses) expect(html).toContain(verse);
    }
  }
  expect(stand.open).not.toHaveBeenCalled();
  expect(stand.state.rerollDestinyChoices).not.toHaveBeenCalled();
});

it('无道果也能免费三选一，重推与钦定分别在 5、15 枚开放', () => {
  for (const n of [0, 4, 5, 14, 15]) {
    const { html } = draw(0, n);
    expect(html).toContain('重推天机 · 5 道果');
    expect(html).toContain('钦定命格 · 15 道果');
    expect(html.match(/<button[^>]*disabled[^>]*>/g) ?? []).toHaveLength(Number(n < 5) + Number(n < 15));
    expect(/<button(?=[^>]*data-destiny-reroll)[^>]*disabled/.test(html)).toBe(n < 5);
    expect(/<button(?=[^>]*data-destiny-designate)[^>]*disabled/.test(html)).toBe(n < 15);
  }
});
