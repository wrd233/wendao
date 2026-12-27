import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { InkDialog } from '../modals/InkDialog';
import { LaterDock } from '../hub/LaterDock';
import { createInitialState } from '../../engine/saveEngine';
import { AmbientMotes, emitJuiceFly, emitPowerBanner, GameJuiceLayer } from './GameJuice';
import { ActionForgeButton, HandCoach, PowerBadge, RedDotBadge, StoryDescCard, StoryRichText, stripStoryRichTokens } from './index';
import { ItemMark } from '../ItemMark';
import {
  BagIcon,
  BreakthroughBoltIcon,
  CategoryArtworkIcon,
  CaveIcon,
  ChronicleBookIcon,
  CofferChestIcon,
  CompassSealIcon,
  CuratedStarIcon,
  DaoEmblemIcon,
  DispatchSlipIcon,
  InfoExclaimIcon,
  LockBadgeIcon,
  MountainGateIcon,
  PowerFistIcon,
  QiOrbIcon,
  RefreshWheelIcon,
  RetreatSealIcon,
  ReturnMountainIcon,
  ScrollMapIcon,
  SpiritStoneIcon,
  StoryBookIcon,
  SwordIcon,
  TemperFlameIcon,
  TimeDewIcon,
  TowerIcon,
} from '../visuals/GameIcons';

describe('mobile-game craft primitives', () => {
  it('InkDialog renders Oriental plaque crest, four bronze corners, and accessible close seal', () => {
    const html = render(
      <InkDialog title="行囊与道体" eyebrow="筑基圆满" sheetId="shell:daobody" onClose={() => {}}>
        <p>正文内容</p>
      </InkDialog>,
    );
    expect(html).toContain('ink-dialog-plaque');
    expect(html).toContain('行囊与道体');
    expect(html).toContain('ink-dialog-corner is-tl');
    expect(html).toContain('ink-dialog-corner is-br');
    expect(html).toContain('aria-label="关闭弹窗"');
    expect(html).toContain('data-local-scroll');
  });

  it('GameIcons render painted SVG artifacts with aria-hidden', () => {
    const icons = [
      BagIcon,
      SwordIcon,
      TowerIcon,
      CaveIcon,
      ScrollMapIcon,
      ChronicleBookIcon,
      MountainGateIcon,
      CofferChestIcon,
      DispatchSlipIcon,
      CompassSealIcon,
      CuratedStarIcon,
      ReturnMountainIcon,
      BreakthroughBoltIcon,
      TemperFlameIcon,
      SpiritStoneIcon,
      TimeDewIcon,
      QiOrbIcon,
      RetreatSealIcon,
      RefreshWheelIcon,
    ];
    for (const Icon of icons) {
      const html = render(<Icon />);
      expect(html).toContain('class="game-icon"');
      expect(html).toContain('aria-hidden="true"');
    }
  });

  it('GameJuiceLayer and AmbientMotes render cleanly and guard invalid power events', () => {
    const html = render(
      <>
        <AmbientMotes />
        <GameJuiceLayer />
      </>,
    );
    expect(html).toContain('mg-ambient-motes');
    expect(html).toContain('mg-juice-layer');
    expect(() => emitJuiceFly({ kind: 'qi' })).not.toThrow();
    expect(() => emitPowerBanner({ delta: 0 })).not.toThrow();
    expect(() => emitPowerBanner({ delta: Number.NaN })).not.toThrow();
  });

  it('LaterDock elevates the center tower anchor with painted Oriental icons', () => {
    const state = {
      ...createInitialState(),
      unlockedSystems: ['meridian', 'combat', 'gear', 'cave'] as const,
      bestTowerWave: 12,
    };
    const html = render(
      <LaterDock
        state={state as unknown as Parameters<typeof LaterDock>[0]['state']}
        onEnterScene={() => {}}
      />,
    );
    expect(html).toContain('data-dock-center="true"');
    expect(html).toContain('锁妖塔');
    expect(html).toContain('藏剑阁');
    expect(html).toContain('洞府');
    expect(html).toContain('class="game-icon"');
  });

  it('AFK storybook primitives render PowerBadge, RedDotBadge, HandCoach, gem button, and SVG fallback marks', () => {
    const html = render(
      <>
        <PowerBadge power={1604} />
        <RedDotBadge count={3} />
        <RedDotBadge show />
        <HandCoach tip="点这里" />
        <ActionForgeButton tone="gem" redDot>
          挑战首领
        </ActionForgeButton>
        <ItemMark kind="star-core" id="core_sword_intent" size={42} />
        <ItemMark kind="spirit-fire" id="azure_lotus" size={42} />
        <CategoryArtworkIcon kind="curio" />
        <PowerFistIcon />
        <StoryBookIcon />
        <LockBadgeIcon />
        <InfoExclaimIcon />
      </>,
    );
    expect(html).toContain('afk-power-badge');
    expect(html).toContain('1,604');
    expect(html).toContain('afk-red-dot');
    expect(html).toContain('afk-hand-coach');
    expect(html).toContain('data-tone="gem"');
    expect(html).toContain('afk-unified-item');
    expect(html).toContain('/art/unified/');
    expect(html).not.toContain('>剑</span>');
    expect(html).not.toContain('>青</span>');
  });

  it('StoryRichText, StoryDescCard, and DaoEmblemIcon render highlighted semantic paragraphs and Dao medallions', () => {
    const raw = '突破至 [[筑基]] 解锁 **御剑二阶**，飞剑伤害 ++提升 35%++，且 --不消耗--额外灵石。';
    expect(stripStoryRichTokens(raw)).toBe('突破至 筑基 解锁 御剑二阶，飞剑伤害 提升 35%，且 不消耗额外灵石。');
    const html = render(
      <>
        <StoryDescCard title="丹道阶途" badge="未入门" icon={<DaoEmblemIcon daoId="alchemy_sage" size={32} />}>
          <p className="sb-desc-para">
            <StoryRichText text={raw} />
          </p>
        </StoryDescCard>
        <StoryRichText text="炉温进金色窗口时手动压炉，不消耗额外神识，伤害提升 25%。" />
      </>,
    );
    expect(html).toContain('sb-desc-card is-parchment');
    expect(html).toContain('data-rt="trigger"');
    expect(html).toContain('data-rt="gold"');
    expect(html).toContain('data-rt="gain"');
    expect(html).toContain('data-rt="cost"');
    expect(html).toContain('dao-emb-alchemy_sage');
    expect(html).toContain('/art/unified/dao/alchemy_sage.webp');
    // Auto-highlight ensures "不消耗" is gain, not cost!
    expect(html).toContain('data-rt="gain">不消耗</strong>');
  });
});
