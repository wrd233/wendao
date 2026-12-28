import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createInitialState } from './saveEngine';
import { createEmptyCaveGrid } from './caveGrid';
import { advanceTribulation, gradeGoldenCore, greaterBreakthroughGates, meetsBreakthroughRequirements, startTribulation } from './tribulationEngine';

describe('九霄渡劫', () => {
  it('四次大境界破关等待九道天雷，合规的新手可以无护持筑基', () => {
    const initial = createInitialState();
    for (const index of [2, 4, 5, 6]) {
      let trial = startTribulation({ ...initial, realmIndex: index - 1 });
      const lightning = REALMS[index].tribulation!.lightning;
      expect(lightning).toHaveLength(9);
      for (let strike = 0; strike < 9; strike++) {
        if (index > 2) trial = { ...trial, guard: 'spirit' };
        const result = advanceTribulation(trial, trial.strikeTimeLeft, 0);
        expect(result.outcome).toBe(strike === 8 ? 'success' : 'struck');
        trial = result.trial;
      }
      expect(trial.hp).toBeGreaterThan(0);
    }
  });

  it('闸门缺一不可，护法在落雷时才折抵伤害并提升金丹品阶', () => {
    const initial = createInitialState();
    const caveGrid = createEmptyCaveGrid();
    for (const col of [0, 1, 2, 3, 4]) caveGrid[0][col].buildingId = 'spirit_spring';
    const state = { ...initial, realmIndex: 3, realmSubStage: 2 as const, qi: REALMS[3].breakthroughReq.qi, spirit: REALMS[3].breakthroughReq.spiritMin, bestTowerWave: 40, towerManualFirstClears: [], spiritStones: REALMS[3].breakthroughReq.spiritStones!, caveGrid };
    expect(meetsBreakthroughRequirements({ ...state, bestTowerWave: 0 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, caveGrid: initial.caveGrid })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, qi: 15000 })).toBe(false);
    expect(meetsBreakthroughRequirements({ ...state, spirit: 180 })).toBe(false);
    const towerGate = greaterBreakthroughGates(state).find(({ id }) => id === 'tower');
    expect(towerGate).toMatchObject({ current: 40, required: 25 });
    expect(meetsBreakthroughRequirements({ ...state, bestTowerWave: 24 })).toBe(false);
    expect(meetsBreakthroughRequirements(state)).toBe(true);
    const trial = { ...startTribulation(state), guard: 'relic' as const };
    expect(advanceTribulation(trial, 0.1, 0).outcome).toBe('waiting');
    const { trial: after } = advanceTribulation(trial, trial.strikeTimeLeft, 0);
    expect(after).toMatchObject({ hp: 100, guard: null, insight: 3 });
    expect(gradeGoldenCore(state, true, 12)).toBeLessThan(gradeGoldenCore(state, true, 0));
  });
});

it('一品金丹需要护雷、环阵与亲战的最后一分', () => {
  const state = { ...createInitialState(), realmIndex: 3 };
  for (const [row, col] of [[0, 0], [2, 0], [4, 0]]) {
    state.caveGrid[row][col].buildingId = 'spirit_spring';
    state.caveGrid[row][col + 1].buildingId = 'herb_plot';
  }
  expect(gradeGoldenCore(state, true, 20, 2, 35)).toBe(2);
  expect(gradeGoldenCore({ ...state, goldenCoreCombatProof: true }, true, 20, 2, 35)).toBe(1);
  expect(gradeGoldenCore({ ...state, goldenCoreCombatProof: true }, true, 20, 2, 34)).toBe(2);
});

import { createGrandInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceGrandTribulationPatch, beginGrandBreakthroughPatch } from './tribulationEngine';
import { grandRealmSpec } from '../data/grandTower';

it('以魔炼道雷压入场冻结，三次渡劫成色只取高，重读不重发',()=>{
  let s=createGrandInitialState(123);
  for(const [d,gauge,expected,pressure] of [[0,30,.12,1.2],[2,70,.25,1.4],[4,35,.25,1.2]]){
    const spec=grandRealmSpec(d);
    Object.assign(s,{realmIndex:spec.realmIndex,domainSegment:spec.domainSegment,minorSubStage:3,realmSubStage:2,
      bestTowerWave:spec.minTowerWave,spiritStones:spec.spiritStones,spirit:spec.spiritMin,qi:spec.Q,
      unlockedMeridians:['small_cycle'],unlockedSystems:REALMS[spec.realmIndex].unlocksSystems,heartDemonGauge:gauge,
      realmCelebration:null,tribulationResult:null});
    Object.assign(s,beginGrandBreakthroughPatch(s,true));
    s=parseSave(serializeSave(s,123),123)!;
    const base=REALMS[s.realmIndex+1].tribulation!.lightning[0];
    expect(advanceTribulation(s.tribulation!,2,0).trial.lastHit!.damage).toBeCloseTo(base*pressure);
    for(let i=0;i<9;i++){
      s.tribulation!.guard='spirit';
      Object.assign(s,advanceGrandTribulationPatch(s,2));
    }
    expect(s.demonTribulationBonus).toBe(expected);
    expect(s.heartDemonGauge).toBe(0);
    expect(s.tribulationResult?.success).toBe(true);
    expect(advanceGrandTribulationPatch(s,2)).toBeNull();
    s=parseSave(serializeSave(s,123),123)!;
    expect(s.heartDemonPool!.pendingBoxes).toHaveLength(s.demonTribulationBoxRealms!.length);
  }
  expect(s.demonTribulationBoxRealms).toEqual([2,4,5]);
  expect(s.heartDemonPool!.pendingBoxes[0]).toMatchObject({kind:'tribulation_box',essence:0,seekTokens:0,reforgeStones:0});
});

it('未勾选、低档、失败与已领奖不能新增秘匣',()=>{
  const s={...createGrandInitialState(123),realmIndex:1,heartDemonGauge:70,bestTowerWave:50};
  expect(startTribulation(s).demonRite).toBeUndefined();
  expect(startTribulation({...s,heartDemonGauge:29},true).demonRite).toBeUndefined();
  const t=startTribulation(s,true);
  const failed=advanceGrandTribulationPatch({...s,tribulation:{...t,hp:1}},3)!;
  expect(failed.tribulationResult?.success).toBe(false);
  expect(failed.heartDemonPool).toBeUndefined();
  expect(failed.demonTribulationBonus).toBeUndefined();
  const repeated=advanceGrandTribulationPatch({...s,demonTribulationBoxRealms:[2],tribulation:{...t,strike:8}},3)!;
  expect(repeated.tribulationResult?.success).toBe(true);
  expect(repeated.heartDemonPool).toBeUndefined();
});
