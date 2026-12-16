// From the repository root: PW_PATH=/path/to/playwright CHROME=/path/to/chrome
// node docs/development/V8-08/acoustic-audit.mjs. See ACOUSTIC_AUDIT.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = await mkdtemp(join(process.env.V8_TMP || tmpdir(), 'v808-acoustic-'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const failures = [], origin = 'http://127.0.0.1:3808/';
const report = { node: process.version, platform: process.platform + '-' + process.arch,
  vite: require('vite/package.json').version, playwright: require(pw + '/package.json').version,
  inputs: {}, waves: {}, runs: [], lifecycle: {}, failures };
console.log('Evidence:', out);

// Compile both entries independently. A static import in the offline harness
// must not accidentally change how the production facade fetches its DSP.
async function bundle(input) {
  const { output } = await build({
    root, configFile: false, publicDir: false, logLevel: 'error',
    build: { write: false, rollupOptions: { input: join(root, input), preserveEntrySignatures: 'strict' } },
  });
  const scripts = output.filter(x => x.type === 'chunk');
  for (const file of scripts.flatMap(x => x.moduleIds).filter(id => id.startsWith(root))) {
    report.inputs[relative(root, file)] = sha(await readFile(file));
  }
  const dsp = scripts.find(x => x.moduleIds.some(id => id.endsWith('/src/audio/soundscape.ts')));
  assert(dsp, 'Missing production DSP');
  const entry = scripts.find(x => x.isEntry);
  return { entry: entry.fileName, dsp: dsp.fileName, files: new Map(scripts.map(x => [x.fileName, x.code])) };
}

// Native API observer, installed only on an empty page running the real facade.
// No sink, timing, gain or constructor arguments are changed by the probe.
function observe() {
  const outputs = new Map(), contexts = [], pending = new Set();
  let graphHigh = 0, random = 0;
  const original = Math.random;
  Math.random = function () {
    if (new Error().stack.includes('/assets/')) random++;
    return original();
  };
  window.AudioContext = new Proxy(AudioContext, {
    construct(target, args) {
      const ctx = Reflect.construct(target, args);
      contexts.push(ctx);
      return ctx;
    },
  });
  const { connect, disconnect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (to) {
    const ret = Reflect.apply(connect, this, arguments);
    const edges = outputs.get(this) ?? new Set();
    outputs.set(this, edges.add(to));
    graphHigh = Math.max(graphHigh, outputs.size);
    return ret;
  };
  AudioNode.prototype.disconnect = function (to) {
    const ret = Reflect.apply(disconnect, this, arguments);
    if (typeof to === 'object') outputs.get(this)?.delete(to);
    else outputs.delete(this);
    if (!outputs.get(this)?.size) outputs.delete(this);
    return ret;
  };
  for (const suffix of ['Interval', 'Timeout']) {
    const schedule = window['set' + suffix], clear = window['clear' + suffix];
    window['set' + suffix] = function (fn, delay, ...args) {
      if (!new Error().stack.includes('/assets/')) return Reflect.apply(schedule, this, arguments);
      const id = schedule(function (...rest) {
        if (suffix === 'Timeout') pending.delete(id);
        return Reflect.apply(fn, this, rest);
      }, delay, ...args);
      pending.add(id);
      return id;
    };
    window['clear' + suffix] = function (id) { pending.delete(id); return clear(id); };
  }
  window.graph = () => ({
    states: contexts.map(ctx => ctx.state), graphHigh, connected: outputs.size,
    timers: pending.size, random,
    byType: [...outputs.keys()].reduce((acc, node) => {
      const key = node.constructor.name;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {}),
  });
  window.setHidden = hidden => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };
}

async function isolate(browser, app, html, action) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
  try {
    const page = await ctx.newPage(), requests = [];
    page.setDefaultTimeout(7000);
    page.on('pageerror', e => failures.push(e.message));
    page.on('console', msg => {
      if (['warning', 'error'].includes(msg.type())) failures.push(msg.type() + ': ' + msg.text());
    });
    // Route exclusively in memory; no socket, user browser profile or save.
    await ctx.route('**/*', route => {
      const url = route.request().url();
      if (url === origin) return route.fulfill({ contentType: 'text/html', body: html });
      if (url.startsWith(origin) && app.files.has(url.slice(origin.length))) {
        const key = url.slice(origin.length);
        requests.push(key);
        return route.fulfill({ contentType: 'text/javascript', body: app.files.get(key) });
      }
      failures.push('Unexpected URL: ' + url);
      return route.abort();
    });
    return await action(page, requests);
  } finally { await ctx.close(); }
}

async function lifecycle(browser) {
  const app = await bundle('src/audio/inkSynth.ts');
  assert.notEqual(app.entry, app.dsp, 'DSP fetched with cold facade');
  const html = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
    <button id="mute" data-ink-mute>声音</button><button id="strike">弹反</button>
    <script type="module">
    import { inkSynth as ink } from '/${app.entry}';
    window.cleanup = ink.bind();
    window.ink = ink;
    ink.setScene('rain');
    ink.playCrit();
    document.getElementById('mute').onclick = () => { ink.enabled = !ink.enabled; };
    document.getElementById('strike').onclick = () => ink.playParry();
    </script>`;
  await isolate(browser, app, html, async (page, requests) => {
    await page.addInitScript(observe);
    await page.goto(origin);
    const snapshot = async name => {
      const snap = await page.evaluate(() => window.graph());
      snap.dspRequests = requests.filter(k => k === app.dsp).length;
      report.lifecycle[name] = snap;
      if (snap.random) failures.push(name + ': game random stream');
      return snap;
    };
    const idle = async (name, state) => {
      await page.waitForTimeout(240); // 35 ms fade + 60 ms retirement, plus scheduling slack
      const snap = await snapshot(name);
      assert.deepEqual(snap.states, state ? [state] : []);
      assert.equal(snap.dspRequests, state ? 1 : 0);
      assert.equal(snap.connected, 0, name + ': graph not disconnected');
      assert.equal(snap.timers, 0, name + ': timer leak');
    };
    const awake = async name => {
      await page.waitForFunction(() => window.graph().connected > 0 && window.graph().states.includes('running'));
      const snap = await snapshot(name);
      assert.deepEqual(snap.states, ['running']);
      assert.equal(snap.dspRequests, 1);
    };
    await idle('cold');
    await page.click('#mute');
    await page.click('#strike');
    await idle('muteTap');
    await page.click('#mute');
    await awake('opened');
    await page.click('#strike');
    await page.evaluate(() => {
      for (const scene of ['mountain', 'snow', 'blade', 'market', 'battle', 'stars', 'kiln']) window.ink.setScene(scene);
      window.ink.setDialogue(true);
    });
    const busy = await snapshot('rapidSwitch');
    assert(busy.byType.ConvolverNode <= 4 && busy.byType.AudioBufferSourceNode <= 19);
    // Old convolution sends include a tail plus a reclamation interval.
    await page.waitForTimeout(2300);
    await awake('afterSwitch');
    const resting = report.lifecycle.afterSwitch.byType;
    assert.equal(resting.ConvolverNode, 1, 'obsolete room');
    assert.equal(resting.BiquadFilterNode, 4, 'retired bed filters');
    await page.evaluate(() => window.setHidden(true));
    await idle('background', 'suspended');
    await page.evaluate(() => { window.setHidden(false); window.ink.setDialogue(false); });
    await awake('foreground');
    await page.click('#mute');
    await idle('muted', 'suspended');
    await page.click('#mute');
    await awake('reopened');
    await page.evaluate(() => window.ink.setMix({ ambient: 0, music: 0, effects: 0 }));
    await idle('zeroMix', 'suspended');
    await page.evaluate(() => window.cleanup());
    await idle('unmounted', 'closed');
  });
}

async function wav(name, data) {
  assert.match(name, /^[a-z0-9-]+$/);
  const pcm = Buffer.from(data, 'base64'), header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
  header.writeUInt32LE(48000, 24); header.writeUInt32LE(192000, 28);
  header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  const bytes = Buffer.concat([header, pcm]);
  report.waves[name] = { bytes: bytes.length, sha256: sha(bytes) };
  await writeFile(join(out, name + '.wav'), bytes);
}

let browser;
try {
  browser = await require(pw).chromium.launch({
    headless: true, executablePath: process.env.CHROME || undefined,
    args: ['--mute-audio', '--disable-background-networking', '--autoplay-policy=user-gesture-required'],
  });
  report.browser = browser.version();
  const app = await bundle('docs/development/V8-08/acoustic-render.mjs');
  for (const rate of [48000, 44100]) {
    await isolate(browser, app, '<!doctype html><link rel="icon" href="data:,">', async page => {
      await page.exposeFunction('publishWav', wav);
      await page.goto(origin);
      const result = await page.evaluate(async ({ entry, rate, save }) =>
        (await import(entry)).render(rate, save), { entry: '/' + app.entry, rate, save: process.env.V8_WAV === '1' });
      report.runs.push(result);
      failures.push(...result.failures.map(text => rate + ': ' + text));
      const rows = Object.values(result.rows);
      console.log({ rate, renders: rows.length, peak: Math.max(...rows.map(x => x.peak)),
        maxDC: Math.max(...rows.map(x => x.maxDC)), maxStep: Math.max(...rows.map(x => x.maxStep)),
        separationDb: result.headroomDb, dialogueDb: result.dialogueDb,
        accepted: result.accepted, attempts: result.attempts, failures: result.failures });
    });
  }
  assert(report.waves.audition, 'No safe listening extract produced');
  await writeFile(join(out, 'audition.txt'), '48 kHz · 16 bit · Stereo\n' +
    report.runs[0].playlist.map(([t, event]) => t.toFixed(2) + ' s  ' + event).join('\n') + '\n');
  await lifecycle(browser);
  console.log('Context / connected outputs / timers / DSP requests:',
    Object.fromEntries(Object.entries(report.lifecycle).map(([k, x]) =>
      [k, [x.states.join(',') || '-', x.connected, x.timers, x.dspRequests]])));
} catch (error) {
  failures.push(String(error.stack ?? error));
} finally {
  await browser?.close();
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
assert.deepEqual(failures, [], 'Audio verification failed; see ' + out + '/report.json');
console.log('PASS');
