import {
  lazy, memo, Suspense, useEffect, useLayoutEffect, useRef, useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Wind } from 'lucide-react';
import { RedDotBadge } from '../gameUi';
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
import { campaign, hasSectRtsTutorialMark, quietSeal } from './worldCampaign';
// Travel as one lazy payload, so a failed stylesheet request cannot leave a
// subsequent retry with the landmarks detached from their map.
import worldStyles from './worldMap.css?inline';
import '../../styles/scenes/world.css';

const Painting = memo(WorldPainting);
const Rehearsal = lazy(() => import('../sect/SectRtsStage').then(({ SectRtsTutorial }) => ({ default: SectRtsTutorial })));
const FILTERS: readonly [WorldFilter, string][] = [
  ['all', '全部'], ['sect', '灵脉'], ['school', '名门'], ['clones', '分身'],
];
const reduced = () => document.documentElement.dataset.inkPower === 'still' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function readWorld() {
  const state = useWorldStore.getState();
  const world = projectWorld(state);
  return { ...world, guide: campaign(state, world) };
}
let unfolded = false;

type Pick = { id: string; filter: WorldFilter };
type Drag = { id: number; x: number; y: number; left: number; top: number };

function Landmark({ point, dimmed, selected, quiet, choose }: {
  point: WorldLandmark; dimmed: boolean; selected: boolean; quiet: boolean; choose: () => void;
}) {
  return <button type="button" className="wm-point" data-world-landmark={point.id}
    data-tone={point.tone} data-kind={point.kind} data-locked={point.locked} data-dim={dimmed} data-quiet={quiet}
    aria-pressed={selected} aria-label={`${point.province}，${point.name}，${point.status}`}
    style={{ left: `${point.x / 12}%`, top: `${point.y / 6.6}%` }} onClick={choose}>
    <span className="wm-sign">
      <WorldSeal kind={point.kind} />
      {point.tone === 'red' && <RedDotBadge />}
    </span>
    <strong>{point.name}</strong>
    {point.tone === 'red' && <span className="wm-state">{point.status}</span>}
  </button>;
}

export type WorldScrollProps = { onBack: () => void; onVisit: (target: WorldRoute) => void };

export function WorldScroll({ onBack, onVisit }: WorldScrollProps) {
  const { memory } = useSceneUi();
  const [opening, setOpening] = useState(() => !unfolded && !reduced());
  const [practice, setPractice] = useState(false);
  const [learned, setLearned] = useState(hasSectRtsTutorialMark);
  const [{ landmarks, trails, news, guide }, refresh] = useState(readWorld);
  const [pick, setPick] = useViewSelection<Pick>('world:pick', { filter: 'all', id: guide.focus.id });
  const group = filteredLandmarks(landmarks, pick.filter);
  const chosen = group.find(point => point.id === pick.id) ??
    (pick.filter === 'all' ? guide.focus : focusLandmark(landmarks, pick.filter));
  const traveling = trails.find(trail => trail.active && trail.id === chosen.id);
  const [slip, setSlip] = useState<{ id: string; rumor: boolean } | null>(null);
  // Read live reports while open: a journey can end or a distress call can
  // arrive between a tap and the slip fading out.
  const sign = slip?.id === chosen.id ? (slip.rumor ? chosen.rumor : chosen.detail) : null;
  const isHome = chosen.kind === 'home';
  const recruit = isHome && guide.recruit && !chosen.locked;
  const isFirst = guide.tier === 1 && chosen.kind === 'vein' && chosen.tone === 'gold'
    && chosen.route.system === 'sect' && chosen.route.sheet?.startsWith('sect:vein:');
  const action = recruit ? '招收弟子' : isFirst ? '初征灵脉' : chosen.action;

  useEffect(() => {
    if (!slip) return;
    const hide = window.setTimeout(() => setSlip(null), 5000);
    return () => window.clearTimeout(hide);
  }, [slip]);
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
    if (practice) return;
    const observe = () => { if (!document.hidden) refresh(readWorld()); };
    const interval = window.setInterval(observe, 750);
    document.addEventListener('visibilitychange', observe);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', observe);
    };
  }, [practice]);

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

  function choose(point: WorldLandmark, filter: WorldFilter = pick.filter, rumor = false) {
    inkSynth.play({ kind: 'landmark' });
    setSlip({ id: point.id, rumor });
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

  function closePractice() {
    setPractice(false);
    setLearned(hasSectRtsTutorialMark());
    refresh(readWorld());
  }

  return <section data-ui="v16" data-world-map="" data-world-tier={guide.tier} data-scene="world"
    data-practicing={practice} className="wm-stage" aria-label="九州山河图">
    <style href="nine-provinces" precedence="scene">{worldStyles}</style>
    <header className="wm-heading">
      <button type="button" className="wm-back" data-world-back="" onClick={onBack}>
        <ArrowLeft aria-hidden="true" size={18} />返回
      </button>
      <h2>山河图</h2>
      <div className="wm-filters" role="group" aria-label="观山河">
        {FILTERS.map(([key, label]) => <button type="button" key={key} data-world-filter={key}
          aria-pressed={key === pick.filter}
          data-invited={key === 'school' && guide.tier === 2 && !!guide.school}
          onClick={() => choose(key === 'all' ? guide.focus : focusLandmark(landmarks, key), key)}>{label}</button>)}
      </div>
      <button type="button" className="wm-news" data-world-rumor={news.id} data-tone={news.tone}
        aria-label={`山河风闻，${news.rumor}`} title={news.rumor} onClick={() => choose(news, 'all', true)}>
        <Wind aria-hidden="true" size={18} /><span>风闻</span>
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
      </button>
      <button type="button" className="wm-practice" data-world-rehearsal="" aria-haspopup="dialog"
        onClick={() => { setOpening(false); setSlip(null); setPractice(true); }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M4 21 9 3m-1 2q8-3 13 1l-5 3 3 4Q12 9 6 13M2 21h6" strokeLinejoin="round" />
        </svg>
        {learned ? '重温演练' : '夺脉演练'}
      </button>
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
          quiet={pick.filter === 'all' && quietSeal(point, guide)}
          dimmed={!group.includes(point)} choose={() => choose(point, group.includes(point) ? pick.filter : 'all')} />)}
      </div>
    </div>

    <footer className="wm-footer">
      <section className="wm-detail" data-tone={chosen.tone} data-world-chosen={chosen.id} aria-label="山河一隅">
        <button type="button" data-world-prev="" aria-label="上一处" onClick={() => cycle(-1)}><ChevronLeft /></button>
        <div className="wm-dispatch" key={chosen.id}>
          <h3><small>{traveling ? '行帖' : chosen.province}</small>{chosen.name}
            {!(sign && (chosen.locked || isHome)) &&
              <span>{chosen.locked ? `${chosen.status}可往` : recruit ? '待招徒' : chosen.status}</span>}
          </h3>
          {sign ? <p className="wm-slip" data-world-hint="" role="status">{sign}</p>
            : traveling && <p><i className="wm-traveler" aria-hidden="true" />{chosen.detail}</p>}
        </div>
        <button type="button" data-world-next="" aria-label="下一处" onClick={() => cycle(1)}><ChevronRight /></button>
        <div className="wm-actions">
          {chosen.halls && guide.tier > 1 && !recruit && <>
            <button type="button" data-world-hall="disciples" onClick={() => visit('sect:disciples')}>弟子堂</button>
            <button type="button" data-world-hall="income" onClick={() => visit('sect:income')}>香火殿</button>
          </>}
          <button type="button" className="wm-go" data-world-go="" disabled={chosen.locked}
            onClick={() => visit(recruit ? 'sect:disciples' : undefined)}>
            {action}{!chosen.locked && <ChevronRight aria-hidden="true" size={16} />}
          </button>
        </div>
      </section>
    </footer>

    {opening && <button type="button" data-world-skip="" className="wm-unfold" onClick={() => setOpening(false)}>
      <span>云开九州</span><small>轻点展卷</small>
    </button>}
    {practice && <Suspense fallback={<button className="wm-wait" type="button" onClick={closePractice}>收起演练</button>}>
      <Rehearsal onClose={closePractice} />
    </Suspense>}
  </section>;
}
