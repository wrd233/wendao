import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { MAIN_QUEST, type MainQuestProgress } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import { previewChapterReward } from '../engine/chapterRewards';
import { mainQuestView, recordStoryVictory, storyGoalProgress } from '../engine/questEngine';
import { createInitialState, parseSave, SAVE_KEY } from '../engine/saveEngine';
import type { GameState } from '../types/game';
import { saveSession } from './saveSession';
import { useGameStore as store } from './useGameStore';

const T = 2_000_000;
const mercy = { kind: 'chapter', id: 'awakening', choice: 'mercy' } as const;
const resolve = { ...mercy, choice: 'resolve' } as const;
const state = (timeDew: number): GameState => ({ ...createInitialState(T), timeDew, realmIndex: 2,
  unlockedSystems: REALMS[2].unlocksSystems, mainQuest: {
    meditate: 'claimed', first_meridian: 'claimed', tower_two: 'claimed', small_cycle: 'claimed', foundation: 'claimed',
  } });
const get = () => store.getState();
let memory: Map<string, string>;
beforeEach(() => {
  memory = new Map();
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v) });
  saveSession.load();
  vi.spyOn(inkSynth, 'playBreakthrough').mockImplementation(() => {});
});
afterEach(() => {
  store.setState(store.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('production quest writer', () => {
  it('rechecks the live flask after rendering and after the lazy import; refusal does not write or unlock a duel', async () => {
    store.setState(state(117));
    const old = get();
    expect(previewChapterReward(old, 'awakening', 'mercy').ok).toBe(true);
    const pending = old.settleQuestReward(mercy, old.saveEpoch);
    store.setState({ timeDew: 119 });
    const result = await pending;
    expect(result).toMatchObject({ ok: false, reason: 'capacity', entries: [{ receivable: 0 }, { shortfall: 2, receivable: 0 }] });
    expect(get().chooseStoryPath('awakening', 'mercy')).toBe(false);
    expect(get().createStoryDuel('awakening')).toBeNull();
    expect(recordStoryVictory(get(), 'awakening')).toBeNull();
    expect(get().spiritStones).toBe(old.spiritStones);
    expect(memory.has(SAVE_KEY)).toBe(false);
    expect(get().storyChoices).toEqual({});
    const alternate = await get().settleQuestReward(resolve);
    expect(alternate).toMatchObject({ ok: true, entries: [{ resource: 'stones', receivable: 120 }, { resource: 'essence', receivable: 60 }] });
    expect(get().timeDew).toBe(119);
    expect(get().createStoryDuel('awakening')).not.toBeNull();
    expect(get().storyBossVictories).toEqual([]);
    expect(parseSave(memory.get(SAVE_KEY)!, T)!.storyChoices).toEqual({ awakening: 'resolve' });
  });

  it('serializes rapid repeated clicks, a legacy retry, navigation/re-read, and an attempted second choice', async () => {
    store.setState(state(120));
    const before = get();
    expect((await get().settleQuestReward(mercy)).reason).toBe('capacity');
    store.setState({ timeDew: 117 });
    const write = vi.spyOn(saveSession, 'write');
    const [first, duplicate] = await Promise.all([get().settleQuestReward(mercy), get().settleQuestReward(mercy)]);
    expect(first.ok).toBe(true);
    expect(duplicate.reason).toBe('already-claimed');
    expect(write).toHaveBeenCalledTimes(1);
    expect(before.chooseStoryPath('awakening', 'resolve')).toBe(false);
    expect(get().spiritStones).toBe(before.spiritStones + 120);
    expect(get().timeDew).toBe(120);
    const saved = parseSave(memory.get(SAVE_KEY)!, T)!;
    store.setState(saved);
    expect((await get().settleQuestReward(resolve)).reason).toBe('already-claimed');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('fixed automatic reward before or after an explicit chapter choice cannot oversubscribe the same dew slot', async () => {
    const input = state(117);
    input.mainQuest.small_cycle = 'complete';
    store.setState(input);
    expect(get().claimMainQuest('small_cycle')).toBe(true);
    expect(get().timeDew).toBe(118);
    expect((await get().settleQuestReward(mercy)).reason).toBe('capacity');
    expect(get().storyChoices).toEqual({});
    store.setState(input);
    expect(get().chooseStoryPath('awakening', 'mercy')).toBe(true);
    expect(get().claimMainQuest('small_cycle')).toBe(false);
    expect((await get().settleQuestReward({ kind: 'fixed', id: 'small_cycle' })).reason).toBe('capacity');
    expect(get().mainQuest.small_cycle).toBe('complete');
    store.setState({ timeDew: 119 });
    const result = await get().settleQuestReward({ kind: 'fixed', id: 'small_cycle' });
    expect(result).toMatchObject({ ok: true, entries: [{ resource: 'dew', receivable: 1 }] });
    expect(get().claimMainQuest('small_cycle')).toBe(false);
    expect(get().timeDew).toBe(120);
  });

  it('rejects a displaced save epoch or a stale writer without reporting a payment, changing resources or erasing another save', async () => {
    store.setState(state(117));
    const before = get();
    const pending = get().settleQuestReward(mercy);
    store.setState({ saveEpoch: before.saveEpoch + 1 });
    expect((await pending).reason).toBe('session-changed');
    expect((await get().settleQuestReward(mercy, before.saveEpoch)).reason).toBe('session-changed');
    expect(memory.has(SAVE_KEY)).toBe(false);
    memory.set(SAVE_KEY, 'separate-writer');
    expect(await get().settleQuestReward(mercy)).toMatchObject({ ok: false, reason: 'save-failed', entries: [{ receivable: 0 }, { receivable: 0 }] });
    expect(get().saveStatus).toBe('stale');
    expect(get().chooseStoryPath('awakening', 'mercy')).toBe(false);
    expect([get().timeDew, get().spiritStones, get().storyChoices]).toEqual([117, before.spiritStones, {}]);
    expect(memory.get(SAVE_KEY)).toBe('separate-writer');
  });

  it('runs the real chapter duel to victory: obsolete life and concurrent duplicate cannot bank a second boss prize', () => {
    const s = { ...state(117), realmIndex: 10, unlockedSystems: REALMS[10].unlocksSystems };
    store.setState(s);
    expect(get().chooseStoryPath('awakening', 'resolve')).toBe(true);
    const stones = get().spiritStones;
    const enter = () => {
      const duel = get().createStoryDuel('awakening')!;
      expect(duel).not.toBeNull();
      duel.setAssist(true);
      return duel;
    };
    const fight = (duel: ReturnType<typeof enter>) => {
      for (let i = 0; i < 7000 && !duel.getHud().result; i++) duel.step();
      expect(duel.getHud().result).toBe('victory');
    };
    const obsolete = enter();
    store.setState({ saveEpoch: get().saveEpoch + 1 });
    fight(obsolete);
    expect(get().storyBossVictories).toEqual([]);
    expect(get().spiritStones).toBe(stones);
    const first = enter(), duplicate = enter();
    fight(first);
    fight(duplicate);
    expect(get().storyBossVictories).toEqual(['awakening']);
    expect(get().spiritStones).toBe(stones + 90);
    expect(parseSave(memory.get(SAVE_KEY)!, T)!.storyBossVictories).toEqual(['awakening']);
    expect(get().createStoryDuel('awakening')).toBeNull();
  });

  it('does not archive or pay an unrecorded input until the one optional call; a subsequent real click or V21 reload cannot pay again', async () => {
    const s = state(0);
    delete s.mainQuest.meditate;
    store.setState(s);
    expect(get().claimMainQuest('meditate')).toBe(false);
    expect((await get().settleQuestReward({ kind: 'fixed', id: 'meditate' })).reason).toBe('incomplete');
    expect(get().mainQuest.meditate).toBeUndefined();
    expect(memory.has(SAVE_KEY)).toBe(false);
    const result = await get().settleQuestReward({ kind: 'mastered-meditation' });
    expect(result).toMatchObject({ ok: true, entries: [{ nominal: 8, receivable: 8 }] });
    expect(get().logs).toEqual(s.logs);
    const paid = parseSave(memory.get(SAVE_KEY)!, T)!;
    expect(paid.mainQuest.meditate).toBe('archived');
    expect(paid.spiritStones).toBe(s.spiritStones + 8);
    store.setState(paid);
    vi.spyOn(inkSynth, 'playChime').mockImplementation(() => {});
    get().manualMeditate();
    expect(get().mainQuest.meditate).toBe('archived');
    expect((await get().settleQuestReward({ kind: 'mastered-meditation' })).reason).toBe('archived');
    expect(get().claimMainQuest('meditate')).toBe(false);
    expect(get().spiritStones).toBe(paid.spiritStones);
  });
});

describe('V8-22A end-to-end reward and new-life boundaries', () => {
  it('spends actual dew before claiming; a previous preview never spends or reserves it', async () => {
    vi.spyOn(inkSynth, 'playChime').mockImplementation(() => {});
    store.setState(state(119));
    const before = get();
    expect(await before.settleQuestReward(mercy)).toMatchObject({ reason: 'capacity' });
    expect(memory.has(SAVE_KEY)).toBe(false);
    before.useTimeDewWarp(); get().useTimeDewWarp();
    expect(get().timeDew).toBe(117);
    const claim = await get().settleQuestReward(mercy);
    expect(claim).toMatchObject({ ok:true,entries:[{receivable:120},{receivable:3}] });
    const old = get();
    expect(old.timeDew).toBe(120);
    expect(old.timeWarpRemainingSec).toBeGreaterThan(0);
    expect(old.createStoryDuel('awakening')).not.toBeNull();
    expect(old.storyBossVictories).toEqual([]);
    store.setState(parseSave(memory.get(SAVE_KEY)!, T)!);
    expect(await get().settleQuestReward(mercy)).toMatchObject({ reason:'already-claimed' });
    expect(get().spiritStones).toBe(before.spiritStones + 120);
  });
  it('rejects a real throwing writer then pays once after storage recovery (including a double confirm)', async () => {
    store.setState(state(117));
    const s = get(), original = memory.get(SAVE_KEY);
    vi.spyOn(localStorage,'setItem').mockImplementationOnce(() => { throw new Error('test storage unavailable'); });
    expect(await s.settleQuestReward(mercy)).toMatchObject({reason:'save-failed', entries:[{receivable:0},{receivable:0}]});
    expect(memory.get(SAVE_KEY)).toBe(original);
    expect(get().storyChoices).toEqual({}); expect(get().createStoryDuel('awakening')).toBeNull();
    const [a,b] = await Promise.all([get().settleQuestReward(mercy),get().settleQuestReward(mercy)]);
    expect([a.ok,b.ok]).toEqual([true,false]); expect(b.reason).toBe('already-claimed');
    expect(parseSave(memory.get(SAVE_KEY)!,T)).toMatchObject({timeDew:120,spiritStones:s.spiritStones+120,storyChoices:{awakening:'mercy'}});
  });
  it('does not invent a new core when the unique piece was already owned, even after changing lives', async () => {
    const s = state(119); s.realmIndex=5;s.unlockedSystems=[...REALMS[5].unlocksSystems];s.ownedStarCores=['dual_core'];
    const { STORY_CHAPTER_MAP } = await import('../data/mainQuest');
    const { MAIN_QUEST } = await import('../data/mainQuest');
    const goal = STORY_CHAPTER_MAP.wandering_soul;
    for (const id of goal.goals) {
      const fixed = MAIN_QUEST.find(q=>q.id === id);
      if (fixed) s.mainQuest[fixed.id]='claimed';
      else s.storyMarks.push(id);
    }
    store.setState(s);
    const req = {kind:'chapter',id:'wandering_soul',choice:'resolve'} as const;
    const before = get(), result = await before.settleQuestReward(req);
    expect(result).toMatchObject({ok:true, entries:[{id:'dual_core',nominal:1,receivable:0}]});
    expect(get().ownedStarCores.filter(id=>id==='dual_core')).toHaveLength(1);
    expect(get().createStoryDuel('wandering_soul')).not.toBeNull();
    expect(get().storyBossVictories).not.toContain('wandering_soul');
    expect(get().performReincarnation()).toBe(true);
    expect(get().reincarnationCount).toBe(1);
    expect((await get().settleQuestReward(req,before.saveEpoch)).reason).toBe('session-changed');
    expect((await get().settleQuestReward(req)).reason).toBe('already-claimed');
    expect(parseSave(memory.get(SAVE_KEY)!,T)!.storyChoices.wandering_soul).toBe('resolve');
  });
  it('silent time, loading and closing a receipt do not auto-pay the optional eight stones', async () => {
    const s=state(0);delete s.mainQuest.meditate;
    store.setState(s); get().simulateOfflineHours(1/6);
    expect(get().mainQuest.meditate).toBeUndefined();
    get().dismissOfflineSummary(); get().saveNow();
    store.setState(parseSave(memory.get(SAVE_KEY)!,T)!);
    const stones=get().spiritStones;
    expect(get().mainQuest.meditate).toBeUndefined();
    expect(get().claimMainQuest('meditate')).toBe(false);
    const result=await get().settleQuestReward({kind:'mastered-meditation'});
    expect(result).toMatchObject({ok:true,entries:[{nominal:8,receivable:8}]});
    expect(get().spiritStones).toBe(stones+8);
    expect(get().mainQuest.meditate).toBe('archived');
  });
});

it('rechecks a real successful small breakthrough rather than offering the old realm again after return', async () => {
  vi.spyOn(inkSynth, 'playChime').mockImplementation(() => {});
  const seed = createInitialState(T); seed.qi=REALMS[0].breakthroughReq.qi+1; seed.bestTowerWave=1; seed.towerAuto.enabled=false;
  store.setState(seed);
  const before=get();
  const { nextAction } = await import('../engine/nextAction');
  const { settleReturnForReview } = await import('../engine/returnLedger');
  expect(nextAction(before,{source:'home',target:{kind:'cultivation'}}).primary?.status).toBe('ready');
  get().attemptBreakthrough();
  expect(get().realmIndex).toBe(1);
  get().dismissRealmCelebration();
  const start=get(), after=settleReturnForReview(start,start.lastSavedAt+600_000);
  expect(after.state.realmIndex).toBe(1);
  expect(after.ledger.life.realm).toBe(1);
  expect(after.ledger.settlementDiagnosis?.primaryAction.kind).toBe('breakthrough_ready');
  // Same generic caption; the next real action is realm 1's minor pass, NOT the old crossing.
  expect(nextAction(after.state,{source:'offline',target:{kind:'cultivation'}}).primary).toMatchObject({status:'ready',reason:'minor-pass'});
  store.setState(after.state); get().attemptBreakthrough();
  expect(get()).toMatchObject({realmIndex:1,realmSubStage:1});
  expect(get().qi).toBeLessThan(after.state.qi);
});


describe('two witnessed clone roles', () => {
  const target = { kind: 'fixed', id: 'dispatch_clone' } as const;
  function start(status?: 'claimed' | 'complete') {
    const prior: MainQuestProgress = {};
    for (const { id } of MAIN_QUEST) {
      if (id === 'dispatch_clone') break;
      prior[id] = 'claimed';
    }
    if (status) prior.dispatch_clone = status;
    store.setState({ ...createInitialState(T, () => 0.5), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, mainQuest: prior });
  }

  it('requires concurrent travel and support, saves the earned fact, and permits just one claim', async () => {
    start();
    get().assignCloneJob(0, 'travel');
    expect(storyGoalProgress(get(), 'dispatch_clone')).toEqual([1, 2]);
    expect(mainQuestView(get())).toMatchObject({ current: 1, required: 2, ready: false });
    expect((await get().settleQuestReward(target)).ok).toBe(false);
    get().assignCloneJob(1, 'travel');
    expect(get().mainQuest.dispatch_clone).toBeUndefined();
    get().assignCloneJob(0, 'idle');
    get().assignCloneJob(1, 'idle');
    expect(storyGoalProgress(get(), 'dispatch_clone')).toEqual([0, 2]);
    get().assignCloneJob(0, 'furnace');
    get().assignCloneJob(1, 'travel');
    expect(get().mainQuest.dispatch_clone).toBe('complete');
    get().assignCloneJob(1, 'idle');
    const saved = parseSave(memory.get(SAVE_KEY)!, Date.now())!;
    expect(saved.mainQuest.dispatch_clone).toBe('complete');
    expect(saved.clones.slots.map(({ job }) => job)).toEqual(['furnace', 'idle', 'idle']);
    store.setState(saved);
    const stones = get().spiritStones;
    expect((await get().settleQuestReward(target)).ok).toBe(true);
    expect(get().spiritStones).toBe(stones + 100);
    expect((await get().settleQuestReward(target)).reason).toBe('already-claimed');
    expect(get().spiritStones).toBe(stones + 100);
  });

  it('only counts unlocked seats and accepts a legitimate third-seat assignment', () => {
    start();
    get().assignCloneJob(0, 'travel');
    get().assignCloneJob(2, 'tower');
    expect(get().clones.slots[2].job).toBe('idle');
    expect(storyGoalProgress(get(), 'dispatch_clone')).toEqual([1, 2]);
    store.setState({ daoUpgrades: { ...get().daoUpgrades, dao_clone_slot: 1 } });
    get().assignCloneJob(2, 'tower');
    expect(get().clones.slots[2].job).toBe('tower');
    expect(get().mainQuest.dispatch_clone).toBe('complete');
  });

  it('does not award two-role credit or change the active job after losing the saved slot', () => {
    start();
    get().assignCloneJob(0, 'travel');
    const before = get().clones;
    memory.set(SAVE_KEY, 'newer save written by a different tab');
    get().assignCloneJob(1, 'tower');
    expect(get().saveStatus).toBe('stale');
    expect(get().clones).toEqual(before);
    expect(storyGoalProgress(get(), 'dispatch_clone')).toEqual([1, 2]);
    expect(memory.get(SAVE_KEY)).toBe('newer save written by a different tab');
  });

  it.each(['complete', 'claimed'] as const)('does not revoke an existing %s right when jobs change', async (status) => {
    start(status);
    get().assignCloneJob(0, 'tower');
    expect(get().mainQuest.dispatch_clone).toBe(status);
    expect((await get().settleQuestReward(target)).ok).toBe(status === 'complete');
  });
});
