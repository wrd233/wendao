import { describe, expect, it } from 'vitest';
import { MAIN_QUEST, STORY_CHAPTER_MAP, type MainQuestId, type MainQuestProgress } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import { previewReward, settleRewardNow, previewChapterReward, previewFixedReward, previewMasteredMeditation, prepareReward } from './chapterRewards';
import { resetMortalLife } from './prestigeEngine';
import { chooseStoryPath, claimQuestReward, fixedRewardReady, recordStoryVictory, storyChaptersView } from './questEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const T = 2_000_000;
const fresh = (): GameState => createInitialState(T);
const awakening = (dew: number): GameState => ({
  ...fresh(), realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems, timeDew: dew,
  mainQuest: { meditate: 'claimed', first_meridian: 'claimed', tower_two: 'claimed', small_cycle: 'claimed', foundation: 'claimed' },
});
function completeStep(id: MainQuestId): GameState {
  const s = fresh();
  for (const step of MAIN_QUEST) {
    s.mainQuest[step.id] = step.id === id ? 'complete' : 'claimed';
    if (step.id === id) break;
  }
  return s;
}
const reread = (s: GameState) => parseSave(serializeSave(s, T), T)!;

describe('atomic story and fixed reward quotes', () => {
  it.each([
    [117, 3, 0, true], [119, 1, 2, false], [120, 0, 3, false], [117.25, 2.75, 0.25, false],
  ] as const)('awakening mercy at %s dew', (dew, capacity, shortfall, fits) => {
    const state = awakening(dew);
    const copy = serializeSave(state, T);
    const quote = previewChapterReward(state, 'awakening', 'mercy');
    expect(quote).toEqual({
      ok: fits, reason: fits ? null : 'capacity', entries: [
        { resource: 'stones', nominal: 120, capacity: null, shortfall: 0, receivable: fits ? 120 : 0 },
        { resource: 'dew', nominal: 3, capacity, shortfall, receivable: fits ? 3 : 0 },
      ],
    });
    const patch = chooseStoryPath(state, 'awakening', 'mercy');
    if (fits) expect(patch).toEqual({ storyChoices: { awakening: 'mercy' }, spiritStones: state.spiritStones + 120, timeDew: 120 });
    else {
      expect(patch).toBeNull();
      expect(previewChapterReward(state, 'awakening', 'resolve')).toMatchObject({ ok: true, entries: [
        { resource: 'stones', receivable: 120 }, { resource: 'essence', receivable: 60 },
      ] });
      expect(recordStoryVictory(state, 'awakening')).toBeNull();
    }
    expect(serializeSave(state, T)).toBe(copy);
  });

  it('re-evaluates a full flask, keeps both choices, and never tops up a historically truncated payment', () => {
    let state = awakening(119);
    expect(chooseStoryPath(state, 'awakening', 'mercy')).toBeNull();
    state = reread(state);
    expect(state.storyChoices).toEqual({});
    expect(storyChaptersView(state)[0].challengeReady).toBe(false);
    state.timeDew = 117;
    Object.assign(state, chooseStoryPath(state, 'awakening', 'mercy'));
    expect(storyChaptersView(state)[0].challengeReady).toBe(true);
    const legacyPartial = reread({ ...state, timeDew: 2 });
    for (const candidate of [state, reread(state), legacyPartial, resetMortalLife(legacyPartial, fresh(), null, 0)]) {
      for (const choice of ['resolve', 'mercy'] as const) {
        const quote = previewChapterReward(candidate, 'awakening', choice);
        expect(quote.reason).toBe('already-claimed');
        expect(quote.entries.every(e => e.receivable === 0)).toBe(true);
        expect(chooseStoryPath(candidate, 'awakening', choice)).toBeNull();
      }
      expect(candidate.storyChoices.awakening).toBe('mercy');
    }
  });

  it('reports unmet goals, wrong ids and gated collection rewards; unique items never invent a second copy', () => {
    const s = fresh();
    expect(previewChapterReward(s, 'awakening', 'mercy').reason).toBe('incomplete');
    expect(previewChapterReward(s, 'awakening', '__proto__' as 'resolve').reason).toBe('invalid-choice');
    expect(previewChapterReward(s, 'missing' as 'awakening', 'mercy')).toEqual({ ok: false, reason: 'unknown-target', entries: [] });
    const id = 'wandering_soul';
    const goals = STORY_CHAPTER_MAP[id].goals;
    const state: GameState = { ...s, realmIndex: 5, unlockedSystems: ['meridian'],
      mainQuest: Object.fromEntries(goals.filter(g => MAIN_QUEST.some(q => q.id === g)).map(g => [g, 'claimed'])) as MainQuestProgress,
      storyMarks: ['meridian_route'] };
    for (const choice of ['resolve', 'mercy'] as const) expect(previewChapterReward(state, id, choice).reason).toBe('system-locked');
    expect(previewChapterReward({ ...state, realmIndex: 3 }, id, 'mercy').reason).toBe('incomplete');
    state.unlockedSystems = [...state.unlockedSystems, 'codex', 'talents'];
    expect(previewChapterReward(state, id, 'resolve')).toMatchObject({ ok: true, entries: [{ resource: 'core', id: 'dual_core', receivable: 1 }] });
    state.ownedStarCores = ['dual_core'];
    expect(previewChapterReward(state, id, 'resolve')).toMatchObject({ ok: true, entries: [{ nominal: 1, receivable: 0 }] });
    const [curio, codex] = previewChapterReward(state, id, 'mercy').entries;
    expect([curio.resource, curio.receivable, codex.resource, codex.receivable]).toEqual(['curio', 1, 'codex', 1]);
    state.ownedCurios = ['traveler_ink'];
    expect(previewChapterReward(state, id, 'mercy').entries.map(e => e.receivable)).toEqual([0, 1]);
    state.discoveredCodex = [codex.id!];
    expect(previewChapterReward(state, id, 'mercy').entries.map(e => e.receivable)).toEqual([0, 0]);
  });

  it('accounts for every fixed currency and refuses out-of-order, archived, or capacity-limited claims', () => {
    for (const [id, resource, nominal] of [
      ['meditate', 'stones', 8], ['small_cycle', 'dew', 1], ['plant_herb', 'grass', 3], ['first_inscription', 'spirit', 120],
    ] as const) {
      const s = completeStep(id);
      if (id === 'plant_herb') Object.assign(s, { realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems });
      const quote = previewFixedReward(s, id);
      expect(quote).toMatchObject({ ok: true, entries: [{ resource, nominal, receivable: nominal, shortfall: 0 }] });
      expect(fixedRewardReady(s)?.id).toBe(id);
      Object.assign(s, claimQuestReward(s, id));
      expect(previewFixedReward(reread(s), id).reason).toBe('already-claimed');
    }
    const s = completeStep('small_cycle');
    s.timeDew = 119.5;
    expect(previewFixedReward(s, 'small_cycle')).toMatchObject({ reason: 'capacity', entries: [{ nominal: 1, receivable: 0, capacity: .5, shortfall: .5 }] });
    expect(fixedRewardReady(s)).toBeNull();
    expect(claimQuestReward(s, 'small_cycle')).toBeNull();
    expect(previewFixedReward(s, 'foundation').reason).toBe('out-of-order');
    expect(previewFixedReward(s, 'meditate').reason).toBe('already-claimed');
    expect(previewFixedReward(s, 'not-a-quest' as 'meditate').reason).toBe('unknown-target');
    s.mainQuest.small_cycle = 'archived';
    expect(previewFixedReward(s, 'small_cycle').reason).toBe('archived');
    expect(previewFixedReward(s, 'foundation').reason).toBe('incomplete');
  });

  it('opt-in mastery is not a historical click, not automatic, and never handles another active deed', () => {
    const base = fresh();
    expect(previewMasteredMeditation(base).reason).toBe('incomplete');
    const s = awakening(0);
    delete s.mainQuest.meditate;
    const snapshot = serializeSave(s, T);
    expect(previewMasteredMeditation(s)).toMatchObject({ ok: true, entries: [{ nominal: 8, receivable: 8 }] });
    expect(previewFixedReward(s, 'meditate').reason).toBe('incomplete');
    expect(fixedRewardReady(s)).toBeNull();
    expect(claimQuestReward(s, 'meditate')).toBeNull();
    expect(storyChaptersView(s)[0].ready).toBe(false);
    expect(serializeSave(s, T)).toBe(snapshot);
    const candidate = prepareReward(s, { kind: 'mastered-meditation' });
    expect(candidate.patch).toEqual({ spiritStones: s.spiritStones + 8, mainQuest: { ...s.mainQuest, meditate: 'archived' } });
    const after = { ...s, ...candidate.patch };
    expect(storyChaptersView(after)[0].ready).toBe(true);
    for (const saved of [after, reread(after), resetMortalLife(after, base, null, 0)]) {
      expect(previewMasteredMeditation(saved).reason).toBe('archived');
      expect(claimQuestReward(saved, 'meditate')).toBeNull();
      expect(saved.mainQuest.plant_herb).toBeUndefined();
    }
    s.mainQuest.meditate = 'complete';
    expect(previewMasteredMeditation(s).reason).toBe('manual-recorded');
    expect(previewFixedReward(s, 'meditate').ok).toBe(true);
    s.mainQuest.meditate = 'claimed';
    expect(previewMasteredMeditation(s).reason).toBe('already-claimed');
  });
});

it('旧档提前完成种植时，预览、回执与提交均折为同一笔灵石', () => {
  const s = { ...completeStep('plant_herb'), saveEpoch: 1 };
  const request = { kind: 'fixed', id: 'plant_herb' } as const;
  const quote = previewReward(s, request);
  expect(quote.entries).toMatchObject([{ resource: 'stones', nominal: 54, receivable: 54 }]);
  const settled = settleRewardNow(s, request, 1, (patch, receipt) => {
    expect(patch.herbs).toBeUndefined();
    expect(receipt?.reward).toEqual({ kind: 'stones', amount: 54 });
    expect(patch.spiritStones).toBe(s.spiritStones + 54);
    return true;
  });
  expect(settled).toEqual(quote);
});
