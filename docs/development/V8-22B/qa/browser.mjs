// Real production asset server (disk-only, loopback, kernel-assigned port) + Chromium.
// See README.md for inputs. No other app, server, cloud save, or user profile is contacted.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat, mkdir, writeFile, readdir } from 'node:fs/promises';
import { resolve, join, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { walk } from './walk.mjs';
import { recordScene } from './record.mjs';
const [phase, distArg, fixturesArg, outArg, ...selected] = process.argv.slice(2);
assert(['baseline', 'round1', 'final', 'probe'].includes(phase));
const dist = resolve(distArg),
  fixtures = resolve(fixturesArg),
  out = resolve(outArg);
const sha = raw => createHash('sha256').update(raw).digest('hex');
const manifest = JSON.parse(await readFile(join(fixtures, 'manifest.json'), 'utf8'));
const entries = {
  ...manifest.files,
  ...manifest.exercises
};
const rawFor = async id => {
  const record = entries[id],
    raw = await readFile(join(fixtures, record.file), 'utf8');
  assert.equal(sha(raw), record.sha256);
  return raw;
};
const html = await readFile(join(dist, 'index.html'));
assert(html.toString().includes('type="module"') && !html.toString().includes('/@vite/client'));
const mime = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1'),
      file = resolve(dist, '.' + decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!file.startsWith(dist + sep) || !['GET', 'HEAD'].includes(req.method) || !(await stat(file)).isFile()) throw Error();
    res.writeHead(200, {
      'content-type': mime[extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? '' : await readFile(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const pwRequire = createRequire(import.meta.url),
  pw = process.env.PW_PATH || 'playwright',
  {
    chromium
  } = pwRequire(pw);
const cases = selected.length ? selected : ['fresh', ...Object.keys(manifest.files)];
await mkdir(out, {
  recursive: true
});
const hostTime = new Date().toISOString(),
  report = {
    phase,
    hostTime,
    node: process.version,
    playwright: pwRequire(pw + '/package.json').version,
    clock: manifest.now,
    html: sha(html),
    payloadSha256: {},
    screens: {
      desktop: [1280, 800],
      phone: [390, 844]
    },
    cases,
    wholeSuite: !selected.length,
    profiles: [],
    errors: []
  };
for (const f of (await readdir(join(dist, 'assets'))).sort()) if (f.endsWith('.js') || f.endsWith('.css')) report.payloadSha256[f] = sha(await readFile(join(dist, 'assets', f)));
let browser;
let port;
const write = (name, object) => writeFile(join(out, name + '.json'), JSON.stringify(object, null, 2) + '\n');
try {
  await new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(0, '127.0.0.1', res);
  });
  port = server.address().port;
  assert(port < 4100 || port > 4108);
  const origin = 'http://127.0.0.1:' + port;
  report.endpoint = origin;
  report.isolation = {
    realUserDirectory: false,
    netlifyAndExternalBlocked: true,
    serviceWorkers: 'block',
    temporaryContexts: true
  };
  browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
  });
  report.browser = browser.version();
  console.log(report.browser, phase, origin);
  for (const id of cases) {
    await Promise.all((process.env.QA_DEVICE ? [process.env.QA_DEVICE] : ['desktop', 'phone']).map(async device => {
      const phone = device === 'phone',
        [width, height] = report.screens[device],
        raw = id === 'fresh' ? null : await rawFor(id);
      const name = device + '-' + id,
        dir = join(out, name);
      await mkdir(dir, {
        recursive: true
      });
      const info = {
          id,
          device,
          input: raw ? entries[id].sha256 : 'fresh empty storage',
          actions: [],
          facts: [],
          shots: [],
          requests: 0,
          blocked: [],
          failedAssets: [],
          consoleErrors: [],
          uncaught: []
        },
        context = await browser.newContext({
          viewport: {
            width,
            height
          },
          deviceScaleFactor: 1,
          isMobile: phone,
          hasTouch: phone,
          locale: 'zh-CN',
          timezoneId: 'Asia/Shanghai',
          serviceWorkers: 'block',
          storageState: raw ? {
            cookies: [],
            origins: [{
              origin,
              localStorage: [{
                name: 'wendao_changsheng_save_v1',
                value: raw
              }]
            }]
          } : undefined
        });
      let sealVideo;
      try {
        await context.route('**/*', async route => {
          const u = new URL(route.request().url());
          if (u.origin !== origin || u.pathname.startsWith('/.netlify/') || !['GET', 'HEAD'].includes(route.request().method())) {
            info.blocked.push({
              origin: u.origin === origin ? 'local' : u.origin,
              path: u.pathname,
              method: route.request().method()
            });
            return route.abort();
          }
          info.requests++;
          await route.continue();
        });
        await context.addInitScript(() => {
          window.__qaGestures = [];
          for (const type of ['pointerdown', 'click']) document.addEventListener(type, e => window.__qaGestures.push({
            type: e.type,
            pointer: e.pointerType,
            trusted: e.isTrusted
          }), true);
        });
        const page = await context.newPage();
        page.setDefaultTimeout(5500);
        await page.clock.setFixedTime(new Date(manifest.now));
        page.on('console', m => {
          if (m.type() === 'error') info.consoleErrors.push(m.text().slice(0, 250));
        });
        page.on('pageerror', e => info.uncaught.push(e.message));
        page.on('response', r => {
          if (r.status() >= 400) info.failedAssets.push([r.status(), new URL(r.url()).pathname]);
        });
        if (process.env.QA_VIDEO === '1' && ['frontier','tribulation'].includes(id)) sealVideo=await recordScene(context,page,join(dir,'real-play.mp4'),phone);
        await walk({
          page,
          id,
          phone,
          info,
          phase,
          manifest,
          dir,
          origin,
          sha
        });
        assert.deepEqual(info.uncaught, []);
        assert.deepEqual(info.failedAssets, []);
        assert.deepEqual(info.consoleErrors, []);
        assert.deepEqual(info.blocked, [], 'unexpected cloud, external or write request was blocked');
        assert.equal(info.actions.some(a => a.gesture?.pointer === (phone ? 'touch' : 'mouse') && a.gesture?.trusted), true);
        info.ok = true;
      } catch (e) {
        info.ok = false;
        info.error = String(e.stack).slice(0, 1700);
        report.errors.push({
          device,
          id,
          error: info.error
        });
        console.error(name, info.error.slice(0, 300));
        const pg = context.pages()[0];
        if (pg) {
          await pg.screenshot({
            path: join(dir, 'error.png'),
            timeout: 5000
          }).catch(() => {});
          info.diagnostic = await pg.locator('body').innerText({
            timeout: 1500
          }).catch(() => null);
        }
      } finally {
        if(sealVideo){
          try{info.video=await sealVideo();}catch(e){info.videoError=String(e);}
        }
        await context.close();
        info.contextClosed = true;
        report.profiles.push({
          id,
          device,
          ok: info.ok,
          actions: info.actions.length,
          screens: info.shots.length,
          consoleErrors: info.consoleErrors,
          blocked: info.blocked.length,
          failures: info.uncaught.length + info.failedAssets.length
        });
        await writeFile(join(dir, 'actions.json'), JSON.stringify(info, null, 2) + '\n');
      }
    }));
    await write('summary', report);
  }
} finally {
  await browser?.close();
  if (server.listening) await new Promise(r => server.close(r));
  report.cleanup = {
    browserClosed: !browser?.isConnected(),
    serverClosed: !server.listening,
    port
  };
  report.complete = report.errors.length === 0 && report.profiles.length === cases.length * (process.env.QA_DEVICE ? 1 : 2);
  await write('summary', report);
}
if (!report.complete) process.exitCode = 1;
console.log(report.profiles.length, 'profiles;', report.errors.length, 'failed');
