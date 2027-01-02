// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { createGrandInitialState, resumeCultivation } from '../../engine/saveEngine';
import { projectLifetime, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { grantGuardianCopy, readStarGuardians } from '../../engine/starGuardians/engine';
import * as investmentEngine from '../../engine/progressionEconomy/investment';
import { buildHomecomingSingleAction } from '../../engine/progressionEconomy/homecoming';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { SceneUiContext } from '../layout/SceneUi';
import { WalletProvider } from '../shell/wallet';
import { OfflineBriefingModal } from '../modals/OfflineBriefingModal';
import { ActiveInvitation } from '../onboarding/ActiveInvitation';
import { MountainMicroWhisper, pickOpeningMicroWhisper } from '../onboarding/MountainMicroWhisper';
import { ArmoryDomainHub } from './ArmoryDomainHub';
import Stage from '../relic/Stage';
import { InvestmentReading } from '../relic/InvestmentReading';
import { StarCallAltar } from './star/StarCallAltar';
import { FirstBond } from './star/FirstBond';
import { StarCallRevealModal } from './star/StarCallRevealModal';
import { StarGuardianRoster } from './star/StarGuardianRoster';

type NodeFs = { readFileSync: (path: string, encoding: 'utf8') => string };
type NodePath = { resolve: (...segments: string[]) => string };

const BANNED_COPY =
  /已入账|已到账|落账|正在落账|留款|余款|折合承伤能力|投资回报|报价|核价|未获准前不投料|未获准前不会投料|零写档|不落档|当前快照无法复核|原局种子|败局种子|试借裸卡|原生来袭|按原名查灵资|战力不足/;

let sceneCssFiles: ReadonlyArray<readonly [string, string]> = [];
let migratedSources: ReadonlyArray<readonly [string, string]> = [];
let voiceRewriteSources: ReadonlyArray<readonly [string, string]> = [];
let host: HTMLElement;
let root: Root;
const initialStore = useWorldStore.getState();
const NOW = 1_767_571_200_000;

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  const fs = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  const path = (await import(/* @vite-ignore */ pathSpec)) as NodePath;

  sceneCssFiles = (['homecoming.css', 'armory.css'] as const).map((file) => [
    file,
    fs.readFileSync(path.resolve('src/styles/scenes', file), 'utf8'),
  ]);

  const migratedPaths = [
    'src/components/modals/OfflineBriefingModal.tsx',
    'src/components/onboarding/ActiveInvitation.tsx',
    'src/components/onboarding/MountainMicroWhisper.tsx',
    'src/components/panels/ArmoryDomainHub.tsx',
    'src/components/relic/Stage.tsx',
    'src/components/relic/InvestmentReading.tsx',
    'src/components/panels/star/StarCallAltar.tsx',
    'src/components/panels/star/FirstBond.tsx',
    'src/components/panels/star/StarCallRevealModal.tsx',
    'src/components/panels/star/StarGuardianRoster.tsx',
  ] as const;
  migratedSources = migratedPaths.map((rel) => [rel, fs.readFileSync(path.resolve(rel), 'utf8')] as const);

  const voicePaths = [
    ...migratedPaths,
    'src/engine/progressionEconomy/homecoming.ts',
    'src/data/v15Combat/diagnosis.raw.ts',
    'src/components/shell/Delegation.tsx',
    'src/components/shell/StudyLedger.tsx',
    'src/components/shell/ResourceBook.tsx',
    'src/data/strongTutorials.ts',
    'src/components/panels/CodexPanel.tsx',
    'src/components/panels/ClonePanel.tsx',
  ] as const;
  voiceRewriteSources = voicePaths.map((rel) => [rel, fs.readFileSync(path.resolve(rel), 'utf8')] as const);
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', {
    locks: { request: (_: string, _o: unknown, f: (lock: object) => boolean) => f({}) },
  });
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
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

function makeSample(realmIndex: number, bestTowerWave: number) {
  return {
    ...createGrandInitialState(NOW),
    realmIndex,
    bestTowerWave,
    towerPeakWave: bestTowerWave,
    unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
    saveStatus: 'ready' as const,
    saveEpoch: 3,
  };
}

describe('V16 G2b Static Redline Hygiene (Zero !important / Zero Bare Forms / Zero Banned Copy)', () => {
  it('homecoming.css and armory.css declare @layer scenes under [data-ui="v16"] with zero !important', () => {
    for (const [name, css] of sceneCssFiles) {
      expect(css, `${name} must declare @layer scenes`).toContain('@layer scenes');
      expect(css, `${name} must scope under [data-ui="v16"]`).toContain('[data-ui="v16"]');
      expect(css, `${name} must contain zero !important`).not.toMatch(/!important/i);
    }
  });

  it('all migrated Prototype 3 & 4 TSX files have zero bare form tags', () => {
    for (const [rel, src] of migratedSources) {
      expect(src, `${rel} bare <select>`).not.toMatch(/<select\b/i);
      expect(src, `${rel} bare <input>`).not.toMatch(/<input\b/i);
      expect(src, `${rel} bare <textarea>`).not.toMatch(/<textarea\b/i);
      expect(src, `${rel} bare <form>`).not.toMatch(/<form\b/i);
      expect(src, `${rel} bare <fieldset>`).not.toMatch(/<fieldset\b/i);
      expect(src, `${rel} bare <details>`).not.toMatch(/<details\b/i);
      expect(src, `${rel} bare <summary>`).not.toMatch(/<summary\b/i);
    }
  });

  it('all G2b migrated and voice-rewritten source files contain zero blacklisted phrases', () => {
    for (const [rel, src] of voiceRewriteSources) {
      expect(src, `${rel} must contain zero banned copy`).not.toMatch(BANNED_COPY);
    }
  });
});

describe('V16 G2b Prototype 3 (出关聚宝归山仪 + 山中来邀 + 0-30 分微演出)', () => {
  it('OfflineBriefingModal renders V16 SilkScroll/RiteStamp/LootTray with 0-input settlement and all 7 testids', () => {
    const resumed = resumeCultivation(makeSample(2, 64), NOW + 28_800_000);
    useWorldStore.setState(resumed);
    const onNavigate = vi.fn();
    const dismiss = vi.fn();

    render(
      <OfflineBriefingModal
        summary={resumed.pendingOfflineSummary!}
        onNavigate={onNavigate}
        dismiss={dismiss}
      />,
    );

    const dialog = host.querySelector('dialog[data-ui="v16"][data-primitive="P06"]');
    expect(dialog).not.toBeNull();
    expect(host.querySelector('[data-primitive="P12"]')).not.toBeNull();
    expect(host.querySelector('[data-primitive="P10"]')).not.toBeNull();

    const card = host.querySelector('[data-testid="return-card"]');
    expect(card?.textContent).toContain('出关所得，已收好');
    expect(card?.textContent).toContain('火候够了。去修行处看看，何时破境由你。');
    expect(card?.textContent).not.toMatch(/点击领取|领取全部/);
    expect(host.querySelector('[data-testid="return-go"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="safe-exit"]')).not.toBeNull();

    // Open same-surface ledger: strictly 1 return-ledger-close control, zero writes
    act(() => host.querySelector<HTMLButtonElement>('[data-testid="return-ledger-open"]')!.click());
    expect(host.querySelector('[data-testid="return-ledger"]')).not.toBeNull();
    expect(host.querySelectorAll('[data-testid="return-ledger-close"]')).toHaveLength(1);
    expect(saveSession.write).not.toHaveBeenCalled();

    // Close ledger restores focus to return-ledger-open
    act(() => host.querySelector<HTMLButtonElement>('[data-testid="return-ledger-close"]')!.click());
    expect(document.activeElement).toBe(host.querySelector('[data-testid="return-ledger-open"]'));
  });

  it('homecoming wait fallback uses V16 voice copy #09 without banned words', () => {
    const s = makeSample(11, 600);
    const summary = {
      elapsedSec: 3600,
      qiGained: 0,
      spiritGained: 0,
      spiritStonesGained: 0,
      relicEssenceGained: 0,
      timeDewGained: 0,
      daoEssenceGained: 0,
      immortalSeekTokensGained: 0,
      bodyTemperGained: 0,
      starDustGained: 0,
      herbsHarvested: {},
      pillsCrafted: {},
      sweepRuns: 0,
      sweepBasisWave: 600,
      towerAutoToWave: 600,
      overflowSec: 0,
      longevityChestsGained: 0,
      starPointsGained: 0,
      travelMemoirsGained: 0,
      sweepRelicRemnants: 0,
    } as NonNullable<typeof s.pendingOfflineSummary>;
    const action = buildHomecomingSingleAction({ ...s, pendingOfflineSummary: summary }, summary);
    expect(action.kind).toBe('wait');
    if (action.kind === 'wait') {
      expect(action.reason).toBe('东西收好了。眼下不急，再养一阵。');
    }
  });

  it('ActiveInvitation uses P06 + P11 with 02 §4.1 real character lines and permanent dismiss hint', async () => {
    const s = makeSample(0, 0);
    useWorldStore.setState({ ...s, invitations: undefined });
    const go = vi.fn();

    render(wrap(<ActiveInvitation blocked={false} />, { navigateTo: go, followGuide: go, openSheet: go }));

    const ticket = useWorldStore.getState().observeInvitation(true, false)!;
    await act(async () => {
      await useWorldStore.getState().presentInvitation(ticket, () => true);
    });

    const invite = host.querySelector('[data-testid="active-invite"]');
    expect(invite).not.toBeNull();
    expect(invite?.getAttribute('data-node-id')).toBe('core_tower_cultivation');
    expect(invite?.querySelector('[data-primitive="P11"]')).not.toBeNull();
    expect(invite?.textContent).toContain('冷就进来。塔门在背后，先看一眼。');
    expect(host.textContent).toContain('往后不再邀这件事');

    const dismissBtn = host.querySelector<HTMLButtonElement>('[data-testid="invite-dismiss"]')!;
    expect(dismissBtn.textContent?.trim()).toBe('略过');
  });

  it('MountainMicroWhisper only emits grounded beats, never fabricates unowned guardians, and auto-recedes in 2.8s', () => {
    vi.useFakeTimers();
    const fresh = makeSample(0, 0);
    useWorldStore.setState(fresh);

    // Unowned guardian must never speak
    const seen = new Set<string>(['whisper_f0_snow_door']);
    const beatNoGuardian = pickOpeningMicroWhisper(fresh, 'combat', { wave: 0, realm: 0, meridians: 0 }, seen);
    expect(beatNoGuardian).toBeNull();

    // Owned AND deployed wu_yong speaks authentic line
    const sg = readStarGuardians(fresh);
    const withWuYong = grantGuardianCopy(sg, 'wu_yong').sg;
    const deployedState = {
      ...fresh,
      bestTowerWave: 12,
      starGuardians: { ...withWuYong, activeSquad: ['wu_yong' as const] },
    };
    const beatWithWuYong = pickOpeningMicroWhisper(
      deployedState,
      'combat',
      { wave: 12, realm: 0, meridians: 0 },
      new Set<string>(),
    );
    expect(beatWithWuYong?.speaker).toBe('武庸');
    expect(beatWithWuYong?.line).toBe('站我背风这边。省得吃一嘴沙。');

    // Live mount auto-dismisses after 2800ms
    render(<MountainMicroWhisper activeView="combat" blocked={false} />);
    expect(host.querySelector('[data-v16-whisper="whisper_f0_snow_door"]')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(2850);
    });
    expect(host.querySelector('[data-v16-whisper]')).toBeNull();
    vi.useRealTimers();
  });
});

describe('V16 G2b Prototype 4 (器阵 · 藏剑阁锋芒推演 + 星宫请星台双初缘)', () => {
  it('ArmoryDomainHub eliminates legacy stacked subnavs and uses a single P03 SceneSeal', () => {
    const s = makeSample(2, 65);
    useWorldStore.setState(s);
    const onChangeSection = vi.fn();

    render(
      wrap(
        <ArmoryDomainHub
          section="gear"
          gearTab="enhance"
          onChangeSection={onChangeSection}
          onChangeGearTab={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('.fd-subnav')).toBeNull();
    expect(host.querySelector('.fd-gear-subbar')).toBeNull();
    expect(host.querySelector('.fd-resonance-bar')).toBeNull();
    expect(host.querySelector('[data-primitive="P03"]')).not.toBeNull();

    // Direct 1-tap switch to Star Palace on trailing button
    const toStars = host.querySelector<HTMLButtonElement>('[data-armory-section="stars"]')!;
    expect(toStars).not.toBeNull();
    act(() => toStars.click());
    expect(onChangeSection).toHaveBeenCalledWith('stars');
  });

  it('Stage enters Left-Current / Right-Candidate comparison with explicit ↑实得 / ↓失去 and P09 transfer toggle', () => {
    const base = makeSample(2, 40);
    const bag = readLifetime(base);
    const equipped = bag.items.find((o) => o.id === bag.slots.weapon)!;
    equipped.enhance = 12;
    const candidate = {
      ...equipped,
      id: 'r_candidate_cleaver',
      species: 'relic_iron_cleaver',
      form: 'relic_iron_cleaver',
      enhance: 0,
      stars: 1,
    };
    bag.items.push(candidate);
    const s = {
      ...base,
      ownedRelics: Array.from(new Set([...base.ownedRelics, 'relic_iron_cleaver'])),
      ...projectLifetime(base, bag),
    };
    useWorldStore.setState(s);

    render(wrap(<Stage />));

    // Normal mode shows equipped weapon + enhance action
    expect(host.querySelector('[data-guide="gear-enhance"]')).not.toBeNull();

    // Clicking candidate switches to Left-Current / Right-Candidate comparison mode
    const candBtn = host.querySelector<HTMLButtonElement>('[data-object-id="r_candidate_cleaver"]')!;
    expect(candBtn).not.toBeNull();
    act(() => candBtn.click());

    expect(host.textContent).toContain('现用');
    expect(host.textContent).toContain('候选');
    expect(host.textContent).toContain('↑ 实得');
    expect(host.textContent).toContain('↓ 失去');
    expect(host.querySelector('[data-primitive="P09"][data-kind="toggle"]')).not.toBeNull();
    // Equip is explicit and separate from Enhance
    expect(host.querySelector('[data-try-equip]')).not.toBeNull();
    expect(host.querySelector('[data-guide="gear-enhance"]')).toBeNull();
  });

  it('InvestmentReading calls readInvestment lazily only on open and hides purchase button in read-only floor mode (K02/K03/K23)', () => {
    const s = { ...makeSample(3, 164), daoTiers: { gear_soul: 3 }, spiritStones: 265873 };
    const book = readLifetime(s);
    Object.assign(book.items.find((o) => o.id === book.slots.weapon)!, { stars: 3, enhance: 60 });
    useWorldStore.setState({ ...s, ...projectLifetime(s, book), towerInk: { ...s.towerInk, auto: true } });

    const spy = vi.spyOn(investmentEngine, 'readInvestment');

    // Closed state: must NOT call readInvestment
    render(<InvestmentReading floor={165} />);
    expect(spy).not.toHaveBeenCalled();

    // Open: calls readInvestment once, shows P07 JadeLedger + 锋芒推演 + read-only notice (no buy button!)
    act(() => host.querySelector<HTMLButtonElement>('[data-testid="investment-open"]')!.click());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-primitive="P07"]')).not.toBeNull();
    expect(host.textContent).toContain('本关预计能承受的伤害');
    expect(host.textContent).toContain('战报来路只作比较');
    expect(host.textContent).not.toMatch(/用 .* 灵石/);
  });

  it('StarCallAltar separates first 10-token gift from summoning and FirstBond confirms 2 picks without drawing (K15)', () => {
    const s = {
      ...makeSample(1, 12),
      starterGuardianPicked: false,
      immortalSeekTokens: 0,
    };
    useWorldStore.setState(s);

    render(wrap(<StarCallAltar onOpenRoster={vi.fn()} />));

    // Exact 02 §3 #26 gift line
    expect(host.textContent).toContain('台上留了 10 枚请星令。先收下，想请时再请。');
    const giftBtn = host.querySelector<HTMLButtonElement>('[data-star-call="first-ten-gift"]')!;
    act(() => giftBtn.click());
    expect(useWorldStore.getState().immortalSeekTokens).toBe(10);
    // Must NOT auto-pull!
    expect(readStarGuardians(useWorldStore.getState()).pity.totalCalls).toBe(0);

    // FirstBond selects 2 distinct elites and confirms without spending tokens
    render(wrap(<FirstBond />));
    const candidates = host.querySelectorAll<HTMLButtonElement>('.bond-roster button');
    expect(candidates.length).toBeGreaterThanOrEqual(2);
    act(() => {
      candidates[0].click();
      candidates[1].click();
    });
    const confirm = host.querySelector<HTMLButtonElement>('[data-testid="first-bond-confirm"]')!;
    expect(confirm.disabled).toBe(false);
    act(() => confirm.click());
    expect(useWorldStore.getState().immortalSeekTokens).toBe(10);
    expect(readStarGuardians(useWorldStore.getState()).firstBond).toHaveLength(2);
  });

  it('StarCallRevealModal and StarGuardianRoster warn explicitly which lead guardian will be replaced on full squad', () => {
    const base = makeSample(2, 50);
    let sg = readStarGuardians(base);
    sg = grantGuardianCopy(sg, 'wu_yong').sg;
    sg = grantGuardianCopy(sg, 'bo_qing').sg;
    sg = grantGuardianCopy(sg, 'feng_jiuge').sg;
    // Squad cap at R2 is 2; put wu_yong as lead + bo_qing as 2nd -> full squad!
    sg = { ...sg, activeSquad: ['wu_yong', 'bo_qing'] };
    useWorldStore.setState({ ...base, starGuardians: sg });

    render(
      wrap(
        <StarCallRevealModal
          outcomes={[{ kind: 'guardian', guardianId: 'feng_jiuge', isNew: true, isVenerable: false }]}
          pool="standard"
          count={1}
          currencyCount={5}
          currencyName="请星令"
          canDraw1
          canDraw10={false}
          deployedIds={['wu_yong', 'bo_qing']}
          onDrawAgain={vi.fn()}
          onOpenRoster={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('[data-primitive="P12"]')).not.toBeNull();
    expect(host.querySelector('[data-primitive="P10"]')).not.toBeNull();
    expect(host.textContent).toContain('将换下 武庸');

    // Roster also explicitly warns 将换下 武庸
    render(wrap(<StarGuardianRoster onGoCall={vi.fn()} />));
    expect(host.textContent).toContain('将换下 武庸');
  });
});
