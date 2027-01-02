// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { buildCaveCell, captureCaveBlueprint } from '../../engine/caveBlueprint';
import { withHandProof } from '../../engine/progressionEconomy/authorizationFixture';
import { createGrandInitialState } from '../../engine/saveEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { SceneUiContext } from '../layout/SceneUi';
import type { SceneSheet } from '../layout/sceneRouting';
import { ImmortalMountainMap } from '../mountain/ImmortalMountainMap';
import { DutyButton, WarmOrder } from '../shell/Delegation';
import { WorldJourneys } from '../shell/WorldJourneys';
import { WalletProvider } from '../shell/wallet';
import { WorldDomainHub } from '../world/WorldDomainHub';
import { AlchemyPanel } from './AlchemyPanel';
import { AnnalsHallPanel } from './AnnalsHallPanel';
import { ArenaPanel } from './ArenaPanel';
import { ArmoryDomainHub } from './ArmoryDomainHub';
import { CavePanel } from './CavePanel';
import { ForgeHallPanel } from './ForgeHallPanel';
import { RefiningPanel } from './RefiningPanel';
import { SchoolPanel } from './SchoolPanel';
import { TalentsPanel } from './TalentsPanel';

type NodeFs = { readFileSync: (path: string, encoding: 'utf8') => string };
type NodePath = { resolve: (...segments: string[]) => string };

const BANNED_COPY =
  /已入账|已到账|落账|正在落账|留款|余款|资金缺口|可支配余额|折合承伤能力|投资回报|报价|核价|收益率|未获准前不投料|未获准前不会投料|请核对后重报|确认授权即视为|请自行决定|请谨慎操作|最终以实际结果为准|不构成承诺|零写档|零写入|不落档|当前快照无法复核|会话失效|原局种子|败局种子|输入带|指纹|事件 ID|按原名查灵资|试借裸卡|原生来袭|覆盖参数|尊敬的用户|点击此处|立即前往完成|错过血亏|漏了几件|必胜/;

let cssFiles: ReadonlyArray<readonly [string, string]> = [];
let migratedSources: ReadonlyArray<readonly [string, string]> = [];
let cultivationHubSrc = '';
let host: HTMLElement;
let root: Root;
const initialStore = useWorldStore.getState();
const NOW = 1_767_571_200_000;

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  const fs = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  const path = (await import(/* @vite-ignore */ pathSpec)) as NodePath;

  cssFiles = (['mountain.css', 'world.css', 'armory.css', 'life.css'] as const).map((file) => [
    file,
    fs.readFileSync(path.resolve('src/styles/scenes', file), 'utf8'),
  ]);

  const tsxPaths = [
    'src/components/mountain/ImmortalMountainMap.tsx',
    'src/components/shell/WorldJourneys.tsx',
    'src/components/world/WorldDomainHub.tsx',
    'src/components/world/WorldScroll.tsx',
    'src/components/panels/ArenaPanel.tsx',
    'src/components/panels/SchoolPanel.tsx',
    'src/components/panels/ArmoryDomainHub.tsx',
    'src/components/panels/ForgeHallPanel.tsx',
    'src/components/panels/RefiningPanel.tsx',
    'src/components/panels/AnnalsHallPanel.tsx',
    'src/components/relic/Annals.tsx',
    'src/components/panels/TalentsPanel.tsx',
    'src/components/panels/star/StarReflectionHall.tsx',
    'src/components/panels/CavePanel.tsx',
    'src/components/panels/AlchemyPanel.tsx',
    'src/components/shell/Delegation.tsx',
    'src/components/shell/ResourceBook.tsx',
  ] as const;

  migratedSources = tsxPaths.map((rel) => [rel, fs.readFileSync(path.resolve(rel), 'utf8')] as const);
  cultivationHubSrc = fs.readFileSync(path.resolve('src/components/panels/CultivationHub.tsx'), 'utf8');
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', {
    locks: { request: (_: string, _o: unknown, f: (lock: object) => boolean) => f({}) },
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
  vi.spyOn(saveSession, 'write').mockReturnValue('ready');
  host = document.createElement('div');
  host.setAttribute('data-ui', 'v16');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useWorldStore.setState(initialStore);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

afterAll(() => {
  useWorldStore.setState(initialStore);
});

function makeState(realmIndex = 4, bestTowerWave = 200) {
  return {
    ...createGrandInitialState(NOW),
    realmIndex,
    bestTowerWave,
    towerPeakWave: bestTowerWave,
    unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
    saveStatus: 'ready' as const,
    saveEpoch: 4,
    spiritStones: 20_000,
    spirit: 500,
    herbs: { green_spirit_grass: 30 },
  };
}

function wrap(
  node: ReactNode,
  overrides?: Partial<React.ContextType<typeof SceneUiContext>>,
) {
  const noop = () => {};
  return (
    <SceneUiContext.Provider
      value={{
        back: null,
        memory: { current: new Map<string, unknown>() },
        tracking: 'main',
        track: noop,
        sheet: null,
        guide: null,
        openSheet: noop,
        closeSheet: noop,
        returnToHub: noop,
        navigateTo: noop,
        followGuide: noop,
        dismissGuide: noop,
        ...overrides,
      }}
    >
      <WalletProvider>{node}</WalletProvider>
    </SceneUiContext.Provider>
  );
}

function render(node: ReactNode) {
  act(() => {
    root.render(node);
  });
}

describe('V16 G3-A Static Redline Hygiene', () => {
  it('all G3-A scene CSS files use @layer scenes + [data-ui="v16"] with zero !important and zero legacy armory host', () => {
    for (const [name, css] of cssFiles) {
      expect(css, `${name} must wrap in @layer scenes`).toContain('@layer scenes');
      expect(css, `${name} must scope under [data-ui="v16"]`).toContain('[data-ui="v16"]');
      expect(css, `${name} must have 0 !important`).not.toMatch(/!important/i);
      expect(css, `${name} must not retain .wd-armory-legacy-host`).not.toContain('wd-armory-legacy-host');
    }
  });

  it('all G3-A migrated TSX files have zero bare form tags and zero banned copy', () => {
    for (const [rel, src] of migratedSources) {
      expect(src, `${rel} bare <select>`).not.toMatch(/<select\b/i);
      expect(src, `${rel} bare <input>`).not.toMatch(/<input\b/i);
      expect(src, `${rel} bare <textarea>`).not.toMatch(/<textarea\b/i);
      expect(src, `${rel} bare <form>`).not.toMatch(/<form\b/i);
      expect(src, `${rel} bare <fieldset>`).not.toMatch(/<fieldset\b/i);
      expect(src, `${rel} bare <details>`).not.toMatch(/<details\b/i);
      expect(src, `${rel} bare <summary>`).not.toMatch(/<summary\b/i);
      expect(src, `${rel} banned copy`).not.toMatch(BANNED_COPY);
    }
    expect(cultivationHubSrc, 'CultivationHub must not embed data-ui="v15"').not.toContain('data-ui="v15"');
  });
});

describe('V16 G3-A Mountain & World Domains', () => {
  it('ImmortalMountainMap preserves 3-state mist disclosure anchors and opens V16 SilkScroll on teaser tap', () => {
    const foundation = makeState(2, 55);
    render(
      <ImmortalMountainMap
        state={foundation}
        onEnterBuilding={vi.fn()}
        onJumpToTower={vi.fn()}
        onJumpToCultivation={vi.fn()}
      />,
    );

    expect(host.querySelector('[data-ui="v16"][data-scene="mountain"]')).not.toBeNull();
    expect(host.querySelector('[data-mountain-building="cave"][data-disclosure-state="unlocked"]')).not.toBeNull();
    const teaser = host.querySelector<HTMLButtonElement>('[data-mountain-building="alchemy"][data-disclosure-state="teaser"]');
    expect(teaser).not.toBeNull();
    expect(host.querySelector('[data-mountain-building="law_observatory"][data-disclosure-state="shrouded"]')).not.toBeNull();

    act(() => teaser!.click());
    const dialog = host.querySelector('dialog[data-ui="v16"][data-primitive="P06"][open]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('望山预告');
  });

  it('WorldJourneys, WorldDomainHub, ArenaPanel, and SchoolPanel mount under V16 SceneSeal with zero bare disclosures', () => {
    const s = makeState(4, 200);
    useWorldStore.setState(s);

    render(wrap(<WorldJourneys state={s} onEnterScene={vi.fn()} onOpenWorldScroll={vi.fn()} onOpenSheet={vi.fn()} />));
    expect(host.querySelector('[data-ui="v16"][data-scene="world"]')).not.toBeNull();
    expect(host.querySelector('[data-world-card="arena"][data-disclosure-state="unlocked"]')).not.toBeNull();
    expect(host.querySelector('[data-primitive="P03"]')).not.toBeNull();

    render(wrap(<WorldDomainHub state={s} onEnterScene={vi.fn()} onOpenWorldScroll={vi.fn()} onOpenSheet={vi.fn()} />));
    expect(host.querySelector('[data-world-card="world_boss"][data-disclosure-state="unlocked"]')).not.toBeNull();

    const onReturn = vi.fn();
    render(wrap(<ArenaPanel />, { returnToHub: onReturn }));
    expect(host.querySelector('[data-ui="v16"][data-scene="arena"]')).not.toBeNull();
    expect(host.querySelectorAll('details')).toHaveLength(0);
    const backBtn = host.querySelector<HTMLButtonElement>('[data-primitive="P03"] button[aria-label="返回山河"]');
    expect(backBtn).not.toBeNull();
    act(() => backBtn!.click());
    expect(onReturn).toHaveBeenCalledTimes(1);

    render(wrap(<SchoolPanel />, { returnToHub: onReturn }));
    expect(host.querySelector('[data-ui="v16"][data-scene="school"]')).not.toBeNull();
    expect(host.querySelector('[data-school-id]')).not.toBeNull();
  });
});

describe('V16 G3-A Armory Four Sub-Halls Single Header & Sheet Routing', () => {
  it('Forge, Refining, Annals, and Talents render inside ArmoryDomainHub with strictly 1 SceneSeal and 0 legacy hosts', () => {
    const s = makeState(4, 200);
    useWorldStore.setState(s);

    for (const [label, node] of [
      ['forge', <ForgeHallPanel key="f" />],
      ['refining', <RefiningPanel key="r" />],
      ['annals', <AnnalsHallPanel key="a" />],
      ['talents', <TalentsPanel key="t" />],
    ] as const) {
      render(wrap(node, { embeddedInDomain: true }));
      expect(host.querySelector('.wd-armory-legacy-host'), `${label} has legacy host`).toBeNull();
      expect(host.querySelector('.scene-topbar'), `${label} has duplicate legacy topbar`).toBeNull();
      expect(host.querySelector('[data-ui="v15"]'), `${label} has v15 root`).toBeNull();
      expect(host.querySelectorAll('[data-primitive="P03"]'), `${label} must not stack SceneSeal when embedded`).toHaveLength(0);
    }

    // ArmoryDomainHub owns the single P03 SceneSeal
    render(
      wrap(
        <ArmoryDomainHub
          section="gear"
          gearTab="enhance"
          onChangeSection={vi.fn()}
          onChangeGearTab={vi.fn()}
        />,
      ),
    );
    expect(host.querySelectorAll('[data-primitive="P03"]')).toHaveLength(1);
    expect(host.querySelector('.wd-armory-legacy-host')).toBeNull();
  });

  it('RefiningPanel opens refining:affixes and refining:payment in V16 SilkScroll', () => {
    const s = makeState(4, 200);
    useWorldStore.setState(s);

    for (const sheetId of ['refining:affixes', 'refining:payment'] as SceneSheet[]) {
      render(wrap(<RefiningPanel />, { embeddedInDomain: true, sheet: sheetId }));
      const dialog = host.querySelector(`dialog[data-ui="v16"][data-primitive="P06"][data-sheet="${sheetId}"][open]`);
      expect(dialog, `${sheetId} must render in V16 SilkScroll`).not.toBeNull();
    }
  });
});

describe('V16 G3-A Cave, Alchemy & Delegation Five-State Contract', () => {
  it('CavePanel and AlchemyPanel render pure V16 chrome with zero bare form elements', () => {
    const s = makeState(4, 200);
    useWorldStore.setState(s);

    render(wrap(<CavePanel />));
    expect(host.querySelector('[data-ui="v16"][data-scene="cave"]')).not.toBeNull();
    expect(host.querySelector('[data-primitive="P03"]')).not.toBeNull();
    expect(host.querySelector('.scene-topbar')).toBeNull();

    render(wrap(<AlchemyPanel />, { sheet: 'alchemy:recipes' }));
    expect(host.querySelector('[data-ui="v16"][data-scene="alchemy"]')).not.toBeNull();
    expect(host.querySelector('dialog[data-ui="v16"][data-sheet="alchemy:recipes"][open] [data-primitive="P09"]')).not.toBeNull();
  });

  it('Delegation preserves all 6 testid families and enforces K21/K22/K23 five states with zero fieldset', async () => {
    const s = makeState(4, 200);
    useWorldStore.setState(s);

    // 1. Warm furnace: ineligible without hand proof -> cancel (0 writes) -> hand proof -> confirm -> done -> revoke
    render(<WarmOrder />);
    const warmBtn = () => document.querySelector<HTMLButtonElement>('[data-testid="duty-alchemy"]')!;
    await act(async () => warmBtn().click());
    expect(document.querySelector('fieldset')).toBeNull();
    expect(document.querySelector('[data-testid="duty-alchemy-preview"]')?.getAttribute('data-eligible')).toBe('no');
    expect(document.querySelector<HTMLButtonElement>('[data-testid="duty-alchemy-confirm"]')?.disabled).toBe(true);
    await act(async () => document.querySelector<HTMLButtonElement>('[data-testid="duty-alchemy-cancel"]')!.click());
    expect(saveSession.write).not.toHaveBeenCalled();

    act(() => useWorldStore.setState(withHandProof(useWorldStore.getState())));
    await act(async () => warmBtn().click());
    expect(document.querySelector('[data-testid="duty-alchemy-preview"]')?.getAttribute('data-eligible')).toBe('yes');
    expect(document.querySelector('[data-testid="duty-alchemy-cost"]')?.textContent).toContain('每味留 20');
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[data-testid="duty-alchemy-confirm"]')!.click();
      await Promise.resolve();
    });
    expect(document.querySelector('[data-testid="duty-alchemy-result"]')?.textContent).toContain('已托付');
    expect(useWorldStore.getState().herbs.green_spirit_grass).toBe(30); // K21: authorization does not consume herbs

    // 2. Cave restoration: stale quote rejected cleanly without mutating autoGather
    const live = useWorldStore.getState();
    live.daoUpgrades.dao_cave_blueprint = 1;
    const cells = structuredClone(live.caveGrid);
    cells[0][0] = buildCaveCell(0, 0, 'meditation_mat', NOW);
    useWorldStore.setState({ caveBlueprint: captureCaveBlueprint({ ...live, caveGrid: cells }), delegationReceipt: undefined });
    render(<DutyButton duty={{ kind: 'cave' }} />);
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[data-testid="duty-cave"]')!.click();
    });
    expect(document.querySelector('[data-testid="duty-cave-preview"]')?.getAttribute('data-eligible')).toBe('yes');
    act(() => useWorldStore.setState({ spiritStones: 0 }));
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[data-testid="duty-cave-confirm"]')!.click();
      await Promise.resolve();
    });
    expect(document.querySelector('[data-testid="duty-cave-preview"]')?.textContent).toContain('再看一遍再定');
    expect(useWorldStore.getState().caveCare?.autoGather).toBe(false);
  });
});
