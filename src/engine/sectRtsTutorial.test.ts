import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from './saveEngine';
import { buildSectRtsContext } from './sectRtsBridge';
import { createSectRts, dispatchTroops, RTS_STEP, sectRtsOutcome, sideTotals, stepSectRts } from './sectRtsEngine';
import { useGameStore } from '../store/useGameStore';
import { LESSON_PEAKS } from '../data/sectRtsTutorial';
import {
  createSectLesson, invokeLessonSkill, issueLessonOrder, lessonMarching, lessonSources,
  readLessonPeak, stepSectLesson, type LessonSource, type SectLesson,
} from './sectRtsTutorial';

const initialStore = useGameStore.getState();
afterEach(() => {
  useGameStore.setState(initialStore, true);
  vi.unstubAllGlobals();
});

function finishMarch(lesson: SectLesson) {
  for (let i = 0; i < 1500 && lessonMarching(lesson.page); i++) stepSectLesson(lesson);
  expect(lessonMarching(lesson.page)).toBe(false);
}

function play(first: LessonSource) {
  const model = createSectLesson();
  const { battle } = model;
  for (const peak of ['home', 'center', 'enemy'] as const) expect(readLessonPeak(model, peak)).toBe(true);
  expect(issueLessonOrder(model, 'home', 'center')).toBe(true);
  expect(battle.armies.length).toBeGreaterThan(0);
  finishMarch(model);
  expect(model.page).toBe('skill');
  expect(sideTotals(battle, 'player').nodes).toBe(2);
  const wave = battle.armies.filter(army => army.side === 'enemy');
  expect(wave.length).toBeGreaterThan(0);
  const troops = wave.map(army => army.troops);
  const faith = battle.sides.player.faith;
  expect(invokeLessonSkill(model)).toBe(true);
  expect(invokeLessonSkill(model)).toBe(false);
  expect(battle.sides.player.faith).toBeLessThan(faith);
  wave.forEach((a, index) => {
    expect(a.troops).toBeCloseTo(troops[index] * .65);
    expect(a.slowUntil).toBeGreaterThan(battle.time);
  });
  finishMarch(model);
  expect(model.page).toBe('surround');
  const time = battle.time;
  expect(issueLessonOrder(model, first, 'enemy')).toBe(true);
  expect(issueLessonOrder(model, first, 'enemy')).toBe(false);
  for (let i = 0; i < 6000; i++) stepSectLesson(model);
  expect(battle.time).toBe(time);
  const second = first === 'home' ? 'center' : 'home';
  expect(lessonSources(model)).toEqual([second]);
  expect(issueLessonOrder(model, second, 'enemy')).toBe(true);
  expect(battle.armies.map(wave => wave.from)).toEqual([first, second]);
  finishMarch(model);
  expect(battle.time).toBe(25.58);
  expect(model.page).toBe('victory');
  expect(battle.nodes.enemy.owner).toBe('player');
  expect(sectRtsOutcome(battle)).toMatchObject({ won: true, flankTriggered: true, telemetry: { skillsCast: 1 } });
  return model;
}

describe('三峰夺脉 · 演练封闭于山图内', () => {
  it('两路任一先落令均真合围，重开与等待不改变时序', () => {
    const a = play('home');
    const b = play('center');
    expect(sectRtsOutcome(a.battle)).toEqual(sectRtsOutcome(b.battle));
    expect(sectRtsOutcome(a.battle)).toEqual(sectRtsOutcome(play('home').battle));
  });

  it('压暗区、旧亮框、错脉与连点无效，识图时不推进', () => {
    const model = createSectLesson();
    expect(readLessonPeak(model, 'enemy')).toBe(false);
    expect(issueLessonOrder(model, 'home', 'center')).toBe(false);
    expect(readLessonPeak(model, 'home')).toBe(true);
    expect(readLessonPeak(model, 'home')).toBe(false);
    readLessonPeak(model, 'center');
    readLessonPeak(model, 'enemy');
    expect(invokeLessonSkill(model)).toBe(false);
    expect(issueLessonOrder(model, 'home', 'enemy')).toBe(false);
    expect(issueLessonOrder(model, 'center', 'enemy')).toBe(false);
    for (let i = 0; i < 10000; i++) stepSectLesson(model);
    expect(model.battle.time).toBe(0);
    expect(model.battle.effects).toEqual([]);
    expect(model.battle.nodes.home.troops).toBe(LESSON_PEAKS.home.troops);
    expect(issueLessonOrder(model, 'home', 'center')).toBe(true);
    expect(issueLessonOrder(model, 'home', 'center')).toBe(false);
    expect(invokeLessonSkill(model)).toBe(false);
  });

  it('含占脉战绩的真实 V21、宗门与已开正式战局均不被演练覆盖', () => {
    const now = 1700000000000;
    const state = createInitialState(now);
    state.realmIndex = 6;
    state.sect.name = '青崖剑宗';
    state.sect.disciples = [{ id: 1, name: '江月', rank: 7, root: 'earth', trait: 'thunder_child', job: 'garden', progressSec: 0 }];
    state.sect.serial = 1;
    state.sect.controlledVeins = ['jade_spring'];
    state.sectRts.firstClearedVeins = ['jade_spring'];
    state.sectRts.everVictories = 1;
    useGameStore.setState(state);
    const before = serializeSave(useGameStore.getState(), now);
    expect(parseSave(before, now)?.sect.controlledVeins).toEqual(['jade_spring']);
    const storage = { getItem: (key: string) => key === SAVE_KEY ? before : null, setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('localStorage', storage);
    const launch = buildSectRtsContext(state, 1, 'ember_valley', 'conquest')!;
    const open = () => {
      const b = createSectRts(launch.mapId, launch.root, launch.ai, launch.attackBonus, launch.trait, launch);
      expect(dispatchTroops(b, 'home', '10', .5)).toBe(true);
      for (let i = 0; i < 137; i++) stepSectRts(b, RTS_STEP);
      return b;
    };
    const live = open();
    const snapshot = JSON.stringify(live);
    const other = createSectLesson();
    play('center');
    expect(serializeSave(useGameStore.getState(), now)).toBe(before);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(JSON.stringify(live)).toBe(snapshot);
    const replay = open();
    expect(JSON.stringify(replay)).toBe(snapshot);
    for (let i = 0; i < 400; i++) {
      stepSectRts(live, RTS_STEP);
      stepSectRts(replay, RTS_STEP);
    }
    expect(JSON.stringify(live)).toBe(JSON.stringify(replay));
    expect(other.battle.time).toBe(0);
    expect(other.battle.nodes.center.owner).toBe('neutral');
  });
});
