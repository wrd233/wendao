import { useLayoutEffect, useReducer, useRef, useState, type PointerEvent } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { LESSON_ROADS, type LessonPeak } from '../../data/sectRtsTutorial';
import { armyPosition } from '../../engine/sectRtsEngine';
import {
  lessonRatio, lessonTarget, readLessonPeak, type LessonSource,
} from '../../engine/sectRtsTutorial';
import { getPowerMode, paintDpr, subscribePower } from '../../utils/powerProfile';
import {
  boardPoint, drawSectRts, drawSectRtsTerrain,
  type BattleMotion, type BoardSize, type DragLine, type Point,
} from './sectRtsCanvas';
import { SectRtsFrames, rememberSectRtsTutorial } from './sectRtsPresentation';
import { lessonBoard, lessonHit } from './sectRtsTutorialView';
import { sweepSources } from './sectLotusOrders';
import {
  lessonFrame, castLessonWave, chooseLessonPetal, closeLessonLotus, createGuidedLesson,
  dispatchLessonSweep, guideMoving, guidePeak, guideSources, tapLessonPeak,
} from './sectRtsLessonFlow';

interface Gesture {
  id: number;
  start: Point;
  previous: Point;
  origins: Set<string>;
  from: LessonSource | null;
  sourceDown: boolean;
  dragging: boolean;
}
interface Hands {
  selected: LessonSource | null;
  gesture: Gesture | null;
  drag: DragLine | null;
}

export function useLessonBoard(muted: boolean) {
  const [lesson] = useState(createGuidedLesson);
  const [, refresh] = useReducer(n => n + 1, 0);
  const board = useRef<BoardSize>(lessonBoard(390, 500));
  const terrain = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hands = useRef<Hands>({ selected: null, gesture: null, drag: null }).current;
  const motion = useRef<BattleMotion>({
    now: 0, ripples: new Map(), nodes: new WeakMap(), impact: null,
    sealWave: null, sovereignWave: null, reduced: false, edges: LESSON_ROADS,
  }).current;
  const animate = useRef(() => {});
  const { battle } = lesson;

  useLayoutEffect(() => {
    const surface = canvas.current!;
    const wash = terrain.current!;
    const ctx = surface.getContext('2d')!;
    const landscape = wash.getContext('2d')!;
    let last = 0;
    let nextHud = 0;
    let remainder = 0;
    let animateUntil = 0;
    let resized = true;
    function resize() {
      const { width, height } = surface.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      if (width !== board.current.width || height !== board.current.height) {
        hands.gesture = hands.drag = null;
        hands.selected = null;
      }
      board.current = lessonBoard(width, height);
      const dpr = paintDpr();
      for (const target of [surface, wash]) {
        target.width = Math.round(width * dpr);
        target.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      landscape.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSectRtsTerrain(landscape, board.current, battle.mapId, true);
      motion.reduced = getPowerMode() === 'still';
      motion.eco = getPowerMode() === 'eco';
      resized = false;
      refresh();
    }
    const frames = new SectRtsFrames(window, {
      covered: () => document.hidden,
      wake: () => { last = performance.now(); },
      frame(now, paint) {
        const delta = Math.max(0, now - last);
        last = Math.max(now, last);
        // Never run through a decision point, even on a late frame.
        if (guideMoving(lesson)) {
          const page = lesson.page;
          const held = battle.nodes.center.owner === 'player';
          remainder = lessonFrame(lesson, delta, remainder);
          if (!muted && !held && battle.nodes.center.owner === 'player') inkSynth.playChime(3);
          if (page !== lesson.page || lesson.gate) {
            if (lesson.page === 'victory') {
              rememberSectRtsTutorial();
              if (!muted) inkSynth.playBreakthrough();
            } else if (!muted && lesson.page === 'surround') inkSynth.playParry();
            animateUntil = now + 1250;
            refresh();
          }
        }
        if (!paint) return;
        if (resized) resize();
        motion.now = now;
        drawSectRts(ctx, board.current, battle, hands.selected, hands.drag, lessonRatio(lesson),
          null, null, null, null, motion);
        if (now >= nextHud) { refresh(); nextHud = now + 90; }
        if (!guideMoving(lesson) && now >= animateUntil) frames.stop();
      },
    });
    animate.current = () => {
      animateUntil = performance.now() + (motion.reduced ? 260 : 950);
      frames.sync();
    };
    function resizeNext() {
      resized = true;
      animate.current();
    }
    function visibility() {
      if (document.hidden) {
        hands.gesture = hands.drag = null;
        hands.selected = null;
        frames.stop();
      } else resizeNext();
    }
    const observer = new ResizeObserver(resizeNext);
    observer.observe(surface);
    const unsubscribe = subscribePower(resizeNext);
    document.addEventListener('visibilitychange', visibility);
    resizeNext();
    return () => {
      frames.stop();
      observer.disconnect();
      unsubscribe();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [battle, hands, lesson, motion, muted]);

  function point(ev: PointerEvent<HTMLCanvasElement>) {
    const rect = ev.currentTarget.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }
  function near(pos: Point, id: LessonPeak) {
    return lessonHit(board.current, pos, id, !!hands.selected && id === lessonTarget(lesson));
  }
  function select(from: LessonSource) {
    hands.selected = from;
    const target = lessonTarget(lesson);
    hands.drag = { sources: new Set([from]), point: boardPoint(board.current, battle.nodes[target]),
      target, lockedAt: performance.now() };
    animate.current();
    refresh();
  }
  function issue(origins: ReadonlySet<string>) {
    const sent = dispatchLessonSweep(lesson, origins, lessonTarget(lesson));
    if (!sent.length) return;
    hands.drag = hands.selected = null;
    for (const from of sent) motion.ripples.set(from, performance.now());
    if (!muted) inkSynth.playSwordSwing();
    animate.current();
    refresh();
  }
  function teach(id: LessonPeak) {
    if (!tapLessonPeak(lesson, id)) return;
    motion.ripples.set(id, performance.now());
    if (!muted) inkSynth.playChime(id === 'center' ? 4 : 1);
    animate.current();
    refresh();
  }
  function choose(id: string) {
    if (!chooseLessonPetal(lesson, id)) return;
    motion.ripples.set('home', performance.now());
    if (!muted) inkSynth.playChime(id === 'upgrade' ? 5 : 2);
    animate.current();
    refresh();
  }
  function clear() {
    closeLessonLotus(lesson);
    hands.drag = hands.selected = null;
    animate.current();
    refresh();
  }
  function dismiss(ev: PointerEvent<HTMLElement>) {
    if (!ev.isPrimary || ev.button !== 0 || hands.gesture) return;
    if (ev.target instanceof Element && ev.target.closest('button')) return;
    if (lesson.gate === 'rally' || lesson.gate === 'upgrade' || lesson.gate === 'rallyTarget') clear();
  }
  function down(ev: PointerEvent<HTMLCanvasElement>) {
    if (!ev.isPrimary || ev.button !== 0 || hands.gesture) return;
    const start = point(ev);
    const gate = guidePeak(lesson);
    const source = guideSources(lesson).find(id => near(start, id));
    const from = source ?? (near(start, lessonTarget(lesson)) ? hands.selected : null);
    if (!from && !(gate && near(start, gate))) {
      clear();
      return;
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    hands.gesture = { id: ev.pointerId, from, start, previous: start,
      origins: new Set(from ? [from] : []), sourceDown: !!source, dragging: false };
    if (source) {
      select(source);
      if (!muted) inkSynth.playChime(1);
    }
  }
  function trace(press: Gesture, pos: Point) {
    if (!press.sourceDown || (!press.dragging && Math.hypot(pos.x - press.start.x, pos.y - press.start.y) < 8)) return;
    if (!press.dragging) { press.dragging = true; refresh(); }
    const permitted = guideSources(lesson).map(id => battle.nodes[id]);
    const swept = sweepSources(board.current, permitted, press.previous, pos, press.origins);
    for (const source of swept) {
      press.origins.add(source);
      motion.ripples.set(source, performance.now());
      if (!muted) inkSynth.playChime(press.origins.size + 1);
    }
    if (swept.length) refresh();
    press.previous = pos;
    const target = lessonTarget(lesson);
    const snap = near(pos, target);
    hands.drag = { sources: press.origins, target: snap ? target : null, point: pos,
      lockedAt: hands.drag?.target === target ? hands.drag.lockedAt : performance.now() };
    animate.current();
  }
  function move(ev: PointerEvent<HTMLCanvasElement>) {
    const press = hands.gesture;
    if (press?.id === ev.pointerId) trace(press, point(ev));
  }
  function release(ev: PointerEvent<HTMLCanvasElement>) {
    const press = hands.gesture;
    if (press?.id !== ev.pointerId) return;
    hands.gesture = null;
    if (ev.type !== 'pointerup') {
      hands.selected = hands.drag = null;
      animate.current();
      refresh();
      return;
    }
    const pos = point(ev);
    const gate = guidePeak(lesson);
    if (gate) {
      if (near(pos, gate) && Math.hypot(pos.x - press.start.x, pos.y - press.start.y) < 12) teach(gate);
      return;
    }
    trace(press, pos);
    if (near(pos, lessonTarget(lesson))) issue(press.origins);
    else if (press.from) select(press.from);
  }
  function keyOrder() {
    if (hands.gesture) return;
    const gate = guidePeak(lesson);
    if (gate) teach(gate);
    else if (hands.selected) issue(new Set([hands.selected]));
    else if (guideSources(lesson).length) select(guideSources(lesson)[0]);
  }
  function read(peak: LessonPeak) {
    if (!readLessonPeak(lesson, peak)) return;
    if (!muted) inkSynth.play({ kind: 'page' });
    refresh();
  }
  function skill() {
    if (!castLessonWave(lesson)) return;
    const wave = battle.armies.find(a => a.side === 'enemy');
    motion.avatarWave = { point: wave ? armyPosition(wave) : battle.nodes.center, at: performance.now() };
    if (!muted) inkSynth.playPoiseBreak();
    animate.current();
    refresh();
  }
  return {
    lesson, selected: hands.selected, dragging: hands.gesture?.dragging, swept: hands.gesture?.origins.size ?? 0,
    board: board.current, terrain, canvas, down, move, release, keyOrder, skill, read, choose, dismiss,
  };
}
