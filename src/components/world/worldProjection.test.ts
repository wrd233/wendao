import { describe, expect, it } from 'vitest';
import { ARENA_MASTERS, MORTAL_MASTERS } from '../../data/arena';
import { REALMS } from '../../data/realms';
import { SCHOOL_LIST, SCHOOL_RANK_DUELS, SCHOOLS } from '../../data/schools';
import { SPIRIT_VEINS, VEIN_MAP } from '../../data/sect';
import { advanceClones, assignClone } from '../../engine/cloneEngine';
import { createInitialState } from '../../engine/saveEngine';
import { joinSchool, promoteSchoolRank, schoolAdmission } from '../../engine/schoolEngine';
import { advanceSect, assignDisciple, foundSect, recruitDisciple, startExpedition } from '../../engine/sectEngine';
import type { GameState } from '../../types/game';
import { jobRemaining, journeyLocation } from './journeyLeg';
import { filteredLandmarks, focusLandmark, FRONTS, projectWorld, PROVINCES } from './worldProjection';

function player(realmIndex = 6): GameState {
  return { ...createInitialState(1_790_000_000_000), realmIndex, unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
    daoTiers: { sect_court: 2 }, spiritStones: 1_000_000 };
}

function temple() {
  const initial = player();
  const state = { ...initial, ...foundSect(initial, '行云宗')! };
  const { nextState, disciple } = recruitDisciple(state, () => 0)!;
  const founded = { ...state, ...nextState };
  return { ...founded, sect: assignDisciple(founded, disciple.id, 'guard') ?? founded.sect };
}

const point = (state: GameState, id: string) => projectWorld(state).landmarks.find(item => item.id === id)!;

describe('山河投影 · 随境界开卷', () => {
  it('九州四境、十六脉、八门、三席均不重复，筛签保留同一落点', () => {
    const { landmarks, news } = projectWorld(temple());
    expect(new Set(PROVINCES.map(item => item.name)).size).toBe(9);
    expect(FRONTS.flatMap(region => region.veins).sort()).toEqual(SPIRIT_VEINS.map(v => v.id).sort());
    expect(new Set(landmarks.map(p => p.id)).size).toBe(17);
    expect(landmarks).toHaveLength(17);
    expect(filteredLandmarks(landmarks, 'all')).toBe(landmarks);
    expect(filteredLandmarks(landmarks, 'sect').map(p => p.kind)).toEqual(['home', 'vein', 'vein', 'vein', 'vein']);
    expect(filteredLandmarks(landmarks, 'school').map(p => p.kind)).toEqual([...Array(8).fill('school'), 'arena']);
    expect(filteredLandmarks(landmarks, 'clones').every(p => p.kind === 'clone')).toBe(true);
    expect(focusLandmark(landmarks)).toBe(news);
    expect(focusLandmark(landmarks, 'sect').id).toBe('vein:jade_spring');
    expect(focusLandmark(landmarks, 'clones').id).toBe('clone:0');
  });

  it('论道入口依仙山解锁而非只看战斗下限，元婴二席，化神开宗', () => {
    const early = projectWorld(player(2));
    expect(early.landmarks.every(p => p.locked && p.detail.includes(p.status))).toBe(true);
    expect(point(player(2), 'arena').status).toBe('金丹大道');
    expect(point(player(4), 'arena').locked).toBe(false);
    expect(point(player(4), 'school:jingang').status).toBe('元婴出窍');
    const nascent = player(5);
    expect(point(nascent, 'school:jingang').locked).toBe(false);
    expect(point(nascent, 'clone:1').locked).toBe(false);
    expect(point(nascent, 'clone:2').locked).toBe(true);
    nascent.daoUpgrades.dao_clone_slot = 1;
    expect(point(nascent, 'clone:2').locked).toBe(false);
    expect(point(nascent, 'home').locked).toBe(true);
    expect(point(player(), 'home')).toMatchObject({ locked: false, halls: false });
    expect(point(player(), 'vein:jade_spring').route).toEqual({ system: 'sect' });
    expect(point(temple(), 'home').halls).toBe(true);
  });

  it('开山的宗道、灵石、空闲弟子分别核对', () => {
    const novice = player();
    novice.daoTiers = {};
    expect(point(novice, 'home').detail).toContain('宗道一阶');
    novice.daoTiers = { sect_court: 1 };
    novice.spiritStones = 0;
    expect(point(novice, 'home').detail).toContain('尚缺');
    novice.sect.name = '晚松';
    expect(point(novice, 'vein:jade_spring').detail).toContain('招弟子');
    expect(point(temple(), 'vein:jade_spring').status).toBe('可出战');
  });

  it('前后两次读相同，筛签、择焦与行迹都不回写旧档', () => {
    const state = temple();
    state.clones = assignClone(state, 1, 'travel')!;
    const before = structuredClone(state);
    const first = projectWorld(state);
    focusLandmark(first.landmarks, 'school');
    expect(projectWorld(state)).toEqual(first);
    expect(state).toEqual(before);
  });
});

describe('四方灵脉 · 烽火不让位', () => {
  it('从真实出征转入待援，优先级高于同境另一路守山及未拆信', () => {
    const state = temple();
    state.sect.controlledVeins = ['jade_spring', 'misty_ford'];
    state.clones.notices = [{ eventId: 'moon_ferry', serial: 2 }];
    state.sectDefenseWins = 1;
    state.sect.expedition = startExpedition(state, 'bamboo_glen', state.sect.disciples[0].id)!.expedition;
    const going = point(state, 'vein:bamboo_glen');
    expect(going).toMatchObject({ status: '出征中', route: { system: 'sect', sheet: 'sect:expedition' } });
    expect(going.detail).toContain('7分0秒');
    const { nextState } = advanceSect(state, VEIN_MAP.bamboo_glen.seconds, () => 0);
    const besieged = { ...state, ...nextState };
    const { news } = projectWorld(besieged);
    expect(news).toMatchObject({ id: going.id, tone: 'red', status: '弟子求援', route: going.route });
    expect(news.rumor).toContain(state.sect.disciples[0].name);
    expect(point(besieged, 'vein:misty_ford')).toMatchObject({
      tone: 'red', name: '寒烟古渡', route: { system: 'sect', sheet: 'sect:defense' },
    });
    expect(focusLandmark(projectWorld(besieged).landmarks, 'clones').id).toBe('clone:letters');
  });

  it('十六处中任一遇袭皆报真名，即使战事不在初始四脉', () => {
    const state = temple();
    state.sect.controlledVeins = SPIRIT_VEINS.map(v => v.id);
    expect(point(state, 'vein:jade_spring').status).toBe('已镇守');
    for (const { id, name } of SPIRIT_VEINS) {
      const { news } = projectWorld({ ...state, sectInvasion: { serial: 1, veinId: id } });
      expect(news).toMatchObject({ id: `vein:${id}`, name, tone: 'red', route: { sheet: 'sect:defense' } });
      expect(news.rumor).toContain(name);
    }
  });

  it('已通前路后指向可争之脉，无宗道二阶不误标为可出战', () => {
    const state = temple();
    state.sect.controlledVeins = ['jade_spring', 'bamboo_glen', 'ember_valley'];
    expect(point(state, 'vein:eastern_tide').route).toEqual({ system: 'sect', sheet: 'sect:vein:eastern_tide' });
    expect(point(state, 'vein:dragon_crown').status).toBe('可出战');
    state.daoTiers = { sect_court: 1 };
    expect(point(state, 'vein:dragon_crown').detail).toContain('宗道二阶');
  });
});

describe('分身行迹 · 只认差事进度', () => {
  it('三条游路随真实行程前移，未拓印不报虚时，守炉不报假游历', () => {
    const state = player();
    state.clones = assignClone(state, 0, 'travel')!;
    state.clones = assignClone(state, 1, 'tower')!;
    state.clones = assignClone(state, 2, 'furnace')!;
    const { nextState } = advanceClones(state, 360, 1, () => .9);
    const advanced = { ...state, ...nextState };
    const { trails } = projectWorld(advanced);
    expect(trails).toHaveLength(1);
    expect(trails[0]).toMatchObject({ id: 'clone:0', progress: .5, destination: '青州' });
    expect(point(advanced, 'clone:0')).toMatchObject({ province: '兖州', status: '赴青州',
      route: { sheet: 'clones:job:0' } });
    expect(jobRemaining(advanced, advanced.clones.slots[0])).toBe(360);
    expect(point(advanced, 'clone:1').status).toBe('待拓印');
    expect(point(advanced, 'clone:2').status).toBe('护炉');
    advanced.imprintedSweepWave = 10;
    expect(jobRemaining(advanced, advanced.clones.slots[1])).toBe(150);
    const lastLeg = { ...advanced.clones.slots[0], progressSec: 600 };
    expect([0, 1, 2].map(i => journeyLocation(lastLeg, i))).toEqual(['青州', '荆州', '雍州']);
  });

  it('完成旅程后只增一处公信，不冒认寄信者；求援优先于黑市急信', () => {
    const state = player();
    state.clones = assignClone(state, 2, 'travel')!;
    state.bestTowerWave = 20;
    const next = { ...state, ...advanceClones(state, 720, 1, () => 0).nextState };
    expect(projectWorld(next).news).toMatchObject({ id: 'clone:letters', status: '遇险', route: { sheet: 'clones:letters' } });
    expect(projectWorld(next).trails[0].progress).toBe(0);
    expect(point(next, 'clone:0').status).toBe('待派');
    next.rescueEvent = null;
    expect(projectWorld(next).news.status).toBe('未拆 1');
    next.clones.urgentNotice = { serial: 3, eventId: 'lot_jade' };
    expect(projectWorld(next).news.status).toBe('黑市急信');
    next.clones.notices = [];
    next.clones.urgentNotice = null;
    expect(projectWorld(next).landmarks.some(p => p.id === 'clone:letters')).toBe(false);
  });
});

describe('名门与论道 · 门槛与实绩', () => {
  it('八门拜入结果与师门原判一致；已拜一派不提示再投他门', () => {
    const state = player();
    state.bodyTemperExp = 1e9;
    state.deductionPointsEarned = 1e6;
    state.pillToxicity = 650;
    state.heartDemon = 400;
    for (const [id] of SCHOOL_LIST) {
      expect(point(state, `school:${id}`).status === '可拜入').toBe(schoolAdmission(state, id).eligible);
    }
    expect(point(state, 'school:xuantian').status).toBe('待修行');
    const joined = { ...state, ...joinSchool(state, 'qingyun')! };
    expect(joined.activeSchoolId).toBe('qingyun');
    expect(point(joined, 'school:baicao').detail).toContain('今世已拜入青云剑宗');
  });

  it('各门逐关展示原守关者；已拓道印、可战、试炼和境界各自独立', () => {
    for (const [id, school] of SCHOOL_LIST) {
      let state: GameState = { ...player(7), activeSchoolId: id, schoolRank: school.minRealm ? 0 : 1,
        claimedSchoolTrials: school.trials.map(t => t.id), earnedSchoolSeals: [id] };
      for (const gate of SCHOOL_RANK_DUELS[id]) {
        const item = point(state, `school:${id}`);
        expect(item.detail).toContain(gate.name);
        expect(item.detail).toContain('已拓道印');
        expect(item.status).toContain('可战');
        state = { ...state, ...promoteSchoolRank(state, gate.id)! };
      }
      expect(point(state, `school:${id}`).detail).toContain('已过掌门');
    }
    const held: GameState = { ...player(), activeSchoolId: 'qingyun', schoolRank: 2 };
    expect(point(held, 'school:qingyun').detail).toContain(SCHOOLS.qingyun.trials[0].label);
    held.schoolRank = 5;
    expect(point(held, 'school:qingyun').detail).toContain('化神圆满');
  });

  it('邀战跳过本世已胜与未开的榜，历世胜绩不替代当世', () => {
    const state = player(4);
    state.defeatedMasters = ['lu_qingsong', 'tang_luoyi'];
    expect(point(state, 'arena').route).toEqual({ system: 'arena', opponentId: 'lu_qingsong' });
    state.lifeDefeatedMasters = ['lu_qingsong'];
    expect(point(state, 'arena').status).toBe('唐落衣');
    expect(point(state, 'arena').detail).toContain('历世胜过 2 人');
    state.lifeDefeatedMasters = MORTAL_MASTERS.map(master => master.id);
    state.daoEvidence.crownedMasters = ['bai_wenshan'];
    expect(point(state, 'arena').route).toEqual({ system: 'arena', opponentId: 'lu_qingsong' });
    state.ascensionCount = 1;
    expect(point(state, 'arena').status).toBe(ARENA_MASTERS.find(master => master.tier === 'xian')!.name);
  });
});
