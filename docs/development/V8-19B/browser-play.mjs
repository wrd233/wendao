// All actions use mouse or emulated touch. Geometry and costs are public data;
// the browser never receives an engine reference, victory flag or test API.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey } from '../V8-13A/browser-profile.mjs';
import { project, valleyView } from '../../../src/components/panels/cave/valleyView.ts';
import { TOWERS } from '../../../src/data/caveDao/defenseData.ts';
import { VALLEYS } from '../../../src/data/caveDao/valleys.ts';
import { hide, observe, paint } from './browser-observe.mjs';

const bookKey = 'wendao:cave-book:v1';
const action = name => '[data-action="' + name + '"]';
const pad = n => '[data-pad="' + n + '"]';
const map = '[data-campaign]';
const live = '[data-formation]';
const story = '[data-avg=stage]';
const atWorld = (io, x, y) => project(valleyView(io.info.width, io.info.height), { x, y });
const see = (io, key, value) => io.at(live + '[data-' + key + '="' + value + '"]').waitFor();
const waitCount = (io, key, count) => io.page.waitForFunction(([key, n]) =>
  +document.querySelector('[data-formation]').dataset[key] >= n, [key, count]);
const read = async io => JSON.parse(await io.raw(bookKey));

async function open(io) {
  await observe(io);
  await io.use('[data-cave-entry]');
  await io.at(map).waitFor();
}

async function light(io, target, frame) {
  await io.at(target + ':enabled').waitFor();
  await io.page.waitForFunction(target => {
    const ring = document.querySelector('[data-spotlight]');
    return !!ring && !ring.hidden && document.querySelector(target).matches(ring.dataset.focus);
  }, target);
  await wait(330);
  const sample = await io.page.evaluate(sel => {
    const b = node => node.getBoundingClientRect();
    const c = r => [r.x + r.width / 2, r.y + r.height / 2];
    const target = document.querySelector(sel);
    const focus = document.querySelector('[data-spotlight]');
    const r = b(focus), t = b(target);
    const [x, y] = c(r), [a, b2] = c(t);
    return {
      target: sel, step: +document.querySelector('[data-formation]').dataset.lessonStep,
      centerError: Math.round(100 * Math.hypot(x - a, y - b2)) / 100,
      inside: r.left >= -.5 && r.right <= innerWidth + .5 && r.top >= -.5 && r.bottom <= innerHeight + .5,
      hittable: target.contains(document.elementFromPoint(a, b2)),
      rect: [t.x, t.y, t.width, t.height].map(Math.round),
    };
  }, target);
  if (frame) await io.snap(frame, 0);
  assert(sample.hittable);
  if (io.strict) assert(sample.inside && sample.centerError <= 1, JSON.stringify(sample));
  await io.use(target);
  return sample;
}

async function drill(io) {
  const { raw, writes, step, at, use, state } = io;
  // Freeze the idle world only, as in V8-18B. No changes to rAF, native
  // animation, elapsed time, the mounted game engine or its normal input.
  await io.lifecycle('pagehide');
  const before = await raw(mainKey), side = await raw(bookKey), cut = writes.length;
  const start = performance.now();
  await use(action('lesson'));
  const lights = [];
  for (const [n, kind] of ['camp', 'sword'].entries()) {
    await see(io, 'lesson-step', n + 1);
    if (!n) {
      await io.tap({ x: 22, y: io.info.height / 2 });
      assert.equal(await at('[data-wheel]').count(), 0);
      const blocked = await state();
      assert(!blocked.towers.length && !blocked.heroMoves && !blocked.early && !blocked.clones);
      step('off-target', { blocked: true, tick: blocked.tick, spent: 0 });
    }
    lights.push(await light(io, pad(n), n === 0 ? 'lesson' : null));
    lights.push(await light(io, '[data-build=' + kind + ']', n === 1 ? 'lesson-bond' : 'lesson-petal'));
  }
  await see(io, 'lesson-step', 3);
  const bonded = await state();
  assert(bonded.links >= 1);
  lights.push(await light(io, action('summon'), 'lesson-clone'));
  lights.push(await light(io, '[data-lesson-target]', 'lesson-target'));
  await see(io, 'lesson-step', 4);
  lights.push(await light(io, action('early'), 'lesson-flag'));
  await at(action('finish-lesson')).waitFor();
  const done = await state();
  assert(done.early > 0 && done.clones > 0 && done.bonus > 0 && done.cloneBlocks > 0);
  await use(action('finish-lesson'));
  await at(map).waitFor();
  const after = await raw(mainKey), changed = writes.slice(cut);
  assert(before === after && side === await raw(bookKey));
  assert(changed.every(k => /^wendao:cave-lesson:/.test(k)));
  step('lesson', { lights, links: bonded.links, clones: done.clones, cloneBlocks: done.cloneBlocks, early: done.early, bonus: done.bonus,
    before: hash(before), after: hash(after), side: side && hash(side), writes: changed,
    elapsedMs: Math.round(performance.now() - start) });
  await use(action('lesson'));
  await see(io, 'lesson-step', 1);
  await use(action('skip-lesson'));
  await at(map).waitFor();
  assert(await raw(mainKey) === before && await raw(bookKey) === side);
  step('repeat-skip', { unchanged: true });
  await io.lifecycle('pageshow');
}

async function battle(io, stage, frame) {
  const { at, use, state, step } = io;
  await use(map + ' [data-stage="' + stage + '"]');
  await use(action('start-stage'));
  await see(io, 'stage', stage);
  await at('canvas[data-valley][data-painted-frames]').waitFor();
  const start = await state();
  assert.equal(start.hp, 20);
  assert.equal(start.towers.length, 0);
  const view = valleyView(io.info.width, io.info.height);
  const pads = VALLEYS[stage - 1].pads;
  const geometry = await io.page.evaluate(() => [...document.querySelectorAll('[data-pad]')].map(e => {
    const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { pad: +e.dataset.pad, x, y, w: r.width, h: r.height, hit: e.contains(document.elementFromPoint(x, y)) };
  }));
  assert.equal(geometry.length, pads.length);
  const errors = geometry.map(p => {
    const t = project(view, pads[p.pad]);
    return Math.hypot(t.x - p.x, t.y - p.y);
  });
  const maxError = Math.round(Math.max(...errors) * 100) / 100;
  const hits = geometry.filter(p => p.hit).length;
  const min = Math.min(...geometry.map(p => Math.min(p.w, p.h)));
  step('open-' + stage, { count: pads.length, hits, maxError, min, prebuilt: start.towers.length, hp: start.hp, qi: start.qi });
  if (io.strict) assert(hits === pads.length && min >= 43.99 && maxError < 1);
  if (frame) await io.snap(frame);
}

async function build(io, index, kind, frame) {
  const { use, at, state } = io;
  await use(pad(index));
  await at('[data-wheel="' + index + '"]').waitFor();
  const choice = '[data-build=' + kind + ']';
  if (frame) await io.snap(frame);
  else await wait(190); // let the lotus finish its 160 ms entrance
  const price = +(await at(choice).getAttribute('data-cost'));
  assert.equal(price, TOWERS[kind][0].cost);
  await use(choice);
  await at(pad(index) + '[data-kind="' + kind + '"][data-level="1"]').waitFor();
  const result = await state();
  assert(result.towers.some(([n, t, rank]) => n === index && t === kind && rank === 1));
}

async function evolve(io, index, rank, branch, frame) {
  const { use, at } = io;
  await use(pad(index));
  await at('[data-wheel="' + index + '"]').waitFor();
  const choice = rank === 4 ? '[data-branch="' + branch + '"]' : action('upgrade');
  if (frame) await io.snap(frame);
  else await wait(190);
  await use(choice);
  await at(pad(index) + '[data-level="' + rank + '"]').waitFor();
}

async function cast(io, skill, x, y, frame) {
  const key = { hero: 'heroMoves', summon: 'clones', meteor: 'meteors' }[skill];
  const before = await io.state();
  await io.use(action(skill));
  await io.tap(atWorld(io, x, y));
  await waitCount(io, key, before[key] + 1);
  if (frame) await io.snap(frame, skill === 'meteor' ? 285 : 40);
}

async function rally(io) {
  const before = await io.state(), flag = '[data-flag="0"]';
  const start = await io.position(flag);
  const target = atWorld(io, 284, 386);
  await io.dragPoint(start, target, () => io.snap('rally', 70));
  await waitCount(io, 'rallies', before.rallies + 1);
  const after = await io.state();
  assert.equal(after.heroMoves, before.heroMoves);
  io.step('rally', { from: start, to: target, rallies: after.rallies, heroMoves: after.heroMoves });
}

async function early(io) {
  const before = await io.state();
  await io.use(action('early'));
  await waitCount(io, 'early', before.early + 1);
  const after = await io.state();
  assert(after.bonus > before.bonus && after.wave > before.wave);
  return after;
}

// The tier on each order is explicit; a skipped petal cannot be mistaken for
// a completed upgrade. Inspect affordability at the same place a player does.
async function buy(io, orders, available) {
  if (!orders.length) return false;
  const [i, kind, rank, branch, picture] = orders[0];
  if (available < TOWERS[kind][rank - 1 + (branch ?? 0)].cost) return false;
  if (rank === 1) await build(io, i, kind, picture);
  else await evolve(io, i, rank, branch, picture);
  orders.shift();
  return true;
}

async function storyOne(io) {
  const { at, use, snap, step } = io;
  await at(story).waitFor();
  const lines = [];
  while (await at(story).count()) {
    const ready = at(story + '[data-ready=true]');
    await ready.waitFor();
    const index = Number(await ready.getAttribute('data-beat'));
    assert.equal(index, lines.length);
    lines.push(index);
    if (index === 0) await snap('story');
    await use('[data-avg=advance]');
    assert(lines.length <= 22);
  }
  assert.equal(lines.length, 10);
  step('first-act', { lines });
}

async function coverage(io) {
  const result = await io.page.evaluate(() => {
    const area = element => {
      const b = element.getBoundingClientRect();
      return b.width * b.height;
    };
    const total = area(document.querySelector('canvas[data-valley]'));
    const groups = ['.vyl-sash', '.vyl-head nav button', '.vyl-seals button'];
    const sections = groups.map(sel => [...document.querySelectorAll(sel)].reduce((n, el) => n + area(el), 0));
    const hud = sections.reduce((a, b) => a + b, 0);
    return { total, sections: sections.map(Math.round), hud: Math.round(hud),
      free: Math.round(10_000 * (1 - hud / total)) / 100 };
  });
  io.step('view', result);
  assert.equal(result.total, io.info.width * io.info.height);
  assert(result.sections.every(n => n > 0));
  if (io.strict) assert(result.free >= 90);
}

// Sweep each empty pad on the novice board, including both outer bends. Test
// the disabled petals too so a missing price cannot hide in an inert branch.
async function wheels(io) {
  const samples = [];
  for (let n = 0; n < 10; n++) {
    await io.use(pad(n));
    await io.at('[data-wheel="' + n + '"]').waitFor();
    await wait(240);
    const petals = await io.at('[data-wheel] [data-build]').evaluateAll(buttons => buttons.map(el => {
      const b = el.getBoundingClientRect();
      const inset = Math.min(b.x, b.y, innerWidth - b.right, innerHeight - b.bottom);
      return {
        short: Math.round(Math.min(b.width, b.height) * 100) / 100,
        inset: Math.round(inset * 100) / 100, center: el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
      };
    }));
    assert.equal(petals.length, 4);
    const min = Math.min(...petals.map(p => p.short));
    const inset = Math.min(...petals.map(p => p.inset));
    const hits = petals.filter(p => p.center).length;
    samples.push({ n, min, inset, hits });
    if (n === 2 || n === 6 || n === 9) await io.snap('rim-' + n, 0);
    await io.use(action('cancel'));
    if (io.strict) assert(min >= 44 && inset >= -.5 && hits === 4, JSON.stringify(samples.at(-1)));
  }
  io.step('wheels', { samples });
}

async function entry(io) {
  const legacy = await seedBook(io, true);
  await open(io);
  await io.snap('novice');
  await io.use(action('acts'));
  await io.at('summary').filter({ hasText: '旧阵拓本' }).waitFor();
  await io.snap('legacy');
  await io.use(action('close-leaf'));
  await io.use(map + ' [data-stage="2"]');
  assert(await io.at(action('start-stage')).isDisabled());
  await battle(io, 1, 'novice-empty');
  await wheels(io);
  await paint(io, 'still');
  await hide(io);
  await io.use(action('pause'));
  const paused = await io.state();
  await io.snap('pause');
  await io.use(action('lesson'));
  await see(io, 'lesson-step', 1);
  await io.use(action('skip-lesson'));
  await io.at('[data-leaf=pause]').waitFor();
  await wait(420);
  const after = await io.state();
  assert.equal(paused.tick, after.tick);
  await io.use(action('resume'));
  await waitCount(io, 'tick', after.tick + 2);
  io.step('pause', { tick: after.tick, after: (await io.state()).tick });
  // Deliberately do not finish this separate test match.
  assert.equal(await io.raw(bookKey), legacy);
  io.step('legacy-unmodified', { sha256: hash(legacy), pauseReplay: true });
  io.info.ink = await io.page.evaluate(() => window.__valleyInk);
}

async function spend(io, talent, rank) {
  await io.use('[data-talent="' + talent + '"]');
  await io.page.waitForFunction(({ key, talent, rank }) =>
    JSON.parse(localStorage.getItem(key)).campaign.talents[talent] === rank, { key: bookKey, talent, rank });
}

async function win(io, before) {
  const { step, snap, at, raw, main, use } = io;
  await see(io, 'phase', 'won');
  const ended = await io.state();
  assert(ended.hp >= 18 && ended.stars === 3 && ended.wave === 6);
  assert(ended.clones >= 2 && ended.meteors >= 1 && ended.heroMoves >= 1 && ended.rallies >= 1);
  assert(ended.early >= 2 && ended.bonus > 0 && ended.links > 0);
  assert(ended.towers.some(t => t[2] === 4));
  await at(story).waitFor();
  const record = await read(io), saved = await main();
  assert.deepEqual([record.version, record.attempts, record.wins, record.act, record.marks], [2, 1, 1, 1, 8]);
  assert.deepEqual(record.campaign.stars, [3, 0, 0, 0, 0]);
  assert.deepEqual(saved.caveGrid, before.caveGrid);
  assert.deepEqual(saved.pocketCores, before.pocketCores);
  assert(saved.qi > before.qi);
  step('settled', { ...ended, marks: record.marks, previousQi: before.qi, currentQi: saved.qi,
    caveSha256: hash(JSON.stringify(saved.caveGrid)), awardSha256: hash(await raw(bookKey)) });
  const qi = Number(await at('[data-result]').getAttribute('data-qi'));
  assert(qi > 0 && Math.abs(saved.qi - before.qi - qi) < 1e-5);
  step('bounded-reward', { qi });
  await storyOne(io);
  await snap('result');
  await use(action('campaign'));
  await at(map).waitFor();
  await at(map + ' [data-stage="2"][data-locked=false]').waitFor();
  await snap('pass');
  await use(action('talents'));
  await spend(io, 'seal', 1);
  await spend(io, 'seal', 2);
  await spend(io, 'seal', 3);
  const lit = await read(io);
  await snap('stars');
  await use(action('reset-talents'));
  await io.page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).campaign.talents.seal === 0, bookKey);
  const reset = await read(io);
  assert.deepEqual(reset, record);
  await spend(io, 'sword', 1);
  const selected = await read(io);
  assert.equal(selected.campaign.talents.sword, 1);
  assert.equal((await main()).qi, saved.qi);
  step('talents', { lit: lit.campaign.talents, reset: reset.campaign.talents, selected: selected.campaign.talents,
    marks: selected.marks, readOnlyReward: selected.marks === record.marks });
  await use(action('close-leaf'));
  await use(action('acts'));
  await use('[data-act="1"]');
  await at(story).waitFor();
  await use('[data-avg=skip]');
  await at(story).waitFor({ state: 'detached' });
  assert.deepEqual(await read(io), selected);
  step('story-skip', { noReward: true });
  await io.lifecycle('pageshow');
}

async function campaign(io) {
  await observe(io);
  await io.snap('entry');
  await io.use('[data-cave-entry]');
  await io.at(map).waitFor();
  await io.snap('campaign');
  assert.equal(await io.raw(bookKey), null);
  await drill(io);
  await battle(io, 1, 'opening');
  await coverage(io);
  await build(io, 0, 'camp', 'petal');
  await rally(io);
  await build(io, 1, 'sword', 'pair');
  await build(io, 3, 'cannon');
  await cast(io, 'hero', 643, 353, 'hero');
  assert((await io.state()).links >= 2);
  await early(io);
  await io.use(action('speed'));
  await see(io, 'speed', 2);
  await paint(io, 'paint');
  await cast(io, 'summon', 483, 156, 'clones');
  await cast(io, 'meteor', 332, 190, 'meteor');
  assert(await io.at(action('meteor')).isDisabled());
  assert(await io.at(action('summon')).isDisabled());
  const orders = [
    [4, 'rune', 1], [3, 'cannon', 2], [3, 'cannon', 3], [3, 'cannon', 4, 0, 'branch'],
    [4, 'rune', 2], [4, 'rune', 3], [4, 'rune', 4, 0], [8, 'sword', 1], [1, 'sword', 2],
  ];
  let before, lastWave = 0, evolved = false;
  const start = performance.now();
  while (performance.now() < start + 180_000) {
    const now = await io.state();
    if (now.phase !== 'playing') break;
    if (now.wave !== lastWave) {
      lastWave = now.wave;
      io.step('wave-' + now.wave, { tick: now.tick, qi: now.qi, hp: now.hp, towers: now.towers, links: now.links,
        early: now.early, bonus: now.bonus });
      if (now.wave === 3) {
        await io.snap('combat');
        await cast(io, 'summon', 210, 168);
      }
      if (now.wave === 6) {
        await io.lifecycle('pagehide');
        before = await io.main();
        await io.snap('chief');
      }
    }
    if (!evolved && now.towers.some(t => t[2] === 4)) {
      evolved = true;
      await io.snap('fourth');
    }
    if (await buy(io, orders, now.qi)) continue;
    if (await io.at(action('early') + ':enabled').isVisible()) {
      await early(io);
      continue;
    }
    await wait(135);
  }
  assert(before && evolved, 'Missing final wave or fourth-tier tower');
  await win(io, before);
  io.info.ink = await io.page.evaluate(() => window.__valleyInk);
}

// The higher-map lane is *not* a claim of live unlocks. Enter it with a
// separate, checksummed synthetic companion record from the isolated profile.
// Do not patch a running battle, its results, the V21 bytes, or the store.
async function seedBook(io, legacy) {
  const stamp = text => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  const s = await io.main();
  const owner = [s.reincarnationCount + 1, s.lives?.start ?? 1, s.ascensionCount,
    s.idleClock?.seed ?? s.lastSavedAt >>> 0, stamp(await io.raw(mainKey + ':beforeReplace') ?? '')].join(':');
  const page = legacy ? {
    version: 1, owner, attempts: 2, wins: 1, marks: 4, act: 1, bestWave: 6,
    score: 6020000, bestSize: 5, layout: [['spring', 0, 1]],
  } : {
    version: 2, owner, attempts: 4, wins: 4, marks: 32, act: 2, bestWave: 0,
    score: 0, bestSize: 5, layout: [],
    campaign: { stars: [3, 3, 3, 3, 0], talents: { camp: 0, sword: 3, cannon: 3, rune: 3, seal: 3 }, endlessBest: 0 },
  };
  assert.equal(await io.raw(bookKey), null);
  const packed = JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) });
  await io.page.evaluate(([k, data]) => localStorage.setItem(k, data), [bookKey, packed]);
  io.step('synthetic-book', { version: page.version, marks: page.marks, campaign: page.campaign, sha256: hash(packed) });
  return packed;
}

async function withdraw(io) {
  await io.use(action('menu'));
  await io.use(action('withdraw'));
  await io.use(action('campaign'));
  await io.at(map).waitFor();
}

async function high(io) {
  const fixture = await seedBook(io, false);
  await open(io);
  await io.snap('unlocked');
  // Show the other three theaters, including two simultaneous foe kinds on
  // the third map. Abandon before certification; these maps earn no reward.
  for (const [level, name] of [[2, 'bridge'], [3, 'lava'], [4, 'bone']]) {
    await battle(io, level, name);
    if (level === 3) {
      await build(io, 0, 'rune');
      await build(io, 1, 'sword');
      await build(io, 10, 'sword');
      await early(io);
      await io.page.waitForFunction(() => {
        const data = document.querySelector('[data-formation]').dataset;
        return /crow/.test(data.monsters) && /golem/.test(data.monsters) && +data.tick >= 158;
      });
      const clash = await io.state();
      await io.snap('flying', 0);
      io.step('armor-and-air', { wave: clash.wave, monsters: clash.monsters, tick: clash.tick });
    }
    await withdraw(io);
    assert.equal(await io.raw(bookKey), fixture);
  }
  await battle(io, 5, 'dragon');
  await build(io, 0, 'rune');
  await build(io, 1, 'sword');
  await build(io, 3, 'rune');
  await build(io, 2, 'cannon');
  await cast(io, 'hero', 508, 374);
  await early(io);
  await io.use(action('speed'));
  await see(io, 'speed', 2);
  const orders = [
    [1, 'sword', 2], [1, 'sword', 3], [1, 'sword', 4, 0],
    [0, 'rune', 2], [0, 'rune', 3], [0, 'rune', 4, 0],
    [3, 'rune', 2], [3, 'rune', 3], [3, 'rune', 4, 1],
    [2, 'cannon', 2], [2, 'cannon', 3], [2, 'cannon', 4, 1],
    [6, 'rune', 1], [6, 'rune', 2], [6, 'rune', 3], [6, 'rune', 4, 1],
    [7, 'sword', 1], [7, 'sword', 2], [7, 'sword', 3], [7, 'sword', 4, 0],
  ];
  const start = performance.now();
  let last = 0, sealed = false, castle = false;
  while (performance.now() < start + 210_000) {
    const s = await io.state();
    if (s.phase !== 'playing') break;
    if (s.wave !== last) {
      last = s.wave;
      io.step('dragon-' + last, { wave: s.wave, tick: s.tick, hp: s.hp, towers: s.towers, qi: s.qi });
    }
    if (s.sealed && /lord/.test(s.monsters) && !sealed) {
      sealed = true;
      io.step('seal', { tick: s.tick, wave: s.wave, monsters: s.monsters, sealed: s.sealed,
        seals: s.seals, summons: s.summons, hp: s.hp });
      await io.snap('seal', 0);
    }
    if (s.seals > 1 && /lord/.test(s.monsters) && !castle) {
      castle = true;
      await io.snap('lord', 0);
    }
    if (await buy(io, orders, s.qi)) continue;
    if (s.wave > 1 && await io.at(action('meteor') + ':enabled').isVisible()) {
      await cast(io, 'meteor', 434, 341);
      continue;
    }
    if (s.tick > 160 && await io.at(action('summon') + ':enabled').isVisible()) {
      await cast(io, 'summon', 512, 376);
      continue;
    }
    if (await io.at(action('early') + ':enabled').isVisible()) {
      await early(io);
      continue;
    }
    await wait(155);
  }
  const ended = await io.state();
  assert.equal(ended.wave, 8);
  assert(sealed && ended.seals > 0 && ended.summons > 0);
  io.step('dragon-finish', ended);
  if (ended.phase === 'won') {
    await io.at(story + '[data-ready=true]').waitFor();
    await io.snap('third-act');
    await io.use('[data-avg=skip]');
    await io.at(story).waitFor({ state: 'detached' });
    await io.use(action('campaign'));
    await io.at('[data-stage=endless][data-locked=false]').waitFor();
    await io.snap('endless');
    await io.use('[data-stage=endless]');
    await io.use(action('start-stage'));
    await see(io, 'stage', 5);
    await early(io);
    await see(io, 'wave', 1);
    io.step('endless', { started: true });
  } else {
    await io.snap('fallen');
    assert.fail('The fifth gate fell before the endless route could be verified');
  }
  io.info.ink = await io.page.evaluate(() => window.__valleyInk);
}

export const cases = { entry, campaign, high };
