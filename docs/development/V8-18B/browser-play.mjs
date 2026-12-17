import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey } from '../V8-13A/browser-profile.mjs';
import { action, cell, choice, lessonKey } from './browser-fixture.mjs';
import { samplePaint } from './browser-observe.mjs';

const bookKey = 'wendao:cave-book:v1';
const stage = '[data-formation]';
const act = '[data-avg=stage]';
const waitFor = (io, suffix, timeout = 24000) => io.at(stage + suffix).waitFor({ timeout });
const visit = async io => {
  await io.use('[data-cave-entry]');
  await waitFor(io, '[data-lesson-step="1"]');
  await io.at('[data-formation-canvas][data-painted-frames]').waitFor();
};

async function preview(io, to, kind, picture) {
  await io.at('[data-preview="' + kind + '"][data-moving=true]').waitFor();
  const view = await io.state();
  const gap = await io.page.evaluate(index => {
    const box = document.querySelector('[data-cell="' + index + '"]').getBoundingClientRect();
    const tag = document.querySelector('.wfl-finger').getBoundingClientRect();
    return Math.round((box.top - tag.bottom) * 100) / 100;
  }, to);
  if (picture) await io.snap(picture, 80);
  return { kind, target: to, links: view.links, previewLinks: view.nextLinks,
    ring: view.ring, previewRing: view.nextRing, labelGap: gap };
}

async function drill(io) {
  const { at, drag, use, snap, state, step, raw, lifecycle, writes } = io;
  // Hold only the idle host, as in V8-17's second lesson proof. Animation,
  // timers, touch and game simulation use unmodified elapsed time.
  await lifecycle('pagehide');
  const before = await raw(mainKey), start = performance.now(), cut = writes.length;
  assert.equal(await raw(bookKey), null);
  await visit(io);
  await snap('lesson');
  for (const [n, from, to] of [[1, 2, 7], [2, 22, 17]]) {
    await waitFor(io, '[data-lesson-step="' + n + '"]');
    const prior = await state();
    assert.equal(prior.size, 5);
    assert.equal(prior.points[from], n === 1 ? 'spring' : 'furnace');
    let sample;
    await drag(cell(from), cell(to), async () => {
      sample = await preview(io, to, 'move', n === 1 ? 'green-thread' : null);
    });
    await at(action('next-lesson')).waitFor();
    const after = await state();
    assert(sample.previewLinks > prior.links);
    assert.equal(after.links, sample.previewLinks);
    step('lesson-' + n, { from, ...sample, linksAfter: after.links });
    await use(action('next-lesson'));
  }
  for (const n of [3, 4]) {
    await waitFor(io, '[data-lesson-step="' + n + '"]');
    if (n === 4) {
      const prior = await state();
      assert.equal(prior.points[7], 'spring');
      assert.equal(prior.points[13], 'sword');
      let sample;
      await drag(cell(7), cell(13), async () => { sample = await preview(io, 13, 'swap', 'swap'); });
      await at(action('start')).waitFor();
      const after = await state();
      assert.equal(after.beads, prior.beads);
      step('lesson-swap', { ...sample, cost: prior.beads - after.beads });
    }
    await use(action('start'));
    await waitFor(io, '[data-phase=battle]');
    await io.page.waitForFunction(step => {
      const d = document.querySelector('[data-formation]').dataset;
      return +d.kills > 0 && (step === 3 ? +d.tick >= 63 : +d.coreBeams > 0);
    }, n, { timeout: 18000 });
    await snap(n === 3 ? 'practice' : 'practice-core', 20);
    await waitFor(io, '[data-phase=won]');
    const after = await state();
    step('lesson-' + n, { ticks: after.tick, kills: after.kills, core: after.core });
    assert.equal(after.tick, 200);
    assert(after.kills > 0);
    if (n === 4) assert(after.core > 0);
    await use(action(n === 3 ? 'next-lesson' : 'finish-lesson'));
  }
  await waitFor(io, '[data-lesson-step="0"][data-phase=arrange]');
  const after = await raw(mainKey);
  assert.equal(before, after, 'V21 changed during isolated rehearsal');
  assert.equal(await raw(bookKey), null);
  assert.equal(await raw(lessonKey), '1');
  assert.deepEqual(writes.slice(cut), [lessonKey]);
  step('clean-drill', { rawBefore: hash(before), rawAfter: hash(after), writes: writes.slice(cut),
    qi: JSON.parse(after).qi, elapsedMs: Math.round(performance.now() - start) });
  await lifecycle('pageshow');
}

async function paint(io, label) {
  const a = await samplePaint(io);
  await wait(1600);
  const b = await samplePaint(io);
  const cap = { rich: 60, eco: 30, still: 30 }[a.power];
  const rate = Math.round((b.backdrops - a.backdrops) * 100000 / (b.wall - a.wall)) / 100;
  io.step(label, { start: a, end: b, rate, cap });
  assert.equal(a.power, b.power);
  assert.equal(a.backdrops, a.frames);
  assert.equal(b.backdrops, b.frames);
  assert(b.sprites > a.sprites && b.tick > a.tick && rate > 0 && rate < cap + 2);
  const dpr = Math.min(a.dpr, { rich: 2, eco: 1.25, still: 1 }[a.power]);
  assert.deepEqual(a.pixels, a.logical.map(n => Math.round(n * dpr)));
  assert.deepEqual(a.logical, [io.info.width, io.info.height]);
}

async function hide(io) {
  // Headless tabs may both be reported visible. Simulate the visibility
  // signal, not a throttled or paused timer; measure the real draw calls.
  await io.page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hidden = await samplePaint(io);
  await wait(1200);
  const later = await samplePaint(io);
  await io.page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(540);
  const resumed = await samplePaint(io);
  io.step('visibility', { hidden, later, resumed });
  for (const key of ['tick', 'frames', 'backdrops', 'sprites', 'hiddenPaints']) assert.equal(hidden[key], later[key], key);
  assert.equal(later.hiddenPaints, 0);
  assert(resumed.frames > later.frames && resumed.tick > later.tick);
}

async function fieldCoverage(io) {
  const result = await io.page.evaluate(() => {
    const area = element => {
      const b = element.getBoundingClientRect();
      return b.width * b.height;
    };
    const field = area(document.querySelector('[data-formation-canvas]'));
    const parts = [...document.querySelectorAll('[data-hud] :is(.wfl-current,.wfl-heart,.wfl-time,nav)')].map(area);
    if (parts.length !== 4 || parts.includes(0)) throw Error('Missing HUD bounds');
    const hud = parts.reduce((a, b) => a + b, 0);
    return { field, hud: Math.round(hud), free: Math.round(10000 * (1 - hud / field)) / 100 };
  });
  io.step('view', result);
  assert(result.hud > 0);
  if (io.strict) assert(result.free >= 90);
}

async function openRing(io, picture) {
  const before = await io.state(), size = before.size;
  assert.equal(before.ring, 0);
  assert.equal(before.points[2 * size], 'sword');
  let sample;
  await io.drag(cell(2 * size), cell(size + 1), async () => {
    sample = await preview(io, size + 1, 'move', picture);
  });
  await waitFor(io, '[data-ring="10"]');
  const after = await io.state();
  assert.equal(sample.previewRing, 10);
  assert.equal(after.points[size + 1], 'sword');
  assert.equal(after.points[2 * size], '');
  assert.equal(after.beads, before.beads);
  io.step('closed', { ...sample, size, seed: after.seed, ringAfter: after.ring });
}

async function place(io, index, to, picture, wonder = false) {
  const prior = await io.state();
  const [kind, id] = prior.offers[index];
  assert.equal(kind, 'piece');
  let sample;
  await io.drag(choice(index), cell(to), async () => { sample = await preview(io, to, 'place', picture); });
  await waitFor(io, '[data-picked=true]');
  const after = await io.state();
  assert.equal(after.points[to], id);
  if (wonder) for (const i of [to, to + 1, to + after.size, to + 1 + after.size])
    assert.equal(await io.at(cell(i)).getAttribute('data-anchor'), String(to));
  io.step('draft-' + after.wave, { card: id, span: wonder ? 2 : 1, ...sample });
}

async function pauseAndReplay(io) {
  const { use, state, step, at } = io;
  await use(action('pause'));
  await at('[data-leaf=pause]').waitFor();
  const before = await state();
  await io.snap('pause');
  await use(action('lesson'));
  await waitFor(io, '[data-lesson-step="1"]');
  await use(action('skip-lesson'));
  await at('[data-leaf=pause]').waitFor();
  const after = await state();
  for (const key of ['seed', 'wave', 'tick', 'beads', 'hp', 'paused', 'thunder', 'core', 'kills'])
    assert.equal(after[key], before[key], key);
  assert(after.paused);
  assert.equal(await io.raw(bookKey), null);
  step('re-entry', { tickBefore: before.tick, tickAfter: after.tick, paused: after.paused });
  await use(action('resume'));
}

async function watchStory(io, skip = false) {
  await io.at(act + '[data-volume=cave-1]').waitFor();
  await io.at(act + '[data-ready=true]').waitFor();
  if (!skip) await io.snap('story');
  const lines = [];
  if (skip) await io.use('[data-avg=skip]');
  else {
    while (await io.at(act).count()) {
      const ready = io.at(act + '[data-ready=true]');
      await ready.waitFor();
      const index = Number(await ready.getAttribute('data-beat'));
      assert.equal(index, lines.length);
      lines.push(index);
      await io.use('[data-avg=advance]');
      assert(lines.length <= 16);
    }
    assert.equal(lines.length, 8);
  }
  await io.at(act).waitFor({ state: 'detached' });
  io.step(skip ? 'story-skip' : 'story-complete', { lines });
}

async function finish(io, before) {
  const { at, step, raw, use, main } = io;
  await waitFor(io, '[data-phase=won][data-cleared="6"]');
  await at(act).waitFor();
  const result = await io.state();
  const saved = await main();
  const book = await raw(bookKey);
  const stamp = await raw(mainKey);
  const { qi, marks } = await at('[data-result]').evaluate(el => ({ qi: +el.dataset.qi, marks: +el.dataset.marks }));
  const record = JSON.parse(book);
  const reactions = await at('.wfl-recount b').allTextContents();
  assert.equal(reactions.length, 5);
  assert(reactions.every(n => +n > 0));
  assert(qi > 0 && Math.abs(saved.qi - before.qi - qi) < 1e-5);
  assert.equal(marks, 4);
  assert.deepEqual(saved.caveGrid, before.caveGrid);
  assert.deepEqual(saved.pocketCores, before.pocketCores);
  assert.deepEqual([record.attempts, record.wins, record.marks, record.act, record.bestWave], [1, 1, 4, 3, 6]);
  assert(result.thunder > 0 && result.core > 0);
  step('settled', {
    cleared: result.cleared, kills: result.kills, hp: result.hp, thunder: result.thunder,
    beams: result.beams, core: result.core, reactionCounts: reactions.map(Number),
    previousQi: before.qi, currentQi: saved.qi, qi, marks, wins: record.wins, acts: record.act,
    caveSha256: hash(JSON.stringify(saved.caveGrid)), bookSha256: hash(book),
  });
  await watchStory(io);
  await io.snap('result');
  await use(action('book'));
  await at('[data-leaf=book]').waitFor();
  assert.equal(await at('[data-act]:enabled').count(), 3);
  await io.snap('ledger');
  await use('[data-act="1"]');
  await watchStory(io, true);
  await use(action('advice'));
  await at('[data-leaf=advice]').waitFor();
  assert((await at('.wfl-advice li').count()) > 0);
  await io.snap('advice');
  await use(action('back'));
  await use(action('back'));
  await use(action('return'));
  await at(stage).waitFor({ state: 'detached' });
  await at('[data-guide=cave-grid]').waitFor();
  assert.equal(await raw(mainKey), stamp);
  assert.equal(await raw(bookKey), book);
  step('read-only', { v21: hash(stamp), bookSha256: hash(book) });
  await io.lifecycle('pageshow');
}

export async function campaign(io) {
  const { state, at, snap, step, use } = io;
  await snap('entry');
  await drill(io);
  const start = await state();
  assert.equal(start.size, 6);
  assert.equal(start.points[14], 'core');
  assert.equal(await at(cell(14)).getAttribute('data-star'), '2');
  await snap('draft', 160);
  await openRing(io, 'ring');
  let before;
  for (let n = 1; n <= 6; n++) {
    await waitFor(io, '[data-phase=arrange][data-wave="' + n + '"]');
    const s = await state();
    assert.equal(s.offers.length, 3);
    assert(s.ring >= 10);
    if (n === 1) await place(io, 0, 8, 'pick');
    if (n === 2) await place(io, 2, 10, 'wonder', true);
    if (n === 3) {
      // Grip the lower-right quadrant; the new anchor must stay one row
      // and one column above the release cell, never under the pointer.
      let sample;
      await io.drag(cell(17), cell(29), async () => { sample = await preview(io, 29, 'move', 'carry'); });
      for (const i of [22, 23, 28, 29]) assert.equal(await at(cell(i)).getAttribute('data-anchor'), '22');
      step('relocated', sample);
      await use(choice(1));
    }
    if (n === 4) {
      await use(action('redraw'));
      const redrawn = await state();
      assert.equal(s.beads - redrawn.beads, 3);
      assert.notDeepEqual(s.offers, redrawn.offers);
      assert(await at(action('redraw')).isDisabled());
      step('redraw', { previous: s.beads, current: redrawn.beads });
      await place(io, 0, 4, null);
    }
    if (n === 5) {
      // Keep the early planning window free for capturing the ring and first
      // offer. Test a reversible exchange after the wave-four redraw instead.
      const closed = await state();
      await io.drag(cell(1), cell(2));
      const swapped = await state();
      assert.equal(swapped.ring, 0);
      assert.equal(swapped.beads, closed.beads);
      assert.equal(swapped.points[2], closed.points[1]);
      await io.drag(cell(2), cell(1));
      await waitFor(io, '[data-ring="' + closed.ring + '"]');
      const restored = await state();
      assert.deepEqual(restored.points, closed.points);
      assert.equal(restored.beads, closed.beads);
      step('free-swap', { wave: n, cost: closed.beads - swapped.beads, ring: swapped.ring, restored: restored.ring });
      await use(choice(2));
    }
    if (n === 6) {
      await use(choice(1));
      // Isolate the actual award from passive income without pausing a battle.
      await io.lifecycle('pagehide');
      before = await io.main();
    }
    await waitFor(io, '[data-picked=true]');
    const built = await state();
    assert(built.ring >= 10);
    step('wave-' + n, { choiceSet: s.offers, ring: built.ring, startTick: built.tick, hp: built.hp,
      kills: built.kills, thunder: built.thunder, core: built.core, beads: built.beads });
    await use(action('start'));
    await waitFor(io, '[data-phase=battle]');
    if (n === 1) {
      await use(action('speed'));
      await waitFor(io, '[data-speed="2"]');
      await fieldCoverage(io);
      await paint(io, 'paint');
    }
    if (n === 2) await pauseAndReplay(io);
    if (n === 3 || n === 5 || n === 6) {
      const counter = n === 5 ? 'coreBeams' : 'lightning';
      // Capture an actual rising edge, not an arbitrary quiet frame later.
      const amount = n === 5 ? built.core + 5 : built.thunder + (n === 3 ? 1 : 2);
      const burst = await io.page.waitForFunction(({ counter, amount, wave }) => {
        const d = document.querySelector('[data-formation]').dataset;
        return +d.wave === wave && +d[counter] > amount && d.phase === 'battle' &&
          { wave, counter, count: +d[counter], remaining: +d.remaining, tick: +d.tick };
      }, { counter, amount, wave: n });
      await snap(n === 3 ? 'storm' : n === 5 ? 'beam' : 'last', 0);
      step('burst-' + n, await burst.jsonValue());
    }
    if (n === 4) await hide(io);
    const speed = (await state()).speed;
    assert.equal(speed, 2);
    if (n < 6) await waitFor(io, '[data-wave="' + (n + 1) + '"]');
  }
  await finish(io, before);
}

export async function beginner(io) {
  const { use, at, snap, state, page, step } = io;
  await visit(io);
  await use(action('skip-lesson'));
  await waitFor(io, '[data-lesson-step="0"]');
  const start = await state();
  assert.equal(start.size, 5);
  assert(!start.points.includes('core'));
  await openRing(io, null);
  await snap('five');
  {
    const before = await state();
    await io.drag(cell(1), cell(2), null, true);
    const after = await state();
    assert.deepEqual(after.points, before.points);
    assert(!after.paused);
    step('cancelled', { ring: after.ring, by: io.phone ? 'touchCancel' : 'Escape' });
  }
  await io.drag(cell(1), cell(2));
  const moved = await state();
  assert.equal(moved.points[1], start.points[2]);
  assert.equal(moved.points[2], start.points[1]);
  assert.equal(moved.beads, start.beads);
  await io.drag(cell(2), cell(1));
  await waitFor(io, '[data-ring="10"]');
  step('free-swap', { cost: start.beads - moved.beads, ring: moved.ring, restored: (await state()).ring });
  // No Ignite click: let the full planning timer elapse.
  await waitFor(io, '[data-phase=battle]');
  const launched = await state();
  assert(launched.tick >= 300 && launched.picked && launched.speed === 1);
  step('automatic', { tick: launched.tick, speed: launched.speed });
  await paint(io, 'paint');
  await snap('novice');
  if (io.phone) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await at('[data-formation-canvas][data-power=still]').waitFor();
    await paint(io, 'reduced');
    await snap('still');
  }
  await hide(io);
  await waitFor(io, '[data-wave="2"][data-phase=arrange]');
  await use(action('menu'));
  await use(action('withdraw'));
  await use(action('exit'));
  await at(stage).waitFor({ state: 'detached' });
  assert.equal(await io.raw(bookKey), null);
  step('withdrawn', { unawarded: true });
}
