import { describe, expect, it } from 'vitest';
import { ARENA_MASTERS } from '../../data/arena';
import { JOURNEY_EVENTS } from '../../data/clones';
import { REALMS } from '../../data/realms';
import { SCHOOL_LIST } from '../../data/schools';
import { SPIRIT_VEINS } from '../../data/sect';
import { gameAttention } from '../../engine/attentionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { mainQuestStepRoute } from '../../engine/questEngine';
import { createInitialState } from '../../engine/saveEngine';
import {
  attentionShortcutRoute, sheetBelongsToScene, sheetForGuide,
  sideQuestRoute, storyGoalRoute, type WorldRoute,
} from '../layout/sceneRouting';
import { sheetForWorldVisit } from './worldVisit';

function disciple() {
  return {
    ...createInitialState(1_790_000_000_000), realmIndex: 6, spiritStones: 1_000_000,
    unlockedSystems: [...REALMS[6].unlocksSystems],
  };
}

describe('山河图访客与既有引路各行其道', () => {
  it('四境十六脉沿用原战前简报；堂口、出征、急守不串页', () => {
    expect(SPIRIT_VEINS).toHaveLength(16);
    for (const { id } of SPIRIT_VEINS) {
      const sheet = sheetForWorldVisit({ system: 'sect', sheet: `sect:vein:${id}` }, null);
      expect(sheet).toBe(`sect:vein:${id}`);
      expect(sheetForGuide({ system: 'sect', anchor: `sect-vein-${id}`, hint: '' })).toBe(sheet);
      expect(sheetBelongsToScene(sheet, 'sect')).toBe(true);
      expect(sheetBelongsToScene(sheet, 'clones')).toBe(false);
    }
    expect(sheetForWorldVisit({ system: 'sect' }, null)).toBeNull();
    for (const sheet of ['sect:disciples', 'sect:income', 'sect:defense', 'sect:expedition'] as const) {
      expect(sheetForWorldVisit({ system: 'sect', sheet }, null)).toBe(sheet);
    }
  });

  it('访客到门前、本门弟子回主殿；拜访他门不改变师承', () => {
    expect(SCHOOL_LIST).toHaveLength(8);
    for (const [schoolId] of SCHOOL_LIST) {
      const route: WorldRoute = { system: 'school', schoolId };
      expect(sheetForWorldVisit(route, null)).toBe(`school:detail:${schoolId}`);
      for (const [home] of SCHOOL_LIST) {
        expect(sheetForWorldVisit(route, home)).toBe(home === schoolId ? null : `school:detail:${schoolId}`);
      }
    }
    expect(sheetForWorldVisit({ system: 'school' }, null)).toBeNull();
  });

  it('主线照旧直达三席、游历信札和救场，不以地图替代差事', () => {
    const state = disciple();
    for (let seat = 0; seat < 3; seat++) {
      const quest = mainQuestStepRoute(state, 'dispatch_clone');
      expect(quest).toMatchObject({ system: 'clones', anchor: `clone-job-${seat}` });
      expect(sheetForGuide(quest)).toBe(`clones:job:${seat}`);
      expect(sheetForWorldVisit({ system: 'clones', sheet: `clones:job:${seat}` }, null)).toBe(sheetForGuide(quest));
      state.clones.slots[seat].job = seat === 0 ? 'travel' : 'tower';
    }
    expect(mainQuestStepRoute(state, 'journey_letter').anchor).toBe('journey-wait');
    state.clones.notices = [{ serial: 1, eventId: JOURNEY_EVENTS[0].id }];
    expect(mainQuestStepRoute(state, 'journey_letter').anchor).toBe('journey-letter');
    state.rescueEvent = { source: 'clones', serial: 1 };
    const rescue = mainQuestStepRoute(state, 'journey_letter');
    expect(rescue.anchor).toBe('clone-rescue');
    expect(sheetForGuide(rescue)).toBe('clones:letters');
    expect(sheetForWorldVisit({ system: 'clones', sheet: 'clones:letters' }, null)).toBe(sheetForGuide(rescue));
  });

  it('开山、招徒、法相、守山的聚光灯仍由旧路径直达', () => {
    const state = disciple();
    const found = mainQuestStepRoute(state, 'found_sect');
    expect(found).toMatchObject({ system: 'sect', anchor: 'sect-found' });
    expect(sheetForGuide(found)).toBeNull();
    state.sect.name = '松风门';
    const recruit = mainQuestStepRoute(state, 'recruit_disciple');
    expect(recruit).toMatchObject({ system: 'sect', anchor: 'sect-recruit' });
    expect(sheetForGuide(recruit)).toBe('sect:disciples');
    const help = attentionShortcutRoute({ system: 'sect', level: 'focus', count: 1, label: '可法相降临', action: 'manifest' });
    expect(help.anchor).toBe('sect-manifest');
    expect(sheetForGuide(help)).toBe('sect:expedition');
    expect(sheetForGuide({ system: 'sect', anchor: 'sect-defense', hint: '' })).toBe('sect:defense');
  });

  it('论道台接具体劲敌，旧支线、长生志仍分别聚焦榜与连斩', () => {
    for (const { id } of ARENA_MASTERS) {
      expect(sheetForWorldVisit({ system: 'arena', opponentId: id }, null)).toBeNull();
    }
    const state = disciple();
    expect(sideQuestRoute(state, 'masters')).toMatchObject({ system: 'arena', anchor: 'arena-ladder' });
    expect(storyGoalRoute(state, 'arena_streak')).toMatchObject({ system: 'arena', anchor: 'arena-gauntlet' });
  });

  it('元婴完成分身差事仍由山门发出原有问道拜门提示', () => {
    const state = disciple();
    state.realmIndex = 5;
    state.unlockedSystems = [...REALMS[5].unlocksSystems];
    state.clones.slots[0].job = 'travel';
    state.clones.slots[1].job = 'tower';
    state.bestTowerWave = 45;
    state.talentPoints = 0;
    expect(gameAttention(state, computeDerivedStats(state), false).landmarks.school)
      .toMatchObject({ system: 'school', label: '问道拜门' });
  });
});
