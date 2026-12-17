// Do not allow a split immediately after networkidle to masquerade as a cold-start saving.
// No input / imports / fixture / synthetic clock during measurement. Page, SW and installed caches recorded separately.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const [dist, out] = process.argv.slice(2);
assert(path.isAbsolute(dist) && path.isAbsolute(out) && !fs.existsSync(out));
fs.mkdirSync(out, { recursive: true });
const req = createRequire(path.join(process.env.INPUT_TREE || process.cwd(), 'package.json')),
  { preview } = await import(pathToFileURL(req.resolve('vite')).href),
  pw = req(process.env.PW_PATH || 'playwright'),
  sha = (x) => createHash('sha256').update(x).digest('hex');
const srv = await preview({
    configFile: false,
    publicDir: false,
    build: { outDir: dist },
    preview: { host: '127.0.0.1', port: 0 },
  }),
  port = srv.httpServer.address().port;
assert(port < 4100 || port > 4108);
const origin = 'http://127.0.0.1:' + port,
  br = await pw.chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  });
const timing = () =>
  [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
    .filter((x) => x.name.startsWith(location.origin))
    .map((x) => ({
      path: new URL(x.name).pathname,
      start: x.startTime,
      end: x.responseEnd,
      decoded: x.decodedBodySize,
      encoded: x.encodedBodySize,
      wire: x.transferSize,
      initiator: x.initiatorType,
    }));
const product = (x) => x === '/' || /\.(js|css)$/.test(x);
const bytesFor = (q) => fs.statSync(path.join(dist, q === '/' ? 'index.html' : q)).size;
async function one(d) {
  const phone = d === 'phone',
    vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    ctx = await br.newContext({
      viewport: vp,
      isMobile: phone,
      hasTouch: phone,
      serviceWorkers: 'allow',
      locale: 'zh-CN',
    }),
    page = await ctx.newPage();
  const a = { d, viewport: vp, chromium: br.version(), noInput: true, resp: [], errors: [], readings: [] };
  const clock = performance.now();
  page.on('response', (r) => {
    const u = new URL(r.url());
    a.resp.push([Math.round(performance.now() - clock), u.pathname, r.status(), r.fromServiceWorker()]);
  });
  page.on('pageerror', (e) => a.errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') a.errors.push(m.text());
  });
  try {
    await page.goto(origin);
    await page.locator('.hub-fixed-dock').first().waitFor();
    await page.waitForLoadState('networkidle');
    for (const lab of [0, 1750, 5000, 12000]) {
      if (lab) {
        const at = await page.evaluate(() => performance.now());
        if (at < lab) await page.waitForTimeout(lab - at);
      }
      const at = await page.evaluate(() => performance.now()),
        pageTiming = await page.evaluate(timing),
        workerTiming = [];
      for (const w of ctx.serviceWorkers()) {
        const rows = await w.evaluate(timing).catch(() => []);
        workerTiming.push(...rows);
      }
      const storage = await page.evaluate(async () =>
        (
          await Promise.all(
            (await caches.keys()).map(async (k) =>
              (await (await caches.open(k)).keys()).map((q) => new URL(q.url).pathname),
            ),
          )
        )
          .flat()
          .sort(),
      );
      const observed = [...new Set(pageTiming.filter((x) => product(x.path)).map((x) => x.path))].sort(),
        workerProducts = [
          ...new Set([...workerTiming.map((x) => x.path), ...storage].filter(product)),
        ].sort();
      const union = [...new Set([...observed, ...workerProducts])].sort();
      a.readings.push({
        lab,
        at,
        pageTiming,
        workerTiming,
        storage,
        observed,
        workerProducts,
        union,
        uniquePageBytes: observed.reduce((n, x) => n + bytesFor(x), 0),
        uniqueWorkerAndPageBytes: union.reduce((n, x) => n + bytesFor(x), 0),
        totalPageEncoding: pageTiming.filter((x) => product(x.path)).reduce((n, x) => n + x.encoded, 0),
      });
    }
    assert(
      a.readings.at(-1).at >= 11950 && a.readings.at(-1).storage.length > 1 && !a.errors.length,
      JSON.stringify(a.errors),
    );
    a.shellFetched = JSON.parse(
      /const edition = (.*?);\n/.exec(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8'))[1],
    ).shell;
    a.fingerprint = sha(
      JSON.stringify(
        a.readings
          .at(-1)
          .union.map((q) => [q, sha(fs.readFileSync(path.join(dist, q === '/' ? 'index.html' : q)))]),
      ),
    );
    a.ok = true;
  } finally {
    await ctx.close();
    fs.writeFileSync(out + '/' + d + '.json', JSON.stringify(a, null, 2) + '\n');
  }
  console.log(
    d,
    a.readings.map((r) => [
      r.lab,
      r.observed.length,
      r.uniquePageBytes,
      r.union.length,
      r.uniqueWorkerAndPageBytes,
    ]),
  );
}
try {
  await Promise.all(['desktop', 'phone'].map(one));
} finally {
  await br.close();
  await srv.close();
}
