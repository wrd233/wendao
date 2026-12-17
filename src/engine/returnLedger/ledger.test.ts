import { describe, expect, it } from 'vitest';
import { REALMS } from '../../data/realms';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { offlineEfficiencyCap } from '../offlineEngine';
import { computeDerivedStats } from '../modifierEngine';
import { diagnoseOfflineReturn } from '../offlineReturnEngine';
import { nextAction } from '../nextAction';
import { readReturnLedger, settleReturnForReview } from './index';

const T = 1_800_000_000_000;
const fresh = () => createInitialState(T);
function kitchen(grass: number) {
  const s = fresh();
  s.realmIndex = 4; s.unlockedSystems = [...REALMS[4].unlocksSystems]; s.towerAuto.enabled = false;
  s.herbs = { green_spirit_grass: grass }; s.caveLeylines = []; s.alchemy.autoCraft = true;
  return s;
}

describe('evidence from one live return, not the inventory of a later visit', () => {
  it('replays the complete deterministic boundary, regardless of JSON key order; different stock, time or life is rejected', () => {
    const before = kitchen(20);
    const raw = serializeSave(before, T);
    const { state, receipt, ledger } = settleReturnForReview(before, T + 600_000);
    expect(ledger.context).toBe('same-settlement');
    expect(ledger.issues).toEqual([]);
    const reopened = parseSave(serializeSave(state, state.lastSavedAt), state.lastSavedAt)!;
    expect(reopened.pendingOfflineSummary).toBeNull();
    expect(readReturnLedger(reopened)).toMatchObject({ context: 'unrecorded', important: null });
    const reverse = Object.fromEntries(Object.entries(receipt!).reverse());
    expect(readReturnLedger(reopened, reverse, before)).toMatchObject({ context: 'same-settlement', herbs: ledger.herbs });
    expect(readReturnLedger(reopened, { ...receipt!, elapsedSec: 601 }, before)).toMatchObject({context:'mismatch',issues:['pair.receipt'], important:null});
    expect(readReturnLedger(reopened, receipt, { ...before, herbs: { green_spirit_grass: 202 } }).context).toBe('mismatch');
    expect(readReturnLedger(reopened, receipt, { ...before, reincarnationCount: 2 }).context).toBe('mismatch');
    expect(readReturnLedger(reopened, receipt, { ...before, lastSavedAt: reopened.lastSavedAt + 1 }).issues).toContain('pair.time');
    expect(serializeSave(before, T)).toBe(raw);
    expect(ledger.settlementDiagnosis).toEqual(diagnoseOfflineReturn(before,state,receipt!,computeDerivedStats(state)));
    expect(ledger.action).toEqual(nextAction(state,{source:'offline',summary:receipt,before}).primary);
  });
  it('does not attach yesterday’s receipt to a silent visit; partially recorded is not zero', () => {
    const { state, receipt } = settleReturnForReview(kitchen(20), T + 600_000);
    const actual = settleReturnForReview(state, state.lastSavedAt + 599_000);
    expect(actual.state.pendingOfflineSummary).toBe(receipt);
    expect(actual.ledger).toMatchObject({ context:'unrecorded', important:null, herbs:{gross:null,used:null}, stones:{reportedNet:null} });
    expect(readReturnLedger(actual.state, receipt, state).context).toBe('mismatch');
    const historic = readReturnLedger(state, { elapsedSec: 600, garden: receipt!.garden });
    expect(historic).toMatchObject({context:'retained-only',herbs:{net:null,gross:null,end:null},pills:{gross:null,net:null}});
    expect(historic.missing).toContain('before.inventory');
    expect(readReturnLedger(state,{elapsedSec:600},kitchen(20))).toMatchObject({context:'retained-only', issues:['pair.incomplete-receipt']});
  });
  it('distinguishes zero picked with genuine spending of old stock, no stock and no inflow, and a farm that also brews', () => {
    const old = settleReturnForReview(kitchen(55), T + 7200_000);
    expect(old.ledger.herbs).toMatchObject({ start:55,gross:0,gardenPicked:0,unexplained:0 });
    expect(old.ledger.herbs.used).toBeGreaterThan(0);
    expect(old.ledger.herbs.net).toBe(-old.ledger.herbs.used!);
    const none = settleReturnForReview(kitchen(0), T + 7200_000);
    expect(none.ledger.herbs).toMatchObject({start:0,end:0,gross:0,used:0,unexplained:0});
    expect(none.ledger.details.furnace?.stopped).toBeTruthy();
    const green = kitchen(5);
    green.caveGrid[0][0] = { ...green.caveGrid[0][0], buildingId:'herb_plot', farm:{herbId:'green_spirit_grass',plantedAt:T,progressSec:0} };
    const mixed = settleReturnForReview(green, T + 7200_000);
    expect(mixed.ledger.herbs.gardenPicked).toBeGreaterThan(0); expect(mixed.ledger.herbs.used).toBeGreaterThan(0);
    expect(mixed.ledger.herbs.unexplained).toBe(0); expect(mixed.ledger.pills.unexplained).toBe(0);
    expect(mixed.ledger.details.gardenUsedById).toBeNull();
  });
  it('short pending batch is not a finished pill, free resource or a false zero receipt', () => {
    const s = kitchen(5);
    const short = settleReturnForReview(s,T+1000);
    expect(short.state.alchemy.batch).not.toBeNull();
    expect(short.state.pills).toEqual(s.pills);
    expect(short.ledger.herbs.net).toBeLessThan(0);
    expect(short.ledger.pills.gross).toBeNull();
  });
  it('preserves all five independent stone sources and detects tampering without inventing a sixth', () => {
    const s = kitchen(9); s.bestTowerWave = s.towerPeakWave = s.imprintedSweepWave = 10;
    const { state, receipt, ledger } = settleReturnForReview(s,T+7200_000);
    expect(ledger.stones).toMatchObject({unexplained:0,snapshotResidual:0}); expect(ledger.stones.sources).toHaveLength(5);
    const altered = { ...receipt!, spiritStonesBreakdown:{...receipt!.spiritStonesBreakdown,cave:receipt!.spiritStonesBreakdown.cave+11} };
    const historical = readReturnLedger(state,altered);
    expect(historical.issues).toContain('stones.sources'); expect(historical.stones.unexplained).toBe(-11);
    expect(readReturnLedger(state,altered,s).issues).toEqual(['pair.receipt']);
  });
  it('checks the actual cap at both sides and for a different cap, never one hard-coded duration', () => {
    for (const value of [0,1]) {
      const s = fresh(); s.daoUpgrades = {dao_offline_extend:value}; const cap = offlineEfficiencyCap(s);
      for (const sec of [cap-1,cap,cap+1]) {
        const r = settleReturnForReview(s,T + sec*1000);
        expect(r.ledger.duration).toEqual({elapsed:sec,effective:Math.min(cap,sec),overflow:Math.max(0,sec-cap)});
      }
    }
  });
  it('does not claim to grant or label a manual victory: blocked/ready, urgent dispatch, spirit levels and second-life facts remain separate', () => {
    const s = kitchen(20); s.reincarnationCount = 1; s.realmIndex = 5; s.unlockedSystems = [...REALMS[5].unlocksSystems];
    s.bestTowerWave=s.towerPeakWave=s.imprintedSweepWave=54; s.towerAuto.enabled = true;
    s.clones.slots[0].job='travel'; s.caveGrid[1][0].buildingId='sword_pool'; s.qi=REALMS[5].qiCap; s.timeDew=119.75;
    const r = settleReturnForReview(s,T + 72 * 3600_000);
    expect(r.ledger.life.rebirths).toBe(1);
    expect(Object.values(r.ledger.herbs.grossById!).reduce((a,b)=>a+b,0)).toBe(r.ledger.herbs.gross);
    expect(r.ledger.important?.some(x => x.kind==='relic-spirit' && x.to>x.from)).toBe(true);
    expect(r.ledger.important?.some(x=>x.kind==='dispatch')).toBe(true);
    // This constructed veteran has 54 historic clears but no previous treasury mark.
    // Fixed back-pay is a real addition, not passive condensation to discard at 120.
    expect(r.state.timeDew).toBeGreaterThan(120);
    expect(r.ledger.dew.includingTowerMilestones).toBeGreaterThan(0);
    expect(r.ledger.dew.chargeRoomNow).toBe(0);
    const paid = { ...s, towerRewardWave: r.state.towerRewardWave };
    expect(settleReturnForReview(paid,T+72*3600_000).state.timeDew).toBe(120);
    expect(r.ledger.tower.manualVictoriesDuringAbsence).toBeNull();
    expect(r.ledger.tower.blockedAt).not.toBeNull();
  });
});
