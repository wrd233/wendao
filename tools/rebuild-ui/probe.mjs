import assert from 'node:assert/strict';
import { join } from 'node:path';

const key = 'wendao.lujin.demo.g06.v1';
const oldKey = 'wendao_changsheng_save_v1';
const selector = id => '[data-action="' + id + '"]';
const format = s => s.replace(/[\s,，]/g, '');

// Installed only in a fresh test context. Seed both stores *before* the app,
// keep private references for auditing and cover named/indexed access and scans.
function instrument({ oldKey, blocked }) {
  const local = window.localStorage;
  const tab = window.sessionStorage;
  const marker = 'G06-synthetic-only';
  if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
    local.setItem(oldKey, marker);
    tab.setItem(oldKey, marker);
  }
  const calls = [];
  const pointer = [];
  const changes = [];
  new MutationObserver(() => {
    const entry = document.querySelector('.lujin');
    if (entry) changes.push({
      ms: performance.now(), ...entry.dataset,
      pending: document.querySelector('dialog[open] [data-action=pending]:disabled')?.innerText,
    });
  }).observe(document, {
    childList: true, attributes: true, subtree: true,
    attributeFilter: ['data-page', 'data-phase', 'data-version', 'data-requests', 'data-receipts', 'data-won'],
  });
  window.addEventListener('pointerdown', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    pointer.push({ action, type: event.pointerType, x: event.clientX, y: event.clientY });
  }, true);
  const logged = new Proxy(tab, {
    get(target, field) {
      if (['getItem', 'setItem', 'removeItem'].includes(field)) {
        return (...args) => {
          calls.push([field, args[0]]);
          return target[field](...args);
        };
      }
      calls.push(['property', String(field)]);
      return Reflect.get(target, field, target);
    },
    set(target, field) { calls.push(['write', String(field)]); return false; },
    deleteProperty(target, field) { calls.push(['delete', String(field)]); return false; },
    has(target, field) { calls.push(['has', String(field)]); return Reflect.has(target, field); },
    ownKeys(target) { calls.push(['scan']); return Reflect.ownKeys(target); },
  });
  Object.defineProperties(window, {
    localStorage: { get() { calls.push(['localStorage']); return local; } },
    sessionStorage: { get() {
      if (blocked) {
        calls.push(['disabled']);
        throw new DOMException('G06 storage disabled', 'SecurityError');
      }
      return logged;
    } },
    g06Audit: { value: () => ({
      calls, pointer, changes,
      localUntouched: local.getItem(oldKey) === marker,
      tabUntouched: tab.getItem(oldKey) === marker,
    }) },
  });
}

function readScreen() {
  const root = document.querySelector('.lujin');
  const active = document.activeElement;
  const sheet = document.querySelector('dialog[open]');
  const paper = document.querySelector('.paper-scroll');
  return {
    ...root?.dataset,
    observedAt: performance.now(),
    focus: active?.dataset.action || active?.tagName,
    top: paper?.scrollTop,
    sheet: sheet?.querySelector('h2')?.innerText || null,
    text: (sheet || paper || document.body).innerText,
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

export class Probe {
  constructor(page, log, dir, options) {
    Object.assign(this, { page, log, dir, options });
  }

  async state() { return this.page.evaluate(readScreen); }
  button(id) { return this.page.locator(selector(id)); }

  async wait(expected, timeout = 5000) {
    const attrs = Object.entries(expected).map(([k, v]) => '[data-' + k + '="' + v + '"]').join('');
    await this.page.locator('.lujin' + attrs).waitFor({ state: 'attached', timeout });
    return this.state();
  }

  // Keep the DOM observation at dispatch, not a second snapshot after a
  // protocol round trip: a 320 ms response may already have arrived by then.
  async submitting(requests) {
    const action = this.log.actions.at(-1);
    const frames = await this.page.evaluate(since =>
      window.g06Audit().changes.filter(c => c.ms >= since && c.phase === 'submitting'),
    action.before.observedAt);
    assert(frames.length, '未观察到本次提交中的画面');
    for (const frame of frames) {
      assert.equal(frame.requests, String(requests));
      assert.equal(frame.pending, '提交中');
      for (const k of ['version', 'owner', 'stones', 'arranged', 'won', 'receipts', 'receipt', 'rewards']) {
        assert.equal(frame[k], action.before[k], '应答前发生变化：' + k);
      }
    }
    action.submitting = frames[0];
    return frames[0];
  }

  async expect(expected, ...parts) {
    const state = await this.wait(expected);
    for (const part of parts) {
      const text = format(state.text);
      if (part instanceof RegExp) assert.match(text, part);
      else assert(text.includes(format(part)), '找不到 ' + part + '：' + text);
    }
    return state;
  }

  async act(action, perform) {
    const before = await this.state();
    const record = { action, before };
    this.log.actions.push(record);
    await perform();
    record.after = await this.state();
    return record.after;
  }

  async hit(id, method = this.options.touch ? 'tap' : 'click') {
    const target = this.button(id);
    return this.act(method + ':' + id, async () => {
      await target.scrollIntoViewIfNeeded();
      const info = await target.evaluate(el => {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        return {
          x, y, width: r.width, height: r.height, hit: el.contains(document.elementFromPoint(x, y)),
          paperTop: document.querySelector('.paper-scroll')?.scrollTop,
        };
      });
      this.log.actions.at(-1).target = info;
      assert(info.hit && info.width >= 44 && info.height >= 44, id + ': ' + JSON.stringify(info));
      if (method === 'doubleTap') {
        await this.page.touchscreen.tap(info.x, info.y);
        await this.page.touchscreen.tap(info.x, info.y);
      } else {
        await target[method]();
      }
    });
  }

  async press(key) { return this.act('key:' + key, () => this.page.keyboard.press(key)); }

  async tabTo(id) {
    for (let i = 0; i < 24; i++) {
      if ((await this.state()).focus === id) return;
      await this.press('Tab');
    }
    assert.fail('Tab 无法到达 ' + id);
  }

  async shot(name) {
    const file = this.log.name + '-' + name + '.jpg';
    await this.page.screenshot({ path: join(this.dir, file), type: 'jpeg', quality: 88, animations: 'disabled' });
    this.log.screens.push(file);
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
    assert.equal(state.rewards, '0');
    assert.match(await this.page.locator('body').innerText(), /芦津演示/);
    assert.deepEqual(metrics.errors, [], this.log.name + '/' + label + ': ' + metrics.errors.join(', '));
    if (picture) await this.shot(label);
    return state;
  }

  async storage() {
    const audit = await this.page.evaluate(() => window.g06Audit());
    this.log.storage.push(audit);
    assert(audit.localUntouched && audit.tabUntouched, '合成旧档哨兵变化');
    assert(audit.calls.length > 0, '没有观察到页签存储探针');
    for (const [op, access] of audit.calls) {
      if (this.options.blocked) assert.equal(op, 'disabled');
      else {
        assert(['getItem', 'setItem', 'removeItem'].includes(op), '越界存储访问：' + op);
        assert.equal(access, key);
      }
    }
  }

  async reload() {
    await this.storage();
    await this.act('reload', async () => {
      await this.page.reload();
      await this.wait({ phase: 'ready' });
    });
  }
}

export async function runCase(browser, url, dir, report, options, test) {
  const { name, width, height, touch = false, reduced = false, scenario } = options;
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: touch, isMobile: touch,
    locale: 'zh-CN', reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers: 'block',
  });
  const log = {
    ...options, name, actions: [], views: [], screens: [], storage: [],
    console: [], errors: [], requests: [],
  };
  report.cases.push(log);
  const page = await context.newPage();
  const probe = new Probe(page, log, dir, options);
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => log.errors.push('page: ' + error.message));
  page.on('console', msg => {
    log.console.push({ type: msg.type(), text: msg.text() });
    if (msg.type() === 'error') log.errors.push('console: ' + msg.text());
  });
  page.on('requestfailed', r => log.errors.push(r.url() + ': ' + r.failure()?.errorText));
  page.on('response', r => {
    log.requests.push({ path: new URL(r.url()).pathname, status: r.status() });
    if (r.status() >= 400) log.errors.push(r.url() + ': ' + r.status());
  });
  await context.route('**/*', route => {
    if (route.request().url().startsWith(url)) return route.continue();
    log.errors.push('站外请求：' + route.request().url());
    return route.abort();
  });
  await context.addInitScript(instrument, { oldKey, blocked: !!options.blocked });
  try {
    log.url = url + (options.direct ? 'index.html' : '') + (scenario ? '?scenario=' + scenario : '');
    await page.goto(log.url);
    if (scenario === 'loading') {
      await probe.wait({ phase: 'loading' });
      await probe.shot('loading');
    }
    await probe.wait({ page: 'home', phase: 'ready', storage: options.blocked ? 'memory' : 'session' });
    await test(probe);
    await probe.storage();
    assert.deepEqual(log.errors, []);
    log.passed = true;
    console.log('通过：' + name + '，' + log.actions.length + ' 次操作，' + log.views.length + ' 处查验');
  } catch (error) {
    log.failure = String(error.stack || error);
    log.last = await probe.state().catch(() => null);
    log.lastAudit = await page.evaluate(() => window.g06Audit()).catch(() => null);
    await probe.shot('failure').catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}
