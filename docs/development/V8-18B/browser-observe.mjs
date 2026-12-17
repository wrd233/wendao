import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

function observeInk() {
  // Observe real draws. The wrappers call through without advancing the game,
  // replacing requestAnimationFrame, suppressing paint, or adding pixels.
  const ctx = CanvasRenderingContext2D.prototype;
  const state = { clears: 0, backdrops: 0, sprites: 0, hiddenPaints: 0, text: [], peaks: {}, excess: [] };
  window.__caveInk = state;
  // Read the painter's counts after its own frame completes.
  const budgets = new MutationObserver(entries => {
    const el = entries.at(-1).target, data = el.dataset;
    const mode = data.power;
    if (!mode) return;
    const peak = state.peaks[mode] ??= { fx: 0, particles: 0, fxLimit: +data.fxLimit, particleLimit: +data.particleLimit };
    peak.fx = Math.max(peak.fx, +data.fxCount);
    peak.particles = Math.max(peak.particles, +data.particleCount);
    if (!(peak.fx <= peak.fxLimit && peak.particles <= peak.particleLimit) && state.excess.length < 10)
      state.excess.push({ mode, ...peak });
  });
  budgets.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-painted-frames'] });
  const field = canvas => canvas.isConnected && canvas.closest('[data-board]');
  const clear = ctx.clearRect, draw = ctx.drawImage, label = ctx.fillText;
  ctx.clearRect = function (...args) {
    if (field(this.canvas)) {
      state.clears++;
      if (document.hidden) state.hiddenPaints++;
    }
    return clear.apply(this, args);
  };
  ctx.drawImage = function (source, ...args) {
    if (field(this.canvas)) {
      if (document.hidden) state.hiddenPaints++;
      if ((source instanceof HTMLCanvasElement || source instanceof OffscreenCanvas) && !source.isConnected) {
        if (source.width >= this.canvas.width * .8 && source.height >= this.canvas.height * .8)
          state.backdrops++;
        else state.sprites++;
      }
    }
    return draw.call(this, source, ...args);
  };
  ctx.fillText = function (value, ...args) {
    if (field(this.canvas) && /[a-z]/i.test(value) && !state.text.includes(value) && state.text.length < 20)
      state.text.push(value);
    return label.call(this, value, ...args);
  };
}

// Measure only the active surface. When a sheet is open, its backdrop is
// deliberately inert; the same board is sampled on its own before opening it.
function measure() {
  const round = n => Math.round(n * 100) / 100;
  const stage = document.querySelector('[data-formation]');
  const active = [...document.querySelectorAll('dialog[open]')].at(-1);
  const root = active || stage || document.querySelector('[data-cave-entry]')?.parentElement;
  const doc = document.documentElement;
  const problems = {};
  const flag = (kind, item) => (problems[kind] ??= []).push(item);
  if (doc.scrollHeight > innerHeight || doc.scrollWidth > innerWidth)
    flag('overflow', [doc.scrollWidth, doc.scrollHeight]);
  const latin = stage ? root.innerText.match(/[a-z]+|触发条件|引擎|百分比加成|命中检测|调试|开销|缓存|接口|参数|帧率|日志|渲染|结算回调/gi) : [];
  if (latin?.length || window.__caveInk.text.length) flag('copy', [...new Set([...(latin ?? []), ...window.__caveInk.text])]);
  let min = Infinity, checked = 0, hits = 0, cells = 0, minCell = Infinity;
  const rows = [];
  for (const el of root.querySelectorAll('button:enabled, summary, [role=button][tabindex]')) {
    if (el.closest('[inert]') || !el.checkVisibility({ visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const name = el.dataset.cell ?? el.dataset.action ?? el.dataset.avg ?? el.innerText.trim().slice(0, 16);
    const box = [r.left, r.top, r.width, r.height].map(round);
    if (r.left < -.5 || r.top < -.5 || r.bottom > innerHeight + .5 || r.right > innerWidth + .5)
      flag('outside', [name, box]);
    const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    checked++;
    if (el.contains(target)) hits++;
    else flag('occluded', [name, box, target?.className?.toString().slice(0, 56)]);
    const side = Math.min(r.width, r.height);
    min = Math.min(min, side);
    if (el.hasAttribute('data-cell')) {
      cells++;
      minCell = Math.min(minCell, side);
      rows.push([+name, r.width, r.height]);
    }
    if (side < 43.99) flag('small', [name, box]);
  }
  const light = root.querySelector('.wfl-light');
  const frames = [];
  if (light) for (const lamp of light.querySelectorAll('polygon[stroke]')) {
    const r = lamp.getBoundingClientRect();
    let nearest = Infinity, id = null;
    for (const [index] of rows) {
      const b = root.querySelector('[data-cell="' + index + '"]').getBoundingClientRect();
      const d = Math.hypot(r.x + r.width / 2 - b.x - b.width / 2, r.y + r.height / 2 - b.y - b.height / 2);
      if (d < nearest) { nearest = d; id = index; }
    }
    if (id !== null) {
      if (nearest >= 1) flag('lamp', [id, round(nearest)]);
      frames.push([id, round(nearest)]);
    }
  }
  const number = x => Number.isFinite(x) ? round(x) : null;
  return {
    viewport: [innerWidth, innerHeight], preference: doc.dataset.inkPower,
    power: document.querySelector('[data-formation-canvas]')?.dataset.power ?? doc.dataset.inkPower,
    checked, hits, min: number(min), cells, minCell: number(minCell),
    ...(frames.length && { frames }), ...(Object.keys(problems).length && { problems }),
  };
}

function allState() {
  const stage = document.querySelector('[data-formation]');
  const data = stage.dataset;
  const arena = stage.querySelector('[data-preview-ring]');
  const cells = [...stage.querySelectorAll('[data-cell]')];
  const points = cells.map(c => c.dataset.piece || '');
  const offers = [...stage.querySelectorAll('[data-choice]')]
    .map(el => [el.dataset.kind, el.dataset.id, el.dataset.element]);
  return {
    phase: data.phase, wave: +data.wave, size: +data.size, step: +data.lessonStep,
    tick: +data.tick, remaining: +data.remaining, speed: +data.speed, paused: data.paused === 'true',
    hp: +data.hp, beads: +data.beads, kills: +data.kills, thunder: +data.lightning,
    beams: +data.beams, core: +data.coreBeams, cleared: +data.cleared, seed: +data.seed,
    links: +data.links, ring: +data.ring, picked: data.picked === 'true', pending: data.pending ?? '',
    preview: arena?.dataset.preview ?? '', nextLinks: +arena?.dataset.previewLinks, nextRing: +arena?.dataset.previewRing,
    points, offers,
  };
}

export async function observe(io) {
  const { page, info, photo } = io;
  await page.evaluate(observeInk);
  const snap = async (id, ms = 190) => {
    if (ms) await wait(ms);
    // For transient bolts, queue the screenshot on the first observed edge.
    // Inspect the unchanged control layer alongside the capture, not before it.
    const [picture, layout] = await Promise.all([photo(id), page.evaluate(measure)]);
    assert.deepEqual(layout.viewport, [info.width, info.height]);
    const screen = { ...picture, ...layout };
    info.screens.push(screen);
    console.log(info.label, id, JSON.stringify(layout.problems ?? {}).slice(0, 320));
    return screen;
  };
  const state = () => page.evaluate(allState);
  return Object.assign(io, { snap, state });
}

export async function samplePaint(io) {
  return io.page.evaluate(() => {
    const canvas = document.querySelector('[data-board] canvas');
    const stage = document.querySelector('[data-formation]');
    const r = canvas.getBoundingClientRect();
    const { clears, backdrops, sprites, hiddenPaints } = window.__caveInk;
    return {
      wall: Math.round(performance.now()), tick: +stage.dataset.tick,
      preference: document.documentElement.dataset.inkPower, power: canvas.dataset.power,
      logical: [r.width, r.height], pixels: [canvas.width, canvas.height], dpr: devicePixelRatio,
      clears, backdrops, sprites, hiddenPaints, frames: +canvas.dataset.paintedFrames,
    };
  });
}
