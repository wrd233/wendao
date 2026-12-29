import { MILESTONE_SCRIPTS } from '../data/milestoneScripts';
import { expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { getStoryJournal, markMilestoneBeatSeenPatch, setSkipStoryBeatsPatch } from './storyJournalEngine';
import { nextGrandTowerMilestoneBeat, MILESTONE_BEAT_IDS, nextHubMilestoneBeat, nextSceneMilestoneBeat } from './milestoneDirector';

const enter = { blocked: false };
const at = (realmIndex: number, bestTowerWave = 0) => ({ ...createInitialState(100), realmIndex, bestTowerWave,
  unlockedSystems: [...REALMS[realmIndex].unlocksSystems] });

it('归山只读当下进度，跨保存恢复，旧章节兼容', () => {
  const s = at(0);
  const beat = () => nextHubMilestoneBeat(s, enter)?.beatId;
  expect(MILESTONE_BEAT_IDS).toHaveLength(21);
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


it('连闯六个首域节点精确触发，回山按序补看，落档不重播', () => {
  let s = createGrandInitialState(100);
  s.storyJournal = getStoryJournal(s);
  s.storyJournal.seenActs.push('awakening:climax');
  const milestones = [
    [1, 'beat_first_tower_win', '灵石'], [5, 'beat_tower_two_shenlv', '翻倍'],
    [10, 'beat_star_altar_open', '首十连'], [15, 'beat_tower_three_weapon', '二选一'],
    [25, 'beat_heart_demon_open', '劫煞'], [50, 'beat_small_cycle_boss5', '玄鳞妖蟒'],
  ] as const;
  for (let stage = 1; stage <= 50; stage++) {
    const id = milestones.find(([n]) => n === stage)?.[1];
    expect(nextGrandTowerMilestoneBeat(s, stage)?.beatId).toBe(id);
  }
  s.realmIndex = 1;
  s.bestTowerWave = 9;
  expect(nextSceneMilestoneBeat(s, 'talents', enter)).toBeNull();
  s.bestTowerWave = 10;
  expect(nextSceneMilestoneBeat(s, 'talents', enter)?.beatId).toBe('beat_star_altar_open');
  s.bestTowerWave = 50;
  s.realmIndex = 3;
  expect(nextHubMilestoneBeat(s, { blocked: true })).toBeNull();
  for (const [stage, id, copy] of milestones) {
    expect(nextHubMilestoneBeat(s, enter)?.beatId).toBe(id);
    expect(JSON.stringify(MILESTONE_SCRIPTS[id])).toContain(copy);
    s = parseSave(serializeSave({ ...s, ...markMilestoneBeatSeenPatch(s, id) }))!;
    expect(nextGrandTowerMilestoneBeat(s, stage)).toBeNull();
  }
  expect(nextHubMilestoneBeat(s, enter)).toBeNull();
});
