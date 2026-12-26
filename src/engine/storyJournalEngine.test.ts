import { describe, expect, it } from 'vitest';
import { STORY_CHAPTERS } from '../data/mainQuest';
import { SAGE_ECHOES } from '../data/sageEchoes';
import { MAIN_STORY_SCRIPTS, type StoryBeat } from '../data/storyScript';
import { REALMS } from '../data/realms';
import { portraitFile } from '../components/chronicle/InkAvgBlocking';
import { resetMortalLife } from './prestigeEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import {
  chapterActAvailability,
  chooseSageEchoPatch,
  markStoryActSeenPatch,
  markMilestoneBeatSeenPatch, setSkipStoryBeatsPatch,
  readStoryJournal,
  resolveChapterActBeats,
  resolveStoryDuelOpponent,
  sageEchoesView,
  storyCausalProfile,
} from './storyJournalEngine';
import type { GameState } from '../types/game';

function atRealm(realmIndex: number): GameState {
  return {
    ...createInitialState(10_000),
    realmIndex,
    unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
  };
}

function checkBeats(beats: readonly StoryBeat[], minCount = 3) {
  expect(beats.length).toBeGreaterThanOrEqual(minCount);
  for (const beat of beats) {
    expect(beat.text.trim().length).toBeGreaterThan(0);
    expect(beat.text.length).toBeLessThanOrEqual(90);
    if (beat.portrait) {
      expect(portraitFile(beat.portrait)).toBeTruthy();
      expect(beat.speaker).toBeTruthy();
    }
  }
}

describe('方源万年之后 · 主线剧本与先贤星影因果系统', () => {
  it('十二章均具备寓言、三幕对白、有效立绘与独立机制宿敌战', () => {
    for (const chapter of STORY_CHAPTERS) {
      const script = MAIN_STORY_SCRIPTS[chapter.id];
      expect(script).toBeDefined();
      expect(script.fable.length).toBeGreaterThan(10);
      expect(script.systemHook.length).toBeGreaterThan(8);
      expect(chapter.opponent.arenaMechanic).toBe(script.duel.mechanic);

      checkBeats(script.acts.intro.beats);
      checkBeats(script.acts.climax.beats);
      checkBeats(script.acts.epilogue.byChoice.resolve);
      checkBeats(script.acts.epilogue.byChoice.mercy);
      for (const insert of [
        ...(script.acts.intro.inserts ?? []),
        ...(script.acts.climax.inserts ?? []),
        ...(script.acts.epilogue.inserts ?? []),
      ]) {
        checkBeats(insert.beats, 1);
      }
    }
  });

  it('六卷先贤星影机缘立绘有效、解锁门槛明确、领奖仅结算一次', () => {
    expect(SAGE_ECHOES).toHaveLength(6);
    for (const echo of SAGE_ECHOES) {
      expect(portraitFile(echo.portrait)).toMatch(/^art\/guardians\/.+\.webp$/);
      checkBeats(echo.beats);
      for (const choice of echo.choices) {
        checkBeats(choice.aftermath, 2);
      }
    }

    const early = atRealm(2);
    expect(sageEchoesView(early).every((item) => !item.unlocked)).toBe(true);
    expect(chooseSageEchoPatch(early, 'sage_dongfang', 'squeeze')).toBeNull();

    const foundationPeak = atRealm(3);
    expect(sageEchoesView(foundationPeak).find((x) => x.echo.id === 'sage_dongfang')?.unlocked).toBe(true);
    const patch = chooseSageEchoPatch(foundationPeak, 'sage_dongfang', 'squeeze');
    expect(patch).not.toBeNull();
    const after = { ...foundationPeak, ...patch };
    expect(after.spiritStones).toBe(foundationPeak.spiritStones + 260);
    expect(after.storyJournal?.sageChoices.sage_dongfang).toBe('squeeze');
    expect(chooseSageEchoPatch(after, 'sage_dongfang', 'channel')).toBeNull();
  });

  it('前置抉择与先贤机缘真实改写后续主线对白、宿敌开场与终局古月残意评语', () => {
    const refineState: GameState = {
      ...atRealm(11),
      storyChoices: {
        awakening: 'resolve',
        foundation_sword: 'resolve',
        golden_truth: 'resolve',
        sect_banner: 'resolve',
      },
    };
    const anchorState: GameState = {
      ...atRealm(11),
      storyChoices: {
        awakening: 'mercy',
        foundation_sword: 'mercy',
        golden_truth: 'mercy',
        sect_banner: 'mercy',
      },
      storyJournal: { seenActs: [], sageChoices: { sage_xingsu: 'third_point' } },
    };

    const duelRefine = resolveStoryDuelOpponent(refineState, 'awakening');
    const duelAnchor = resolveStoryDuelOpponent(anchorState, 'awakening');
    expect(duelRefine.opponent.openingLine).not.toBe(duelAnchor.opponent.openingLine);
    expect(duelRefine.extraTag).toBe('死账追凶');
    expect(duelAnchor.extraTag).toBe('灭账反扑');

    const ch5RefineText = resolveChapterActBeats(refineState, 'sect_banner', 'intro').beats.map((b) => b.text).join('');
    const ch5AnchorText = resolveChapterActBeats(anchorState, 'sect_banner', 'intro').beats.map((b) => b.text).join('');
    expect(ch5RefineText).toContain('村子散了');
    expect(ch5AnchorText).toContain('木剑灵根');

    const ch8WithXingSu = resolveChapterActBeats(anchorState, 'weaving', 'climax').beats.map((b) => b.text).join('');
    expect(ch8WithXingSu).toContain('星宿仙尊');

    expect(storyCausalProfile(refineState).dominantAxis).toBe('refine');
    expect(storyCausalProfile(anchorState).dominantAxis).toBe('anchor');
    const ch12Refine = resolveChapterActBeats(refineState, 'primordial', 'climax').beats.map((b) => b.text).join('');
    const ch12Anchor = resolveChapterActBeats(anchorState, 'primordial', 'climax').beats.map((b) => b.text).join('');
    expect(ch12Refine).toContain('三分狠劲');
    expect(ch12Anchor).toContain('桩子');
  });

  it('三幕解锁节奏、存档往返校验与跨世保留均完整无损', () => {
    const start = atRealm(0);
    const acts0 = chapterActAvailability(start, 'awakening');
    expect(acts0.intro.unlocked).toBe(true);
    expect(acts0.climax.unlocked).toBe(false);
    expect(acts0.epilogue.unlocked).toBe(false);

    const seenPatch = markStoryActSeenPatch(start, 'awakening', 'intro');
    expect(seenPatch).not.toBeNull();
    const withSeen = { ...start, ...seenPatch };
    expect(markStoryActSeenPatch(withSeen, 'awakening', 'intro')).toBeNull();

    const withSage = {
      ...atRealm(5),
      storyJournal: withSeen.storyJournal,
    };
    const sagePatch = chooseSageEchoPatch(withSage, 'sage_honglian', 'bet_again')!;
    const savedState = { ...withSage, ...sagePatch };

    const reloaded = parseSave(serializeSave(savedState, 20_000), 20_000)!;
    expect(reloaded).not.toBeNull();
    expect(reloaded.storyJournal).toEqual(savedState.storyJournal);

    // 跨兵解轮回保留剧情阅历与先贤选择
    const reborn = resetMortalLife(reloaded, createInitialState(30_000), null, 0);
    expect(reborn.storyJournal).toEqual(savedState.storyJournal);

    // 畸形 storyJournal 须被存档读取器拒绝
    expect(readStoryJournal({ seenActs: ['bad:intro'], sageChoices: {} })).toBeNull();
    expect(readStoryJournal({ seenActs: [], sageChoices: { sage_honglian: 'invalid_choice' } })).toBeNull();
    const corruptRaw = JSON.stringify({ ...savedState, storyJournal: { seenActs: ['hack:intro'], sageChoices: {} } });
    expect(parseSave(corruptRaw, 20_000)).toBeNull();
  });
});

it('V21 老档保留原形，新字段白名单去重、幂等且可往返', () => {
  const old = { seenActs: ['awakening:intro'], sageChoices: {} };
  expect(readStoryJournal(old)).toEqual(old);
  const id = 'beat_tower_two_shenlv';
  expect(readStoryJournal({ ...old, seenBeats: [id, id] })?.seenBeats).toEqual([id]);
  for (const invalid of [{ seenBeats: [42] }, { seenBeats: 'oops' }, { seenBeats: ['toString'] }, { skipStoryBeats: 1 }])
    expect(readStoryJournal({ ...old, ...invalid })).toBeNull();
  const state = { ...atRealm(0), storyJournal: old };
  const marked = { ...state, ...markMilestoneBeatSeenPatch(state, id) };
  expect(markMilestoneBeatSeenPatch(marked, id)).toBeNull();
  const skipped = { ...marked, ...setSkipStoryBeatsPatch(marked, true) };
  expect(setSkipStoryBeatsPatch(skipped, true)).toBeNull();
  const saved = parseSave(serializeSave(skipped, 10000), 10000)!;
  expect(saved.storyJournal).toEqual({ ...old, seenBeats: [id], skipStoryBeats: true });
  expect(state.storyJournal).toEqual({ seenActs: ['awakening:intro'], sageChoices: {} });
});
