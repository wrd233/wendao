// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAR_GUARDIANS, STAR_GUARDIAN_MAP, type GuardianId } from '../../data/starGuardians';
import { createGrandInitialState } from '../../engine/saveEngine';
import { grantGuardianCopy, readStarGuardians } from '../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../engine/starGuardians/types';
import { useWorldStore } from '../../store/worldStore';
import { SceneUiContext } from '../layout/SceneUi';
import { WalletProvider } from '../shell/wallet';
import { arrivals } from './star/GuardianArrival';
import { arrivalsInOrder, StarCallRevealModal, starLine } from './star/StarCallRevealModal';
import { ArmoryDomainHub } from './ArmoryDomainHub';
import { GrandChainReport, idleChange } from './tower/GrandTowerWidgets';
import { qiReading, stageName } from '../system/cultivationReading';
import { cultivationGoal } from '../../engine/attentionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { evaluateGameCave } from '../../engine/caveGrid';

type NodeFs = {
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, encoding: 'utf8') => string;
};
type NodePath = { resolve: (...segments: string[]) => string };

let host: HTMLElement;
let root: Root;
let fsMod: NodeFs;
let pathMod: NodePath;
const initialStore = useWorldStore.getState();

beforeAll(async () => {
  const fsSpec = 'node:fs';
  const pathSpec = 'node:path';
  fsMod = (await import(/* @vite-ignore */ fsSpec)) as NodeFs;
  pathMod = (await import(/* @vite-ignore */ pathSpec)) as NodePath;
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

function wrap(node: ReactNode) {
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

describe('V16 G2 Deep Experience Regressions', () => {
  it('all 15 GuardianIds have matching standing WebP portraits and original arrival lines distinct from cfg.tagline', () => {
    expect(STAR_GUARDIANS).toHaveLength(15);
    for (const g of STAR_GUARDIANS) {
      const assetPath = pathMod.resolve('src/assets/v16/guardian-arrivals', `${g.id}.webp`);
      expect(fsMod.existsSync(assetPath), `missing standing portrait for ${g.id}`).toBe(true);
      const entry = arrivals[g.id];
      expect(entry.line.trim().length, `empty arrival line for ${g.id}`).toBeGreaterThan(4);
      expect(entry.line).not.toBe(STAR_GUARDIAN_MAP[g.id].tagline);
      expect(entry.use.trim().length, `empty arrival use for ${g.id}`).toBeGreaterThan(4);
    }
  });

  it('moonPool.css stays inside @layer scenes under [data-ui="v16"] with zero !important', () => {
    const css = fsMod.readFileSync(pathMod.resolve('src/styles/scenes/moonPool.css'), 'utf8');
    expect(css).toContain('@layer scenes');
    expect(css).toContain('[data-ui="v16"]');
    expect(css).not.toMatch(/!important/i);
  });

  it('StarCallRevealModal shows 10th-pull new guardian first while preserving exact 01..10 receipt order', () => {
    const s = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2, bestTowerWave: 64 };
    let sg = readStarGuardians(s);
    sg = grantGuardianCopy(sg, 'long_gong').sg;
    sg = { ...sg, activeSquad: ['long_gong'] };
    useWorldStore.setState({ ...s, starGuardians: sg });

    const outcomes: StarCallOutcome[] = [
      ...Array.from({ length: 9 }, () => ({
        kind: 'traces' as const,
        tracesFaction: 'domains' as const,
        tracesAmount: 10,
      })),
      { kind: 'guardian', guardianId: 'long_gong', isNew: true, isVenerable: false },
    ];

    expect(arrivalsInOrder(outcomes)).toEqual([{ id: 'long_gong', index: 9 }]);
    expect(outcomes.map(starLine)[9].label).toContain('10');
    expect(outcomes.map(starLine)[9].label).toContain('龙公');

    render(
      wrap(
        <StarCallRevealModal
          outcomes={outcomes}
          pool="standard"
          count={10}
          paid={10}
          currencyCount={0}
          currencyName="请星令"
          canDraw1={false}
          canDraw10={false}
          onDrawAgain={vi.fn()}
          onOpenRoster={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );

    // First frame must be Long Gong arrival, NOT the 9 traces
    expect(host.querySelector('.wd-arrival')?.getAttribute('data-summary')).toBe('false');
    expect(host.querySelector('.wd-meet-words')?.textContent).toContain('龙公');
    expect(host.querySelector('.wd-meet-words')?.textContent).toContain(arrivals.long_gong.line);

    // Click "看所得" -> summary keeps 10 entries in exact original 01..10 order
    const toSummary = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('看所得'),
    )!;
    act(() => toSummary.click());
    expect(host.querySelector('.wd-arrival')?.getAttribute('data-summary')).toBe('true');
    const chips = Array.from(host.querySelectorAll('.wd-loot-chip'));
    expect(chips).toHaveLength(10);
    expect(chips[0].textContent).toContain('01');
    expect(chips[9].textContent).toContain('10');
    expect(chips[9].textContent).toContain('龙公');
  });

  it('StarCallRevealModal does not fabricate first meeting for repeat/traces-only draws and labels shard exchange honestly', () => {
    const s = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2, bestTowerWave: 64 };
    useWorldStore.setState(s);

    render(
      wrap(
        <StarCallRevealModal
          outcomes={[{ kind: 'guardian', guardianId: 'lu_weiyin', isNew: false, isVenerable: false }]}
          pool="standard"
          count={1}
          paid={60}
          exchange
          currencyCount={540}
          currencyName="天机碎玉"
          canDraw1={false}
          canDraw10={false}
          onDrawAgain={vi.fn()}
          onOpenRoster={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );

    expect(host.querySelector('.wd-arrival')?.getAttribute('data-summary')).toBe('true');
    expect(host.querySelector('.wd-meet-words')).toBeNull();
    expect(host.textContent).toContain('天机碎玉兑换');
    expect(host.textContent).not.toContain('请星台 · 单抽');
  });

  it('StarCallRevealModal re-validates live squad before full-squad lead replacement', () => {
    const base = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2, bestTowerWave: 64 };
    let sg = readStarGuardians(base);
    for (const id of ['long_gong', 'bo_qing', 'lu_weiyin'] as GuardianId[]) {
      sg = grantGuardianCopy(sg, id).sg;
    }
    sg = { ...sg, activeSquad: ['long_gong', 'bo_qing'] };
    useWorldStore.setState({ ...base, starGuardians: sg });

    render(
      wrap(
        <StarCallRevealModal
          outcomes={[{ kind: 'guardian', guardianId: 'lu_weiyin', isNew: true, isVenerable: false }]}
          pool="standard"
          count={1}
          currencyCount={5}
          currencyName="请星令"
          canDraw1
          canDraw10={false}
          onDrawAgain={vi.fn()}
          onOpenRoster={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    );

    const deployBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('上阵 · 换下龙公'),
    )!;
    expect(deployBtn).toBeDefined();

    // Simulate concurrent squad mutation right before the click handler reads live store
    const live = useWorldStore.getState();
    act(() => {
      useWorldStore.setState({
        starGuardians: { ...readStarGuardians(live), activeSquad: ['bo_qing', 'long_gong'] },
      });
      deployBtn.click();
    });
    expect(host.querySelector('[role="status"]')?.textContent).toContain('阵位有变');
    expect(readStarGuardians(useWorldStore.getState()).activeSquad).toEqual(['bo_qing', 'long_gong']);
  });

  it('GrandChainReport formats 0->18 idle rate without +100% and toggles auto/manual without restarting battle', () => {
    expect(idleChange(0, 18)).toBe('开始每分获得 18 灵石');
    expect(idleChange(0, 18)).not.toContain('%');

    const s = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2, bestTowerWave: 164 };
    useWorldStore.setState({ ...s, towerInk: { ...s.towerInk, auto: true } });
    const onContinue = vi.fn();

    render(
      wrap(
        <GrandChainReport
          data={{
            foe: '熔炉狱卒·铁壁',
            reason: 'defeat',
            defeat: { floor: 165, timeout: false },
            startStage: 165,
            lastCleared: 164,
            clears: 0,
            stonesGained: 0,
            poolPayout: 0,
            idleStart: 3803,
            idleEnd: 3803,
            boxesEarned: 0,
            intrusionsSlain: 0,
          }}
          nextFloor={165}
          onContinue={onContinue}
          onReturn={vi.fn()}
        />,
      ),
    );

    // 4-zero stat grid is collapsed initially so failure reason owns first glance
    expect(host.querySelector('.wd-battle-ledger')).toBeNull();
    expect(host.textContent).toContain('气血耗尽');

    // Mode toggle flips towerInk.auto without calling onContinue
    const modeBtn = host.querySelector<HTMLButtonElement>('[data-rematch-mode="auto"]')!;
    expect(modeBtn.textContent).toContain('切亲控');
    act(() => modeBtn.click());
    expect(useWorldStore.getState().towerInk.auto).toBe(false);
    expect(onContinue).not.toHaveBeenCalled();
    expect(host.querySelector('[data-rematch-mode="manual"]')?.textContent).toContain('切托管');
  });

  it('cultivationReading advances stageName and resets fill cleanly after minor breakthrough', () => {
    const base = {
      ...createGrandInitialState(1_767_571_200_000),
      realmIndex: 2,
      realmSubStage: 0 as const,
      qi: 79_787,
    };
    const cave = evaluateGameCave(base);
    const goalBefore = cultivationGoal(base, computeDerivedStats(base, cave).caveQiPerSec, cave);
    expect(stageName(base)).toBe('筑基初期');
    expect(qiReading(base, goalBefore).fill).toBe(1);

    useWorldStore.setState(base);
    act(() => {
      useWorldStore.getState().attemptBreakthrough();
    });
    const after = useWorldStore.getState();
    const goalAfter = cultivationGoal(after, computeDerivedStats(after, cave).caveQiPerSec, cave);
    expect(stageName(after)).toBe('筑基中期');
    expect(qiReading(after, goalAfter).fill).toBeLessThan(0.5);
  });

  it('ArmoryDomainHub exposes direct 护道培养 entry from StarCall and tower.css does not stamp combat.webp over live battle', () => {
    const towerCss = fsMod.readFileSync(pathMod.resolve('src/styles/scenes/tower.css'), 'utf8');
    expect(towerCss).not.toMatch(/wd-tower-live[^}]*combat\.webp/);

    const s = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2, bestTowerWave: 64 };
    let sg = readStarGuardians(s);
    sg = grantGuardianCopy(sg, 'long_gong').sg;
    useWorldStore.setState({ ...s, starGuardians: sg });

    render(
      wrap(
        <ArmoryDomainHub
          section="stars"
          gearTab="enhance"
          onChangeSection={vi.fn()}
          onChangeGearTab={vi.fn()}
        />,
      ),
    );

    const rosterBtn = host.querySelector<HTMLButtonElement>('[data-star-nav="roster"]');
    expect(rosterBtn).not.toBeNull();
    expect(rosterBtn?.textContent).toContain('护道培养');
    act(() => rosterBtn!.click());
    expect(host.textContent).toContain('护道出战小队');
    expect(host.textContent).toContain('培养');
  });
});
