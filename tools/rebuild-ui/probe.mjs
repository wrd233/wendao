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
  for (const key of ['localStorage', 'sessionStorage']) {
    const descriptor = Object.getOwnPropertyDescriptor(window, key);
    Object.defineProperty(window, key, { ...descriptor, get() {
      void window.reportStorage(key);
      return descriptor.get.call(this);
    } });
  }
  // Count actual write requests, including writes that restore the same
  // value. Comparing snapshots alone cannot prove an uncommitted preview
  // or a finished trial left the database alone.
  let writes = 0;
  Object.defineProperty(window, 'r10WriteCount', { get: () => writes });
  for (const method of ['add', 'put', 'clear', 'delete']) {
    const original = IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method] = function (...args) {
      writes++;
      return original.apply(this, args);
    };
  }
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...args) {
    if (name !== database) void window.reportStorage('indexedDB:' + name);
    return open.call(this, name, ...args);
  };
  const drop = IDBFactory.prototype.deleteDatabase;
  IDBFactory.prototype.deleteDatabase = function (name, ...args) {
    void window.reportStorage('删除数据库:' + name);
    return drop.call(this, name, ...args);
  };
}

// During a race, hold the *real* candidate's WebCrypto response outside
// IndexedDB. Do not replace the digest, the proposed result or any receipt.
function holdCandidate(pointer) {
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  window.r10Gate = { release, held: false };
  crypto.subtle.digest = async (algorithm, bytes) => {
    const value = await digest(algorithm, bytes);
    let body;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return value; }
    if (body?.previous === pointer && body.snapshot?.world) {
      crypto.subtle.digest = digest;
      window.r10Gate.held = true;
      window.r10Gate.candidate = body.pointer;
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
  // The mounted arena is a sibling above the inert reader. Check its
  // controls, not the hidden buttons in the paper behind it.
  const stage = document.querySelector('[data-arena]');
  const scope = sheets[0] || stage || root;
  const scrolls = [...document.querySelectorAll('*')].filter(el =>
    el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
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
  };
  const nav = !stage && !sheets.length && root.querySelector('.lj-ways');
  let navigation = null;
  if (nav) {
    const buttons = [...nav.querySelectorAll(':scope > button')];
    const labels = buttons.map(b => b.getAttribute('aria-label') || b.innerText.trim());
    navigation = { labels, width: nav.clientWidth, content: nav.scrollWidth };
    if (buttons.length < 7 || buttons.length > 8 ||
        new Set(labels).size !== buttons.length || buttons.some(outside) ||
        nav.scrollWidth > nav.clientWidth + 1 || nav.scrollHeight > nav.clientHeight + 1) {
      errors.push('底栏分组或可见范围不合：' + JSON.stringify(navigation));
    }
  }
  if (sheets.length > 1) errors.push('stacked dialogs');
  if (Object.values(overflow).some(n => n > 1)) errors.push('overflow: ' + JSON.stringify(overflow));
  const header = sheets[0]?.querySelector('h1,h2,[role=heading]');
  const close = sheets[0]?.querySelector('[data-action="close"]');
  const headerOK = () => !sheets.length || (header && close && !outside(header) && !outside(close));
  if (!headerOK()) errors.push('missing or clipped sheet header');
  for (const el of scope.querySelectorAll('button,input,select,a[href],summary,[role=button]')) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') continue;
    // Chromium can return retained layout boxes for the contents of a
    // closed <details>. Probe these controls when opened, not through its lid.
    const folded = el.closest('details:not([open])');
    if (folded && !folded.querySelector(':scope > summary')?.contains(el)) continue;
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
  if (!controls.length) errors.push('no reachable control');
  return { overflow, controls, errors, sheets: sheets.length, navigation };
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

  writes() { return this.page.evaluate(() => window.r10WriteCount); }

  async hit(id, button = this.button(id)) {
    await button.waitFor();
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
    // Center the observed line in its own scroll pane on compact displays;
    // photographs should show the actual result, not just the scene heading.
    const subject = {
      atlas: this.page.locator(this.log.width >= 1000 ? '.g20-tower-rooms' : '[data-qa=tower-atlas]'),
      sets: this.page.locator('[data-qa=gear-members]'),
      'tower-posted': this.page.locator('[data-qa=arena-receipt] > summary'),
      'tower-restored': this.page.locator('[data-qa=arena-receipt] > summary'),
      'frost-restored': this.page.locator('[data-qa=arena-receipt] > summary'),
      'mark-preview': this.page.locator('[data-qa=forge-preview]'),
      'wash-preview': this.page.locator('[data-qa=forge-preview]'),
      defenses: this.page.getByText('护器余量', { exact: true }),
      'first-pill': this.page.locator('[data-qa=cave-stock]'),
      '580-home': this.button('nav-field'),
      'v21-preview': this.page.locator('[data-value=fruit]'),
      'paused-restored': this.page.getByText('已耗神识', { exact: true }),
      'gift-reload': this.page.getByText('新身盘缠', { exact: true }),
      return: this.page.locator('[data-value=homecoming]'),
    }[label];
    if (subject) await subject.evaluate((el, block) => el.scrollIntoView({ block, behavior: 'instant' }),
      label === 'atlas' ? 'start' : 'center');
    await this.page.screenshot({ path: join(this.dir, file), type: 'jpeg', quality: 91, animations: 'disabled' });
    this.log.screens.push(file);
  }

  async frame(label) {
    const state = await this.state();
    const frame = await inspect(this.page);
    if (['opening', 'import'].includes(state.scene)) {
      assert.equal(frame?.pointer ?? '', state.pointer);
    } else {
      assert(frame, '可玩的画面没有已落档的指针');
      compareUI(frame, state);
      if (state.scene === 'home' && !state.sheet) {
        assert.doesNotMatch(state.text, /op:|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|[0-9a-f]{64}/i,
          '仙山主屏泄露了技术操作号或哈希');
      }
    }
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
    const names = await this.page.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
    assert.deepEqual(names, [database]);
    assert.deepEqual(this.log.storageViolations, []);
    this.log.storageChecks++;
  }

  async recover(frame, label, restart = false) {
    await this.storage();
    if (restart) this.page = await this.relaunch();
    else await this.page.reload();
    await this.expect({ busy: false, mode: 'observer', pointer: frame.pointer });
    sameFrame(frame, await this.check(label, true));
    await this.takeOver();
  }

  async takeOver() {
    const before = await this.frame('before-takeover');
    await this.hit('takeover');
    await this.expect({ mode: 'writer', busy: false });
    const after = await this.frame('after-takeover');
    sameFrame(before, after);
    assert.notEqual(after.writer, before.writer);
    assert.equal(BigInt(after.epoch), BigInt(before.epoch) + 1n);
    return after;
  }

  async hold(before, id) {
    await this.page.evaluate(holdCandidate, before.pointer);
    const target = await this.hit(id);
    await this.page.waitForFunction(() => window.r10Gate.held);
    await this.expect({ busy: true, pointer: before.pointer });
    sameFrame(before, await this.frame('pending-' + id));
    return target;
  }

  async release() {
    await this.page.evaluate(() => window.r10Gate.release());
  }

  async sibling() {
    const page = await this.page.context().newPage();
    await page.goto(this.page.url());
    const second = new Probe(page, this.log, this.dir, this.relaunch);
    await second.expect({ mode: 'observer', scene: 'home', busy: false });
    return second;
  }
}

export async function runCase(chromium, url, dir, report, options, test) {
  const { name, width, height, touch, reduced } = options;
  const log = {
    ...options, wall: 1790000000000, migrations: [], forks: [], storageViolations: [], actions: [], views: [], screens: [], frames: [], focus: [], returnedTo: 0, storageChecks: 0,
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
      viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, locale: 'zh-CN',
      reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block', acceptDownloads: true,
    });
    log.launches++;
    report.browser = 'Chromium ' + context.browser().version();
    context.setDefaultTimeout(20000);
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
    await context.exposeBinding('reportStorage', (_, value) => log.storageViolations.push(value));
    await context.addInitScript(observe, database);
    // Freeze only the browser's wall clock. No fake timers, fabricated receipts,
    // in-page dispatches, direct state mutation, or pre-seeded IDB writes.
    await context.clock.setFixedTime(log.wall);
    const page = await context.newPage();
    await page.goto(url);
    return page;
  }
  try {
    probe = new Probe(await launch(), log, dir, launch);
    await probe.expect({ scene: 'opening', busy: false, pointer: '' });
    assert.equal(await inspect(probe.page), null, '新资料不应继承其他卷');
    const deferred = report.isolation.bundle.deferred;
    const fetched = () => deferred.filter(({ file }) =>
      log.requests.some(r => r.status === 200 && r.path === '/' + file)).map(d => d.component);
    log.lazy = { opening: fetched() };
    assert.deepEqual(log.lazy.opening, [], '开卷提前加载了战场或图鉴');
    const viewport = await probe.page.evaluate(() => [innerWidth, innerHeight]);
    assert.deepEqual(viewport, [width, height]);
    await test(probe);
    log.lazy.visited = fetched();
    assert.deepEqual(log.lazy.visited, deferred.map(d => d.component), '未实际取用所有按需分包');
    await probe.storage();
    assert(log.launches >= 2, '未执行浏览器进程重启');
    await context.close();
    context = null;
    assert.deepEqual(log.errors, []);
    assert.deepEqual(log.storageViolations, []);
    log.passed = true;
    console.log('通过：' + name + '，' + log.actions.length + ' 次操作，' + log.frames.length + ' 次读库核验');
  } catch (error) {
    log.failure = String(error.stack || error);
    console.error(name + '：' + (log.views.at(-1)?.label ?? 'opening') + ' / ' +
      (log.actions.at(-1)?.id ?? 'preflight') + '：' + error.message, log.errors.slice(-3));
    log.last = await probe?.state().catch(() => null);
    await probe?.shot('failure').catch(() => {});
    throw error;
  } finally {
    await context?.close();
    await rm(profile, { recursive: true, force: true });
  }
}
