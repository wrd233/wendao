import { useId, useLayoutEffect, useRef, useState } from 'react';
import { LESSON_PEAKS, type LessonPeak } from '../../data/sectRtsTutorial';
import type { LessonSource } from '../../engine/sectRtsTutorial';
import { lessonTarget } from '../../engine/sectRtsTutorial';
import type { BoardSize } from './sectRtsCanvas';
import { lessonWindow, petalWindow } from './sectRtsTutorialView';
import { guideMoving, guidePeak, guideSources, type GuidedLesson } from './sectRtsLessonFlow';
import { roadPoint } from './sectRtsDiorama';

interface Rect { x: number; y: number; width: number; height: number }
interface Anchors { field: Rect; balance?: Rect; skill?: Rect; reward?: Rect; petal?: Rect }
interface Beam extends Rect { id: string; rx: number }
interface Props { board: BoardSize; lesson: GuidedLesson; selected: LessonSource | null }

function anchor(scope: Element, name: string, pad = 0) {
  const rect = scope.querySelector('[data-lesson-anchor="' + name + '"]')?.getBoundingClientRect();
  if (!rect) return;
  return { x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
}

export function SectRtsSpotlight({ board, lesson, selected }: Props) {
  const cut = useId();
  const overlay = useRef<SVGSVGElement>(null);
  const [anchors, place] = useState<Anchors>();
  const { page, gate } = lesson;
  useLayoutEffect(() => {
    const scope = overlay.current!.closest('dialog')!;
    function measure() {
      const field = anchor(scope, 'field');
      if (field) place({ field, skill: anchor(scope, 'skill', 5), reward: anchor(scope, 'reward', 5),
        balance: anchor(scope, 'balance', 4),
        petal: scope.querySelector('[data-lotus-petal]:enabled')?.getBoundingClientRect() });
    }
    const observer = new ResizeObserver(measure);
    scope.querySelectorAll('[data-lesson-anchor],[data-lotus-petal]').forEach(el => observer.observe(el));
    measure();
    return () => observer.disconnect();
  }, [board, page, gate, selected, lesson.firstWing]);

  const target = lessonTarget(lesson);
  const sources = guideSources(lesson);
  const beams: Beam[] = [];
  const moving = guideMoving(lesson);
  const center = (key: LessonPeak) => {
    const pos = lessonWindow(board, key, !!selected && key === target);
    return { ...pos, x: pos.x + (anchors?.field.x ?? 0), y: pos.y + (anchors?.field.y ?? 0) };
  };
  function peak(key: LessonPeak) {
    const { x, y, halfWidth, halfHeight } = center(key);
    beams.push({ id: key, x: x - halfWidth, y: y - halfHeight, width: halfWidth * 2, height: halfHeight * 2, rx: 17 });
  }
  if (anchors) {
    if (page === 'home' || page === 'center' || page === 'enemy') peak(page);
    if (page === 'enemy' && anchors.balance) beams.push({ id: 'balance', ...anchors.balance, rx: 12 });
    if (sources.length) {
      for (const from of sources) peak(from);
      peak(target);
    }
    const focusPeak = guidePeak(lesson);
    if (focusPeak) peak(focusPeak);
    if (gate && anchors.petal) beams.push({ id: gate, ...petalWindow(anchors.petal) });
    if (!gate && page === 'skill' && anchors.skill) beams.push({ id: 'skill', ...anchors.skill, rx: 12 });
    if (page === 'victory' && anchors.reward) beams.push({ id: 'reward', ...anchors.reward, rx: 12 });
  }
  // Trace the finger's *sequence*, not two separate launch commands. Follow
  // each road until it enters the next gold frame, leaving the name legible.
  const sweep: LessonPeak[] = gate === 'rallyTarget' ? ['home', 'center']
    : sources.length ? [...sources, target] : [];
  const opacity = moving ? .02 : selected ? .14 : sources.length || page === 'victory' ? .32 : .55;
  return <svg ref={overlay} className="sr-lesson-light" width="100%" height="100%" aria-hidden="true">
    <defs>
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect width="100%" height="100%" fill="white" />
        {beams.map(({ id, ...box }) => <rect key={id} {...box} fill="black" />)}
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="#020a0d" opacity={opacity} mask={`url(#${cut})`} />
    {beams.map(({ id, ...box }) => <g key={id} className="sr-lesson-beam">
      <rect {...box} fill="none" stroke="#f2c373" strokeWidth="6" opacity=".13" />
      <rect {...box} data-tutorial-light={id} fill="none" stroke="#ffe2a4" strokeWidth="1.6" />
      <path transform={`translate(${box.x + box.width / 2} ${box.y})`} d="M-5 0 0-4 5 0 0 4Z"
        fill="#ffe2a4" stroke="#856232" strokeWidth=".8" />
    </g>)}
    {!selected && sweep.slice(1).map((to, index) => {
      const from = sweep[index];
      const a = center(from), b = center(to);
      const inside = (x: number, y: number, box: typeof a) =>
        Math.abs(x - box.x) < box.halfWidth + 6 && Math.abs(y - box.y) < box.halfHeight + 6;
      const path = [];
      for (let i = 0; i <= 80; i++) {
        const local = roadPoint(board, LESSON_PEAKS[from], LESSON_PEAKS[to], i / 80);
        const x = local.x + (anchors?.field.x ?? 0), y = local.y + (anchors?.field.y ?? 0);
        if (!inside(x, y, a) && !inside(x, y, b)) path.push({ x, y });
      }
      if (path.length < 2) return null;
      const end = path[path.length - 1], prev = path[path.length - 2];
      const angle = Math.atan2(end.y - prev.y, end.x - prev.x) * 180 / Math.PI;
      return <g key={from} stroke="#b2f9db" fill="none">
        <path d={'M' + path.map(({ x, y }) => x + ' ' + y).join('L')} className="sr-lesson-route" />
        <path transform={`translate(${end.x} ${end.y}) rotate(${angle})`} d="M-8 -5l8 5-8 5" strokeWidth="2" />
      </g>;
    })}
  </svg>;
}
