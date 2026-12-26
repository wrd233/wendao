import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { InkDialog } from '../modals/InkDialog';
import { LaterDock } from '../hub/LaterDock';
import { createInitialState } from '../../engine/saveEngine';
import { AmbientMotes, emitJuiceFly, emitPowerBanner, GameJuiceLayer } from './GameJuice';
import {
  BagIcon,
  BreakthroughBoltIcon,
  CaveIcon,
  ChronicleBookIcon,
  CofferChestIcon,
  CompassSealIcon,
  CuratedStarIcon,
  DispatchSlipIcon,
  MountainGateIcon,
  QiOrbIcon,
  RefreshWheelIcon,
  RetreatSealIcon,
  ReturnMountainIcon,
  ScrollMapIcon,
  SpiritStoneIcon,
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
});
