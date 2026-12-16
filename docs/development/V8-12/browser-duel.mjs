// Supplemental production route: fresh browser -> synthetic foundation save ->
// world map -> arena ladder or the ordinary tower. No substitute renderer, clock or visibility flag.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { preview } from 'vite';
import { connect, digest, mainKey } from './browser-profile.mjs';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const { chromium } = require(pw);
const dist = resolve(process.env.V8_DIST || 'dist');
const dir = await mkdtemp(join(tmpdir(), 'v812-duel-'));
const tower = process.argv.includes('--tower');
const baseline = process.argv.includes('--base');
const scene = tower ? 'tower' : 'duel';
const selector = tower ? '[data-ink=canvas]' : '.duel-canvas';
const report = { phase: 'supplement', scene, baseline, node: process.version, playwright: require(pw + '/package.json').version,
  html: digest(await readFile(join(dist, 'index.html'))), profiles: [], errors: [], warnings: [] };
const server = await preview({ configFile: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
console.log('evidence', dir);

async function check(phone) {
  const io = await connect(chromium, { phone, origin, dir, report });
  const { page, at, use, hub, windowState, step, snap } = io;
  try {
    page.setDefaultTimeout(4500);
    await page.goto(origin);
    await hub();
    await page.waitForFunction(k => !!localStorage.getItem(k), mainKey);
    const state = await io.main();
    assert.equal(state.schemaVersion, 21);
    assert.equal(state.realmIndex, 0);
    const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
    Object.assign(state, { realmIndex: 2, spirit: 100, spiritStones: 1200, soundEnabled: false,
      sceneIntrosSeen: systems, unlockedSystems: systems, caveLeylines: [] });
    await page.addInitScript(({ key, seed }) => {
      if (sessionStorage.duelMode) {
        localStorage.setItem(key, JSON.stringify({ ...seed, lastSavedAt: Date.now() }));
        localStorage.setItem('wendao:ink-power', sessionStorage.duelMode);
      }
    }, { key: mainKey, seed: state });
    const modes = baseline ? [['rich', 2]] : [['rich', 2], ['eco', 1.25], ['still', 1]];
    for (const [mode, cap] of modes) {
      await page.evaluate(mode => { sessionStorage.duelMode = mode; }, mode);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await hub();
      if (!baseline) await at('html[data-ink-power=' + mode + ']').waitFor({ state: 'attached' });
      if (tower) {
        await use('[data-hub-entry=combat]');
        await use('[data-guide=tower-enter]');
      } else {
        await use('[data-hub-entry=world]');
        await at('[data-world-map]').waitFor();
        if (await at('[data-world-skip]').isVisible()) await use('[data-world-skip]');
        const arena = at('[data-world-landmark=arena]');
        await arena.scrollIntoViewIfNeeded();
        await use(arena);
        await at('[data-world-chosen=arena]').waitFor();
        await use('[data-world-go]');
        await use('[data-guide=arena-ladder]');
      }
      await at(selector).waitFor();
      await page.waitForFunction(key => window.__inkFrames.draws[key]?.length > 3, scene);
      const sample = () => page.evaluate(({ scene, selector }) => {
        const c = document.querySelector(selector), m = window.__inkFrames;
        const r = c.getBoundingClientRect();
        const tick = c.closest('[data-ink-duel]')?.dataset.tick;
        return { at: performance.now(), frames: m.draws[scene].length, hidden: document.hidden,
          hiddenDraws: m.hiddenDraws, hiddenTicks: m.hiddenTicks, pending: m.pending, width: c.width, height: c.height,
          tick: tick === undefined ? null : Number(tick), css: [r.width, r.height], dpr: devicePixelRatio };
      }, { scene, selector });
      const a = await sample();
      await wait(1320);
      const b = await sample();
      await windowState('minimized');
      await wait(150);
      const c = await sample();
      await wait(650);
      const d = await sample();
      await windowState('normal');
      await wait(310);
      const e = await sample();
      const fps = (b.frames - a.frames) * 1000 / (b.at - a.at);
      const tickRate = a.tick === null ? null : (b.tick - a.tick) * 1000 / (b.at - a.at);
      step(scene + '-' + mode, { css: a.css, dpr: a.dpr, pixels: [a.width, a.height],
        ...(tickRate !== null && { ticksPerSec: +tickRate.toFixed(1), hiddenTicks: d.tick - c.tick }),
        frames: b.frames - a.frames, ms: Math.round(b.at - a.at), fps: +fps.toFixed(1),
        hiddenMs: Math.round(d.at - c.at), hiddenDraws: d.hiddenDraws - b.hiddenDraws,
        pending: d.pending, resumed: e.frames - d.frames });
      assert(c.hidden && d.hidden && !e.hidden);
      assert.equal(d.hiddenDraws, b.hiddenDraws);
      assert.equal(d.frames, c.frames);
      if (!baseline) assert.equal(d.pending, 0);
      assert(e.frames > d.frames);
      assert(a.width <= a.css[0] * Math.min(a.dpr, cap) + 1);
      if (tower) {
        assert(a.height <= a.css[1] * Math.min(a.dpr, cap) + 1);
        assert.equal(d.tick, c.tick);
        assert(tickRate > 105 && tickRate < 133, 'simulation is not 120 Hz: ' + tickRate);
      }
      assert(fps > 2 && fps <= (mode === 'rich' ? 62 : 32));
      if (mode === 'eco' || baseline) await snap(scene + '-' + mode);
      if (tower && !baseline && mode === 'eco') {
        await use('[data-ink=pause]');
        await at('dialog[open]').waitFor();
        const quiet = await sample();
        await wait(140);
        assert.equal((await sample()).tick, quiet.tick);
        assert.equal((await sample()).pending, 0);
        await use('[data-ink=resume]');
        await page.waitForFunction(tick => Number(document.querySelector('[data-ink-duel]').dataset.tick) > tick, quiet.tick);
        step('tower-pause-resume', { tick: quiet.tick, resumed: (await sample()).tick });
      }
    }
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(0, 600));
    throw error;
  } finally { await io.close(); }
}

try {
  for (const phone of [true, false]) await check(phone);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await writeFile(join(dir, 'duel.json'), JSON.stringify(report, null, 2) + '\n');
  await server.close();
}
