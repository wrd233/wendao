import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { calculateOfflineProgress } from './offlineEngine';
import { diagnoseOfflineReturn, offlineReturnFacts } from './offlineReturnEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, resumeCultivation } from './saveEngine';

describe('return receipt ≠ lifetime record or gross production', () => {
  it('silent short absence differs from both a real zero receipt and a partial historical receipt', () => {
    const s = createInitialState(200);
    const short = resumeCultivation(s, s.lastSavedAt + 59000);
    expect(short.pendingOfflineSummary).toBeNull();
    expect(offlineReturnFacts(short)).toMatchObject({ source: 'unrecorded', events: null, ledger: null, duration: null });
    const zero = calculateOfflineProgress(s, 0, () => 0.4);
    const z = offlineReturnFacts(s, zero.summary);
    expect(z).toMatchObject({ source: 'summary', events: [], ledger: { net: [], unknownNet: [], harvested: [], growthRecorded: true } });
    const old = offlineReturnFacts(s, { elapsedSec: 15, pillsCrafted: {} });
    expect(old).toMatchObject({ source: 'summary', ledger: { net: [], growthRecorded: false, harvested: null, crafted: [] }, duration: { effective: null } });
    expect(old.ledger!.unknownNet).toContain('spiritStonesGained');
  });
  it.each([8 * 3600, 27 * 3600])('reads the real %i-second snapshot; never reapplies time or invents inventory net', elapsed => {
    const s = createInitialState(200);
    s.bestTowerWave = 10; s.imprintedSweepWave = 10;
    const { nextState, summary } = calculateOfflineProgress(s, elapsed, () => 0.4);
    const after = { ...s, ...nextState }, snapshot = JSON.stringify(after);
    const r = offlineReturnFacts(after, summary, s);
    expect(r.duration).toEqual({ elapsed, effective: summary.effectiveSec, overflow: elapsed - summary.effectiveSec });
    const stones = r.ledger!.net.find(row => row.field === 'spiritStonesGained')?.delta ?? 0;
    expect(stones).toBe(after.spiritStones - s.spiritStones);
    for (const change of r.ledger!.inventoryNet!.herbs)
      expect(change.delta).toBe((after.herbs[change.id] ?? 0) - (s.herbs[change.id] ?? 0));
    expect(offlineReturnFacts(after, summary).ledger!.inventoryNet).toBeNull();
    expect(JSON.stringify(after)).toBe(snapshot);
  });
  it('increasing tower records do not certify hands-on victories; one warmed relic is exactly one identified item', () => {
    const s = createInitialState(200); s.bestTowerWave = 59; s.towerPeakWave = 76; s.lifeManualTowerWave = 11;
    s.realmIndex = 4; s.reincarnationCount = 1; s.unlockedSystems = [...REALMS[4].unlocksSystems];
    const id = s.ownedRelics[0];
    const r = offlineReturnFacts(s, { towerAutoFromWave: 28, towerAutoToWave: 59, relicGrowth: [{ id, exp: 991, fromLevel: 0, toLevel: 10 }],
      herbsHarvested: {}, spiritStonesGained: -3, timeDewGained: 0, garden: { picked: 0, used: 0, stored: 0, stopped: '药材尚未齐，待草熟再开炉' } });
    expect(r).toMatchObject({ life: { rebirths: 1 }, tower: { manualLifeRecord: 11, lifetimeRecord: 76, manualVictoriesDuringAbsence: null },
      furnace: { stopped: '药材尚未齐，待草熟再开炉' }, ledger: { net: [{ field: 'spiritStonesGained', delta: -3 }] } });
    expect(r.events).toEqual([{ kind: 'tower-record', from: 28, to: 59, origin: 'offline' },
      { kind: 'relic-spirit', id, exp: 991, from: 0, to: 10 }]);
  });
  it('empty kitchen ledger creates no fake next action; a real halt, active batch or harvest does', () => {
    const s = createInitialState(200); s.realmIndex = 4; s.unlockedSystems = [...REALMS[4].unlocksSystems];
    const { summary } = calculateOfflineProgress(s, 0);
    const report = { ...summary, garden: { picked: 0, used: 0, stored: 200 } };
    const stats = computeDerivedStats(s);
    const kitchen = (g: typeof summary.garden) => diagnoseOfflineReturn(s,s,{ ...report, garden:g },stats).secondaryActions
      .some(x => x.targetSystem === 'alchemy');
    expect(kitchen(report.garden)).toBe(false);
    expect(kitchen({ ...report.garden, remainingSec: 15 })).toBe(true);
    expect(kitchen({ ...report.garden, picked: 2 })).toBe(true);
    expect(kitchen({ ...report.garden, stopped: '药材尚未齐，待草熟再开炉' })).toBe(true);
  });
  it('actual furnace stock-out retains stop reason but not a fictional batch or harvest', () => {
    const s = createInitialState(200); s.realmIndex = 4; s.unlockedSystems = [...REALMS[4].unlocksSystems]; s.herbs = {};
    const { summary, nextState } = calculateOfflineProgress(s, 600, () => 0.9);
    const r = offlineReturnFacts({ ...s, ...nextState }, summary, s);
    expect(r.furnace?.stopped).toBeTruthy();
    expect(r.furnace?.stopped).toBe(summary.garden?.stopped);
    expect(r.ledger?.crafted).toEqual([]);
  });
});
