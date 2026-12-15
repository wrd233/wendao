import { afterEach, describe, expect, it, vi } from 'vitest';
import { HERB_MAP } from '../../../src/data/herbs';
import { computeDerivedStats } from '../../../src/engine/modifierEngine';
import { calculateOfflineProgress } from '../../../src/engine/offlineEngine';
import { warmSeconds } from '../../../src/engine/alchemyEngine';
import { REALMS } from '../../../src/data/realms';
import { createInitialState, parseSave, resumeCultivation, serializeSave } from '../../../src/engine/saveEngine';
import { useGameStore } from '../../../src/store/useGameStore';
import { createCombatTestEnvironment, seedCombatRandom } from '../../../src/test/combatHarness';
import type { GameState } from '../../../src/types/game';

const start = 1_790_000_000_000;
const grass = 'green_spirit_grass';
const pill = 'qi_gathering_pill';

function fixture(realm: number, wave: number, plots: number, entrusted = false): GameState {
  const s = createInitialState(start, () => .5);
  s.soundEnabled = false;
  s.realmIndex = realm;
  s.unlockedSystems = [...REALMS[realm].unlocksSystems];
  s.bestTowerWave = s.imprintedSweepWave = s.towerPeakWave = wave;
  s.towerRewardWave = Math.floor(wave / 10) * 10;
  s.caveLeylines = [];
  s.herbs = { [grass]: 0 };
  if (entrusted) {
    s.alchemy = { ...s.alchemy, mastered: { [pill]: 'fierce' }, entrusted: true };
    s.caveGrid[3][1] = { row: 3, col: 1, buildingId: 'treasure_basin', level: 1 };
  }
  for (let col = 0; col < plots; col++) {
    s.caveGrid[0][col] = { row: 0, col, buildingId: 'herb_plot', level: 1,
      farm: { herbId: grass, progressSec: 30, plantedAt: start - 30_000 } };
  }
  return s;
}

function load(s: GameState) {
  const restored = parseSave(serializeSave(s, s.lastSavedAt), s.lastSavedAt);
  if (!restored) throw new Error('合成档无法回读');
  return restored;
}

function closed(initial: GameState, seconds: number, parts: number) {
  let s = structuredClone(initial);
  for (let k = 0; k < parts; k++) {
    s = resumeCultivation(s, s.lastSavedAt + seconds * 1000 / parts);
    if (k < parts - 1) s = load(s);
  }
  return s;
}

function live(initial: GameState, seconds: number, step = 1) {
  createCombatTestEnvironment();
  seedCombatRandom(17);
  useGameStore.setState(structuredClone(initial));
  for (let n = 0; n < Math.round(seconds / step); n++) useGameStore.getState().tick(step);
  return useGameStore.getState();
}

function observe(s: GameState) {
  const b = s.alchemy.batch;
  return {
    stones: s.spiritStones - 75, qi: s.qi - 20, best: s.bestTowerWave, sweeps: s.sweepSerial,
    field: s.caveGrid[0][0].farm?.progressSec ?? 0, grass: s.herbs[grass] ?? 0,
    brewed: s.alchemyBrewCount, pills: s.pills[pill] ?? 0, left: b ? b.durationSec - b.elapsedSec : 0,
  };
}
function compare(rows: GameState[]) {
  console.info(JSON.stringify(rows.map(observe)));
  const ref = observe(rows[0]);
  for (const s of rows.slice(1)) {
    const sample = observe(s);
    const { qi, field, left, ...counts } = sample;
    expect(counts).toMatchObject({ stones: ref.stones, best: ref.best, sweeps: ref.sweeps,
      grass: ref.grass, brewed: ref.brewed, pills: ref.pills });
    expect(Math.abs(qi - ref.qi)).toBeLessThan(1e-5);
    expect(Math.abs(field - ref.field)).toBeLessThan(1e-7);
    expect(Math.abs(left - ref.left)).toBeLessThan(1e-7);
    expect(s.pills).toEqual(rows[0].pills);
    expect(s.herbs).toEqual(rows[0].herbs);
  }
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('山中岁月 · 同档三路', () => {
  it('筑基八小时：整段 / 两段 / 前台每十秒；自动上楼后的拓印不倒算', () => {
    const s = fixture(2, 20, 0);
    const rows = [closed(s, 28800, 1), closed(s, 28800, 2), live(s, 28800, 10)];
    compare(rows);
    expect(rows[0].bestTowerWave).toBeGreaterThan(s.bestTowerWave);
    expect(rows[0].sweepSerial).toBe(120);
  }, 60_000);

  it('金丹两小时：整段 / 十二次各十分钟存取档 / 在线每秒，含灵田、托管、铜盆、拓印与爬塔', () => {
    const s = fixture(4, 10, 2, true);
    const rows = [closed(s, 7200, 1), closed(s, 7200, 12), live(s, 7200)];
    compare(rows);
    const ledger = rows[0].pendingOfflineSummary!;
    console.info('garden', JSON.stringify({ ...ledger.garden, breakdown: ledger.spiritStonesBreakdown,
      pickedByKind: ledger.herbsHarvested, mutations: ledger.mutatedHerbs, pillsByKind: ledger.pillsCrafted }));
    expect(rows[0].alchemyBrewCount).toBeGreaterThan(12);
    expect(ledger.garden?.used).toBe(2 * (rows[0].alchemyBrewCount + Number(!!rows[0].alchemy.batch)));
    expect(ledger.herbsHarvested[grass] - ledger.garden!.used).toBe(rows[0].herbs[grass]);
    expect(rows[0].pendingOfflineSummary?.spiritStonesBreakdown.cave).toBeGreaterThan(0);
    expect(rows[0].pendingOfflineSummary?.garden?.used).toBeGreaterThan(0);
    expect(rows[0].pendingOfflineSummary?.garden?.picked).toBeGreaterThan(45);
    expect(rows[0].idleClock).toEqual(rows[1].idleClock);
    expect(rows[0].idleClock).toEqual(rows[2].idleClock);
    // Complete single-batch output is not the same thing as a batch count.
    expect(ledger.pillsCrafted).toEqual(rows[0].pills);
    expect(ledger.pillsCrafted[pill]).toBeGreaterThan(rows[0].alchemyBrewCount);
  }, 60_000);

  it('金丹十分钟：整段 / 十次一分钟 / 在线每秒 / 每 0.1 秒，第二炉仍在火上', () => {
    const s = fixture(4, 0, 2);
    const rows = [closed(s, 600, 1), closed(s, 600, 10), live(s, 600), live(s, 600, .1)];
    compare(rows);
    // The first crop discovers a new herb; its codex improves the next crop,
    // not the time that preceded it. Independently compute the second end.
    const first = closed(s, 270, 1);
    expect(first.herbs.jade_dew_orchid).toBeGreaterThan(0);
    const stats = computeDerivedStats(first);
    const left = 270 + HERB_MAP[grass].growthSec / stats.herbGrowthSpeed + warmSeconds(stats.furnaceSpeed) - 600;
    expect(left).toBeGreaterThan(0);
    expect(rows[0].pendingOfflineSummary?.garden).toMatchObject({ picked: 4, used: 4 });
    expect(rows[0].pendingOfflineSummary?.garden?.remainingSec).toBeCloseTo(left, 7);
    expect(observe(rows[0])).toMatchObject({ grass: 0, brewed: 1, pills: 1 });
    expect(observe(rows[0]).left).toBeCloseTo(left, 7);
    const plain = calculateOfflineProgress(s, 600, () => .99);
    expect(plain.summary.garden).toMatchObject({ picked: 4, used: 4, remainingSec: 75 });
  }, 60_000);

  it('留草先于开炉，临界点存档不重扣；闲置无新增抽取', () => {
    const s = fixture(4, 0, 0, true);
    s.herbs = { [grass]: 23, snowbell: 17 };
    s.alchemy.reserve = 20;
    const original = structuredClone(s);
    const rows = [closed(s, 600, 1), closed(s, 600, 12), live(s, 600, 1)];
    compare(rows);
    expect(s).toEqual(original);
    expect(rows[0].pendingOfflineSummary?.garden).toMatchObject({ used: 2, picked: 0, stored: 38 });
    expect(rows[0].pendingOfflineSummary?.garden?.stopped).toContain('青灵草余 21 株，留 20 株');
    const after = closed(load(rows[0]), 3600, 1);
    expect(after.herbs).toEqual(rows[0].herbs);
    expect(after.idleClock?.furnace).toEqual(rows[0].idleClock?.furnace);
    expect(after.idleClock?.farms).toEqual(rows[0].idleClock?.farms);
  }, 20_000);

  it('半秒切分、时钟回拨与成熟同刻：不预借草，不多一拍，也不吞时间', () => {
    const s = fixture(4, 0, 2);
    for (const c of s.caveGrid[0].slice(0, 2)) c.farm!.progressSec = 299;
    const first = closed(s, 1, 2);
    expect(first.herbs[grass]).toBe(2);
    expect(first.alchemy.batch).toBeNull();
    expect(first.idleClock?.furnace).toBe(0);
    const rolled = resumeCultivation(first, first.lastSavedAt - 500);
    expect(rolled.lastSavedAt).toBe(first.lastSavedAt);
    const next = resumeCultivation(rolled, first.lastSavedAt + 500);
    expect(next.alchemy.batch?.elapsedSec).toBeCloseTo(.5, 8);
    expect(next.herbs[grass]).toBe(0);
    compare([closed(s, 1.5, 1), next, live(s, 1.5, .1)]);
  });

  it('塔与图录的本轮吐纳依据随档跨八小时更新；开卷看一眼不改变下一轮', () => {
    const s = fixture(2, 20, 0);
    const before = closed(s, 28_799, 1);
    expect(before.idleClock?.breath).toMatchObject({ seconds: 28_799, peak: 20 });
    const after = closed(load(before), 2, 1);
    expect(after.idleClock?.breath).toMatchObject({ seconds: 1, peak: after.towerPeakWave });
    compare([closed(s, 28_801, 1), after]);
  }, 20_000);
});
