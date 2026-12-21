import { Grid2X2, Sword, Swords } from 'lucide-react';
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
          <button type="button" data-hub-entry="dock-gear" onClick={() => onEnterScene('gear')}><Sword size={17} aria-hidden="true" />藏剑阁</button>
        )}
        {state.unlockedSystems.includes('combat') && (
          <button type="button" data-hub-entry="dock-combat" onClick={() => onEnterScene('combat')}
            aria-label={powerBlock ? `锁妖塔 · ${towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}` : undefined}>
            <Swords size={17} aria-hidden="true" />锁妖塔
            {atWorldLimit ? <small title={towerWorldLimitHint(worldLimit)}>界域封顶</small>
              : powerBlock ? <small className="is-boss" title={towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}>破关 {powerBlock.wave} · {Math.round(powerBlock.ratio * 100)}%</small>
              : enabled && state.bestTowerWave > 0 ? <small>第 {currentWave} 层</small> : null}
          </button>
        )}
        {state.unlockedSystems.includes('cave') && (
          <button type="button" data-hub-entry="dock-cave" onClick={() => onEnterScene('cave')}><Grid2X2 size={17} aria-hidden="true" />洞府</button>
        )}
  </>;
}
