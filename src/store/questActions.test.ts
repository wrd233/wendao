import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { REALMS } from '../data/realms';
import { previewChapterReward } from '../engine/chapterRewards';
import { recordStoryVictory } from '../engine/questEngine';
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
