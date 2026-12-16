import { useLayoutEffect, useReducer, useRef, useState, type PointerEvent } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { LESSON_ROADS, type LessonPeak } from '../../data/sectRtsTutorial';
import { RTS_STEP, armyPosition } from '../../engine/sectRtsEngine';
import {
  createSectLesson, invokeLessonSkill, issueLessonOrder, lessonMarching, lessonRatio, lessonSources,
  lessonTarget, readLessonPeak, stepSectLesson, type LessonSource,
} from '../../engine/sectRtsTutorial';
import { getPowerMode, paintDpr, subscribePower } from '../../utils/powerProfile';
import {
  boardPoint, drawSectRts, drawSectRtsTerrain,
  type BattleMotion, type BoardSize, type DragLine, type Point,
} from './sectRtsCanvas';
import { SectRtsFrames, rememberSectRtsTutorial } from './sectRtsPresentation';
import { lessonBoard, lessonHit } from './sectRtsTutorialView';

interface Gesture { id: number; from: LessonSource; start: Point; sourceDown: boolean; dragging: boolean }
interface Hands {
  selected: LessonSource | null;
  gesture: Gesture | null;
  drag: DragLine | null;
}

export function useLessonBoard(muted: boolean) {
  const [lesson] = useState(createSectLesson);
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
        if (lessonMarching(lesson.page)) {
          remainder += Math.min(delta, 160);
          while (remainder >= RTS_STEP * 1000 && lessonMarching(lesson.page)) {
            remainder -= RTS_STEP * 1000;
            const page = lesson.page;
            const held = battle.nodes.center.owner === 'player';
            stepSectLesson(lesson);
            if (!muted && !held && battle.nodes.center.owner === 'player') inkSynth.playChime(3);
            if (page !== lesson.page) {
              if (!lessonMarching(lesson.page)) remainder = 0;
              if (lesson.page === 'victory') {
                rememberSectRtsTutorial();
                if (!muted) inkSynth.playBreakthrough();
              } else if (!muted && lesson.page === 'surround') inkSynth.playParry();
              animateUntil = now + 1250;
              refresh();
            }
          }
        }
        if (!paint) return;
        if (resized) resize();
        motion.now = now;
        drawSectRts(ctx, board.current, battle, hands.selected, hands.drag, lessonRatio(lesson),
          null, null, null, null, motion);
        if (now >= nextHud) { refresh(); nextHud = now + 90; }
        if (!lessonMarching(lesson.page) && now >= animateUntil) frames.stop();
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
    return lessonHit(board.current, pos, id);
  }
  function select(from: LessonSource) {
    hands.selected = from;
    const target = lessonTarget(lesson);
    hands.drag = { sources: new Set([from]), point: boardPoint(board.current, battle.nodes[target]),
      target, lockedAt: performance.now() };
    animate.current();
    refresh();
  }
  function issue(from: LessonSource) {
    if (!issueLessonOrder(lesson, from, lessonTarget(lesson))) return;
    hands.drag = hands.selected = null;
    motion.ripples.set(from, performance.now());
    if (!muted) inkSynth.playSwordSwing();
    animate.current();
    refresh();
  }
  function down(ev: PointerEvent<HTMLCanvasElement>) {
    if (!ev.isPrimary || ev.button !== 0 || hands.gesture || !lessonSources(lesson).length) return;
    const start = point(ev);
    const source = lessonSources(lesson).find(id => near(start, id));
    const from = source ?? (near(start, lessonTarget(lesson)) ? hands.selected : null);
    if (!from) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    hands.gesture = { id: ev.pointerId, from, start, sourceDown: !!source, dragging: false };
    if (source) select(from);
  }
  function move(ev: PointerEvent<HTMLCanvasElement>) {
    const press = hands.gesture;
    if (press?.id !== ev.pointerId || !press.sourceDown) return;
    const pos = point(ev);
    if (Math.hypot(pos.x - press.start.x, pos.y - press.start.y) < 8) return;
    if (!press.dragging) { press.dragging = true; refresh(); }
    const target = lessonTarget(lesson);
    const snap = near(pos, target);
    hands.drag = { sources: new Set([press.from]), target: snap ? target : null, point: pos,
      lockedAt: hands.drag?.target === target ? hands.drag.lockedAt : performance.now() };
    animate.current();
  }
  function release(ev: PointerEvent<HTMLCanvasElement>) {
    const press = hands.gesture;
    if (press?.id !== ev.pointerId) return;
    hands.gesture = null;
    if (ev.type === 'pointerup' && near(point(ev), lessonTarget(lesson))) issue(press.from);
    else if (ev.type === 'pointerup') select(press.from);
    else {
      hands.selected = hands.drag = null;
      animate.current();
      refresh();
    }
  }
  function keyOrder() {
    if (hands.gesture) return;
    if (hands.selected) issue(hands.selected);
    else if (lessonSources(lesson).length) select(lessonSources(lesson)[0]);
  }
  function read(peak: LessonPeak) {
    if (!readLessonPeak(lesson, peak)) return;
    if (!muted) inkSynth.play({ kind: 'page' });
    refresh();
  }
  function skill() {
    if (!invokeLessonSkill(lesson)) return;
    const wave = battle.armies.find(a => a.side === 'enemy');
    motion.avatarWave = { point: wave ? armyPosition(wave) : battle.nodes.center, at: performance.now() };
    if (!muted) inkSynth.playPoiseBreak();
    animate.current();
    refresh();
  }
  return { lesson, selected: hands.selected, dragging: hands.gesture?.dragging, board: board.current, terrain, canvas, down, move, release, keyOrder, skill, read };
}
