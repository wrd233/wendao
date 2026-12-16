import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createBattle } from '../../engine/swordDeck';
import { startTutorial } from '../../engine/swordDeck/tutorial';
import { BattleStage } from './BattleStage';
import { MeterTrack } from './BattleValue';

describe('问剑 · 战场图层', () => {
  it('首局不铺教学文案，剑气、定力和护盾仍可主动查阅', () => {
    const { battle } = startTutorial();
    const before = JSON.stringify(battle);
    const html = renderToStaticMarkup(<BattleStage battle={battle} advanced={false}
      onAction={() => false} onTutorial={() => {}} />);
    expect(html).not.toMatch(/打空即破防|本合费用|轻点预演|回合结束|再点或上滑|先看右/);
    expect(html).toContain('data-sword-action="speed"');
    expect(html).toContain('data-sword="rehearse"');
    for (const word of ['剑气', '破定', '护盾']) expect(html).toContain('data-sword-keyword="' + word + '"');
    expect(html.match(/data-fill="main"/g)).toHaveLength(5);
    expect(html.match(/data-fill="trail"/g)).toHaveLength(5);
    expect(JSON.stringify(battle)).toBe(before);
  });

  it('预演只加斜纹，主条与残影保留原值；空定力、满护盾有界', () => {
    const meter = (now: number, after: number) =>
      renderToStaticMarkup(<MeterTrack now={now} limit={20} after={after} />);
    expect(meter(10, 6).match(/scaleX\(0.5\)/g)).toHaveLength(2);
    expect(meter(10, 6)).toContain('left:30%;width:20%');
    expect(meter(10, 15)).toContain('left:50%;width:25%');
    expect(meter(0, 0)).toContain('scaleX(0)');
    expect(meter(24, 24)).toContain('scaleX(1)');
    expect(meter(8, 8)).not.toContain('<em');
  });

  it('入门不藏丹药，进阶按钮按已有战局呈现；认读时不准误出牌', () => {
    const battle = createBattle({ mode: 'tomb', seed: 1301, enemyRank: 6, playerRank: 7, form: 'flying_sword',
      secondary: 'heavy_melee', soul: true, potions: ['guard'] });
    const view = (advanced: boolean) => renderToStaticMarkup(
      <BattleStage battle={battle} onAction={() => false} advanced={advanced} />);
    expect(view(false)).toContain('data-sword-action="potions"');
    expect(view(false)).not.toMatch(/data-sword-action="(?:switch|soul|domain)"/);
    expect(view(true)).toContain('data-sword-spot="arts"');
    const lesson = renderToStaticMarkup(
      <BattleStage battle={battle} onAction={() => false} tutorial={{ target: 'read' }} />);
    for (const spot of ['enemy', 'player', 'energy', 'piles']) expect(lesson).toContain('data-sword-spot="' + spot + '"');
    expect(lesson).not.toContain('data-sword-spot="arts"');
    expect(lesson.match(/data-sword-card=[^>]+disabled=""/g)).toHaveLength(battle.hand.length);
    expect(lesson).toMatch(/data-sword-action="end"[^>]+disabled=""/);
  });
});
