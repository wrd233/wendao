// Playwright's normal contexts emulate foreground focus. Use a fresh local
// Chrome with no default emulation for a real hidden/visible cycle. Do not
// redefine document.hidden, dispatch synthetic events or change the clock.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { grip } from './hands.mjs';

async function ephemeral(chromium, origin, visit) {
  const profile = await mkdtemp(join(tmpdir(), 'wendao-lifecycle-'));
  const child = spawn(process.env.CHROME || chromium.executablePath(), [
    '--headless', '--disable-gpu', '--disable-component-update', '--disable-default-apps',
    '--no-default-browser-check', '--disable-background-networking', '--no-first-run',
    '--disable-dev-shm-usage', '--no-sandbox', '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore' });
  const exit = once(child, 'exit');
  let browser;
  try {
    let port;
    for (let i = 0; i < 160 && !port && child.exitCode === null; i++) {
      const text = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      port = Number(text.split('\n')[0]);
      if (!port) await delay(50);
    }
    assert(port > 0 && port < 65536, 'No new isolated Chromium');
    browser = await chromium.connectOverCDP('http://127.0.0.1:' + port, { noDefaults: true });
    const context = browser.contexts()[0], p = context.pages()[0];
    assert.equal(p.url(), 'about:blank');
    const errors = [];
    p.on('pageerror', err => errors.push(err.message));
    p.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    const cdp = await context.newCDPSession(p);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    p.setDefaultTimeout(12000);
    await p.goto(origin);
    await p.locator('.peak-combat').click();
    await p.locator('[data-form=blade]').click();
    await p.locator('[data-guide=tower-enter]').click();
    await p.waitForFunction(() => +document.querySelector('[data-ink-duel]')?.dataset.tick > 1);
    const result = await visit(p, cdp);
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await browser?.close();
    if (child.exitCode === null) child.kill();
    await exit;
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function suspend(p, cdp, key) {
  const trace = await p.evaluateHandle(id => {
    const log = [];
    document.addEventListener('visibilitychange', e => {
      const state = JSON.parse(localStorage.getItem(id));
      log.push({ visible: !document.hidden, trusted: e.isTrusted, t: Math.round(performance.now()),
        phase: document.querySelector('[data-tower-flow]')?.dataset.towerFlow,
        tick: +document.querySelector('[data-ink-duel]')?.dataset.tick,
        best: state.bestTowerWave, bouts: state.towerInk.bouts });
    });
    return log;
  }, key);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await delay(1500);
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await p.bringToFront();
  await p.waitForFunction(() => document.visibilityState === 'visible');
  const events = await trace.jsonValue();
  await trace.dispose();
  assert.deepEqual(events.map(e => [e.trusted, e.visible]), [[true, false], [true, true]], JSON.stringify(events));
  const [out, back] = events;
  assert(back.t - out.t >= 1400, JSON.stringify(events));
  assert.deepEqual([back.phase, back.tick, back.best, back.bouts], [out.phase, out.tick, out.best, out.bouts]);
  return events;
}

export async function visibility(chromium, origin, key) {
  const live = await ephemeral(chromium, origin, async (p, cdp) => {
    const hand = await grip(p);
    try {
      await hand.press();
      await hand.steer();
      await p.locator('[data-ink=stick][data-moving=true]').waitFor();
      const events = await suspend(p, cdp, key);
      await p.locator('[data-ink=stick][data-moving=false][data-active=false]').waitFor();
      await hand.release();
      assert.equal(events[0].phase, 'running');
      return events;
    } finally { await hand.detach(); }
  });
  const bridge = await ephemeral(chromium, origin, async (p, cdp) => {
    await p.waitForFunction(() => !!document.querySelector('[data-tower-flow=passing][data-tower-floor="1"]'),
      null, { polling: 40 });
    const events = await suspend(p, cdp, key);
    assert.deepEqual([events[0].phase, events[0].best, events[0].bouts], ['passing', 1, 1]);
    await p.waitForFunction(id => JSON.parse(localStorage.getItem(id)).towerInk.bouts === 2, key);
    const resume = await p.evaluate(() => Math.round(performance.now()));
    assert(resume - events[1].t > 200, 'Bridge advanced in background');
    return { events, remaining: resume - events[1].t };
  });
  return { live, bridge };
}
