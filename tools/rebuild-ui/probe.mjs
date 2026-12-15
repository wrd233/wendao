import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { temporary } from './server.mjs';
import { compareUI, database, inspect, sameFrame } from './ledger.mjs';

const selector = id => 'button[data-action="' + id + '"]';
const format = s => s.replace(/[\s,，]/g, '');

// This init script runs only in a new, synthetic Chromium profile. It records
// access, never injects game state. The G05 database is created by the app.
function observe(database) {
  if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') return; // about:blank has no storage
  const errors = [];
  const names = [];
  const legacy = ['wendao_changsheng_save_v1', 'wendao.lujin.demo.g06.v1'];
  const stores = [localStorage, sessionStorage];
  for (const [i, key] of ['localStorage', 'sessionStorage'].entries()) {
    const store = stores[i];
    for (const id of legacy) if (store.getItem(id) === null) store.setItem(id, 'G10 synthetic only');
    const check = id => {
      if (legacy.includes(id)) errors.push('访问了旧键：' + id);
    };
    const proxy = new Proxy(store, {
      get(target, field) {
        check(field);
        if (['getItem', 'setItem', 'removeItem'].includes(field)) return (...args) => {
          check(args[0]);
          return target[field](...args);
        };
        if (['clear', 'key', 'length'].includes(field)) errors.push('访问了共享存储：' + field);
        return Reflect.get(target, field, target);
      },
      set(target, field, value) { check(field); return Reflect.set(target, field, value, target); },
      deleteProperty(target, field) { check(field); return Reflect.deleteProperty(target, field); },
      has(target, field) { check(field); return Reflect.has(target, field); },
      ownKeys(target) { errors.push('扫描旧档存储'); return Reflect.ownKeys(target); },
    });
    Object.defineProperty(window, key, { get: () => proxy });
  }
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (name, ...args) => {
    names.push(name);
    if (name !== database) errors.push('额外数据库：' + name);
    return open(name, ...args);
  };
  window.r2Audit = () => ({
    names, errors,
    untouched: stores.every(s => legacy.every(id => s.getItem(id) === 'G10 synthetic only')),
  });
}

// During a race, hold the *real* candidate's WebCrypto response outside
// IndexedDB. Do not replace the digest, the proposed result or any receipt.
function holdCandidate(pointer) {
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  window.r2Gate = { release, held: false };
  crypto.subtle.digest = async (algorithm, bytes) => {
    const value = await digest(algorithm, bytes);
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (body.previous === pointer && body.snapshot?.world) {
      crypto.subtle.digest = digest;
      window.r2Gate.held = true;
      window.r2Gate.candidate = body.pointer;
      await barrier;
    }
    return value;
  };
}

function screen() {
  const root = document.querySelector('.lujin');
  const sheet = document.querySelector('dialog[open]');
  return {
    ...root?.dataset, focus: document.activeElement?.dataset.action ?? null,
    top: document.querySelector('.paper-scroll')?.scrollTop,
    sheet: sheet?.querySelector('h2')?.innerText ?? null,
    text: (sheet || document.body).innerText,
  };
}
// Exercise each reachable control at its actual scroll position, not just the
// viewport's initially visible subset. Restore all local scroll offsets.
function measure() {
  const root = document.querySelector('.lujin');
  const sheets = document.querySelectorAll('dialog[open]');
  const scope = sheets[0] || root;
  const scrolls = [...document.querySelectorAll('[data-local-scroll],.paper-scroll,.sheet-scroll')];
  const positions = scrolls.map(el => [el, el.scrollLeft, el.scrollTop]);
  const outside = el => {
    const r = el.getBoundingClientRect();
    return r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1;
  };
  const controls = [];
  const errors = [];
  const body = document.documentElement;
  const overflow = {
    x: Math.max(body.scrollWidth - innerWidth, root.scrollWidth - root.clientWidth, Math.abs(scrollX)),
    y: Math.max(body.scrollHeight - innerHeight, root.scrollHeight - root.clientHeight, Math.abs(scrollY)),
    localX: Math.max(0, ...scrolls.map(el => el.scrollWidth - el.clientWidth)),
  };
  if (sheets.length > 1) errors.push('stacked dialogs');
  if (Object.values(overflow).some(n => n > 1)) errors.push('overflow: ' + JSON.stringify(overflow));
  const header = sheets[0]?.querySelector('h2');
  const close = sheets[0]?.querySelector('[data-action="close"]');
  const headerOK = () => !sheets.length || (header && close && !outside(header) && !outside(close));
  if (!headerOK()) errors.push('missing or clipped sheet header');
  for (const el of scope.querySelectorAll('button,input,select,a[href],summary,[role=button]')) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') continue;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { left, top, width, height } = el.getBoundingClientRect();
    const x = left + width / 2, y = top + height / 2;
    const target = document.elementFromPoint(x, y);
    const hit = el.contains(target);
    const id = el.dataset.action || el.getAttribute('aria-label') || el.innerText;
    const primary = el.dataset.primary === 'true';
    controls.push({ id, width, height, x, y, hit, primary, disabled: el.matches(':disabled') });
    if (width < 44 || height < 44) errors.push(id + ' <44px: ' + width + '×' + height);
    if (!hit) errors.push(id + ' center hit ' + (target?.outerHTML.slice(0, 120) || 'nothing'));
    if (!headerOK()) errors.push(id + ' moved sheet header out of view');
    if (scrollX || scrollY) errors.push(id + ' scrolled the outer viewport');
  }
  for (const [el, left, top] of positions) el.scrollTo({ left, top, behavior: 'instant' });
  const primary = controls.filter(c => c.primary).length;
  const needsPrimary = !sheets.length || controls.some(c => c.id === 'cancel');
  if (primary > 1 || (needsPrimary && primary !== 1)) errors.push('primary count: ' + primary);
  if (!controls.length) errors.push('no reachable control');
  return { overflow, controls, errors, sheets: sheets.length };
}

class Probe {
  constructor(page, log, dir, relaunch) {
    Object.assign(this, { page, log, dir, relaunch });
  }

  state() { return this.page.evaluate(screen); }
  button(id) { return this.page.locator(selector(id)); }

  async expect(expected, ...parts) {
    await this.page.waitForFunction(expected => {
      const root = document.querySelector('.lujin');
      return root && Object.entries(expected).every(([k, v]) => root.dataset[k] === String(v));
    }, expected);
    const state = await this.state();
    for (const part of parts) {
      const text = format(state.text);
      if (part instanceof RegExp) assert.match(text, part);
      else assert(text.includes(format(part)), '找不到 ' + part + '：' + text);
    }
    return state;
  }

  async hit(id) {
    const button = this.button(id);
    await button.scrollIntoViewIfNeeded();
    const target = await button.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const x = left + width / 2, y = top + height / 2;
      return { x, y, width, height, hit: el.contains(document.elementFromPoint(x, y)) };
    });
    assert(target.hit && target.width >= 44 && target.height >= 44, id + ': ' + JSON.stringify(target));
    // The next time stop can replace its predecessor at exactly the same
    // coordinates. Separate deliberate choices from Chromium's double-tap
    // window; the explicit in-flight double activation bypasses this delay.
    const prior = this.lastTap;
    if (this.log.touch && prior && Math.hypot(prior.x - target.x, prior.y - target.y) < 36) {
      const wait = 550 - (performance.now() - prior.time);
      if (wait > 0) await this.page.waitForTimeout(wait);
    }
    this.log.actions.push({ id, ...target });
    await button[this.log.touch ? 'tap' : 'click']();
    this.lastTap = { ...target, time: performance.now() };
    return target;
  }

  async focus(id) {
    await this.page.waitForFunction(id => document.activeElement?.dataset.action === id, id);
    this.log.focus.push(id);
  }

  async shot(label) {
    const file = this.log.name + '-' + label + '.jpg';
    await this.page.screenshot({ path: join(this.dir, file), type: 'jpeg', quality: 91, animations: 'disabled' });
    this.log.screens.push(file);
  }

  async frame(label) {
    const state = await this.state();
    const frame = await inspect(this.page);
    compareUI(frame, state);
    this.log.frames.push({ label, ...frame });
    return frame;
  }

  async check(label, picture = false) {
    await this.page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, image => image.decode()));
      await Promise.allSettled(document.getAnimations().filter(a =>
        a.effect.getComputedTiming().endTime <= 800).map(a => a.finished));
    });
    const state = await this.state();
    const metrics = await this.page.evaluate(measure);
    this.log.views.push({ label, state, ...metrics });
    assert.deepEqual(metrics.errors, [], this.log.name + '/' + label + ': ' + metrics.errors.join(', '));
    if (picture) await this.shot(label);
    return this.frame(label);
  }

  async storage() {
    const audit = await this.page.evaluate(() => window.r2Audit());
    assert(audit.untouched && audit.names.length > 0 && audit.names.every(name => name === database));
    assert.deepEqual(audit.errors, []);
    this.log.storageChecks++;
  }

  async recover(frame, label, restart = false) {
    await this.storage();
    if (restart) this.page = await this.relaunch();
    else await this.page.reload();
    await this.expect({ page: 'home', phase: 'ready', mode: 'observer' });
    sameFrame(frame, await this.check(label, true));
    await this.takeOver();
  }

  async takeOver() {
    const before = await this.frame('before-takeover');
    await this.hit('takeover');
    await this.expect({ mode: 'writer', phase: 'ready' });
    const after = await this.frame('after-takeover');
    sameFrame(before, after);
    assert.notEqual(after.writer, before.writer);
    assert.equal(BigInt(after.epoch), BigInt(before.epoch) + 1n);
    return after;
  }

  async hold(before, id) {
    await this.page.evaluate(holdCandidate, before.pointer);
    const target = await this.hit(id);
    await this.page.waitForFunction(() => window.r2Gate.held);
    await this.expect({ phase: 'submitting', pointer: before.pointer });
    sameFrame(before, await this.frame('pending-' + id));
    return target;
  }

  async release() {
    await this.page.evaluate(() => window.r2Gate.release());
  }

  async sibling() {
    const page = await this.page.context().newPage();
    await page.goto(this.page.url());
    const second = new Probe(page, this.log, this.dir, this.relaunch);
    await second.expect({ mode: 'observer', page: 'home', phase: 'ready' });
    return second;
  }
}

export async function runCase(chromium, url, dir, report, options, test) {
  const { name, width, height, touch, reduced } = options;
  const log = {
    ...options, actions: [], views: [], screens: [], frames: [], focus: [], returnedTo: 0, storageChecks: 0,
    console: [], errors: [], requests: [], launches: 0,
  };
  report.cases.push(log);
  const profile = await temporary('profile');
  let context;
  let probe;
  async function launch() {
    await context?.close();
    context = await chromium.launchPersistentContext(profile, {
      headless: true, executablePath: process.env.CHROME || undefined,
      viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'zh-CN',
      reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block', acceptDownloads: true,
    });
    log.launches++;
    report.browser = 'Chromium ' + context.browser().version();
    context.setDefaultTimeout(10000);
    context.on('weberror', err => log.errors.push('page: ' + err.error().message));
    context.on('console', msg => {
      log.console.push({ type: msg.type(), text: msg.text() });
      if (msg.type() === 'error') log.errors.push('console: ' + msg.text());
    });
    context.on('requestfailed', r => log.errors.push(r.url() + ': ' + r.failure()?.errorText));
    context.on('response', r => {
      log.requests.push({ path: new URL(r.url()).pathname, status: r.status() });
      if (r.status() >= 400) log.errors.push(r.url() + ': ' + r.status());
    });
    await context.route('**/*', route => {
      if (route.request().url().startsWith(url)) return route.continue();
      log.errors.push('站外请求：' + route.request().url());
      return route.abort();
    });
    await context.addInitScript(observe, database);
    const page = await context.newPage();
    await page.goto(url);
    return page;
  }
  try {
    probe = new Probe(await launch(), log, dir, launch);
    await probe.expect({ page: 'home', phase: 'ready', mode: 'writer' });
    const viewport = await probe.page.evaluate(() => [innerWidth, innerHeight]);
    assert.deepEqual(viewport, [width, height]);
    await test(probe);
    await probe.storage();
    assert.equal(log.launches, 2, '未执行浏览器进程重启');
    assert.deepEqual(log.errors, []);
    log.passed = true;
    console.log('通过：' + name + '，' + log.actions.length + ' 次操作，' + log.frames.length + ' 次读库核验');
  } catch (error) {
    log.failure = String(error.stack || error);
    log.last = await probe?.state().catch(() => null);
    await probe?.shot('failure').catch(() => {});
    throw error;
  } finally {
    await context?.close();
    await rm(profile, { recursive: true, force: true });
  }
}
