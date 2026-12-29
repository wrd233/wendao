import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { FiveDomainDock } from './FiveDomainDock';
import { ImmortalMountainMap } from '../mountain/ImmortalMountainMap';
import { WorldDomainHub } from '../world/WorldDomainHub';

const noop = () => {};

describe('V12 Five-Domain Shell UI integration', () => {
  it('FiveDomainDock follows Plan B progressive reveal (2 -> 3 -> 5 tabs)', () => {
    const fresh = { ...createInitialState(), grandTowerScale: 600 as const };
    const html1 = renderToStaticMarkup(
      <FiveDomainDock state={fresh} activeDomain="tower" onSelectDomain={noop} />,
    );
    expect(html1).toContain('data-domain-tab="tower"');
    expect(html1).toContain('data-domain-tab="cultivation"');
    expect(html1).not.toContain('data-domain-tab="armory"');
    expect(html1).not.toContain('data-domain-tab="mountain"');
    expect(html1).not.toContain('data-domain-tab="world"');

    const stage10 = { ...fresh, bestTowerWave: 10 };
    const html2 = renderToStaticMarkup(
      <FiveDomainDock state={stage10} activeDomain="tower" onSelectDomain={noop} />,
    );
    expect(html2).toContain('data-domain-tab="armory"');
    expect(html2).not.toContain('data-domain-tab="mountain"');

    const foundation = { ...fresh, bestTowerWave: 50, realmIndex: 2 };
    const html3 = renderToStaticMarkup(
      <FiveDomainDock state={foundation} activeDomain="mountain" onSelectDomain={noop} />,
    );
    expect(html3).toContain('data-domain-tab="mountain"');
    expect(html3).toContain('data-domain-tab="world"');
    expect(html3).toContain('data-domain-tab="tower"');
    expect(html3).toContain('data-domain-tab="cultivation"');
    expect(html3).toContain('data-domain-tab="armory"');
  });

  it('ImmortalMountainMap renders 3-state mist disclosure (unlocked / teaser / shrouded)', () => {
    const foundation = { ...createInitialState(), grandTowerScale: 600 as const, bestTowerWave: 55, realmIndex: 2 };
    const html = renderToStaticMarkup(
      <ImmortalMountainMap
        state={foundation}
        onEnterBuilding={noop}
        onJumpToTower={noop}
        onJumpToCultivation={noop}
      />,
    );
    expect(html).toContain('/art/mountain/panorama.webp');
    expect(html).toContain('data-mountain-building="cave" data-disclosure-state="unlocked"');
    expect(html).toContain('data-mountain-building="forge_terrace" data-disclosure-state="teaser"');
    expect(html).toContain('data-mountain-building="alchemy" data-disclosure-state="teaser"');
    expect(html).toContain('data-mountain-building="law_observatory" data-disclosure-state="shrouded"');
    // Shrouded buildings do not clutter the screen with name plaques
    expect(html).not.toContain('天道星盘');
  });

  it('WorldDomainHub reveals World Boss unlocked at 2-50 and Arena teaser', () => {
    const stage100 = { ...createInitialState(), grandTowerScale: 600 as const, bestTowerWave: 100, realmIndex: 3 };
    const html = renderToStaticMarkup(
      <WorldDomainHub
        state={stage100}
        onEnterScene={noop}
        onOpenWorldScroll={noop}
        onOpenSheet={noop}
      />,
    );
    expect(html).toContain('data-world-card="world_boss" data-disclosure-state="unlocked"');
    expect(html).toContain('/art/mountain/world/world_boss.webp');
    expect(html).toContain('data-world-card="sword_deck" data-disclosure-state="unlocked"');
  });
});
