// Playwright forces foreground emulation on its main session. Use a disposable
// Chromium profile and its own page session so hidden means an actual background tab.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { preview } from 'vite';
const [dist, fixture, native] = process.argv.slice(2);
const server = await preview({
  configFile: false,
  publicDir: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 },
});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const profile = mkdtempSync(join(tmpdir(), 'relic-check-'));
const child = spawn(
  process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--disable-background-networking',
    '--disable-sync',
    '--no-first-run',
    '--no-default-browser-check',
    '--user-data-dir=' + profile,
    '--remote-debugging-port=0',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const sockets = [];
async function connect(url) {
  const ws = new WebSocket(url);
  sockets.push(ws);
  await once(ws, 'open');
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  });
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
}
try {
  let port;
  for (let n = 0; n < 180 && !port; n++) {
    await wait(200);
    try {
      port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    } catch {}
  }
  assert(port);
  const local = 'http://127.0.0.1:' + port;
  const tab = (await (await fetch(local + '/json/list')).json()).find((x) => x.type === 'page');
  const send = await connect(tab.webSocketDebuggerUrl);
  const evaluate = async (expression) =>
    (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  const until = async (expr) => {
    for (let i = 0; i < 160; i++) {
      if (await evaluate(expr)) return;
      await wait(150);
    }
    throw Error(
      expr +
        ' ' +
        JSON.stringify(
          await evaluate('[document.visibilityState,window.count,document.body.innerText.slice(-260)]'),
        ),
    );
  };
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `if(location.origin===${JSON.stringify(origin)})localStorage.setItem("wendao_changsheng_save_v1",${JSON.stringify(readFileSync(fixture, 'utf8'))})`,
  });
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      mobile: width === 390,
      deviceScaleFactor: 1,
    });
    await send('Page.bringToFront');
    await send('Page.navigate', { url: origin });
    await until('!document.hidden');
    await until("document.querySelector('[data-hub-entry=dock-gear]')?.offsetWidth");
    await evaluate("document.querySelector('[data-hub-entry=dock-gear]').click()");
    await until('document.querySelector(".zz")?.offsetWidth');
    if (native) await evaluate("document.querySelector('.zz [aria-label=重看本步指引]').click()");
    else {
      await evaluate("document.querySelector('.scene-info-btn').click()");
      await until("document.querySelector('[data-course=grow]')?.offsetWidth");
      await evaluate("document.querySelector('[data-course=grow]').click()");
    }
    await until("document.querySelector('.sd-spot-frame')?.offsetWidth");
    await evaluate(
      'window.count=0;requestAnimationFrame(function loop(){count++;requestAnimationFrame(loop)})',
    );
    await until('count>2');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: false });
    await send('Target.activateTarget', { targetId });
    await until('document.hidden');
    await wait(320);
    const start = await evaluate('count');
    await wait(1100);
    const hidden = await evaluate('[document.hidden,count]');
    await send('Target.closeTarget', { targetId });
    await until('!document.hidden && count>' + start);
    if (!native)
      await until("!document.querySelector('.sd-spot-frame,.guide-spotlight,[data-lesson-outcome]')");
    const resumed = await evaluate('count');
    console.log(JSON.stringify({ width, height, start, hidden, resumed }));
    assert.deepEqual(hidden, [true, start]);
  }
} finally {
  for (const socket of sockets) socket.close();
  if (child.exitCode === null) {
    const gone = once(child, 'exit');
    child.kill();
    await gone;
  }
  rmSync(profile, { force: true, recursive: true, maxRetries: 5 });
  await server.close();
}
