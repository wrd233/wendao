import { grandDomainIndex, migrateLegacyFloorToGrandStage as map } from '../data/grandTower';
import { STAGES_PER_DOMAIN } from '../data/grandTowerContract';
import type { GameState } from '../types/game';
import { createDefaultHeartDemonPool, readDemonPool } from './heartDemonEngine';
import { createIdleChestBank } from './idleChestEngine';
import { calculateOfflineProgress } from './offlineEngine';

export { map as migrateLegacyFloorToGrandStage };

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

// Suppression requires a conquered multiple of five, unlike a general record.
const target = (wave: number) => Math.floor(map(wave) / 5) * 5;
function migrateInk(s: GameState) {
  const old = s.towerInk;
  const suppression = old.suppression === null ? null : target(old.suppression);
  const requested = old.requested === null ? null : map(s.bestTowerWave) + 1;
  return {
    ...old,
    seen: [...new Set([...old.seen.map(map), ...(requested ? [requested] : [])])],
    conquered: old.conquered.map(map),
    requested,
    trusted: null,
    proofs: {},
    suppression,
    suppressionCarry: Object.fromEntries(
      Object.entries(old.suppressionCarry).map(([wave, sec]) => [target(+wave), sec]),
    ),
  };
}

// Pass the login time only when the caller has not already settled the old
// offline span. A pure import of a settled backup never consults the wall clock.
export function migrateSaveToGrandTower600(state: GameState, now = state.lastSavedAt): GameState {
  if (state.grandTowerScale === 600) return state;
  let s = state;
  if (now > state.lastSavedAt) {
    const { nextState, summary } = calculateOfflineProgress(state, (now - state.lastSavedAt) / 1000);
    s = { ...state, ...nextState, lastSavedAt: now, pendingOfflineSummary: summary };
  }
  const best = map(s.bestTowerWave);
  const domainSegment =
    (s.realmIndex === 4 && (best >= 200 || s.tribulation?.targetRealmIndex === 5)) ||
    (s.realmIndex === 5 && (best >= 300 || s.tribulation?.targetRealmIndex === 6))
      ? 1
      : 0;
  const d = grandDomainIndex({ realmIndex: s.realmIndex, domainSegment });
  const slot = best - d * STAGES_PER_DOMAIN;
  const earned = slot >= 30 ? 3 : slot >= 23 ? 2 : slot >= 16 ? 1 : 0;
  const minorSubStage =
    !s.realmIndex || s.realmIndex === 11
      ? 0
      : (Math.max(earned, s.realmSubStage === 2 ? 3 : s.realmSubStage) as 0 | 1 | 2 | 3);
  const bank = createIdleChestBank();
  bank.looseStones = Math.max(0, s.towerAuto.bankedLoot.spiritStones) + (s.idleClock?.sweepCarry ?? 0);
  bank.pendingEssence = Math.max(0, s.towerAuto.bankedLoot.relicEssence);
  return {
    ...s,
    ...grandLifeDefaults(),
    domainSegment,
    minorSubStage,
    realmSubStage: minorSubStage === 3 ? 2 : minorSubStage ? 1 : 0,
    bestTowerWave: best,
    towerPeakWave: map(s.towerPeakWave),
    abyssBestWave: map(s.abyssBestWave),
    heartDemonFrontier: map(Math.max(s.towerPeakWave, s.bestTowerWave, s.abyssBestWave)),
    legacyMigrationFloorCap: best,
    towerRewardWave: map(s.towerRewardWave),
    towerTokenWave: map(s.towerTokenWave),
    lifeManualTowerWave: map(s.lifeManualTowerWave),
    towerManualFirstClears: s.towerManualFirstClears.map(map),
    clearedSpecialFloors: s.clearedSpecialFloors.map(map),
    imprintedSweepWave: map(s.imprintedSweepWave),
    towerStartWave: s.towerStartWave === null ? null : target(s.towerStartWave - 1) + 1,
    reincarnationChronicle: s.reincarnationChronicle.map((r) => ({ ...r, peakTowerWave: map(r.peakTowerWave) })),
    towerInk: migrateInk(s),
    idleChestBank: bank,
    idleClock: !s.idleClock
      ? {
          seed: s.lastSavedAt >>> 0,
          farms: 0,
          furnace: 0,
          bountySec: 0,
          sweepRuns: s.sweepSerial,
          dropSec: 0,
          drops: 0,
        }
      : {
          ...s.idleClock,
          sweepCarry: 0,
          breath: s.idleClock.breath && {
            ...s.idleClock.breath,
            peak: map(s.idleClock.breath.peak),
            reward: map(s.idleClock.breath.reward),
          },
        },
    towerAuto: {
      ...s.towerAuto,
      mode: 'farm',
      currentWave: Math.max(1, best),
      progressSec: 0,
      blockedBossWave: null,
      blockedKind: null,
      blockedPowerRatio: null,
      blockedRequiredPower: null,
      bossReadyToChallenge: false,
      bankedLoot: { ...s.towerAuto.bankedLoot, spiritStones: 0, relicEssence: 0 },
    },
  };
}

export { grandMigrationWeaponFloor } from '../data/grandTower';
