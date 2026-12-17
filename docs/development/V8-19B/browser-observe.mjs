import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

// Call through to the real 2D context. No synthetic simulation/paint frames.
function observeInk() {
  const out = window.__valleyInk = { cached: 0, stamps: 0, hidden: 0, labels: [] };
  const field = canvas => canvas.isConnected && canvas.matches('canvas[data-valley]');
  const ctx = CanvasRenderingContext2D.prototype;
  const draw = ctx.drawImage, label = ctx.fillText, clear = ctx.clearRect;
  ctx.drawImage = function (img, ...args) {
    if (field(this.canvas)) {
      if (document.hidden) out.hidden++;
      if ((img instanceof HTMLCanvasElement || img instanceof OffscreenCanvas) && !img.isConnected) {
        if (img.width >= this.canvas.width * .75 && img.height >= this.canvas.height * .75) out.cached++;
        else out.stamps++;
      }
    }
    return draw.call(this, img, ...args);
  };
  ctx.clearRect = function (...args) {
    if (document.hidden && field(this.canvas)) out.hidden++;
    return clear.apply(this, args);
  };
  ctx.fillText = function (text, ...args) {
    if (field(this.canvas) && /[a-z]/i.test(text) && !out.labels.includes(text) && out.labels.length < 16)
      out.labels.push(text);
    return label.call(this, text, ...args);
  };
}

function measure() {
  const snap = n => Math.round(n * 100) / 100;
  const shown = el => !el.closest('[inert]') && el.checkVisibility({ visibilityProperty: true });
  const top = [...document.querySelectorAll('dialog[open]')].at(-1);
  const root = top || document.querySelector('[data-campaign], [data-formation]') ||
    document.querySelector('[data-cave-entry]')?.parentElement;
  if (!root) throw Error('No visible cave surface');
  const doc = document.documentElement;
  const problems = {};
  const flag = (kind, item) => (problems[kind] ??= []).push(item);
  if (doc.scrollHeight > innerHeight || doc.scrollWidth > innerWidth)
    flag('overflow', [doc.scrollWidth, doc.scrollHeight]);
  const latin = root.innerText.match(/[a-z]+|命中检测|调试|开销|帧率|渲染|缓存|接口|参数|结算回调/gi);
  const labels = window.__valleyInk.labels;
  if (latin?.length || labels.length) flag('copy', [...new Set([...(latin ?? []), ...labels])]);
  const opaque = [...root.querySelectorAll('[data-pad]:disabled,[data-hero]:disabled,[data-flag]:disabled')]
    .filter(el => {
      const style = getComputedStyle(el);
      return style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none';
    });
  if (opaque.length) flag('opaqueTargets', opaque.length);
  let min = Infinity, checked = 0, hits = 0, pads = 0, petals = 0, offScroll = 0;
  const padCoords = [];
  for (const el of root.querySelectorAll('button:enabled, summary, [role=button][tabindex]')) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const name = el.dataset.pad ?? el.dataset.action ?? el.dataset.avg ?? el.getAttribute('aria-label') ??
      el.innerText.trim().slice(0, 16);
    const box = [r.left, r.top, r.width, r.height].map(snap);
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    let scrolled = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const b = a.getBoundingClientRect(), s = getComputedStyle(a);
      if ((/auto|scroll/.test(s.overflowX) && (x < b.left || x >= b.right)) ||
          (/auto|scroll/.test(s.overflowY) && (y < b.top || y >= b.bottom))) scrolled = true;
    }
    if (scrolled) { offScroll++; continue; }
    if (r.left < -.5 || r.top < -.5 || r.bottom > innerHeight + .5 || r.right > innerWidth + .5)
      flag('outside', [name, box]);
    const target = document.elementFromPoint(x, y);
    checked++;
    if (el.contains(target)) hits++;
    else flag('covered', [name, box, target?.className?.toString().slice(0, 56)]);
    const side = Math.min(r.width, r.height);
    min = Math.min(min, side);
    if (el.matches('[data-pad]')) { pads++; padCoords.push([+el.dataset.pad, snap(x), snap(y)]); }
    if (el.matches('[data-build],[data-branch],[data-action=upgrade],[data-action=sell],[data-action=rally]')) petals++;
    if (side < 43.99) flag('small', [name, box]);
  }
  const canvas = document.querySelector('canvas[data-valley]');
  return {
    viewport: [innerWidth, innerHeight], power: canvas?.dataset.power ?? doc.dataset.inkPower,
    checked, hits, min: Number.isFinite(min) ? snap(min) : null,
    ...(pads && { pads, padCoords }), ...(petals && { petals }), ...(offScroll && { offScroll }),
    ...(Object.keys(problems).length && { problems }),
  };
}

function readState() {
  const root = document.querySelector('[data-formation]');
  if (!root) return null;
  const values = Object.entries(root.dataset).map(([k, v]) => [k, v !== '' && Number.isFinite(+v) ? +v : v]);
  const towers = [...root.querySelectorAll('[data-pad]')].filter(b => b.dataset.kind && +b.dataset.level > 0)
    .map(({ dataset: d }) => [+d.pad, d.kind, +d.level, d.evolved]);
  return { ...Object.fromEntries(values), towers };
}

export async function observe(io) {
  const { page, info, photo } = io;
  await page.evaluate(observeInk);
  const snap = async (id, ms = 260) => {
    if (ms) await wait(ms);
    const [picture, geometry] = await Promise.all([photo(id), page.evaluate(measure)]);
    assert.deepEqual(geometry.viewport, [info.width, info.height]);
    const sample = { ...picture, ...geometry };
    assert(!info.screens.some(x => x.name === sample.name), sample.name);
    info.screens.push(sample);
    console.log(info.label, id, JSON.stringify(geometry.problems ?? {}).slice(0, 550));
    return sample;
  };
  const state = () => page.evaluate(readState);
  const tap = async point => {
    if (io.phone) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
    info.gestures++;
  };
  const dragPoint = async (from, to, preview) => {
    const send = (type, pt) => io.cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pt ? [{ ...pt, id: 1, radiusX: 5, radiusY: 5 }] : [],
    });
    if (io.phone) await send('touchStart', from);
    else { await page.mouse.move(from.x, from.y); await page.mouse.down(); }
    for (let i = 1; i <= 6; i++) {
      const p = { x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6 };
      if (io.phone) await send('touchMove', p);
      else await page.mouse.move(p.x, p.y);
    }
    if (preview) await preview();
    if (io.phone) await send('touchEnd');
    else await page.mouse.up();
    info.gestures++;
  };
  return Object.assign(io, { state, snap, tap, dragPoint });
}

function paintSample() {
  const c = document.querySelector('canvas[data-valley]');
  const s = document.querySelector('[data-formation]');
  const b = c.getBoundingClientRect();
  const { cached, hidden } = window.__valleyInk;
  return {
    wall: Math.round(performance.now()), tick: +s.dataset.tick, frames: +c.dataset.paintedFrames,
    power: c.dataset.power, dpr: devicePixelRatio, pixels: [c.width, c.height], logical: [b.width, b.height],
    terrain: +c.dataset.terrainBuilds, cached, hidden,
  };
}

export async function paint(io, id) {
  const start = await io.page.evaluate(paintSample);
  await wait(1550);
  const end = await io.page.evaluate(paintSample);
  const { power, dpr, logical, pixels } = end;
  const limit = Math.min(dpr, { rich: 2, eco: 1.25, still: 1 }[power]);
  const rate = Math.round(100000 * (end.frames - start.frames) / (end.wall - start.wall)) / 100;
  io.step(id, { start, end, rate });
  assert.deepEqual(logical, [io.info.width, io.info.height]);
  assert.deepEqual(pixels, logical.map(n => Math.round(n * limit)));
  assert.equal(start.power, end.power);
  assert(end.cached > start.cached && end.terrain === start.terrain && end.terrain > 0);
  assert(end.tick > start.tick && rate > 0 && rate < (power === 'rich' ? 62 : 32));
}

export async function hide(io) {
  // Headless Chrome treats independently opened contexts as visible. Trigger
  // just the visibility notification, not timer suspension, and measure the
  // actual page's subsequent draw calls and simulation progression.
  await io.page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hidden = await io.page.evaluate(paintSample);
  await wait(1200);
  const later = await io.page.evaluate(paintSample);
  await io.page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(600);
  const resumed = await io.page.evaluate(paintSample);
  io.step('visibility', { hidden, later, resumed });
  for (const key of ['tick', 'frames', 'terrain', 'cached', 'hidden']) assert.equal(hidden[key], later[key], key);
  assert.equal(later.hidden, 0);
  assert(resumed.frames > later.frames && resumed.tick > later.tick);
}
