// Chrome Headless, no inherited profile. A pipe stays local; no debugging port.
// Synthetic focus from automation frameworks masks real tab visibility changes.
import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

export async function isolatedChrome(exe, run) {
  await access(exe, 1);
  const profile = await mkdtemp(join(tmpdir(), 'v808-life-'));
  const child = spawn(exe, [
    '--headless=new', '--mute-audio', '--remote-debugging-pipe', '--user-data-dir=' + profile,
    '--disable-background-networking', '--disable-extensions', '--no-default-browser-check',
    '--no-first-run', '--disable-sync', '--password-store=basic', '--use-mock-keychain', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  await once(child, 'spawn');
  const done = once(child, 'exit');
  const waiting = new Map(), listeners = new Map();
  let id = 0, buffer = '';
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    for (let i; (i = buffer.indexOf('\0')) !== -1;) {
      const response = JSON.parse(buffer.slice(0, i));
      buffer = buffer.slice(i + 1);
      if (!response.id) {
        listeners.get(response.sessionId)?.(response.method, response.params);
        continue;
      }
      if (!waiting.has(response.id)) continue;
      const { resolve, reject, timer } = waiting.get(response.id);
      clearTimeout(timer);
      waiting.delete(response.id);
      if (response.error) reject(new Error(response.error.message));
      else resolve(response.result);
    }
  });
  const call = (method, params, sessionId) => new Promise((resolve,reject) => {
    const mid = ++id;
    const timer = setTimeout(() => { waiting.delete(mid); reject(new Error(method + ' timeout')); }, 15000);
    waiting.set(mid, { resolve, reject, timer });
    child.stdio[3].write(JSON.stringify({ id: mid, method, params, sessionId }) + '\0');
  });
  try {
    return await run({ call, listeners });
  } finally {
    await call('Browser.close').catch(() => child.kill());
    await done;
    await rm(profile, { recursive: true, force: true });
  }
}


export async function until(label, fn, ms = 7000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await fn();
    if (value) return value;
    await delay(32);
  }
  throw new Error('timeout: ' + label);
}

// Forward native operations and returned values unchanged. Don't touch the
// application, clock, random stream or graph. Track ramps on GainNodes, not
// oscillators whose pitches might happen to glide for the same duration.
function observe() {
  const probe = window.v808Audio = { visibility: [], gestures: [], ramps: [] };
  for (const key of ['click', 'pointerdown', 'keydown']) addEventListener(key, event => {
    if (event.isTrusted) probe.gestures.push([key, event.pointerType || event.key, Math.round(performance.now())]);
  }, true);
  document.addEventListener('visibilitychange', event => {
    probe.visibility.push([document.visibilityState, event.isTrusted]);
  });
  const gains = new WeakMap(), previous = new WeakMap();
  const make = BaseAudioContext.prototype.createGain;
  BaseAudioContext.prototype.createGain = function (...args) {
    const node = make.apply(this, args);
    gains.set(node.gain, this);
    return node;
  };
  const ramp = AudioParam.prototype.linearRampToValueAtTime;
  AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
    const result = ramp.call(this, value, time);
    const ctx = gains.get(this);
    if (ctx) {
      const next = +value.toFixed(4), from = previous.get(this);
      probe.ramps.push([Math.round((time - ctx.currentTime) * 1000), next, from ?? null]);
      previous.set(this, next);
    }
    return result;
  };
}

export async function open({ call, listeners }, run, origin, save, query) {
  const { browserContextId } = await call('Target.createBrowserContext', { disposeOnDetach: true });
  const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => call(method, params, sessionId);
  const read = async (fn, ...args) => {
    const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
    const result = await page('Runtime.evaluate', { expression, userGesture: false, returnByValue: true });
    assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description);
    return result.result.value;
  };
  const paths = new Map(), sinks = new Set(), outputs = new Set(), active = new Map();
  const { requests, problems, lifecycle, nodes } = run;
  listeners.set(sessionId, (key, event) => {
    if (key === 'Page.frameNavigated' && !event.frame.parentId) {
      // Reload invalidates CDP's graph handles; the old lifecycle stays recorded.
      active.clear(); sinks.clear(); outputs.clear();
    } else if (key === 'Network.requestWillBeSent') {
      const url = new URL(event.request.url);
      if (['blob:', 'data:'].includes(url.protocol)) return;
      if (url.origin !== origin) problems.push(['unexpected-origin', url.origin]);
      paths.set(event.requestId, url.pathname);
      requests.push(url.pathname);
    } else if (key === 'Network.responseReceived' && event.response.status >= 400) {
      problems.push([event.response.status, paths.get(event.requestId)]);
    } else if (key === 'Network.loadingFailed') {
      (event.canceled ? run.cancelled : problems).push([paths.get(event.requestId), event.errorText]);
    } else if (key === 'Runtime.exceptionThrown') {
      problems.push([key, event.exceptionDetails.exception?.description ?? event.exceptionDetails.text]);
    } else if (key === 'Runtime.consoleAPICalled' && ['error','warning'].includes(event.type)) {
      problems.push([event.type, event.args.map(a => a.value ?? a.description).join(' ').slice(0, 250)]);
    } else if (key === 'Log.entryAdded' && ['error','warning'].includes(event.entry.level)) {
      problems.push([event.entry.level, event.entry.text]);
    } else if (key === 'WebAudio.contextCreated' || key === 'WebAudio.contextChanged') {
      const { contextId, contextState, sampleRate } = event.context;
      lifecycle.push([key.split('.')[1], contextState, sampleRate]);
      active.set(contextId, contextState);
    } else if (key === 'WebAudio.contextWillBeDestroyed') {
      lifecycle.push(['destroyed']);
      active.delete(event.contextId);
    } else if (key === 'WebAudio.audioNodeCreated') {
      const { nodeType, nodeId } = event.node;
      nodes[nodeType] = (nodes[nodeType] || 0) + 1;
      if (nodeType === 'AudioDestination' || nodeType === 'AudioDestinationNode') sinks.add(nodeId);
    } else if (key === 'WebAudio.nodesConnected' && sinks.has(event.destinationId)) {
      outputs.add(event.sourceId);
    } else if (key === 'WebAudio.nodesDisconnected' && (!event.destinationId || sinks.has(event.destinationId))) {
      outputs.delete(event.sourceId);
    } else if (key === 'WebAudio.audioNodeWillBeDestroyed') {
      outputs.delete(event.nodeId);
    }
  });
  const { touch, width, height } = run;
  for (const domain of ['Page','Runtime','Log','Network','WebAudio']) await page(domain + '.enable');
  await page('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: touch ? 2 : 1, mobile: touch, screenWidth: width, screenHeight: height,
  });
  await page('Emulation.setTouchEmulationEnabled', { enabled: touch });
  await page('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observe.toString() + ')()' });
  const seed = save?.length && await page('Page.addScriptToEvaluateOnNewDocument', {
    source: 'if(location.origin===' + JSON.stringify(origin) + ')for(const [k,v] of ' + JSON.stringify(save) + ')localStorage.setItem(k,v)',
  });
  await page('Page.navigate', { url: origin + '/' + query });
  const ready = selector => until(selector, () => read(s => !!document.querySelector(s)?.getClientRects().length, selector));
  await ready('.hub-mountain');
  if (seed) await page('Page.removeScriptToEvaluateOnNewDocument', seed);
  const audio = async () => {
    const times = [];
    for (const [contextId, state] of active) {
      if (state !== 'closed') {
        const { realtimeData } = await page('WebAudio.getRealtimeData', { contextId });
        times.push([state, +realtimeData.currentTime.toFixed(4)]);
      }
    }
    return { times, outputs: outputs.size };
  };
  const switchTab = async fn => {
    const other = await call('Target.createTarget', { browserContextId, url: 'about:blank', background: false, newWindow: false });
    try {
      await until('trusted background', () => read(() => document.hidden));
      await fn();
    } finally {
      await call('Target.activateTarget', { targetId });
      await call('Target.closeTarget', other);
    }
    await until('trusted foreground', () => read(() => !document.hidden));
  };
  const frame = async () => Buffer.from((await page('Page.captureScreenshot', {
    format: 'webp', quality: 92, fromSurface: true, captureBeyondViewport: false,
  })).data, 'base64');
  const close = async () => {
    await call('Target.disposeBrowserContext', { browserContextId });
    listeners.delete(sessionId);
  };
  return { page, read, ready, audio, switchTab, frame, close };
}

export async function point(page, touch, x, y, endX = x) {
  async function send(phase, at) {
    if (touch) {
      const type = ['touchStart','touchMove','touchEnd'][phase];
      await page('Input.dispatchTouchEvent', { type, touchPoints: phase === 2 ? [] : [{ x:at, y }] });
    } else {
      const type = ['mousePressed','mouseMoved','mouseReleased'][phase];
      await page('Input.dispatchMouseEvent', { type, x:at, y, button:'left', buttons: phase === 2 ? 0 : 1, clickCount:1 });
    }
  }
  await send(0, x);
  if (x !== endX) {
    for (let i = 1; i <= 7; i++) {
      await delay(20);
      await send(1, x + (endX - x) * i / 7);
    }
  }
  await send(2, endX);
}

export async function press(page, key, code) {
  for (const type of ['rawKeyDown', 'keyUp']) {
    await page('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code });
  }
}
