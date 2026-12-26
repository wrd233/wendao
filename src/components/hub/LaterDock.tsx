import { CaveIcon, SwordIcon, TowerIcon } from '../visuals/GameIcons';
import { towerWorldLimit, towerWorldLimitHint } from '../../engine/combat/runRules';
import { towerChallengeLabel, towerPowerBlock } from '../../engine/towerAutoEngine';
import type { GameState, SystemId } from '../../types/game';

export function LaterDock({ state, onEnterScene }: { state: GameState; onEnterScene: (id:SystemId)=>void }) {
  const { currentWave, enabled } = state.towerAuto;
  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  const atWorldLimit = state.bestTowerWave >= worldLimit;
  const powerBlock = towerPowerBlock(state.towerAuto, state.bestTowerWave, worldLimit);
  return <>
        {state.unlockedSystems.includes('gear') && (
          <button type="button" data-hub-entry="dock-gear" onClick={() => onEnterScene('gear')}>
            <SwordIcon size={22} /><span>藏剑阁</span>
          </button>
        )}
        {state.unlockedSystems.includes('combat') && (
          <button type="button" data-hub-entry="dock-combat" data-dock-center="true" onClick={() => onEnterScene('combat')}
            aria-label={powerBlock ? `锁妖塔 · ${towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}` : undefined}>
            <TowerIcon size={26} /><span>锁妖塔</span>
            {atWorldLimit ? <small title={towerWorldLimitHint(worldLimit)}>界域封顶</small>
              : powerBlock ? <small className="is-boss" title={towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}>破关 {powerBlock.wave} · {Math.round(powerBlock.ratio * 100)}%</small>
              : enabled && state.bestTowerWave > 0 ? <small>第 {currentWave} 层</small> : null}
          </button>
        )}
        {state.unlockedSystems.includes('cave') && (
          <button type="button" data-hub-entry="dock-cave" onClick={() => onEnterScene('cave')}>
            <CaveIcon size={22} /><span>洞府</span>
          </button>
        )}
  </>;
}
