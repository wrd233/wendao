import { canReincarnate } from '../../engine/prestigeEngine';
import { afterEach, expect, it, vi } from 'vitest';
import { IMMORTAL_REALM_INDEX } from '../../data/realms';
import { createGrandInitialState, parseSave, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { swordDeckPermanentBonuses } from '../../engine/swordDaoEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import { createCombatTestEnvironment } from '../../test/combatHarness';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it.each(['performReincarnation','beginMortalEpoch'] as const)('%s 保留剑意，关闭本世道考，写回后仍相同', action => {
  createCombatTestEnvironment();
  const s = createGrandInitialState(1790000000000);
  s.realmIndex = action === 'performReincarnation' ? 6 : IMMORTAL_REALM_INDEX;
  s.ascensionCount = Number(action === 'beginMortalEpoch');
  if (action === 'performReincarnation') {
    expect(canReincarnate(s)).toBe(false);
    s.bestTowerWave = s.towerPeakWave = 200;
    s.worldBoss = { tickets: 0, crystals: 0, lastTicketAt: s.lastSavedAt, lifeRebirthSeals: 3,
      records: { red_furnace_lord: { totalRaids: 4, claimedBarMilestones: [1, 3], bestBarsBroken: 3,
        lifeSlain: true, everSlain: true } } };
  }
  const progress = { puzzlesCleared: [1, 4], shallowBestStage: 6, examinersCleared: [1, 3], deepClearedCount: 2 };
  Object.assign(s.swordTrials, progress, { lastDeepRun: 447, tombCleared: 1, tombBoons: ['quick_skill'] });
  useWorldStore.setState({ ...s, saveStatus: 'ready', saveEpoch: 44 });
  expect(saveSession.write(serializeSave(s))).toBe('ready');
  expect(useWorldStore.getState()[action]()).toBe(true);
  const next = useWorldStore.getState();
  expect(next.swordTrials).toEqual({ ...createGrandInitialState().swordTrials, ...progress });
  expect(swordDeckPermanentBonuses(next)).toEqual(swordDeckPermanentBonuses(s));
  expect(parseSave(localStorage.getItem(SAVE_KEY)!)?.swordTrials).toEqual(next.swordTrials);
});
