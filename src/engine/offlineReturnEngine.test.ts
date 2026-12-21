import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { calculateOfflineProgress } from './offlineEngine';
import { diagnoseOfflineReturn, offlineReturnFacts } from './offlineReturnEngine';
import { nextAction } from './nextAction';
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

describe('identity of the paired snapshots', () => {
  it('does not invent 900 consumed herbs from another same-wallet snapshot, including through nextAction', () => {
    const before = createInitialState(1_800_000_000_000);
    const after = resumeCultivation(before, before.lastSavedAt + 600_000);
    const receipt = after.pendingOfflineSummary!;
    const wrong = { ...before, herbs: { ...before.herbs, green_spirit_grass: 904 } };
    const facts = offlineReturnFacts(after, receipt, wrong);
    expect(facts.ledger?.inventoryNet).toBeNull();
    expect(facts.ledger?.harvested).toEqual([]);
    expect(nextAction(after, { source: 'offline', summary: receipt, before: wrong }).offline?.ledger?.inventoryNet).toBeNull();
    expect(offlineReturnFacts(after, receipt, { ...before, lastSavedAt: after.lastSavedAt + 1 }).ledger?.inventoryNet).toBeNull();
    expect(offlineReturnFacts(after, receipt, before).ledger?.inventoryNet?.herbs).toEqual([]);
  });
  it('uses recorded consumption as an upper bound, not an inventory equation filled with guessed zeroes', () => {
    const before = createInitialState(1_800_000_000_000);
    before.realmIndex = 4; before.unlockedSystems = [...REALMS[4].unlocksSystems];
    before.herbs = { green_spirit_grass: 55 };
    const after = resumeCultivation(before, before.lastSavedAt + 2 * 3600_000);
    const receipt = after.pendingOfflineSummary!;
    expect(receipt.garden!.used).toBeGreaterThan(0);
    expect(offlineReturnFacts(after, receipt, before).ledger?.inventoryNet).not.toBeNull();
    expect(offlineReturnFacts(after, receipt, { ...before, herbs: { green_spirit_grass: 955 } }).ledger?.inventoryNet).toBeNull();
    // An old receipt can omit the furnace bill while the two supplied snapshotted
    // inventories are still comparable. Unknown consumption is not zero.
    expect(offlineReturnFacts(after, { elapsedSec: 7200 }, before).ledger?.inventoryNet).not.toBeNull();
  });
  it('ignores another life or wallet rather than publishing a fictional herb inventory delta', () => {
    const s = createInitialState(2_000_000);
    const { nextState, summary } = calculateOfflineProgress(s, 600);
    const after = { ...s, ...nextState };
    for (const wrong of [
      { ...s, herbs: { green_spirit_grass: 900 }, reincarnationCount: 1 },
      { ...s, herbs: { green_spirit_grass: 900 }, spiritStones: s.spiritStones + 55 },
    ]) expect(offlineReturnFacts(after, summary, wrong).ledger?.inventoryNet).toBeNull();
    expect(offlineReturnFacts(after, summary, s).ledger?.inventoryNet).not.toBeNull();
  });
});

describe('choice of a return sink must leave the major-pass reserve available', () => {
  it('distinguishes an actual surplus from a positive stone receipt that still falls short', () => {
    const s=createInitialState(2010);
    Object.assign(s,{realmIndex:2, unlockedSystems:REALMS[2].unlocksSystems, bestTowerWave:10,
      imprintedSweepWave:10, towerPeakWave:10, qi:0, spirit:0});
    const raw=calculateOfflineProgress(s,0).summary;
    const diagnose=(stones:number)=>{
      const end={...s,spiritStones:stones};
      return diagnoseOfflineReturn(s,end,{...raw,spiritStonesGained:1},computeDerivedStats(end));
    };
    const reserve=REALMS[2].breakthroughReq.spiritStones!;
    const mayWarm=(result:ReturnType<typeof diagnose>)=>[result.primaryAction,...result.secondaryActions].some(a=>a.guideTarget==='leyline-sink');
    expect(mayWarm(diagnose(reserve))).toBe(false);
    expect(mayWarm(diagnose(reserve+50000))).toBe(true);
  });
});
