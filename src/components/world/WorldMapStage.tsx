import {
  memo, useEffect, useLayoutEffect, useRef, useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Wind } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { useWorldStore } from '../../store/worldStore';
import { useSceneUi, useViewSelection } from '../layout/SceneUi';
import type { WorldRoute } from '../layout/sceneRouting';
import { WorldPainting } from './WorldPainting';
import { trailPosition, Weather, WorldSeal } from './WorldInk';
import {
  filteredLandmarks, focusLandmark, projectWorld, PROVINCES,
  type WorldFilter, type WorldLandmark,
} from './worldProjection';
import { adjacent, restorePan, worldPan, type ScrollMark } from './worldViewport';
import './worldMap.css';

const Painting = memo(WorldPainting);
const FILTERS: readonly [WorldFilter, string][] = [
  ['all', '全览'], ['sect', '灵脉战事'], ['school', '名门论道'], ['clones', '分身行迹'],
];
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const readWorld = () => projectWorld(useWorldStore.getState());
let unfolded = false;

type Pick = { id: string; filter: WorldFilter };
type Drag = { id: number; x: number; y: number; left: number; top: number };

function Landmark({ point, dimmed, selected, choose }: {
  point: WorldLandmark; dimmed: boolean; selected: boolean; choose: () => void;
}) {
  return <button type="button" className="wm-point" data-world-landmark={point.id}
    data-tone={point.tone} data-kind={point.kind} data-locked={point.locked} data-dim={dimmed}
    aria-pressed={selected} aria-label={`${point.province}，${point.name}，${point.status}`}
    style={{ left: `${point.x / 12}%`, top: `${point.y / 6.6}%` }} onClick={choose}>
    <span className="wm-sign">
      <WorldSeal kind={point.kind} />
      {point.tone === 'red' && <i className="wm-beacon" aria-hidden="true" />}
    </span>
    <strong>{point.name}</strong>
    <span className="wm-state">{point.status}</span>
  </button>;
}

export function WorldMapStage({ onBack, onVisit }: {
  onBack: () => void; onVisit: (target: WorldRoute) => void;
}) {
  const { memory } = useSceneUi();
  const [opening, setOpening] = useState(() => !unfolded && !reduced());
  const [{ landmarks, trails, news }, refresh] = useState(readWorld);
  const [pick, setPick] = useViewSelection<Pick>('world:pick', { filter: 'all', id: news.id });
  const group = filteredLandmarks(landmarks, pick.filter);
  const chosen = group.find(point => point.id === pick.id) ?? focusLandmark(landmarks, pick.filter);
  const traveling = trails.find(trail => trail.active && trail.id === chosen.id);
  const viewRef = useRef<HTMLDivElement>(null);
  const lens = useRef<SVGRectElement>(null);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const sounded = useRef(false);
  useEffect(() => {
    if (!sounded.current) inkSynth.play({ kind: 'unroll' });
    sounded.current = true;
  }, []);

  useEffect(() => {
    unfolded = true;
    if (!opening) return;
    const end = window.setTimeout(() => setOpening(false), 1500);
    const skip = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpening(false);
    };
    window.addEventListener('keydown', skip, true);
    return () => {
      window.clearTimeout(end);
      window.removeEventListener('keydown', skip, true);
    };
  }, [opening]);

  // Time-sensitive dispatches need second resolution, not a re-paint per game tick.
  useEffect(() => {
    const observe = () => { if (!document.hidden) refresh(readWorld()); };
    const interval = window.setInterval(observe, 750);
    document.addEventListener('visibilitychange', observe);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', observe);
    };
  }, []);

  function syncLens() {
    const view = viewRef.current;
    const mark = lens.current;
    if (!view || !mark) return;
    const dx = 1200 / view.scrollWidth;
    const dy = 660 / view.scrollHeight;
    mark.setAttribute('x', String(view.scrollLeft * dx));
    mark.setAttribute('y', String(view.scrollTop * dy));
    mark.setAttribute('width', String(view.clientWidth * dx));
    mark.setAttribute('height', String(view.clientHeight * dy));
  }

  // A visit to a child should return to the actual pan, not just its selected seal.
  useLayoutEffect(() => {
    const view = viewRef.current!;
    const mark = memory.current.get('world:pan') as ScrollMark | undefined;
    let width = view.clientWidth;
    let height = view.clientHeight;
    view.scrollTo(restorePan(view, chosen, mark));
    syncLens();
    const resize = new ResizeObserver(() => {
      if (view.clientWidth === width && view.clientHeight === height) return;
      width = view.clientWidth;
      height = view.clientHeight;
      const current = view.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (current) view.scrollTo(current.offsetLeft - width / 2, current.offsetTop - height / 2);
      syncLens();
    });
    resize.observe(view);
    return () => resize.disconnect();
  }, [memory]);

  function choose(point: WorldLandmark, filter: WorldFilter = pick.filter) {
    inkSynth.play({ kind: 'landmark' });
    setPick({ id: point.id, filter });
    const view = viewRef.current;
    if (view) view.scrollTo({ ...worldPan(view, point), behavior: reduced() ? 'instant' : 'smooth' });
  }
  function cycle(step: -1 | 1) {
    choose(adjacent(group, chosen, step));
  }
  function visit(hall?: 'sect:disciples' | 'sect:income') {
    const latest = readWorld();
    const point = latest.landmarks.find(item => item.id === chosen.id);
    if (!point || point.locked || (hall && !point.halls)) { refresh(latest); return; }
    const view = viewRef.current!;
    memory.current.set('world:pan', {
      id: point.id, left: view.scrollLeft, top: view.scrollTop, width: view.clientWidth, height: view.clientHeight,
    } satisfies ScrollMark);
    setPick({ ...pick, id: point.id });
    onVisit(hall ? { system: 'sect', sheet: hall } : point.route);
  }

  // Touch uses Chromium's own kinetic pan. Only a mouse needs manual grab-to-pan.
  function begin(event: ReactPointerEvent<HTMLDivElement>) {
    moved.current = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const view = event.currentTarget;
    drag.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      left: view.scrollLeft, top: view.scrollTop,
    };
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || event.pointerId !== start.id || !(event.buttons & 1)) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    moved.current = true;
    const view = event.currentTarget;
    if (!view.hasPointerCapture(start.id)) view.setPointerCapture(start.id);
    view.scrollTo(start.left + dx, start.top + dy);
  }

  return <section data-world-map="" data-scene="world" className="wm-stage" aria-label="九州山河图">
    <header className="wm-heading">
      <button type="button" className="wm-back" data-world-back="" onClick={onBack}>
        <ArrowLeft aria-hidden="true" size={18} />归山
      </button>
      <h2>九州山河图</h2>
      <div className="wm-filters" role="group" aria-label="观山河">
        {FILTERS.map(([key, label]) => <button type="button" key={key} data-world-filter={key}
          aria-pressed={key === pick.filter}
          onClick={() => choose(focusLandmark(landmarks, key), key)}>{label}</button>)}
      </div>
      <svg className="wm-compass" viewBox="0 0 1200 660" aria-hidden="true">
        {trails.filter(t => t.active).map(t => {
          const { x, y, d } = trailPosition(t);
          return <g key={t.id}>
            <path d={d} stroke="#d5bd7c" strokeWidth="12" fill="none" />
            <circle cx={x} cy={y} r="34" fill="#ffca68" />
          </g>;
        })}
        {landmarks.map(p => <circle key={p.id} cx={p.x} cy={p.y} r={p.id === chosen.id ? 48 : 22}
          fill={p.id === chosen.id ? '#ffe9a5' : p.tone === 'red' ? '#fc8361' : '#84b7af'} />)}
        <rect ref={lens} fill="#fff2c411" stroke="#e5c990" strokeWidth="18" />
      </svg>
    </header>

    <div className="wm-view" ref={viewRef} data-world-viewport="" onScroll={syncLens}
      onPointerDown={begin} onPointerMove={move} onPointerCancel={() => { drag.current = null; }}
      onPointerUp={() => { drag.current = null; }}
      onClickCapture={event => { if (moved.current && event.detail) event.stopPropagation(); }}>
      <div className="wm-paper">
        <Painting />
        <Weather points={landmarks} trails={trails} fadeTrails={pick.filter === 'sect' || pick.filter === 'school'} />
        {PROVINCES.map(p => <span key={p.name} className="wm-province" aria-hidden="true"
          style={{ left: `${p.x / 12}%`, top: `${p.y / 6.6}%` }}>{p.name}</span>)}
        {landmarks.map(point => <Landmark key={point.id} point={point} selected={point.id === chosen.id}
          dimmed={!group.includes(point)} choose={() => choose(point, group.includes(point) ? pick.filter : 'all')} />)}
      </div>
    </div>

    <footer className="wm-footer">
      <section className="wm-detail" data-tone={chosen.tone} data-world-chosen={chosen.id} aria-label="山河一隅">
        <button type="button" data-world-prev="" aria-label="上一处" onClick={() => cycle(-1)}><ChevronLeft /></button>
        <div className="wm-dispatch" key={chosen.id}>
          <h3><small>{traveling ? '行帖' : chosen.province}</small>{chosen.name}<span>{chosen.status}</span></h3>
          <p>{traveling && <i className="wm-traveler" aria-hidden="true" />}{chosen.detail}</p>
        </div>
        <button type="button" data-world-next="" aria-label="下一处" onClick={() => cycle(1)}><ChevronRight /></button>
        <div className="wm-actions">
          {chosen.halls && <>
            <button type="button" data-world-hall="disciples" onClick={() => visit('sect:disciples')}>弟子堂</button>
            <button type="button" data-world-hall="income" onClick={() => visit('sect:income')}>香火殿</button>
          </>}
          <button type="button" className="wm-go" data-world-go="" disabled={chosen.locked} onClick={() => visit()}>
            {chosen.action}{!chosen.locked && <ChevronRight aria-hidden="true" size={16} />}
          </button>
        </div>
      </section>
      <button type="button" className="wm-news" data-world-rumor={news.id} onClick={() => choose(news, 'all')}>
        <Wind aria-hidden="true" size={18} />
        <strong>山河风闻</strong><span>{news.rumor}</span><ChevronRight aria-hidden="true" size={15} />
      </button>
    </footer>

    {opening && <button type="button" data-world-skip="" className="wm-unfold" onClick={() => setOpening(false)}>
      <span>云开九州</span><small>轻点展卷</small>
    </button>}
  </section>;
}

export default memo(WorldMapStage);
