import { useLayoutEffect, useRef } from 'react';
import { getPowerMode, PaintCadence, paintDpr, subscribePower } from '../../../utils/powerProfile';
import { formationLayout, type FormationLayout } from './formationProjection';
import { drawLandscape } from './formationLandscape';
import { FormationAtlas } from './formationRelics';
import { drawFormation, type FormationView } from './formationStorm';

// One canvas, one pending paint, one current-size backdrop. The simulation is
// owned by the host: no combat action, timer or random draw originates here.
class FormationPainter {
  private readonly atlas = new FormationAtlas();
  private readonly cadence = new PaintCadence();
  private readonly observer: ResizeObserver;
  private readonly unsubscribe: () => void;
  private readonly scenery = document.createElement('canvas');
  private readonly surface: HTMLCanvasElement;
  private snapshot: FormationView;
  private layout?: FormationLayout;
  private dpr = 0;
  private frame = 0;
  private count = 0;
  private dirty = true;
  private lastTime = 0;
  private lastTick = -1;
  private tickTime = 0;
  private tickSpan = 50;
  private elapsed = 0;
  private stillKey = '';

  constructor(canvas: HTMLCanvasElement, props: FormationView) {
    this.surface = canvas;
    this.snapshot = props;
    this.observer = new ResizeObserver(this.invalidate);
    this.observer.observe(canvas);
    this.unsubscribe = subscribePower(this.invalidate);
    document.addEventListener('visibilitychange', this.visibility);
    this.request();
  }

  update(props: FormationView) {
    this.snapshot = props;
    const { state, selected, hover, preview, guideCells, paused } = props;
    // In the still profile, changing just the draft countdown is a DOM change,
    // not a reason to redraw a stationary landscape and all its miniatures.
    if (getPowerMode() === 'still' && state.phase !== 'battle') {
      const key = [state.phase, state.size, selected, hover, preview?.action, props.heldSpan, paused,
        guideCells?.join(), (preview?.pieces ?? state.pieces).map(p => [p.key, p.cell, p.star, p.charge].join(':')).join()].join('|');
      if (key === this.stillKey) return;
      this.stillKey = key;
    } else this.stillKey = '';
    this.dirty = true;
    this.request();
  }

  private invalidate = () => {
    this.layout = undefined;
    this.dirty = true;
    this.cadence.reset();
    this.request();
  };

  private visibility = () => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.lastTime = 0;
    if (!document.hidden) {
      this.dirty = true;
      this.cadence.reset();
      this.request();
    }
  };

  private request() {
    if (!this.frame && !document.hidden) this.frame = requestAnimationFrame(this.paint);
  }

  private paint = (now: number) => {
    this.frame = 0;
    if (document.hidden) return;
    const { state, paused } = this.snapshot;
    const mode = getPowerMode();
    const moving = !paused && mode !== 'still' && (state.phase === 'arrange' || state.phase === 'battle');
    if (!moving && !this.dirty) return;
    if (!this.cadence.due(now)) { this.request(); return; }
    const c = this.surface.getContext('2d');
    if (!c) return;
    const dpr = paintDpr();
    if (!this.layout || this.dpr !== dpr || this.layout.size !== state.size) {
      const { width, height } = this.surface.getBoundingClientRect();
      if (!width || !height) return;
      this.layout = formationLayout(width, height, state.size);
      this.dpr = dpr;
      this.surface.width = this.scenery.width = Math.round(width * dpr);
      this.surface.height = this.scenery.height = Math.round(height * dpr);
      const g = this.scenery.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLandscape(g, this.layout);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (state.tick !== this.lastTick) {
      if (state.tick > this.lastTick && this.lastTick >= 0 && this.lastTime) {
        const sample = (now - this.tickTime) / (state.tick - this.lastTick);
        this.tickSpan = Math.max(25, Math.min(50, this.tickSpan * .5 + sample * .5));
      }
      this.tickTime = now;
      this.lastTick = state.tick;
    }
    if (moving && this.lastTime) this.elapsed += Math.min(75, now - this.lastTime);
    this.lastTime = moving ? now : 0;
    const fraction = moving ? Math.min(1, (now - this.tickTime) / this.tickSpan) : 0;
    c.drawImage(this.scenery, 0, 0, this.layout.width, this.layout.height);
    const budget = drawFormation(c, this.layout, this.snapshot, this.atlas, mode, this.elapsed, fraction);
    const meta = this.surface.dataset;
    meta.paintedFrames = String(++this.count);
    if (meta.power !== mode) {
      meta.power = mode;
      meta.fxLimit = String(budget.fxLimit);
      meta.particleLimit = String(budget.particleLimit);
    }
    meta.fxCount = String(budget.fxCount);
    meta.particleCount = String(budget.particleCount);
    this.dirty = false;
    if (moving) this.request();
  };

  dispose() {
    this.observer.disconnect();
    this.unsubscribe();
    cancelAnimationFrame(this.frame);
    document.removeEventListener('visibilitychange', this.visibility);
  }
}

export function FormationCanvas(props: FormationView) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<FormationPainter | null>(null);
  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const stage = new FormationPainter(node, props);
    painter.current = stage;
    return () => { stage.dispose(); painter.current = null; };
  }, []);
  useLayoutEffect(() => { painter.current?.update(props); });
  return <canvas ref={canvas} data-formation-canvas="" aria-hidden="true"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
