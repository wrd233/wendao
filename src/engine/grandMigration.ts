import type { GameState } from '../types/game';
import { createDefaultHeartDemonPool, readDemonPool } from './heartDemonEngine';
import { createIdleChestBank } from './idleChestEngine';

export function grandLifeDefaults(previous?: GameState): Partial<GameState> {
  const pool = previous ? readDemonPool(previous) : createDefaultHeartDemonPool();
  pool.chain = 0;
  pool.runClosed = false;
  const F = previous
    ? Math.max(previous.heartDemonFrontier ?? 0, previous.towerPeakWave, previous.bestTowerWave, previous.abyssBestWave)
    : 0;
  return {
    grandTowerScale: 600,
    domainSegment: 0,
    minorSubStage: 0,
    heartDemonGauge: 0,
    heartDemonFrontier: F,
    heartDemonPool: pool,
    idleChestBank: previous?.idleChestBank ?? createIdleChestBank(),
    demonTribulationBonus: 0,
    demonTribulationBoxRealms: [],
    daoClarityUntil: 0,
    chainPushBest: previous?.chainPushBest ?? 0,
    demonSlayCount: previous?.demonSlayCount ?? 0,
  };
}
