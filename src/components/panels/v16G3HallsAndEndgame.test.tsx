// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGrandInitialState } from '../../engine/saveEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { SceneUiContext } from '../layout/SceneUi';
import { WalletProvider } from '../shell/wallet';
import { SaveModal } from '../modals/SaveModal';
import { MarketPanel } from './MarketPanel';
import { CodexPanel } from './CodexPanel';
import { ClonePanel } from './ClonePanel';
import { SectPanel } from './SectPanel';
import { LawsPanel } from './LawsPanel';
import { PrestigePanel } from './PrestigePanel';
import { TutorialDraft } from '../swordDeck/TutorialDraft';
import { WorldBossReport } from '../worldBoss/WorldBossReport';

type NodeFs = { readFileSync: (path: string, encoding: 'utf8') => string };
type NodePath = { resolve: (...segments: string[]) => string };

const BANNED_COPY =
  /已入账|已到账|落账|正在落账|回执|日结入账|留款|余款|资金缺口|可支配余额|折合承伤能力|投资回报|报价|核价|收益率|未获准前不投料|未获准前不会投料|请核对后重报|确认授权即视为|请自行决定|请谨慎操作|最终以实际结果为准|不构成承诺|零写档|零写入|不落档|当前快照无法复核|会话失效|原局种子|败局种子|输入带|指纹|事件 ID|按原名查灵资|试借裸卡|原生来袭|\bDPS\b|\bEHP\b|覆盖参数|尊敬的用户|点击此处|立即前往完成|错过血亏|漏了几件|必胜/;

const BARE_FORM_REGEX = /<(select|input|textarea|form|fieldset|details|summary)\b/i;

const G3B_SCENE_CSS = [
  'src/styles/scenes/settings.css',
  'src/styles/scenes/worldBoss.css',
  'src/styles/scenes/swordDeck.css',
  'src/styles/scenes/market.css',
  'src/styles/scenes/codex.css',
  'src/styles/scenes/artifacts.css',
  'src/styles/scenes/clones.css',
  'src/styles/scenes/sect.css',
  'src/styles/scenes/laws.css',
  'src/styles/scenes/prestige.css',
] as const;

const G3B_CLEANED_LEGACY_CSS = [
  'src/components/panels/sectPanel.css',
  'src/components/artifacts/artifacts.css',
  'src/components/swordDeck/BattleStage.css',
  'src/components/sect/sectRtsStage.css',
  'src/components/panels/market/appraisal.css',
  'src/components/panels/market/antique.css',
  'src/styles/scene-market.css',
  'src/styles/scene-prestige.css',
] as const;

const G3B_MIGRATED_TSX = [
  'src/components/panels/MarketPanel.tsx',
  'src/components/panels/market/TargetPicker.tsx',
  'src/components/panels/CodexPanel.tsx',
  'src/components/artifacts/ArtifactHallModal.tsx',
  'src/components/artifacts/RebirthGateCard.tsx',
  'src/components/panels/ClonePanel.tsx',
  'src/components/panels/SectPanel.tsx',
  'src/components/panels/SectDiscipleSheets.tsx',
  'src/components/panels/SectLegacySheet.tsx',
  'src/components/panels/SectTournamentSheet.tsx',
  'src/components/panels/SectRtsBriefing.tsx',
  'src/components/sect/SectMuster.tsx',
  'src/components/sect/SectRtsStage.tsx',
  'src/components/panels/LawsPanel.tsx',
  'src/components/panels/PrestigePanel.tsx',
  'src/components/panels/prestige/FerryPapers.tsx',
  'src/components/panels/AscensionScene.tsx',
  'src/components/modals/AscensionModal.tsx',
  'src/components/worldBoss/WorldBossHall.tsx',
  'src/components/worldBoss/WorldBossStage.tsx',
  'src/components/worldBoss/WorldBossReport.tsx',
  'src/components/swordDeck/SwordDeck.tsx',
  'src/components/swordDeck/SwordGate.tsx',
  'src/components/swordDeck/Loadout.tsx',
  'src/components/swordDeck/Scroll.tsx',
  'src/components/swordDeck/TutorialDraft.tsx',
  'src/components/modals/SaveModal.tsx',
  'src/components/modals/CloudSealSection.tsx',
  'src/components/modals/PowerPwaSection.tsx',
] as const;

let fsMod: NodeFs;
let pathMod: NodePath;
let host: HTMLElement;
let root: Root;
const initialStore = useWorldStore.getState();
const NOW = 1_767_571_200_000;

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  fsMod = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  pathMod = (await import(/* @vite-ignore */ pathSpec)) as NodePath;
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', {
    userAgent: 'vitest',
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
      readText: vi.fn().mockResolvedValue(''),
    },
    locks: { request: (_: string, _o: unknown, f: (lock: object) => boolean) => f({}) },
  });
  vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  Element.prototype.scrollIntoView = vi.fn();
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

describe('V16 G3-B Static Redlines (Zero !important / Zero Bare Forms / Zero Banned Copy)', () => {
  it('all new G3-B scene stylesheets declare @layer scenes under [data-ui="v16"] with zero !important', () => {
    for (const rel of G3B_SCENE_CSS) {
      const css = fsMod.readFileSync(pathMod.resolve(rel), 'utf8');
      expect(css, `${rel} must declare @layer scenes`).toContain('@layer scenes');
      expect(css, `${rel} must scope under [data-ui="v16"]`).toContain('[data-ui="v16"]');
      expect(css, `${rel} must contain zero !important`).not.toMatch(/!important/i);
    }
  });

  it('cleaned G3-B legacy stylesheets contain zero !important', () => {
    for (const rel of G3B_CLEANED_LEGACY_CSS) {
      const css = fsMod.readFileSync(pathMod.resolve(rel), 'utf8');
      expect(css, `${rel} must contain zero !important`).not.toMatch(/!important/i);
    }
  });

  it('all migrated G3-B business TSX files contain zero bare form tags and zero banned copy', () => {
    for (const rel of G3B_MIGRATED_TSX) {
      const src = fsMod.readFileSync(pathMod.resolve(rel), 'utf8');
      expect(src, `${rel} must have zero bare form tags`).not.toMatch(BARE_FORM_REGEX);
      expect(src, `${rel} must have zero 02 §2.2 banned copy`).not.toMatch(BANNED_COPY);
    }
  });

  it('SectPanel and SectLegacySheet removed duplicate inline <style href="sect-panel"> injections', () => {
    const sectSrc = fsMod.readFileSync(pathMod.resolve('src/components/panels/SectPanel.tsx'), 'utf8');
    const legacySrc = fsMod.readFileSync(pathMod.resolve('src/components/panels/SectLegacySheet.tsx'), 'utf8');
    expect(sectSrc).not.toContain('sectPanel.css?inline');
    expect(legacySrc).not.toContain('sectPanel.css?inline');
    expect(sectSrc).not.toContain('<style');
    expect(legacySrc).not.toContain('<style');
  });
});

describe('V16 G3-B Unified Sect Form & SaveModal / SoundMixer Contracts (K01)', () => {
  it('SectPanel uses unified V16 P09+P05 founding form with zero native <form> and creates a sect', () => {
    const s = {
      ...createGrandInitialState(NOW),
      realmIndex: 6,
      spiritStones: 500_000,
      daoTiers: { sect_court: 1 },
      everDaoTiers: { sect_court: 1 },
      unlockedSystems: ['combat', 'meridian', 'sect'] as const,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState({ ...s, unlockedSystems: [...s.unlockedSystems] });

    render(wrap(<SectPanel />));
    const rootEl = host.querySelector('[data-ui="v16"][data-scene="sect"]');
    expect(rootEl).toBeTruthy();
    expect(host.querySelector('form')).toBeNull();
    expect(host.querySelector('[data-sect-form="unified"]')).toBeTruthy();
    const input = host.querySelector<HTMLInputElement>('[data-testid="sect-name-input"]');
    expect(input?.value).toBe('问鼎宗');

    const establishBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('开山立宗'),
    )!;
    expect(establishBtn.disabled).toBe(false);
    act(() => establishBtn.click());
    expect(useWorldStore.getState().sect.name).toBe('问鼎宗');
  });

  it('SaveModal puts sound mute toggle in the first row and preserves V22 export/import/file/backup', async () => {
    const s = {
      ...createGrandInitialState(NOW),
      spiritStones: 12345,
      soundEnabled: true,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(s);
    const onClose = vi.fn();

    render(wrap(<SaveModal onClose={onClose} />));

    // First row is the sound mute switch
    const firstRow = host.querySelector('[data-settings-first-row="sound-mute"]');
    expect(firstRow).toBeTruthy();
    const muteBtn = firstRow!.querySelector<HTMLButtonElement>('[data-ink-mute="settings"]')!;
    expect(muteBtn.getAttribute('role')).toBe('switch');
    expect(muteBtn.getAttribute('aria-checked')).toBe('true');
    act(() => muteBtn.click());
    expect(useWorldStore.getState().soundEnabled).toBe(false);

    // Switch to Sound & Quality tab -> verify P09 range tracks
    act(() => host.querySelector<HTMLButtonElement>('[data-save-tab="power"]')!.click());
    expect(host.querySelector('[data-ink-track="ambient"]')).toBeTruthy();
    expect(host.querySelector('[data-ink-track="music"]')).toBeTruthy();
    expect(host.querySelector('[data-ink-track="effects"]')).toBeTruthy();

    // Switch to Local Save tab -> verify export, file control, backup restore, and V22 import
    act(() => host.querySelector<HTMLButtonElement>('[data-save-tab="local"]')!.click());
    expect(host.querySelector('[data-primitive="P09"][data-kind="file"]')).toBeTruthy();
    expect(host.textContent).toContain('找回替换前进度');

    const exportBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('复制存档'),
    )!;
    await act(async () => {
      exportBtn.click();
    });
    const exportField = host.querySelector<HTMLTextAreaElement>('#save-export')!;
    expect(exportField.value.length).toBeGreaterThan(40);

    // Import the exported V22 save into a mutated state
    const exportedCode = exportField.value;
    act(() => useWorldStore.setState({ spiritStones: 99 }));
    const importField = host.querySelector<HTMLTextAreaElement>('#save-import')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(importField, exportedCode);
      importField.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const importBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('导入并替换当前进度'),
    )!;
    expect(importBtn.disabled).toBe(false);
    act(() => importBtn.click());
    expect(useWorldStore.getState().spiritStones).toBe(12345);
    expect(onClose).toHaveBeenCalled();
  });
});

describe('V16 G3-B TutorialDraft 7 data-testid Anchors (R15)', () => {
  it('preserves all 7 TutorialDraft data-testid anchors through cards -> relic -> route -> finish', () => {
    const onComplete = vi.fn();
    render(<TutorialDraft onComplete={onComplete} />);

    // 1. sword-tutorial-draft, 2. draft-card-*, 3. draft-skip
    expect(host.querySelector('[data-testid="sword-tutorial-draft"]')).toBeTruthy();
    expect(host.querySelector('[data-ui="v16"][data-scene="swordDeck"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="draft-card-cloud"]')).toBeTruthy();
    const skipBtn = host.querySelector<HTMLButtonElement>('[data-testid="draft-skip"]')!;
    expect(skipBtn).toBeTruthy();

    act(() => skipBtn.click());

    // 4. draft-relic -> 5. draft-map
    const relicBtn = host.querySelector<HTMLButtonElement>('[data-testid="draft-relic"]')!;
    expect(relicBtn).toBeTruthy();
    act(() => relicBtn.click());

    const mapBtn = host.querySelector<HTMLButtonElement>('[data-testid="draft-map"]')!;
    expect(mapBtn).toBeTruthy();
    act(() => mapBtn.click());

    // 6. draft-route-* -> 7. draft-finish
    const routeBtn = host.querySelector<HTMLButtonElement>('[data-testid="draft-route-battle"]')!;
    expect(routeBtn).toBeTruthy();
    const finishBtn = host.querySelector<HTMLButtonElement>('[data-testid="draft-finish"]')!;
    expect(finishBtn.disabled).toBe(true);

    act(() => routeBtn.click());
    expect(finishBtn.disabled).toBe(false);
    act(() => finishBtn.click());
    expect(onComplete).toHaveBeenCalledOnce();
  });
});

describe('V16 G3-B Market, Codex, Clones, Laws, Prestige & WorldBoss Smoke Verification', () => {
  it('MarketPanel mounts V16 market scene with scene-market-p.webp portrait source', () => {
    useWorldStore.setState({ ...createGrandInitialState(NOW), realmIndex: 2, spiritStones: 500 });
    render(wrap(<MarketPanel />));
    expect(host.querySelector('[data-ui="v16"][data-scene="market"]')).toBeTruthy();
    expect(host.querySelector('source[srcset="/art/scene-market-p.webp"]')).toBeTruthy();
  });

  it('CodexPanel supports alias search and discovered trivia flip card without side effects (K14)', () => {
    const s = {
      ...createGrandInitialState(NOW),
      discoveredCodex: ['codex_herb_green', 'codex_relic_bamboo'],
    };
    useWorldStore.setState(s);

    let currentSheet: string | null = null;
    const renderCodex = () =>
      render(
        wrap(<CodexPanel />, {
          sheet: currentSheet as never,
          openSheet: (next) => {
            currentSheet = next;
            renderCodex();
          },
          closeSheet: () => {
            currentSheet = null;
            renderCodex();
          },
        }),
      );

    renderCodex();
    expect(host.querySelector('[data-ui="v16"][data-scene="codex"]')).toBeTruthy();

    // Alias search "木剑" matches codex_relic_bamboo (青竹本命剑)
    const searchInput = host.querySelector<HTMLInputElement>('[data-testid="codex-search-input"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(searchInput, '木剑');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('青竹本命剑');

    // Open discovered entry and flip trivia card
    currentSheet = 'codex:entry:codex_herb_green';
    renderCodex();
    const flipBtn = host.querySelector<HTMLButtonElement>('[data-codex-flip="codex_herb_green"]')!;
    expect(flipBtn).toBeTruthy();
    act(() => flipBtn.click());
    expect(host.querySelector('[data-codex-trivia="note"]')?.textContent).toContain('昨夜的月亮');
    expect(host.querySelector('[data-codex-trivia="use"]')).toBeTruthy();
  });

  it('ClonePanel, LawsPanel, PrestigePanel, and WorldBossReport mount V16 scene roots cleanly', () => {
    const s = {
      ...createGrandInitialState(NOW),
      realmIndex: 5,
      bestTowerWave: 260,
      towerPeakWave: 260,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(s);

    render(wrap(<ClonePanel />));
    expect(host.querySelector('[data-ui="v16"][data-scene="clones"]')).toBeTruthy();
    expect(host.textContent).toContain('有分身正闲着');

    render(wrap(<LawsPanel />));
    expect(host.querySelector('[data-ui="v16"][data-scene="laws"]')).toBeTruthy();

    render(wrap(<PrestigePanel />));
    expect(host.querySelector('[data-ui="v16"][data-scene="prestige"]')).toBeTruthy();

    render(
      wrap(
        <WorldBossReport
          asDialog={false}
          outcome={{
            bossId: 'red_furnace_lord',
            mode: 'daily_raid',
            victory: true,
            barsBroken: 14,
            totalDamage: 120000,
            hordeKills: 18,
            shieldBreaks: 3,
            pillarsBroken: 0,
            starCoreBlasts: 0,
            durationSec: 75,
            usedManual: false,
          }}
          previousBestBars={10}
          crystalsEarned={12}
          remainingTickets={2}
          onRetry={vi.fn()}
          onReturnHome={vi.fn()}
        />,
      ),
    );
    expect(host.querySelector('[data-ui="v16"][data-scene="worldBoss"]')).toBeTruthy();
    expect(host.querySelector('[data-primitive="P12"]')).toBeTruthy();
    expect(host.querySelector('[data-primitive="P10"]')).toBeTruthy();
  });
});
