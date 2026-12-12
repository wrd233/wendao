import { describe, expect, it } from 'vitest';
import { CLONE_JOBS, FRAGMENTS_PER_RELIC, JOURNEY_MAP, MAX_JOURNEY_NOTICES } from '../data/clones';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { advanceFurnace, alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { advanceClones, assignClone, cloneCapacity, forgeFragmentRelic, resolveJourney, rivalBid } from './cloneEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import type { GameState } from '../types/game';
import type { CloneJob } from '../types/longLife';

function nascent(jobs: CloneJob[] = []): GameState {
  const state = { ...createInitialState(), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, spiritStones: 16000,
    bestTowerWave: 32, imprintedSweepWave: 25, spirit: 1150 };
  state.towerAuto.enabled = false;
  jobs.forEach((job, index) => { state.clones.slots[index].job = job; });
  return state;
}

describe('元婴分身', () => {
  it('元婴两席，化神或道果开启三席，一座炉只需一位坐镇', () => {
    const state = nascent();
    expect(cloneCapacity(createInitialState())).toBe(0);
    expect(cloneCapacity(state)).toBe(2);
    expect(cloneCapacity({ ...state, daoUpgrades: { dao_clone_slot: 1 } })).toBe(3);
    expect(cloneCapacity({ ...state, realmIndex: 6 })).toBe(3);
    expect(assignClone(state, 2, 'tower')).toBeNull();
    state.clones = assignClone(state, 0, 'furnace')!;
    expect(assignClone(state, 1, 'furnace')).toBeNull();
    expect(assignClone(state, 1, 'travel')?.slots[1].job).toBe('travel');
  });

  it('拆段推进与整段推进保留等量周期、同一批事件和稀有碎片', () => {
    const start = nascent(['tower', 'travel']);
    const first = advanceClones(start, 775, 1);
    const split = advanceClones({ ...start, ...first.nextState }, 4400, 1);
    const whole = advanceClones(start, 5175, 1);
    expect(split.nextState.clones).toEqual(whole.nextState.clones);
    expect(split.nextState.spiritStones).toEqual(whole.nextState.spiritStones);
    expect(split.nextState.herbs).toEqual(whole.nextState.herbs);
    expect(whole.report.fragments).toBeGreaterThan(0);
    expect(whole.nextState.clones?.notices.some((notice) => JOURNEY_MAP[notice.eventId].kind === 'auction')).toBe(true);
    expect(advanceClones({ ...start, imprintedSweepWave: 0 }, 775, 1).report.towerRuns).toBe(0);
  });

  it('八小时汇总分身扫荡、游历、压炉及产出，长离线的任务时间封顶', () => {
    const state = nascent(['tower', 'travel', 'furnace']);
    state.daoUpgrades.dao_clone_slot = 1;
    const batch = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', 0, evaluateCaveGrid(state.caveGrid));
    state.alchemy = { ...state.alchemy, batch };
    state.herbs = { green_spirit_grass: 6 };
    const night = calculateOfflineProgress(state, 8 * 3600, () => 0);
    expect(night.summary.clones).toMatchObject({
      towerRuns: Math.floor(8 * 3600 / CLONE_JOBS.tower.seconds), trips: 40, suppressions: 1,
    });
    expect(night.summary.clones.notices).toHaveLength(MAX_JOURNEY_NOTICES);
    expect(night.summary.clones.stones).toBe(night.summary.spiritStonesBreakdown.clones);
    expect(night.nextState.clones?.urgentNotice).toBeTruthy();
    expect(night.nextState.clones?.memoirs).toBeGreaterThan(0);
    expect(night.nextState.pills?.qi_gathering_pill).toBe(8);
    expect(night.nextState.herbs?.green_spirit_grass).toBeLessThan(night.summary.clones.towerRuns);
    const atLimit = calculateOfflineProgress(state, 26 * 3600, () => 0);
    expect(calculateOfflineProgress(state, 30 * 3600, () => 0).summary.clones).toEqual(atLimit.summary.clones);
  });

  it('跨过黄金窗口时能一次压炉，神识不足时继续走原炼丹判定', () => {
    const state = nascent();
    const cave = evaluateCaveGrid(state.caveGrid);
    const batch = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', 0, cave);
    const conditions = { enabled: true, autoGuard: true, seconds: 20, spiritRate: 0, spiritReference: 100, quality: 0, cave };
    const source = { ...state, spirit: 30, alchemy: { ...state.alchemy, batch, autoCraft: false } };
    const success = advanceFurnace(source, conditions, () => 0);
    expect(success.produced).toEqual([{ pillId: 'qi_gathering_pill', count: 2, suppression: true, discovery: false }]);
    expect(success.state.spirit).toBe(10);
    expect(advanceFurnace(success.state, conditions).produced).toEqual([]);
    expect(advanceFurnace({ ...source, spirit: 18 }, conditions, () => 0).produced[0]).toMatchObject({ pillId: 'waste_pill', suppression: false });
    const growing = { ...conditions, spiritRate: 2, spiritReference: 12 };
    const full = advanceFurnace(source, growing, () => 0);
    const firstSecond = advanceFurnace(source, { ...growing, seconds: 1 }, () => 0);
    const remaining = advanceFurnace(firstSecond.state, { ...growing, seconds: 19 }, () => 0);
    expect([...firstSecond.produced, ...remaining.produced]).toEqual(full.produced);
    expect(remaining.state.spirit).toBeCloseTo(full.state.spirit, 1);
  });

  it('威压需要实力，拍卖按实付结算且券只结算一次', () => {
    const start = nascent(['travel']);
    const { nextState } = advanceClones(start, 2160, 1, () => .99);
    const state = { ...start, ...nextState };
    expect(resolveJourney({ ...state, spirit: 849 }, 1, { choice: 'dominate' })).toBeNull();
    const plunder = resolveJourney(state, 1, { choice: 'dominate' })!;
    expect(plunder.nextState).toMatchObject({ heartDemon: 24, spiritStones: state.spiritStones + 1180 });
    expect(resolveJourney({ ...state, ...plunder.nextState }, 1, { choice: 'dominate' })).toBeNull();
    const auction = JOURNEY_MAP[state.clones.notices[2].eventId];
    if (auction.kind !== 'auction') throw new Error('第三趟应为拍卖');
    const rival = rivalBid(auction, 3);
    expect(resolveJourney(state, 3, { bid: rival })).toBeNull();
    const won = resolveJourney(state, 3, { bid: rival + auction.increment })!;
    expect(won.nextState.spiritStones).toBe(state.spiritStones - rival - auction.increment);
    const bully = resolveJourney(state, 3, { pressure: true })!;
    expect(bully.nextState).toMatchObject({ heartDemon: 35, spiritStones: state.spiritStones - Math.ceil(auction.reserve / 2) });
    expect(bully.nextState.ownedRelics).toContain('relic_hidden_jade');
    expect(resolveJourney({ ...state, ...bully.nextState }, 3, { pressure: true })).toBeNull();
  });

  it('分身进度可往返，残片炼成法宝后不可重领', () => {
    const start = nascent(['tower', 'travel']);
    const advanced = { ...start, ...advanceClones(start, 2240, 1).nextState };
    expect(parseSave(serializeSave(advanced))!.clones).toEqual(advanced.clones);
    advanced.clones.fragments = FRAGMENTS_PER_RELIC;
    const forged = forgeFragmentRelic(advanced)!;
    expect(forged.clones.fragments).toBe(0);
    expect(forged.ownedRelics).toContain('relic_wandering_seal');
    expect(forgeFragmentRelic({ ...advanced, ...forged })).toBeNull();
  });
});
