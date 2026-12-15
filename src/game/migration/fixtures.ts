import { createInitialState, serializeSave } from '../../engine/saveEngine'
import { REALMS } from '../../data/realms'
import { equipmentPatch } from '../../engine/gearSetEngine'

export const MIGRATION_TIME = 1790000000000
export type MigrationFixture = 'v20' | 'v21' | 'anomaly' | 'broken'

// G01 old-key fixture: deliberately sparse historical input, not a V21
// serialization relabelled as 20. Timestamps, logs and ley lines are reproducible.
export function migrationFixture(kind: MigrationFixture, overrides: Record<string, unknown> = {}): Uint8Array {
  const base = createInitialState(MIGRATION_TIME)
  const sword = 'relic_wooden_sword'
  const legacy = {
    schemaVersion: 20, lastSavedAt: MIGRATION_TIME, realmIndex: 7, realmSubStage: 0,
    qi: 730, spirit: 8000, spiritStones: 200000, bestTowerWave: 29,
    unlockedMeridians: base.unlockedMeridians, unlockedSystems: REALMS[7].unlocksSystems,
    mainQuest: {}, caveGrid: base.caveGrid, alchemy: base.alchemy,
    daoTiers: { gear_soul: 3, sect_court: 3 }, everDaoTiers: {},
    awakenedSingularities: ['sect_court','gear_soul'], activeSingularities: ['gear_soul','sect_court'],
    everAwakenedSingularities: ['market_tycoon'], natalWeaponId: sword,
    ownedRelics: [sword], weaponForgeTier: { [sword]: 3 }, relicStars: { [sword]: 5 },
    ...equipmentPatch({ weapon: null, armor: null, artifact: null, ornament: null, natal: sword }),
    retreatBonusQi: 71.25, towerManualFirstClears: [5,25,80],
    sectRts: { firstClearedVeins: ['jade_spring'] },
  }
  const returned = JSON.parse(serializeSave({
    ...base, logs: [], realmIndex: 3, unlockedSystems: [...REALMS[3].unlocksSystems],
    towerAuto: { ...base.towerAuto, enabled: false }, bestTowerWave: 22,
    towerPeakWave: 145, towerRewardWave: 145, towerTokenWave: 145,
    ascensionCount: 1, abyssBestWave: 145, reincarnationCount: 1,
    daoFruits: 7, immortalSource: 5,
    daoUpgrades: { dao_auto_meridian: 1, dao_cave_blueprint: 1 },
    immortalTalents: { primordial_memory: 1, everlasting_chart: 1 },
  }, MIGRATION_TIME))
  // Tests of mortal-only saves must not inherit returned-immortal high water
  // marks. A caller can still provide each inconsistent mark independently.
  const mortal = overrides.ascensionCount === 0 && typeof overrides.bestTowerWave === 'number'
    ? Math.min(100,overrides.bestTowerWave) : 22
  const marks = kind !== 'v20' && overrides.ascensionCount === 0
    ? { towerPeakWave:mortal, towerTokenWave:mortal, towerRewardWave:mortal, abyssBestWave:0 } : {}
  const exceptional = kind === 'anomaly'
    ? { realmIndex: 6, bestTowerWave: 120, abyssBestWave: 120, ascensionCount: 0 } : {}
  const text = JSON.stringify({ ...(kind === 'v20' ? legacy : returned), ...exceptional, ...marks, ...overrides })
  return new TextEncoder().encode(kind === 'broken' ? text.slice(0, -8) : text)
}
