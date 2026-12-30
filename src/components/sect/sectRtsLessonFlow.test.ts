import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../../engine/saveEngine';
import { useGameStore } from '../../store/useGameStore';
import { readLessonPeak } from '../../engine/sectRtsTutorial';
import { createSectRts, dispatchTroops, sectRtsOutcome, upgradeCost } from '../../engine/sectRtsEngine';
import { PaintCadence, setPowerMode, type PowerMode } from '../../utils/powerProfile';
import { sweepSources } from './sectLotusOrders';
import { boardPoint, marchPoint, roadPoint } from './sectRtsDiorama';
import {
  castLessonWave, chooseLessonPetal, closeLessonLotus, createGuidedLesson, dispatchLessonSweep,
  guideLotus, guideMoving, guidePeak, lessonFrame, tapLessonPeak, type GuidedLesson,
} from './sectRtsLessonFlow';
import { lessonBoard, lessonHit, lessonWindow, petalWindow } from './sectRtsTutorialView';

const originalStore = useGameStore.getState();
afterEach(() => {
  useGameStore.setState(originalStore, true);
  setPowerMode(null);
  vi.unstubAllGlobals();
});

function firstOrder() {
  const lesson = createGuidedLesson();
  for (const id of ['home', 'center', 'enemy'] as const) readLessonPeak(lesson, id);
  expect(dispatchLessonSweep(lesson, new Set(['home']), 'center')).toEqual(['home']);
  return lesson;
}

function stopAtChoice(lesson: GuidedLesson, fps = 60) {
  let bank = 0;
  for (let i = 0; guideMoving(lesson) && i < fps * 30; i++) bank = lessonFrame(lesson, 1000 / fps, bank);
  expect(guideMoving(lesson)).toBe(false);
  expect(bank).toBe(0);
}

function practice(mode: PowerMode, twoTaps = false) {
  setPowerMode(mode);
  const cadence = new PaintCadence();
  const lesson = firstOrder();
  const { battle } = lesson;
  let paints = 0;
  let frame = 0;
  function play() {
    let bank = 0;
    while (guideMoving(lesson) && frame < 5000) {
      bank = lessonFrame(lesson, 1000 / 120, bank);
      if (cadence.due(++frame * 1000 / 120)) paints++;
    }
    expect(guideMoving(lesson)).toBe(false);
  }
  play();
  expect(lesson.gate).toBe('openRally');
  expect(battle.effects.some(effect => effect.type === 'inscription')).toBe(false);
  expect(tapLessonPeak(lesson, 'home')).toBe(true);
  expect(chooseLessonPetal(lesson, 'rally')).toBe(true);
  expect(tapLessonPeak(lesson, 'center')).toBe(true);
  play();
  expect(battle.counts.player.rallyTroops).toBe(2);
  expect(lesson.gate).toBe('openUpgrade');
  expect(castLessonWave(lesson)).toBe(false);
  expect(tapLessonPeak(lesson, 'home')).toBe(true);
  const home = battle.nodes.home;
  const before = home.troops, cost = upgradeCost(battle, home)!;
  expect(chooseLessonPetal(lesson, 'upgrade')).toBe(true);
  expect(chooseLessonPetal(lesson, 'upgrade')).toBe(false);
  expect(home.level).toBe(2);
  expect(home.troops).toBe(before - cost);
  expect(castLessonWave(lesson)).toBe(true);
  expect(castLessonWave(lesson)).toBe(false);
  play();
  expect(lesson.page).toBe('surround');
  if (twoTaps) {
    dispatchLessonSweep(lesson, new Set(['home']), 'enemy');
    expect(lessonFrame(lesson, 60000, 0)).toBe(0);
    dispatchLessonSweep(lesson, new Set(['center']), 'enemy');
  } else {
    const board = lessonBoard(390, 542);
    const sources = new Set(['home']);
    const from = lessonWindow(board, 'home'), mid = lessonWindow(board, 'center');
    for (const id of sweepSources(board, Object.values(battle.nodes), from, mid, sources)) sources.add(id);
    expect(dispatchLessonSweep(lesson, sources, 'enemy')).toEqual(['home', 'center']);
  }
  expect(battle.armies.map(army => army.from)).toEqual(['home', 'center']);
  play();
  expect(lesson.page).toBe('victory');
  expect(battle.time).toBe(25.58);
  expect(sectRtsOutcome(battle)).toMatchObject({ won: true, flankTriggered: true, telemetry: { skillsCast: 1 } });
  return { paints, state: JSON.stringify(battle) };
}

describe('三峰演练 · 莲花令与一笔合围', () => {
  it('三档画质与两次点令所得整局相同，不写入本世、不打扰另一场战事', () => {
    const state = createInitialState(1790000000000);
    state.sect.controlledVeins = ['ember_valley'];
    useGameStore.setState(state);
    const save = () => serializeSave(useGameStore.getState(), 1790000000000);
    const original = save();
    expect(parseSave(original, 1790000000000)?.sect.controlledVeins).toEqual(['ember_valley']);
    const live = createSectRts('jade_spring', 'metal');
    expect(dispatchTroops(live, 'home', 'west', .5)).toBe(true);
    const snapshot = JSON.stringify(live);
    const storage = { setItem: vi.fn() };
    vi.stubGlobal('localStorage', storage);
    const rich = practice('rich'), eco = practice('eco'), still = practice('still');
    expect(eco.paints).toBeLessThan(rich.paints);
    expect(still.paints).toBe(eco.paints);
    expect(eco.state).toBe(rich.state);
    expect(still.state).toBe(rich.state);
    expect(practice('rich', true).state).toBe(rich.state);
    expect(save()).toBe(original);
    expect(JSON.stringify(live)).toBe(snapshot);
    expect(storage.setItem.mock.calls.map(([key]) => key)).toEqual(Array(4).fill('wendao:ink-power'));
  });

  it('按错、收莲、重开和长时间等候都不越步或提前消耗', () => {
    const lesson = firstOrder();
    stopAtChoice(lesson, 8);
    const snapshot = JSON.stringify(lesson.battle);
    expect(tapLessonPeak(lesson, 'enemy')).toBe(false);
    tapLessonPeak(lesson, 'home');
    expect(chooseLessonPetal(lesson, 'upgrade')).toBe(false);
    expect(chooseLessonPetal(lesson, 'reforge')).toBe(false);
    chooseLessonPetal(lesson, 'rally');
    expect(guidePeak(lesson)).toBe('center');
    expect(tapLessonPeak(lesson, 'home')).toBe(false);
    closeLessonLotus(lesson);
    expect(guidePeak(lesson)).toBe('home');
    for (let i = 0; i < 100; i++) lessonFrame(lesson, 1000, 15);
    expect(JSON.stringify(lesson.battle)).toBe(snapshot);
    expect(createGuidedLesson().battle.time).toBe(0);
  });

  it.each([[1280, 610], [390, 542], [320, 306], [844, 226]])('画幅 %i×%i 上的兵线、山峰和玉印亮框同源', (w, h) => {
    const board = lessonBoard(w, h);
    const lesson = firstOrder(), { battle } = lesson;
    const { home, center } = battle.nodes;
    const pos = lessonWindow(board, 'home');
    expect(lessonHit(board, boardPoint(board, home), 'home')).toBe(true);
    const preview = lessonWindow(board, 'center', true);
    const label = { x: preview.x + 50, y: preview.y - 10 };
    expect(lessonHit(board, label, 'center', true)).toBe(true);
    expect(lessonHit(board, { ...label, x: preview.x + preview.halfWidth + 1 }, 'center', true)).toBe(false);
    for (let i = 0; i < 100; i++) lessonFrame(lesson, 20, 0);
    const wave = battle.armies[0];
    const painted = marchPoint(board, wave);
    const curve = roadPoint(board, home, center, wave.progress);
    expect(painted.x).toBeCloseTo(curve.x, 6);
    expect(painted.y).toBeCloseTo(curve.y, 6);
    stopAtChoice(lesson);
    for (const name of ['rally', 'upgrade']) {
      tapLessonPeak(lesson, 'home');
      const lotus = guideLotus(lesson, board)!;
      expect(lotus.center).toEqual({ x: pos.x, y: pos.y });
      expect(lotus.petals.filter(p => !p.disabled).map(p => p.id)).toEqual([name]);
      const { x, y } = lotus.positions[lotus.petals.findIndex(p => p.id === name)];
      const beam = petalWindow({ x: x - 25, y: y - 25, width: 50, height: 50 });
      expect(beam.x + beam.width / 2).toBeCloseTo(x, 7);
      expect(beam.y + beam.height / 2).toBeCloseTo(y, 7);
      expect(Math.min(x, w - x, y, h - y)).toBeGreaterThanOrEqual(30);
      chooseLessonPetal(lesson, name);
      if (name === 'rally') {
        tapLessonPeak(lesson, 'center');
        stopAtChoice(lesson);
      }
    }
  });
});
