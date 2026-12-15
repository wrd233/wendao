import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import v19 from '../../../scripts/v8-01/fixtures/v19.json';
import { advanceFurnace } from '../../../src/engine/alchemyEngine';
import { evaluateGameCave } from '../../../src/engine/caveGrid';
import { resetMortalLife } from '../../../src/engine/prestigeEngine';
import { calculateOfflineProgress } from '../../../src/engine/offlineEngine';
import { readGameBackup } from '../../../src/engine/historicalSave';
import { createInitialState, encodeSave, parseSave, SAVE_KEY, serializeSave } from '../../../src/engine/saveEngine';
import { createSaveSession } from '../../../src/store/saveSession';
import type { GameState } from '../../../src/types/game';
import v21 from './v21-paid-kiln.json';

// All inputs are synthetic. Freeze the clock to test loading, not time progression.
// v21-paid-kiln.json: ffb4206 createInitialState + createStarterCaveGrid(6)
// + startAlchemyBatch(fierce) + advanceAlchemyBatch(3.4) + serializeSave.
// Nondefault tower, sect, resources and progression are fixed test conditions.
const now = v21.lastSavedAt;

// This history jumps from V19 to V21 (358a27d). Reconstruct the older wire
// format from the historical V19 serializer's common fields plus the V20
// witnesses in saveEngine.test.ts / v21DaoPhase1.test.ts. No V21 defaults,
// sword trials, towerInk, or V5 RTS fields are copied into this input.
const v20 = {
  ...v19, schemaVersion: 20, lastSavedAt: now, realmIndex: 7,
  unlockedSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena',
    'talents', 'school', 'clones', 'prestige', 'sect', 'refining'],
  spirit: 8000, spiritStones: 200_000, retreatIntent: 'alchemy', retreatBonusQi: 71.25,
  leylineLevel: 8, swordVaultLevel: 6, caveStoneCarry: .125, dispatchStoneCarry: .625,
  bossInsightLevels: { 'tower:25': 2 }, bossBreakStacks: 3, sweepRelicPity: 43.5, sweepSerial: 96,
  starDust: 24, starDustLevel: 5, towerManualFirstClears: [5, 10, 15, 20, 25],
  bestTowerWave: 25, towerPeakWave: 35, towerRewardWave: 25,
  daoTiers: { gear_soul: 3, sect_court: 3 }, awakenedSingularities: ['sect_court', 'gear_soul'],
  activeSingularities: ['gear_soul', 'sect_court'], everAwakenedSingularities: ['market_tycoon'],
  sect: { ...v19.sect, name: '旧山门', controlledVeins: ['jade_spring', 'broken_tide'], faith: 3201 },
  sectRts: { firstClearedVeins: ['jade_spring', 'broken_tide'], everVictories: 17,
    everClearedRoots: ['wood', 'metal'], bestClearSec: { jade_spring: 41.28, broken_tide: 162 } },
  // Two herbs already charged, one automatic batch in progress.
  herbs: { ...v19.herbs, green_spirit_grass: 2 },
  alchemy: { ...v19.alchemy, batch: { recipeId: 'qi_gathering_pill', fireMode: 'gentle',
    autoWarm: true, elapsedSec: 42.25, durationSec: 105, failChance: 0, corrupted: false } },
};

const migrated = {
  ...v20, schemaVersion: 21,
  daoTiers: { gear_soul: 4, sect_court: 4 },
  everDaoTiers: { gear_soul: 4, sect_court: 4, market_tycoon: 4 },
  sectRts: { ...v20.sectRts, clearedRivalStages: [], clearedRivalSects: [], clearedDrills: [], maxUpsetGap: 0 },
  legacyV20Privileges: { natalSlot: true, sectInfusion: true, fullSeals: ['sect_court', 'gear_soul'] },
  towerInk: { started: true, seen: [], conquered: [], trusted: null, momentum: 0 },
  swordGrimoire: [], crossRealmRecords: [], tamedSwordSpirits: [],
};

const cloneDefaults = { overflowTrips: 0, memoirs: 0, memoirExchanges: 0, urgentNotice: null };
const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, raw: string) => storage.set(key, raw),
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe.each([
  { version: 20, input: v20, expected: migrated },
  { version: 21, input: v21, expected: v21 },
])('V8-03B 旧卷 V$version', ({ input, expected }) => {
  const raw = JSON.stringify(input);

  it('原文与备份码保留全部旧字段及既付药材，既有特权按原规则迁入', () => {
    const parsed = parseSave(raw, now);
    expect(parsed).toMatchObject(expected);
    for (const text of [raw, encodeSave(raw)]) {
      expect(readGameBackup(text, now)).toEqual({ state: parsed, historical: false });
    }
    const saved = serializeSave(parsed!, now);
    const written = JSON.parse(saved);
    expect(written).toMatchObject(expected);
    // A partial matcher alone would miss extra rewards in a formerly empty inventory.
    for (const key of Object.keys(input)) {
      if (key === 'clones') {
        // The baseline omits these four counters on older records. Only their
        // neutral values can be supplied; all persisted fields still match.
        expect({ ...cloneDefaults, ...written.clones }).toEqual({ ...cloneDefaults, ...input.clones });
      } else expect(written[key], key).toEqual(Reflect.get(expected, key));
    }
    expect(written).not.toHaveProperty('caveCare');
    expect(written).not.toHaveProperty('idleClock');
    expect(parseSave(saved, now)).toEqual(parsed);
    expect(storage.size).toBe(0);
  });

  it('同一旧键冷启动、写回、再开，无二度扣草、补发或改写上一份原文', () => {
    expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
    storage.set(SAVE_KEY, raw);
    const session = createSaveSession();
    const loaded = session.load();
    expect(loaded).toMatchObject({ state: expected, saveStatus: 'ready' });
    expect([...storage]).toEqual([[SAVE_KEY, raw]]);
    expect(session.write(serializeSave(loaded.state, now))).toBe('ready');
    const reopened = createSaveSession();
    expect(reopened.load()).toEqual(loaded);
    expect(reopened.previous()).toBe(raw);
    expect(readGameBackup(reopened.previous()!, now)?.state).toMatchObject(expected);
  });

  it('在制丹方损坏时拒绝替换原档', () => {
    const broken = JSON.stringify({ ...input,
      alchemy: { ...input.alchemy, batch: { ...input.alchemy.batch, recipeId: 'unknown_recipe' } } });
    storage.set(SAVE_KEY, broken);
    const session = createSaveSession();
    expect(session.load().saveStatus).toBe('invalid');
    expect(session.write(raw)).toBe('invalid');
    expect([...storage]).toEqual([[SAVE_KEY, broken]]);
  });
});

function fire(state: GameState, seconds: number) {
  const { state: patch } = advanceFurnace(state, { enabled: true, autoGuard: false,
    seconds, spiritRate: 0, spiritReference: 8000, quality: .03, cave: evaluateGameCave(state) }, () => .99);
  return { ...state, ...patch };
}

function expandedSave() {
  const old = parseSave(JSON.stringify(v21), now)!;
  // Finish the paid V21 batch. No repeat debit and no advance grant of mastery.
  expect(old.alchemy.mastered).toBeUndefined();
  const done = fire(old, 2.4);
  expect(done.herbs).toEqual(v21.herbs);
  expect(done.alchemy.mastered).toEqual({ qi_gathering_pill: 'fierce' });
  // Fixed inputs: new stock, a known signature, plant age and independent clocks.
  done.herbs = { ...done.herbs, green_spirit_grass: 22 };
  done.alchemy = { ...done.alchemy, autoCraft: true, entrusted: true, reserve: 20,
    signatures: { qi_gathering_pill: { name: '松窗照雪', note: 'warm' } } };
  done.caveGrid[3][3].farm!.keptSec = 7200.125;
  done.caveCare = { autoGather: false, decor: ['pine', 'tea'], gentleSealUsed: true };
  done.idleClock = { seed: 0xffffffff, farms: 17, furnace: 2, bountySec: .75, sweepRuns: 3, dropSec: 4.5, drops: 1 };
  return fire(done, 1.25);
}

describe('V8-03B 续卷', () => {
  it('旧分身缺省计数可继续结算十分钟，原有游记不归零或落成 null', () => {
    for (const extra of [{}, { overflowTrips: 7, memoirs: 11, memoirExchanges: 2 }]) {
      const prior = { ...v20, clones: { ...v20.clones, ...extra } };
      const opened = parseSave(JSON.stringify(prior), now)!;
      const { nextState, summary } = calculateOfflineProgress(opened, 600, () => .99);
      const after = { ...opened, ...nextState };
      expect(Number.isFinite(summary.travelMemoirsGained)).toBe(true);
      expect(after.clones.memoirs).toBe((extra.memoirs ?? 0) + summary.travelMemoirsGained);
      expect(after.clones.overflowTrips).toBe(extra.overflowTrips ?? 0);
      expect(after.clones.memoirExchanges).toBe(extra.memoirExchanges ?? 0);
      const saved = serializeSave(after, now + 600_000);
      expect(parseSave(saved, now + 600_000)?.clones).toEqual(after.clones);
    }
  });

  it('旧炉成丹后改方托管，跨刷新只入一份新方，保留底草、年轮、陈设与余时', () => {
    const incoming = expandedSave();
    expect(incoming.alchemy.batch).toMatchObject({ entrusted: true, elapsedSec: 1.25,
      signature: { name: '松窗照雪', note: 'warm' } });
    storage.set(SAVE_KEY, serializeSave(incoming, now));
    const resumed = createSaveSession().load();
    expect(resumed).toEqual({ state: incoming, saveStatus: 'ready' });
    const finished = fire(resumed.state, 150);
    expect(finished.pills).toEqual({ qi_gathering_pill: 10, qi_gathering_pill_warm: 1 });
    expect(finished.herbs.green_spirit_grass).toBe(20);
    expect(finished.alchemy.batch).toBeNull();
    expect(parseSave(serializeSave(finished, now), now)).toEqual(finished);
  });

  it('留养负龄或未悟托管不能绕过旧键的拒覆保护', () => {
    const badPlant = expandedSave();
    badPlant.caveGrid[3][3].farm!.keptSec = -1;
    const badKiln = expandedSave();
    delete badKiln.alchemy.mastered;
    for (const bad of [badPlant, badKiln]) {
      const raw = serializeSave(bad, now);
      storage.set(SAVE_KEY, raw);
      const session = createSaveSession();
      expect(session.load().saveStatus).toBe('invalid');
      expect(session.write(JSON.stringify(v21))).toBe('invalid');
      expect(storage.get(SAVE_KEY)).toBe(raw);
    }
  });

  it('新世与上一世合并写入时也不残留托管、珍株、陈设和离线余时', () => {
    const prior = expandedSave();
    const fresh = createInitialState(now);
    const next = { ...prior, ...resetMortalLife(prior, fresh, null, 0) };
    expect(next.reincarnationCount).toBe(prior.reincarnationCount + 1);
    expect(next.caveCare).toBeUndefined();
    expect(next.idleClock).toBeUndefined();
    expect(next.caveGrid).toEqual(fresh.caveGrid);
    expect(next.alchemy).toEqual(fresh.alchemy);
  });
});
