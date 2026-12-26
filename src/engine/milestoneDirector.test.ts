import { expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { markMilestoneBeatSeenPatch, setSkipStoryBeatsPatch } from './storyJournalEngine';
import { MILESTONE_BEAT_IDS, nextHubMilestoneBeat, nextSceneMilestoneBeat } from './milestoneDirector';

const enter = { blocked: false };
const at = (realmIndex: number, bestTowerWave = 0) => ({ ...createInitialState(100), realmIndex, bestTowerWave,
  unlockedSystems: [...REALMS[realmIndex].unlocksSystems] });

it('归山只读当下进度，跨保存恢复，旧章节兼容', () => {
  const s = at(0);
  const beat = () => nextHubMilestoneBeat(s, enter)?.beatId;
  expect(MILESTONE_BEAT_IDS).toHaveLength(19);
  expect(beat()).toBe('prologue_snow_night');
  s.unlockedMeridians.push('qi_1');
  expect(beat()).toBe('beat_first_meridian');
  s.storyJournal = { seenActs: ['awakening:intro'], sageChoices: {} };
  expect(beat()).toBeUndefined();
  s.bestTowerWave++;
  expect(beat()).toBe('beat_first_tower_win');
  s.bestTowerWave++;
  const loaded = parseSave(serializeSave(s, 100), 100)!;
  expect(nextHubMilestoneBeat(loaded, enter)).toMatchObject({ beatId: 'beat_tower_two_shenlv', act: 'climax', chapterId: 'awakening' });
  s.storyJournal.seenActs.push('awakening:climax');
  expect(beat()).toBeUndefined();
  s.unlockedMeridians.push('sword_1');
  expect(beat()).toBe('beat_sword_bone_dual');
  s.bestTowerWave++;
  expect(beat()).toBe('beat_tower_three_weapon');
  s.bestTowerWave++;
  expect(beat()).toBe('beat_small_cycle_boss5');
  expect(nextHubMilestoneBeat(at(2, 5), enter)?.beatId).toBe('beat_foundation_cave');
  expect(nextHubMilestoneBeat(at(2, 10), enter)?.beatId).toBe('beat_tower_ten_stele');
  expect(nextHubMilestoneBeat(at(6, 70), enter)).toBeNull();
});

it.each([
  [1, 'gear', 'beat_gear_hall_open'], [2, 'cave', 'beat_foundation_cave'],
  [2, 'forge', 'beat_forge_hall_star'], [3, 'market', 'beat_market_opening'],
  [4, 'alchemy', 'beat_golden_core_alchemy'], [6, 'refining', 'beat_refining_hall'],
  [5, 'clones', 'beat_nascent_clones'], [5, 'talents', 'beat_nascent_clones'],
  [6, 'sect', 'beat_deity_sect'], [8, 'cave', 'beat_void_pocket'],
  [9, 'laws', 'beat_concord_laws'], [10, 'prestige', 'beat_mahayana_ascension'],
] as const)('境界 %i 首入 %s，重复进入静默', (realm, scene, beatId) => {
  const s = at(realm);
  expect(nextSceneMilestoneBeat(at(0), scene, enter)).toBeNull();
  expect(nextSceneMilestoneBeat(s, scene, enter)).toMatchObject({ beatId, system: scene, surface: 'scene', followAnchor: expect.any(String) });
  Object.assign(s, markMilestoneBeatSeenPatch(s, beatId));
  expect(nextSceneMilestoneBeat(s, scene, enter)).toBeNull();
});

it('阻塞和略过开关同时保护两个入口，不消耗待播记录', () => {
  const s = at(1, 2);
  for (const ctx of [{ blocked: true }, { ...enter, search: '?skipPrologue=1' }, { ...enter, automated: true }, { ...enter, search: '?sandbox=x' }]) {
    expect(nextHubMilestoneBeat(s, ctx)).toBeNull();
    expect(nextSceneMilestoneBeat(s, 'gear', ctx)).toBeNull();
  }
  Object.assign(s, setSkipStoryBeatsPatch(s, true));
  expect(nextHubMilestoneBeat(s, enter)).toBeNull();
  expect(nextSceneMilestoneBeat(s, 'gear', enter)).toBeNull();
  Object.assign(s, setSkipStoryBeatsPatch(s, false));
  expect(nextHubMilestoneBeat(s, enter)?.beatId).toBe('beat_tower_two_shenlv');
  // 连闯或后台推至第 3~4 层再归山，沈律塔前盘查仍优先补播，不被漏吞。
  expect(nextHubMilestoneBeat(at(1, 3), enter)?.beatId).toBe('beat_tower_two_shenlv');
  expect(nextHubMilestoneBeat(at(1, 4), enter)?.beatId).toBe('beat_tower_two_shenlv');
});
