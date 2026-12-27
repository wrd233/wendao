import { useMemo } from 'react';
import { CaveIcon, SwordIcon, TowerIcon } from '../visuals/GameIcons';
import { RedDotBadge } from '../gameUi';
import type { gameAttention } from '../../engine/attentionEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { towerWorldLimit, towerWorldLimitHint } from '../../engine/combat/runRules';
import { towerChallengeLabel, towerPowerBlock } from '../../engine/towerAutoEngine';
import type { GameState, SystemId } from '../../types/game';

export function LaterDock({
  state,
  attention,
  onEnterScene,
}: {
  state: GameState;
  attention?: ReturnType<typeof gameAttention>;
  onEnterScene: (id: SystemId) => void;
}) {
  const { currentWave, enabled } = state.towerAuto;
  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  const atWorldLimit = state.bestTowerWave >= worldLimit;
  const powerBlock = towerPowerBlock(state.towerAuto, state.bestTowerWave, worldLimit);
  const ux = useMemo(() => computeUxSignals(state), [state]);
  const gearDot = !!(attention?.landmarks.gear || attention?.systems.gear?.length || ux.gear.hasRedDot);
  const caveDot = !!(attention?.landmarks.cave || attention?.systems.cave?.length || ux.cave.hasRedDot);
  const towerDot = !!(attention?.landmarks.combat || attention?.systems.combat?.length || powerBlock || ux.combat.hasRedDot);

  return <>
        {state.unlockedSystems.includes('gear') && (
          <button type="button" data-hub-entry="dock-gear" onClick={() => onEnterScene('gear')}>
            <SwordIcon size={22} /><span>藏剑阁</span>
            <RedDotBadge show={gearDot} count={ux.gear.count > 1 ? ux.gear.count : undefined} />
          </button>
        )}
        {state.unlockedSystems.includes('combat') && (
          <button type="button" data-hub-entry="dock-combat" data-dock-center="true" onClick={() => onEnterScene('combat')}
            aria-label={powerBlock ? `锁妖塔 · ${towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}` : undefined}>
            <TowerIcon size={26} /><span>锁妖塔</span>
            {atWorldLimit ? <small title={towerWorldLimitHint(worldLimit)}>已通关</small>
              : powerBlock ? <small className="is-boss" title={towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}>挑战 {powerBlock.wave}层</small>
              : enabled && state.bestTowerWave > 0 ? <small>第 {currentWave} 层</small> : null}
            <RedDotBadge show={towerDot} />
          </button>
        )}
        {state.unlockedSystems.includes('cave') && (
          <button type="button" data-hub-entry="dock-cave" onClick={() => onEnterScene('cave')}>
            <CaveIcon size={22} /><span>洞府</span>
            <RedDotBadge show={caveDot} count={ux.cave.count > 1 ? ux.cave.count : undefined} />
          </button>
        )}
  </>;
}
