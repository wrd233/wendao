import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { Compass, Lock, Maximize2, Minus, Plus, Sparkles } from 'lucide-react';
import {
  MOUNTAIN_ART_PATHS,
  MOUNTAIN_CANVAS_SIZE,
  MOUNTAIN_ZOOM_BOUNDS,
  type GearSubTabId,
  type MountainAltitudeTier,
  type MountainBuildingId,
  type MountainBuildingSnapshot,
} from '../../data/fiveDomainsContract';
import { resolveUnifiedAsset } from '../../data/unifiedArtManifest';
import { evaluateMountainBuildings } from '../../engine/disclosureEngine';
import { evaluateReincarnationGate } from '../../engine/reincarnationArtifactEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import type { GameState, SystemId } from '../../types/game';
import { RedDotBadge } from '../gameUi';
import { Action, SilkScroll } from '../system';
import '../../styles/scenes/mountain.css';

// Visually fine-tuned centers against public/art/mountain/panorama.webp paved stone terraces
const TERRACE_COORDS: Record<MountainBuildingId, { x: number; y: number }> = {
  market: { x: 485, y: 1010 },
  codex: { x: 1380, y: 1018 },
  cave: { x: 590, y: 735 },
  forge_terrace: { x: 1035, y: 765 },
  alchemy: { x: 1450, y: 725 },
  clone_cliff: { x: 470, y: 485 },
  sect_hall: { x: 960, y: 455 },
  thunder_altar: { x: 1465, y: 475 },
  law_observatory: { x: 680, y: 235 },
  rebirth_gate: { x: 1245, y: 215 },
};

const ALTITUDE_LABELS: ReadonlyArray<{ id: MountainAltitudeTier; label: string; y: number }> = [
  { id: 'foothill', label: '山脚', y: 1010 },
  { id: 'midslope', label: '山腰', y: 745 },
  { id: 'summit', label: '主峰', y: 470 },
  { id: 'celestial', label: '云巅', y: 230 },
];

interface ImmortalMountainMapProps {
  focusBuildingId?: MountainBuildingId;
  state: GameState;
  onEnterBuilding: (targetSystem: SystemId, targetGearTab?: GearSubTabId) => void;
  onJumpToTower: () => void;
  onJumpToCultivation: () => void;
}

interface Camera {
  x: number;
  y: number;
  scale: number;
}

export function ImmortalMountainMap({
  state,
  focusBuildingId,
  onEnterBuilding,
  onJumpToTower,
  onJumpToCultivation,
}: ImmortalMountainMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [animating, setAnimating] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [teaserTarget, setTeaserTarget] = useState<MountainBuildingSnapshot | null>(null);
  const [failedAssets, setFailedAssets] = useState<Record<string, boolean>>({});
  const todoCursorRef = useRef(0);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointers: Map<number, { x: number; y: number }>;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
    pinchStartDist: number;
    pinchStartScale: number;
  }>({
    active: false,
    moved: false,
    pointers: new Map(),
    startX: 0,
    startY: 0,
    camX: 0,
    camY: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
  });

  const buildings = useMemo(() => evaluateMountainBuildings(state), [state]);
  const ux = useMemo(() => computeUxSignals(state), [state]);
  const rebirth = useMemo(
    () => (state.grandTowerScale === 600 ? evaluateReincarnationGate(state) : null),
    [state],
  );

  const buildingAlerts = useMemo(() => {
    const map: Record<MountainBuildingId, { urgent: boolean; soft: boolean; count?: number }> = {
      market: { urgent: false, soft: false },
      codex: { urgent: false, soft: ux.codex.hasRedDot },
      cave: { urgent: false, soft: false },
      forge_terrace: { urgent: ux.gear.hasRedDot, soft: false },
      alchemy: { urgent: false, soft: false },
      clone_cliff: { urgent: ux.clones.hasRedDot, soft: false },
      sect_hall: { urgent: false, soft: false },
      thunder_altar: { urgent: ux.refining.hasRedDot, soft: false },
      law_observatory: { urgent: ux.laws.hasRedDot, soft: false },
      rebirth_gate: {
        urgent: Boolean(rebirth?.ready || rebirth?.hasPendingArtifactChoice),
        soft: false,
      },
    };
    return map;
  }, [ux, rebirth]);

  const urgentBuildings = useMemo(
    () =>
      buildings.filter(
        (b) => b.disclosure.unlocked && buildingAlerts[b.spec.id].urgent,
      ),
    [buildings, buildingAlerts],
  );

  const minCoverScale = useCallback((vw: number, vh: number) => {
    const cover = Math.max(vw / MOUNTAIN_CANVAS_SIZE.width, vh / MOUNTAIN_CANVAS_SIZE.height);
    return Math.max(MOUNTAIN_ZOOM_BOUNDS.min, cover);
  }, []);

  const clampCamera = useCallback((next: Camera): Camera => {
    const el = viewportRef.current;
    if (!el) return next;
    const vw = el.clientWidth || 1024;
    const vh = el.clientHeight || 640;
    const minS = minCoverScale(vw, vh);
    const scale = Math.max(minS, Math.min(MOUNTAIN_ZOOM_BOUNDS.max, next.scale));
    const scaledW = MOUNTAIN_CANVAS_SIZE.width * scale;
    const scaledH = MOUNTAIN_CANVAS_SIZE.height * scale;
    const x = scaledW <= vw ? (vw - scaledW) / 2 : Math.min(0, Math.max(vw - scaledW, next.x));
    const y = scaledH <= vh ? (vh - scaledH) / 2 : Math.min(0, Math.max(vh - scaledH, next.y));
    return { x, y, scale };
  }, [minCoverScale]);

  const focusPoint = useCallback((lx: number, ly: number, targetScale?: number, smooth = true) => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1024;
    const vh = el.clientHeight || 640;
    setAnimating(smooth);
    setCamera((prev) => {
      const s = targetScale ?? prev.scale;
      return clampCamera({
        scale: s,
        x: vw / 2 - lx * s,
        y: vh / 2 - ly * s,
      });
    });
  }, [clampCamera]);

  // Initial smart camera positioning on player's active altitude
  const initializedRef = useRef(false);
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el || initializedRef.current) return;
    initializedRef.current = true;
    const vw = el.clientWidth || 1024;
    const vh = el.clientHeight || 640;
    const initialScale = Math.max(minCoverScale(vw, vh), vw < 540 ? 0.82 : 0.92);
    const preferred =
      urgentBuildings[0] ??
      buildings.find((b) => b.highlight) ??
      buildings.find((b) => b.disclosure.unlocked) ??
      buildings[2];
    const coords = TERRACE_COORDS[preferred.spec.id];
    setCamera(clampCamera({
      scale: initialScale,
      x: vw / 2 - coords.x * initialScale,
      y: vh / 2 - coords.y * initialScale,
    }));
  }, [buildings, urgentBuildings, clampCamera, minCoverScale]);

  useEffect(() => {
    const element = viewportRef.current!;
    const resize = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
      setCamera(prev => clampCamera(prev));
    });
    resize.observe(element);
    return () => resize.disconnect();
  }, [clampCamera]);

  const focus = buildings.find(b => b.spec.id === focusBuildingId && b.disclosure.unlocked)?.spec.id;
  useEffect(() => {
    if (!focus) return;
    const { x, y } = TERRACE_COORDS[focus];
    const fly = () => focusPoint(x, y, 1.08, !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const frame = requestAnimationFrame(fly);
    window.addEventListener('resize', fly);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fly);
    };
  }, [focus, focusPoint]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('.im-controls-top, .im-controls-bottom, .im-workshops')) return;
    const d = dragRef.current;
    d.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setAnimating(false);
    if (d.pointers.size === 1) {
      d.active = true;
      d.moved = false;
      d.startX = event.clientX;
      d.startY = event.clientY;
      d.camX = camera.x;
      d.camY = camera.y;
    } else if (d.pointers.size === 2) {
      const [p1, p2] = Array.from(d.pointers.values());
      d.pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      d.pinchStartScale = camera.scale;
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.pointers.has(event.pointerId)) return;
    d.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (d.pointers.size === 2) {
      const [p1, p2] = Array.from(d.pointers.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ratio = dist / d.pinchStartDist;
      const nextScale = d.pinchStartScale * ratio;
      const mx = midX - rect.left;
      const my = midY - rect.top;
      d.moved = true;
      setCamera((prev) => {
        const lx = (mx - prev.x) / prev.scale;
        const ly = (my - prev.y) / prev.scale;
        return clampCamera({ scale: nextScale, x: mx - lx * nextScale, y: my - ly * nextScale });
      });
      return;
    }

    if (!d.active) return;
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    if (Math.hypot(dx, dy) > 6) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) {
      setCamera((prev) => clampCamera({ ...prev, x: d.camX + dx, y: d.camY + dy }));
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    d.pointers.delete(event.pointerId);
    if (d.pointers.size === 0) {
      d.active = false;
      setDragging(false);
    }
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnimating(false);
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const factor = event.deltaY < 0 ? 1.12 : 0.89;
    setCamera((prev) => {
      const nextScale = prev.scale * factor;
      const lx = (mx - prev.x) / prev.scale;
      const ly = (my - prev.y) / prev.scale;
      return clampCamera({ scale: nextScale, x: mx - lx * nextScale, y: my - ly * nextScale });
    });
  };

  const zoomStep = (delta: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1024;
    const vh = el.clientHeight || 640;
    setAnimating(true);
    setCamera((prev) => {
      const nextScale = prev.scale + delta;
      const lx = (vw / 2 - prev.x) / prev.scale;
      const ly = (vh / 2 - prev.y) / prev.scale;
      return clampCamera({ scale: nextScale, x: vw / 2 - lx * nextScale, y: vh / 2 - ly * nextScale });
    });
  };

  const resetPanorama = () => {
    const el = viewportRef.current;
    if (!el) return;
    const s = minCoverScale(el.clientWidth || 1024, el.clientHeight || 640);
    focusPoint(MOUNTAIN_CANVAS_SIZE.width / 2, MOUNTAIN_CANVAS_SIZE.height * 0.56, s, true);
  };

  // Show a nearby door to the two workshops only while their terrace is out of reach.
  const workshops = buildings.filter(({ spec, disclosure }) => {
    if (!size.width || !disclosure.unlocked || (spec.id !== 'cave' && spec.id !== 'alchemy')) return false;
    const point = TERRACE_COORDS[spec.id];
    const x = camera.x + point.x * camera.scale;
    const y = camera.y + point.y * camera.scale;
    return x < 32 || x > size.width - 32 || y < 70 || y > size.height - 80;
  });

  const jumpToNextUrgent = () => {
    if (!urgentBuildings.length) return;
    const target = urgentBuildings[todoCursorRef.current % urgentBuildings.length];
    todoCursorRef.current += 1;
    const coords = TERRACE_COORDS[target.spec.id];
    focusPoint(coords.x, coords.y, Math.max(camera.scale, 1.05), true);
  };

  return (
    <section
      ref={viewportRef}
      data-ui="v16"
      data-scene="mountain"
      className={`im-viewport${dragging ? ' is-dragging' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      aria-label="仙山圣境全景画卷，可拖动与缩放浏览殿堂"
    >
      <div
        className={`im-canvas${animating ? ' is-animating' : ''}`}
        style={{ transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})` }}
      >
        <img
          src={failedAssets.panorama ? '/art/hub-mountain.webp' : MOUNTAIN_ART_PATHS.panorama}
          alt=""
          aria-hidden="true"
          className="im-panorama"
          draggable={false}
          onError={() => setFailedAssets((prev) => ({ ...prev, panorama: true }))}
        />

        {buildings.map((item) => {
          const { spec, disclosure, highlight } = item;
          const coords = TERRACE_COORDS[spec.id];
          const alert = buildingAlerts[spec.id];
          const src = failedAssets[spec.id]
            ? resolveUnifiedAsset(spec.fallbackUnifiedCategory, spec.fallbackUnifiedId).src
            : spec.assetPath;

          return (
            <button
              key={spec.id}
              type="button"
              data-hub-entry={workshops.includes(item) ? undefined : spec.id}
              data-mountain-building={workshops.includes(item) ? undefined : spec.id}
              data-tutorial-focus={focus === spec.id || undefined}
              data-disclosure-state={disclosure.state}
              tabIndex={workshops.includes(item) || disclosure.state === 'shrouded' ? -1 : 0}
              onFocus={e => {
                if (e.currentTarget.matches(':focus-visible')) focusPoint(coords.x, coords.y, camera.scale, false);
              }}
              className={`im-building is-${disclosure.state}${highlight ? ' is-highlight' : ''}`}
              style={{
                left: `${coords.x}px`,
                top: `${coords.y}px`,
                '--b-scale': spec.scale,
              } as CSSProperties}
              aria-label={
                disclosure.state === 'unlocked'
                  ? `${spec.name} · ${spec.subtitle}`
                  : disclosure.state === 'teaser'
                    ? `${spec.name}（未解锁：${disclosure.spec.unlockConditionLabel}）`
                    : '云雾仙境（随修为推进散雾显形）'
              }
              onClick={() => {
                if (dragRef.current.moved) return;
                if (disclosure.state === 'shrouded') return;
                if (disclosure.state === 'teaser') {
                  setTeaserTarget(item);
                  return;
                }
                onEnterBuilding(spec.targetSystem, spec.targetGearTab);
              }}
            >
              <span className="im-building-art-box">
                {disclosure.state !== 'shrouded' && (
                  <img
                    src={src}
                    alt=""
                    aria-hidden="true"
                    className="im-building-art"
                    draggable={false}
                    onError={() => setFailedAssets((prev) => ({ ...prev, [spec.id]: true }))}
                  />
                )}
                {focus === spec.id && <img className="tutorial-mist" src={MOUNTAIN_ART_PATHS.mistCloud} alt="" />}
                {disclosure.state !== 'unlocked' && (
                  <img
                    src={MOUNTAIN_ART_PATHS.mistCloud}
                    alt=""
                    aria-hidden="true"
                    className="im-mist-overlay"
                    draggable={false}
                  />
                )}
              </span>

              {disclosure.state !== 'shrouded' && (
                <span className="im-plaque">
                  <strong>
                    {disclosure.state === 'teaser' && <Lock size={13} aria-hidden="true" />}
                    {spec.name}
                  </strong>
                  <small>
                    {disclosure.state === 'unlocked' ? spec.subtitle : disclosure.spec.unlockConditionLabel}
                  </small>
                  {disclosure.state === 'unlocked' && alert.urgent && (
                    <span className="im-plaque-dot">
                      <RedDotBadge show count={alert.count && alert.count > 1 ? alert.count : undefined} />
                    </span>
                  )}
                  {disclosure.state === 'unlocked' && !alert.urgent && alert.soft && (
                    <span className="im-plaque-jade" aria-hidden="true" />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="im-controls-top">
        <div className="im-altitude-pills" role="group" aria-label="快速定位海拔层">
          {ALTITUDE_LABELS.map((tier) => (
            <button
              key={tier.id}
              type="button"
              className="im-chip-btn"
              onClick={() => focusPoint(MOUNTAIN_CANVAS_SIZE.width / 2, tier.y, Math.max(camera.scale, 0.92), true)}
            >
              {tier.label}
            </button>
          ))}
        </div>

        <div className="im-todo-cluster">
          {urgentBuildings.length > 0 && (
            <button type="button" className="im-chip-btn is-gold" onClick={jumpToNextUrgent}>
              <Sparkles size={14} aria-hidden="true" />
              <span>{urgentBuildings.length} 处可看 ▸</span>
            </button>
          )}
        </div>
      </div>

      <div className="im-controls-bottom" role="group" aria-label="画卷缩放控制">
        <button type="button" className="im-zoom-btn" onClick={() => zoomStep(0.22)} aria-label="放大仙山" title="放大">
          <Plus size={17} />
        </button>
        <button type="button" className="im-zoom-btn" onClick={() => zoomStep(-0.22)} aria-label="缩小仙山" title="缩小">
          <Minus size={17} />
        </button>
        <button type="button" className="im-zoom-btn" onClick={resetPanorama} aria-label="全景复位" title="全景">
          <Maximize2 size={15} />
        </button>
      </div>

      {workshops.length ? <div className="im-workshops" role="group" aria-label="画外殿堂">
        {workshops.map(({ spec, disclosure }) => <button key={spec.id} type="button"
          className="im-chip-btn" data-hub-entry={spec.id} data-mountain-building={spec.id} data-disclosure-state={disclosure.state}
          onClick={() => onEnterBuilding(spec.targetSystem, spec.targetGearTab)}>{spec.name}</button>)}
      </div> : <span className="im-gesture-hint" aria-hidden="true">
        <Compass size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
        拖拽漫游 · 滚轮/双指缩放
      </span>}

      {teaserTarget && (
        <SilkScroll
          sheetId="shell:mountain-teaser"
          title={`望山预告 · ${teaserTarget.spec.name}`}
          eyebrow={teaserTarget.disclosure.spec.unlockConditionLabel}
          purpose="brief"
          onClose={() => setTeaserTarget(null)}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="稍后再来" onIntent={() => setTeaserTarget(null)} />
              {teaserTarget.disclosure.spec.unlockKind === 'realm' ? (
                <Action
                  tone="battle"
                  size="compact"
                  verb="去修行破境"
                  onIntent={() => {
                    setTeaserTarget(null);
                    onJumpToCultivation();
                  }}
                />
              ) : (
                <Action
                  tone="battle"
                  size="compact"
                  verb="去演武推关"
                  onIntent={() => {
                    setTeaserTarget(null);
                    onJumpToTower();
                  }}
                />
              )}
            </>
          }
        >
          <div className="im-teaser-card">
            <div className="im-teaser-hero">
              <img src={teaserTarget.spec.assetPath} alt={teaserTarget.spec.name} />
              <div>
                <h4 className="wd-t4">{teaserTarget.spec.name} · {teaserTarget.spec.subtitle}</h4>
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{teaserTarget.spec.teaserHook}</p>
              </div>
            </div>
            <div className="im-teaser-box">
              <div><strong>开启条件：</strong>{teaserTarget.disclosure.progressHint}</div>
              <div><strong>筹备建议：</strong>{teaserTarget.spec.hoardHint}</div>
            </div>
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
