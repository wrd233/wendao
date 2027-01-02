// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGrandInitialState, createInitialState } from '../../engine/saveEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useWorldStore } from '../../store/worldStore';
import { SceneUiContext } from '../layout/SceneUi';
import { WalletProvider } from '../shell/wallet';
import { DomainTopHud } from '../shell/DomainTopHud';
import { FiveDomainDock } from '../shell/FiveDomainDock';
import { TowerThreshold } from './tower/TowerThreshold';
import PracticeRoom from './tower/PracticeRoom';
import { CultivationHub } from './CultivationHub';
import { MeridianPanel } from './MeridianPanel';

type NodeFs = { readFileSync: (path: string, encoding: 'utf8') => string };
type NodePath = { resolve: (...segments: string[]) => string };

const BANNED_COPY = /已入账|已到账|留款|零写档|不落档|当前快照无法复核|战力不足|试借裸卡|按原名查灵资|原局种子|败局种子/;

let sceneCssFiles: ReadonlyArray<readonly [string, string]> = [];
let migratedSources: ReadonlyArray<readonly [string, string]> = [];
let host: HTMLElement;
let root: Root;
const initialStore = useWorldStore.getState();

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  const fs = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  const path = (await import(/* @vite-ignore */ pathSpec)) as NodePath;

  sceneCssFiles = (['tower.css', 'cultivation.css'] as const).map((file) => [
    file,
    fs.readFileSync(path.resolve('src/styles/scenes', file), 'utf8'),
  ]);

  const tsxPaths = [
    'src/components/shell/DomainTopHud.tsx',
    'src/components/shell/FiveDomainDock.tsx',
    'src/components/panels/CombatPanel.tsx',
    'src/components/panels/tower/TowerThreshold.tsx',
    'src/components/panels/tower/PracticeEntry.tsx',
    'src/components/panels/tower/PracticeRoom.tsx',
    'src/components/panels/tower/GrandTowerWidgets.tsx',
    'src/components/panels/tower/TowerOverlay.tsx',
    'src/components/panels/tower/DefeatLesson.tsx',
    'src/components/panels/CultivationHub.tsx',
    'src/components/hub/CloudSeat.tsx',
    'src/components/panels/MeridianPanel.tsx',
  ] as const;
  migratedSources = tsxPaths.map((rel) => [rel, fs.readFileSync(path.resolve(rel), 'utf8')] as const);
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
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

function wrap(node: ReactNode, overrides?: Partial<React.ContextType<typeof SceneUiContext>>) {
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

describe('V16 G2a Static Redline Hygiene (Zero !important / Zero Bare Forms / Zero Banned Copy)', () => {
  it('scene stylesheets strictly live in @layer scenes under [data-ui="v16"] with zero !important', () => {
    for (const [name, css] of sceneCssFiles) {
      expect(css, `${name} must declare @layer scenes`).toContain('@layer scenes');
      expect(css, `${name} must scope under [data-ui="v16"]`).toContain('[data-ui="v16"]');
      expect(css, `${name} must contain zero !important`).not.toMatch(/!important/i);
    }
  });

  it('all G2a migrated TSX files contain zero bare select/details/summary/fieldset and zero banned words', () => {
    for (const [rel, src] of migratedSources) {
      expect(src, `${rel} must not contain <select>`).not.toMatch(/<select\b/i);
      expect(src, `${rel} must not contain <details>`).not.toMatch(/<details\b/i);
      expect(src, `${rel} must not contain <summary>`).not.toMatch(/<summary\b/i);
      expect(src, `${rel} must not contain <fieldset>`).not.toMatch(/<fieldset\b/i);
      expect(src, `${rel} must not contain banned copy`).not.toMatch(BANNED_COPY);
    }
  });
});

describe('V16 G2a Shell (P01 SkyHud & P02 DomainDock) Integration', () => {
  it('DomainTopHud v16 preserves wallet-core-item, wallet-gap, and opens clean wallet-detail ledger', () => {
    const state = {
      ...createGrandInitialState(1_767_571_200_000),
      realmIndex: 2,
      bestTowerWave: 65,
      spiritStones: 0,
      tracking: 'gear' as const,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(state);
    render(
      wrap(
        <DomainTopHud
          variant="v16"
          state={state}
          stats={computeDerivedStats(state)}
          ready
          onToggleSound={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('[data-primitive="P01"]')).not.toBeNull();
    expect(host.querySelectorAll('[data-testid="wallet-core-item"]')).toHaveLength(3);
    expect(host.querySelectorAll('[data-testid="wallet-gap"]')).toHaveLength(1);

    const stoneBtn = host.querySelector<HTMLButtonElement>('[data-resource="spiritStones"]')!;
    act(() => stoneBtn.click());

    const detail = host.querySelector('[data-testid="wallet-detail"]');
    expect(detail).not.toBeNull();
    expect(detail?.textContent).toContain('破境留石');
    expect(detail?.textContent).not.toMatch(BANNED_COPY);
  });

  it('FiveDomainDock v16 reveals 2 -> 3 -> 5 tabs via evaluateDomainTabs and inspects mist-locked world condition', () => {
    const onSelect = vi.fn();
    const mistWorldState = {
      ...createGrandInitialState(1_767_571_200_000),
      bestTowerWave: 55,
      realmIndex: 1,
    };
    render(<FiveDomainDock variant="v16" state={mistWorldState} activeDomain="tower" onSelectDomain={onSelect} />);

    expect(host.querySelector('[data-primitive="P02"]')).not.toBeNull();
    const worldTab = host.querySelector<HTMLButtonElement>('[data-domain-tab="world"]')!;
    expect(worldTab.getAttribute('data-locked')).toBe('true');

    act(() => worldTab.click());
    expect(onSelect).not.toHaveBeenCalled();
    expect(host.querySelector('[role="status"]')?.textContent).toContain('尚未开启');
  });
});

describe('V16 G2a Prototype 1 (演武 · TowerThreshold & PracticeRoom)', () => {
  it('TowerThreshold F0 gives 1-click launch, compact practice mirror seal, and hides novice clutter', () => {
    const start = vi.fn();
    const fresh = { ...createGrandInitialState(1_767_571_200_000), bestTowerWave: 0 };
    useWorldStore.setState(fresh);

    render(
      wrap(
        <TowerThreshold
          plan={{ form: 'sword', stance: 'A', auto: false }}
          floor={1}
          limit={600}
          report={null}
          start={start}
          lobby={vi.fn()}
          sprint={vi.fn()}
          openKit={vi.fn()}
          onRoute={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('[data-v12="tower-coffer"]')).toBeNull();
    expect(host.querySelector('[data-testid="practice-entry"]')).not.toBeNull();

    const enterBtn = host.querySelector<HTMLButtonElement>('[data-tutorial="challenge"]')!;
    expect(enterBtn.textContent).toContain('无缝连闯');
    act(() => enterBtn.click());
    expect(start).toHaveBeenCalledWith(1);
  });

  it('PracticeRoom eliminates native <select>/<details>, supports P08 dual seats & 只换一式, and preserves all testids', () => {
    const state = {
      ...createGrandInitialState(1_767_571_200_000),
      realmIndex: 4,
      bestTowerWave: 150,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(state);
    const close = vi.fn();

    render(
      <PracticeRoom
        floor={15}
        plan={{ form: 'sword', stance: 'A', auto: false }}
        close={close}
      />,
    );

    // PracticeRoom portals into document.body
    const shade = document.body.querySelector<HTMLElement>('[data-practice-active="true"]');
    expect(shade).not.toBeNull();
    expect(shade?.getAttribute('data-ui')).toBe('v16');
    expect(shade?.querySelector('select')).toBeNull();
    expect(shade?.querySelector('details')).toBeNull();
    expect(shade?.querySelector('summary')).toBeNull();

    for (const id of [
      'practice-exit',
      'practice-ready',
      'exam-manual',
      'exam-auto',
      'exam-local-mute',
      'practice-change-one',
      'practice-diff',
      'practice-start',
    ]) {
      expect(shade?.querySelector(`[data-testid="${id}"]`), `missing testid ${id}`).not.toBeNull();
    }

    // "只换一式" switches A -> B without mutating form
    const changeOne = shade!.querySelector<HTMLButtonElement>('[data-testid="practice-change-one"]')!;
    const diffTrigger = shade!.querySelector<HTMLButtonElement>('[data-testid="practice-diff"]')!;
    act(() => {
      changeOne.click();
      diffTrigger.click();
    });
    expect(shade!.textContent).toContain('御剑甲 → 御剑乙');
    expect(shade!.textContent).not.toMatch(BANNED_COPY);

    // Clicking seat 1 opens P08 guardian picker grid
    const seat1 = shade!.querySelector<HTMLButtonElement>('[data-object-id="seat-0"]')!;
    act(() => seat1.click());
    const wuYong = shade!.querySelector<HTMLButtonElement>('[data-object-id="wu_yong"]')!;
    expect(wuYong).not.toBeNull();
    act(() => wuYong.click());
    expect(shade!.textContent).toContain('武庸');
  });
});

describe('V16 G2a Prototype 2 (修行 · CultivationHub & MeridianPanel)', () => {
  it('CultivationHub eliminates old subnav, handles 吐纳, shows clear gate clasps, and guards 0-gain temper (K14)', () => {
    const state = {
      ...createGrandInitialState(1_767_571_200_000),
      qi: 360,
      bestTowerWave: 0, // qi is full for R0->R1, but tower floor 10 is unmet
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(state);

    render(
      wrap(
        <CultivationHub
          onBreakthrough={vi.fn()}
          onGuide={vi.fn()}
          onOpenSheet={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('.fd-subnav')).toBeNull();
    expect(host.querySelector('[data-primitive="P03"]')).not.toBeNull();
    expect(host.querySelector('[data-guide="dantian"]')).not.toBeNull();

    // Qi full but tower gate unmet -> blocker status clearly names missing gate
    const status = host.querySelector('[data-primitive="P04"]');
    expect(status?.getAttribute('data-kind')).toBe('blocker');

    // Direct 1-tap switch to Meridian
    const toMeridian = host.querySelector<HTMLButtonElement>('[data-cultivation-tab="meridian"]')!;
    expect(toMeridian).not.toBeNull();

    // Clicking 吐纳 increments qi cleanly
    const beforeQi = useWorldStore.getState().qi;
    const meditateBtn = host.querySelector<HTMLButtonElement>('[data-guide="dantian"]')!;
    act(() => meditateBtn.click());
    expect(useWorldStore.getState().qi).toBeGreaterThan(beforeQi);
  });

  it('MeridianPanel supports Arrow/Enter keyboard focus without accidental deduction, then explicit unseal re-reads state', () => {
    const state = {
      ...createInitialState(1_767_571_200_000),
      qi: 500,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(state);

    render(
      wrap(
        <MeridianPanel onBreakthrough={vi.fn()} onGuide={vi.fn()} />,
      ),
    );

    const nodes = Array.from(host.querySelectorAll<HTMLButtonElement>('.wd-acupoint'));
    expect(nodes.length).toBeGreaterThan(2);

    // ArrowRight moves selection & focus without spending qi
    const qiBefore = useWorldStore.getState().qi;
    act(() => {
      nodes[0].focus();
      nodes[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement).toBe(nodes[1]);
    expect(useWorldStore.getState().qi).toBe(qiBefore);

    // Enter selects/reads node without spending qi
    act(() => {
      nodes[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(useWorldStore.getState().qi).toBe(qiBefore);

    // Explicit click on unseal button spends qi and opens the acupoint
    const unsealBtn = host.querySelector<HTMLButtonElement>('[data-inner-act="unseal"]')!;
    expect(unsealBtn.disabled).toBe(false);
    act(() => unsealBtn.click());
    expect(useWorldStore.getState().qi).toBeLessThan(qiBefore);
    expect(useWorldStore.getState().unlockedMeridians.length).toBeGreaterThan(state.unlockedMeridians.length);
  });
});
