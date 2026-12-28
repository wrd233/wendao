// Run after npm run build. Uses only disposable browser contexts and synthetic V21 saves.
import { createServer, preview } from 'vite';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { mkdir, writeFile } from 'node:fs/promises';

const output = process.env.AUDIT_DIR;
if (output) await mkdir(output, { recursive: true });
const ssr = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
});
const fixtures = await ssr.ssrLoadModule('/src/test/uiAuditFixtures.ts');
const { serializeSave, SAVE_KEY } = await ssr.ssrLoadModule('/src/engine/saveEngine.ts');
await ssr.close();
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [],
  reports = [];
const jobs = [
  ['meridian'],
  ['gear', 'cave'],
  ['market', 'alchemy'],
  ['refining', 'meridian'],
  ['sect', 'talents', 'laws'],
  ['prestige', 'combat', 'forge', 'annals', 'arena', 'school', 'clones', 'codex'],
];

async function visit(index, width) {
  const id = fixtures.AUDIT_SAVE_IDS[index];
  const s = fixtures.createUiAuditFixture(id);
  fixtures.encodeAuditSave(s);
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 800 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.setDefaultTimeout(5000);
  await page.addInitScript(([key, raw]) => localStorage.setItem(key, raw), [SAVE_KEY, serializeSave(s)]);
  await page.goto(url);
  const click = (selector) => page.locator(selector).first().click();
  const wait = (selector) => page.locator(selector).first().waitFor();
  const gates = '[data-hub-entry="gates"]';
  const inspect = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode().catch(() => {})),
      );
    });
    const key = width + '-' + id.slice(0, 2) + '-' + name;
    const active = await page.evaluate(() =>
      document
        .getAnimations()
        .map((a) => a.animationName)
        .filter((name) =>
          [
            'jade-spark',
            'count-rise',
            'count-spend',
            'denied',
            'unroll',
            'leaf-in',
            'seal-strike',
            'frame-sheen',
            'scene-unveil',
            'scene-ink',
            'scene-haze',
          ].includes(name),
        ),
    );
    if (active.length) errors.push(key + ' reduced motion: ' + active.join(', '));
    if (output) await page.screenshot({ path: output + '/' + key + '.png' });
    const report = await scan(page, key);
    reports.push(report);
    console.log(key, report.nodes, 'texts', report.failures.length, 'failures');
    if (output) await writeFile(output + '/' + key + '.json', JSON.stringify(report, null, 2));
  };
  try {
    await wait(gates);

    await inspect('hub');
    if (index === 1) {
      await click('[aria-label="存档与设置"]');
      for (const tab of ['cloud', 'power', 'local']) {
        await click('[data-save-tab="' + tab + '"]');
        await inspect('settings-' + tab);
      }
      await page.keyboard.press('Escape');
    }
    await click(gates);
    await wait('.mountain-routes');
    await inspect('routes');
    await page.keyboard.press('Escape');
    await page.getByText('任务', { exact: true }).last().click();
    await wait('.quest-tabs');
    await inspect('quests');
    const dao = page.getByText('大道阶途', { exact: true });
    if (index > 0 || (await dao.count())) {
      await dao.first().click();
      await wait('.sb-dao-list');
      await inspect('dao');
    }
    await page.keyboard.press('Escape');
    for (const route of jobs[index]) {
      await click(gates);
      await click('[data-route="' + route + '"]');
      // The immortal save lands at the sky gate. Follow its actual return action to the ferry.
      for (const scene of route === 'prestige' ? ['ascension', 'prestige'] : [route]) {
        if (scene === 'prestige') await page.getByRole('button', { name: '回渡口', exact: true }).click();
        await wait('.game-scene[data-scene="' + scene + '"]');
        if (!(await page.locator('dialog[open]').count())) await click('.scene-info-btn');
        await wait('dialog[open]');
        await inspect(scene + '-guide');
        await page.keyboard.press('Escape');
        await inspect(scene);
      }
      if (route === 'meridian') {
        await click('[data-inner-open="journal"]');
        await wait('[data-meridian-journal-close]');
        await inspect('journal');
        await click('[data-meridian-journal-close]');
      }
      await click('.scene-back-btn');
    }
  } catch (e) {
    errors.push(id + ' ' + String(e) + '\n' + (await page.locator('body').innerText()).slice(0, 400));
    if (output) await page.screenshot({ path: output + '/error-' + index + '.png' });
  } finally {
    await page.close();
  }
}
// Paint a glyph mask twice, then sample the actual compositor with only the ink
// removed. This preserves alpha, nested gradients, art, clips and modal backdrops.
function runs() {
  const root = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  const tags = new Map();
  function path(el) {
    const parts = [];
    for (; el && el !== document.body; el = el.parentElement) {
      let part = el.localName + [...el.classList].map((c) => '.' + CSS.escape(c)).join('');
      if (el.parentElement?.querySelectorAll(':scope > ' + part).length > 1)
        part += ':nth-child(' + ([...el.parentElement.children].indexOf(el) + 1) + ')';
      parts.unshift(part);
      if (document.querySelectorAll(parts.join(' > ')).length === 1) break;
    }
    return parts.join(' > ');
  }
  for (let n; (n = walker.nextNode()); ) {
    const el = n.parentElement;
    if (!n.data.trim() || el.closest('script,style,svg title,svg desc')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible') continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    let alpha = 1;
    for (let p = el; p; p = p.parentElement) alpha *= +getComputedStyle(p).opacity;
    if (!alpha) continue;
    const color = el instanceof SVGElement ? cs.fill : cs.webkitTextFillColor;
    const channels = color.match(/[\d.]+/g)?.map(Number);
    if (!channels || channels.length < 3) continue;
    const size = parseFloat(cs.fontSize);
    const limit = size >= 24 || (+cs.fontWeight >= 700 && size >= 56 / 3) ? 3 : 4.5;
    const boxes = [...range.getClientRects()]
      .filter(
        (r) =>
          r.width > 0 &&
          r.height > 0 &&
          r.bottom > 0 &&
          r.right > 0 &&
          r.top < innerHeight &&
          r.left < innerWidth,
      )
      .map((r) => [
        Math.max(0, Math.floor(r.left)),
        Math.max(0, Math.floor(r.top)),
        Math.min(innerWidth, Math.ceil(r.right)),
        Math.min(innerHeight, Math.ceil(r.bottom)),
      ]);
    if (!tags.has(el)) {
      // Adjacent or clipped ranges can overlap. Encode element identity in
      // green/blue so another glyph (e.g. a sticky footer) cannot stand in.
      const id = (tags.size * 137) % 1024;
      tags.set(el, [8 * (id % 32), 8 * Math.floor(id / 32)]);
    }
    if (boxes.length)
      list.push({
        tag: tags.get(el),
        selector: path(el),
        text: n.data.trim().slice(0, 45),
        boxes,
        limit,
        fg: channels.slice(0, 3),
        alpha: alpha * (channels[3] ?? 1),
      });
  }
  for (const [el, [g, b]] of tags) el.setAttribute('data-ink-probe', g + '-' + b);
  return list;
}
function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => (v <= 10.31475 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const hex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
async function scan(page, key) {
  const minima = {};
  const failures = [],
    seen = new Set();
  const scrollers = await page.evaluateHandle(() => {
    const root = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    return [...root.querySelectorAll('*')].filter(
      (el) =>
        el.clientHeight > 0 &&
        el.scrollHeight > el.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(el).overflowY),
    );
  });
  const steps = await scrollers.evaluate((els) =>
    els.flatMap((el, i) =>
      Array.from(
        { length: Math.ceil((el.scrollHeight - el.clientHeight) / Math.max(1, el.clientHeight * 0.9)) },
        (_, j) => [i, (j + 1) * el.clientHeight * 0.9],
      ),
    ),
  );
  const style = await page.addStyleTag({
    content:
      '* { scroll-behavior:auto!important;transition:none!important;animation-play-state:paused!important }',
  });
  async function paint(color, rules = '') {
    const mask = await page.addStyleTag({
      content:
        '* { -webkit-text-fill-color:' +
        color +
        '!important; text-shadow:none!important; -webkit-text-stroke-width:0!important } svg text, svg tspan {fill:' +
        color +
        '!important}' +
        rules,
    });
    const image = await page.screenshot();
    await mask.evaluate((el) => el.remove());
    return PNG.sync.read(image);
  }
  for (const [index, y] of [[-1, 0], ...steps]) {
    await scrollers.evaluate(
      (els, [i, t]) => els.forEach((el, k) => (el.scrollTop = i === k ? t : 0)),
      [index, y],
    );
    const labels = await page.evaluate(runs);
    const { data: bg, width } = await paint('transparent');
    const rules = [
      ...new Set(
        labels.map(
          ({ tag: [g, b] }) =>
            '[data-ink-probe="' +
            g +
            '-' +
            b +
            '"]{-webkit-text-fill-color:rgb(255,' +
            g +
            ',' +
            b +
            ')!important}svg :is(text,tspan)[data-ink-probe="' +
            g +
            '-' +
            b +
            '"]{fill:rgb(255,' +
            g +
            ',' +
            b +
            ')!important}',
        ),
      ),
    ].join('');
    const dark = (await paint('black')).data,
      light = (await paint('white', rules)).data;
    await page.evaluate(() =>
      document.querySelectorAll('[data-ink-probe]').forEach((el) => el.removeAttribute('data-ink-probe')),
    );
    for (const { tag, selector, text, boxes, limit, fg, alpha } of labels) {
      let worst = Infinity,
        background,
        foreground;
      for (const [l, t, r, b] of boxes)
        for (let row = t; row < b; row++)
          for (let x = l; x < r; x++) {
            const p = (row * width + x) * 4;
            // Only actual ink, not rectangular whitespace or occluded text.
            const coverage = (light[p] - dark[p]) / 255;
            if (
              coverage < alpha * 0.25 ||
              Math.abs(light[p + 1] - dark[p + 1] - tag[0] * coverage) > 2 ||
              Math.abs(light[p + 2] - dark[p + 2] - tag[1] * coverage) > 2
            )
              continue;
            const paper = [bg[p], bg[p + 1], bg[p + 2]];
            const ink = fg.map((v, i) => v * alpha + paper[i] * (1 - alpha));
            const a = luminance(ink),
              c = luminance(paper);
            const ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
            if (ratio < worst) {
              worst = ratio;
              background = paper;
              foreground = ink;
            }
          }
      if (!background) continue;
      seen.add(selector + '|' + text);
      if (worst < limit || !minima[limit] || worst < minima[limit].ratio) {
        const sample = {
          selector,
          text,
          fg: hex(foreground),
          bg: hex(background),
          ratio: +worst.toFixed(3),
          limit,
        };
        if (!minima[limit] || sample.ratio < minima[limit].ratio) minima[limit] = sample;
        if (worst < limit) failures.push(sample);
      }
    }
  }
  await style.evaluate((el) => el.remove());
  await scrollers.evaluate((els) => els.forEach((el) => (el.scrollTop = 0)));
  await scrollers.dispose();
  if (!seen.size) throw Error(key + ' has no visible text');
  return { key, nodes: seen.size, minima, failures };
}

try {
  for (const width of [390, 1280]) {
    for (let i = 0; i < jobs.length; i += 3)
      await Promise.all([i, i + 1, i + 2].map((index) => visit(index, width)));
  }
  for (const r of reports) for (const f of r.failures) console.error(r.key, JSON.stringify(f));
  if (errors.length) console.error(errors);
  console.log(
    reports.length,
    'screens',
    reports.reduce((n, r) => n + r.nodes, 0),
    'texts',
    reports.reduce((n, r) => n + r.failures.length, 0),
    'failures',
  );
  if (errors.length || reports.some((r) => r.failures.length)) process.exitCode = 1;
} finally {
  await browser.close();
  server.httpServer.close();
}
