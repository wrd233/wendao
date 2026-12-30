import { describe, expect, it } from 'vitest';
import { inscribeOpening } from './chronicle/livesPrologue';
import { previewChapterReward } from './chapterRewards';
import { nextOpeningStoryBeat, type OpeningStoryContext } from './openingStoryDirector';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { chapterActAvailability, markStoryActSeenPatch } from './storyJournalEngine';
import { MAIN_QUEST } from '../data/mainQuest';

const fresh = () => createInitialState(100, () => .5);
const entry: OpeningStoryContext = { onMountain: true, blocked: false };
const depart = (s: ReturnType<typeof fresh>) => ({
  ...entry, beforeExcursion: { bestTowerWave: s.bestTowerWave, unlockedMeridians: [...s.unlockedMeridians] },
});
const opened = () => {
  const s = fresh();
  return { ...s, ...inscribeOpening(s, 'travel'), unlockedMeridians: ['dantian', 'qi_1'] };
};

describe('开局剧情导演', () => {
  it('首入只放序幕，自动化须显式开启，跳过和演武优先', () => {
    const s = fresh();
    expect(nextOpeningStoryBeat(s, entry)).toEqual({ kind: 'prologue' });
    expect(nextOpeningStoryBeat(s, { ...entry, automated: true })).toBeNull();
    expect(nextOpeningStoryBeat(s, { ...entry, automated: true, search: '?prologue=1' })).toEqual({ kind: 'prologue' });
    for (const search of ['?skipPrologue=1&prologue=1', '?sandbox=sect-rts']) {
      expect(nextOpeningStoryBeat(s, { ...entry, search })).toBeNull();
      expect(nextOpeningStoryBeat(opened(), { ...depart(s), search })).toBeNull();
    }
  });

  it.each(['sword', 'blank'] as const)('%s 落档后不复播，也不紧接第二张全屏', mark => {
    const s = fresh();
    const saved = parseSave(serializeSave({ ...s, ...inscribeOpening(s, mark) }))!;
    expect(nextOpeningStoryBeat(saved, entry)).toBeNull();
    expect(nextOpeningStoryBeat(saved, depart(saved))).toBeNull();
  });

  it('只在首次冲穴归山播引子，已阅或重复归山静默', () => {
    const s = opened(), home = depart(fresh());
    const raw = serializeSave(s, 100);
    expect(nextOpeningStoryBeat(s, { ...home, onMountain: false })).toBeNull();
    expect(nextOpeningStoryBeat(s, home)).toMatchObject({ kind: 'story-act', chapterId: 'awakening', act: 'intro' });
    expect(serializeSave(s, 100)).toBe(raw);
    expect(nextOpeningStoryBeat(s, depart(s))).toBeNull();
    const seen = { ...s, ...markStoryActSeenPatch(s, 'awakening', 'intro') };
    expect(nextOpeningStoryBeat(seen, home)).toBeNull();
    expect(nextOpeningStoryBeat({ ...seen, bestTowerWave: 2 }, depart(seen))?.kind).toBe('story-act');
  });

  it('同次跨过两节点只播盘查，看到第二层不等于通关，越层也能触发', () => {
    const s = opened();
    s.towerInk.seen.push(2);
    s.bestTowerWave = 1;
    expect(nextOpeningStoryBeat(s, depart(opened()))).toBeNull();
    for (const bestTowerWave of [2, 4]) {
      const after = { ...s, bestTowerWave, realmIndex: 1 };
      const beat = nextOpeningStoryBeat(after, depart(fresh()));
      expect(beat).toMatchObject({ kind: 'story-act', chapterId: 'awakening', act: 'climax' });
      expect(nextOpeningStoryBeat(after, depart(after))).toBeNull();
      expect(nextOpeningStoryBeat({ ...after, ...markStoryActSeenPatch(after, 'awakening', 'climax') }, depart(fresh()))).toBeNull();
    }
  });

  it('二层预览仅记已阅，后续正式抉择仍可领取两种奖励之一', () => {
    const s = { ...opened(), bestTowerWave: 2 };
    const seen = { ...s, ...markStoryActSeenPatch(s, 'awakening', 'climax') };
    expect(chapterActAvailability(seen, 'awakening').climax).toEqual({ seen: true, unlocked: false });
    expect(previewChapterReward(seen, 'awakening', 'resolve').ok).toBe(false);
    expect(seen.storyChoices).toEqual({});
    seen.realmIndex = 2;
    for (const step of MAIN_QUEST.slice(0, 5)) seen.mainQuest[step.id] = 'claimed';
    expect(chapterActAvailability(seen, 'awakening').climax).toEqual({ seen: true, unlocked: true });
    for (const choice of ['resolve', 'mercy'] as const)
      expect(previewChapterReward(seen, 'awakening', choice).ok).toBe(true);
  });

  it('重修、飞升、高阶、已抉择及无本次出山证据的旧档均静默', () => {
    const s = { ...opened(), bestTowerWave: 2 };
    expect(nextOpeningStoryBeat(s, entry)).toBeNull();
    expect(nextOpeningStoryBeat(opened(), entry)).toBeNull();
    for (const patch of [{ realmIndex: 2 }, { reincarnationCount: 1 }, { ascensionCount: 1 },
      { storyChoices: { awakening: 'mercy' as const } }, { storyBossVictories: ['awakening' as const] }]) {
      expect(nextOpeningStoryBeat({ ...fresh(), ...patch }, entry)).toBeNull();
      expect(nextOpeningStoryBeat({ ...s, ...patch }, depart(fresh()))).toBeNull();
    }
  });

  it('场景、弹窗、待确认和只读状态让行，解除阻塞仍可采样同一次归山', () => {
    const home = depart(opened()), s = { ...opened(), bestTowerWave: 2 };
    for (const ctx of [{ onMountain: false }, { blocked: true }]) {
      expect(nextOpeningStoryBeat(fresh(), { ...entry, ...ctx })).toBeNull();
      expect(nextOpeningStoryBeat(s, { ...home, ...ctx })).toBeNull();
    }
    for (const patch of [{ saveStatus: 'stale' }, { realmCelebration: { before: 0, after: 1 } },
      { pendingDestinyChoices: ['destiny_thunder_body'] }, { pendingCuratedPick: { optionIds: ['a', 'b'] as [string, string] } }]) {
      expect(nextOpeningStoryBeat({ ...s, ...patch }, home)).toBeNull();
    }
    expect(nextOpeningStoryBeat(s, home)).toMatchObject({ act: 'climax' });
  });
});

it('新导演的已阅记录和跳过开关对旧入口也生效', () => {
  const s = { ...opened(), bestTowerWave: 2 };
  const journal = { seenActs: [], sageChoices: {} };
  expect(nextOpeningStoryBeat({ ...s, storyJournal: { ...journal, seenBeats: ['beat_tower_two_shenlv'] } }, depart(fresh()))).toBeNull();
  expect(nextOpeningStoryBeat({ ...fresh(), storyJournal: { ...journal, skipStoryBeats: true } }, entry)).toBeNull();
});
