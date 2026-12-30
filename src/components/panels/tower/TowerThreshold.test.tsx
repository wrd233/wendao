// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { REINCARNATION_GATE_SPECS } from '../../../data/playerLoopContract';
import { createInitialState } from '../../../engine/saveEngine';
import { useWorldStore } from '../../../store/worldStore';
import { SceneUiContext } from '../../layout/SceneUi';
import { GrandLootBoxModal } from './GrandTowerWidgets';
import { TowerThreshold } from './TowerThreshold';

vi.mock('../../towerInk/landscape', () => ({ washLandscape: vi.fn() }));

const noop = () => {};

function makeSceneUi() {
  return {
    back: null,
    memory: { current: new Map<string, unknown>() },
    tracking: 'main' as const,
    track: noop,
    sheet: null,
    guide: null,
    openSheet: noop,
    closeSheet: noop,
    returnToHub: noop,
    navigateTo: noop,
    followGuide: noop,
    dismissGuide: noop,
  };
}

it('锁妖塔门槛在大塔 600 关模式与凡胎界壁激活时均可稳定挂载不触发无限更新', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const previous = useWorldStore.getState();
  const plan = { form: 'sword' as const, stance: 'A' as const, auto: false };

  try {
    useWorldStore.setState({ ...createInitialState(10), grandTowerScale: 600, bestTowerWave: 0 });
    act(() => {
      root.render(
        <SceneUiContext.Provider value={makeSceneUi()}>
          <TowerThreshold
            plan={plan}
            floor={1}
            limit={600}
            report={null}
            start={noop}
            lobby={noop}
            sprint={noop}
            openKit={noop}
            onRoute={noop}
          />
        </SceneUiContext.Provider>,
      );
    });
    expect(host.textContent).toContain('无缝连闯');
    expect(host.querySelector('[data-v11="mortal-barrier"]')).toBeNull();

    // High stage with mortal barrier active should render the barrier banner cleanly
    const barrierStage = REINCARNATION_GATE_SPECS[0].barrierStartStage;
    act(() => {
      useWorldStore.setState({ ...createInitialState(10), grandTowerScale: 600, bestTowerWave: barrierStage - 1 });
      root.render(
        <SceneUiContext.Provider value={makeSceneUi()}>
          <TowerThreshold
            plan={plan}
            floor={barrierStage}
            limit={600}
            report={null}
            start={noop}
            lobby={noop}
            sprint={noop}
            openKit={noop}
            onRoute={noop}
          />
        </SceneUiContext.Provider>,
      );
    });
    const barrierEl = host.querySelector('[data-v11="mortal-barrier"]');
    expect(barrierEl).not.toBeNull();
    expect(barrierEl?.textContent).toContain('凡胎界壁');

    // GrandLootBoxModal with undefined heartDemonPool should also not throw React #185
    act(() => {
      useWorldStore.setState({ ...createInitialState(10), heartDemonPool: undefined });
      root.render(<GrandLootBoxModal onClose={noop} />);
    });
    expect(host.innerHTML).toBe('');
  } finally {
    act(() => root.unmount());
    host.remove();
    useWorldStore.setState(previous);
    vi.unstubAllGlobals();
  }
});
