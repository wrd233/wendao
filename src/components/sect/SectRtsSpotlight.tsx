import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { LessonPeak } from '../../data/sectRtsTutorial';
import type { LessonSource, SectLesson } from '../../engine/sectRtsTutorial';
import { lessonMarching, lessonSources, lessonTarget } from '../../engine/sectRtsTutorial';
import type { BoardSize } from './sectRtsCanvas';
import { lessonWindow } from './sectRtsTutorialView';

interface Rect { x: number; y: number; width: number; height: number }
interface Anchors { field: Rect; balance?: Rect; skill?: Rect; reward?: Rect; tip?: Rect }
interface Beam extends Rect { id: string; rx: number }
interface Props { board: BoardSize; lesson: SectLesson; selected: LessonSource | null }

function anchor(scope: Element, name: string, pad = 0) {
  const rect = scope.querySelector('[data-lesson-anchor="' + name + '"]')?.getBoundingClientRect();
  if (!rect) return;
  return { x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
}

export function SectRtsSpotlight({ board, lesson, selected }: Props) {
  const cut = useId();
  const overlay = useRef<SVGSVGElement>(null);
  const [anchors, place] = useState<Anchors>();
  const { page } = lesson;
  useLayoutEffect(() => {
    const scope = overlay.current!.closest('dialog')!;
    function measure() {
      const field = anchor(scope, 'field');
      if (field) place({ field, skill: anchor(scope, 'skill', 5), reward: anchor(scope, 'reward', 5),
        balance: anchor(scope, 'balance', 4), tip: anchor(scope, 'tip') });
    }
    const observer = new ResizeObserver(measure);
    scope.querySelectorAll('[data-lesson-anchor]').forEach(el => observer.observe(el));
    measure();
    return () => observer.disconnect();
  }, [board, page, selected, lesson.firstWing]);

  const target = lessonTarget(lesson);
  const sources = lessonSources(lesson);
  const beams: Beam[] = [];
  const moving = lessonMarching(page);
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
    if (page === 'skill' && anchors.skill) beams.push({ id: 'skill', ...anchors.skill, rx: 12 });
    if (page === 'victory' && anchors.reward) beams.push({ id: 'reward', ...anchors.reward, rx: 12 });
  }
  const tip = anchors?.tip;
  const main = beams[0];
  const connect = main && tip && main.y + main.height < tip.y - 8 && !sources.length;
  const opacity = moving ? .02 : selected ? .14 : sources.length ? .34 : .62;
  return <svg ref={overlay} className="sr-lesson-light" width="100%" height="100%" aria-hidden="true">
    <defs>
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect width="100%" height="100%" fill="white" />
        {beams.map(({ id, ...box }) => <rect key={id} {...box} fill="black" />)}
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="#020a0d" opacity={opacity} mask={`url(#${cut})`} />
    {connect && <path stroke="#f2c578ad" fill="none" strokeWidth="1.4"
      d={`M${main.x + main.width / 2} ${main.y + main.height} L${main.x + main.width / 2} ${tip.y - 16} L${Math.max(tip.x + 20, Math.min(main.x + main.width / 2, tip.x + tip.width - 20))} ${tip.y - 16} v17`} />}
    {beams.map(({ id, ...box }) => <g key={id} className="sr-lesson-beam">
      <rect {...box} fill="none" stroke="#f2c373" strokeWidth="6" opacity=".13" />
      <rect {...box} data-tutorial-light={id} fill="none" stroke="#ffe2a4" strokeWidth="1.6" />
    </g>)}
    {!selected && sources.map(from => {
      const a = center(from), b = center(target);
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      const dx = Math.abs(b.x - a.x) / distance, dy = Math.abs(b.y - a.y) / distance;
      const start = Math.min(a.halfWidth / dx, a.halfHeight / dy) + 5;
      const end = distance - Math.min(b.halfWidth / dx, b.halfHeight / dy) - 5;
      if (end <= start + 8) return null;
      return <g key={from} transform={`translate(${a.x} ${a.y}) rotate(${angle})`} stroke="#b2f9db" fill="none">
        <path d={`M${start} 0H${end}`} className="sr-lesson-route" />
        <path d={`M${end - 8} -5l8 5-8 5`} strokeWidth="2" />
      </g>;
    })}
  </svg>;
}
