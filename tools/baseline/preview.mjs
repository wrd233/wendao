import assert from 'node:assert/strict';
import { accessSync, constants, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, isAbsolute, join } from 'node:path';
import { run } from './snapshot.mjs';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
};

// Bind port 0 before advertising the URL. Only dist's in-memory file table is served.
export async function preview(files, inspect) {
  let origin;
  const server = createServer((req, res) => {
    const reject = status => { res.writeHead(status); res.end(); };
    if (req.headers.host !== origin.host || !['GET', 'HEAD'].includes(req.method)) return reject(403);
    let path;
    try { path = decodeURIComponent(new URL(req.url, origin).pathname); }
    catch { return reject(400); }
    if (path === '/') path = '/index.html';
    if (!files.has(path)) return reject(404);
    const bytes = files.get(path);
    res.writeHead(200, {
      'Content-Type': types[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-store', 'Content-Length': bytes.length,
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  });
  await new Promise((ready, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ready);
  });
  try {
    origin = new URL('http://127.0.0.1:' + server.address().port + '/');
    return await inspect(origin.href);
  } finally {
    await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  }
}

// Browser dependencies are temporary tooling, not part of the classic lock or application.
export async function withBrowser(ctx, headless, inspect) {
  const dir = join(ctx.temp, 'browser-tools');
  mkdirSync(dir);
  writeFileSync(join(dir, 'package.json'), '{"private":true}');
  const req = createRequire(join(dir, 'package.json'));
  const pw = '1.62.1';
  const linuxShell = '143.0.4';
  let executablePath = process.env.G01_CHROME;
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!executablePath && process.platform === 'darwin' && existsSync(mac)) executablePath = mac;
  const shell = !executablePath && headless && process.platform === 'linux' && process.arch === 'x64';
  const packages = ['playwright@' + pw, ...(shell ? ['@sparticuz/chromium@' + linuxShell] : [])];
  console.error('[G01] temporary browser tools: ' + packages.join(', '));
  await run(ctx, 'npm', ['install', '--ignore-scripts', '--no-save', '--no-package-lock', ...packages], { cwd: dir });
  const env = {
    HOME: ctx.temp, TMPDIR: dir, TMP: dir, TEMP: dir, XDG_CACHE_HOME: join(dir, 'cache'),
    XDG_CONFIG_HOME: join(dir, 'config'), PLAYWRIGHT_BROWSERS_PATH: join(dir, 'browsers'),
  };
  const old = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try {
    const { chromium } = req('playwright');
    ctx.proof.playwright = req('playwright/package.json').version;
    assert.equal(ctx.proof.playwright, pw);
    if (shell) {
      const binary = req('@sparticuz/chromium');
      executablePath = await (binary.default ?? binary).executablePath();
      ctx.proof.browserSource = '@sparticuz/chromium@' + linuxShell;
    } else if (!executablePath) {
      assert.notEqual(process.env.G01_OFFLINE, '1', 'Offline: set G01_CHROME to a Chromium executable');
      await run(ctx, process.execPath, [join(dir, 'node_modules/playwright/cli.js'), 'install', 'chromium'],
        { cwd: dir, env });
      executablePath = chromium.executablePath();
      ctx.proof.browserSource = 'Playwright Chromium';
    } else ctx.proof.browserSource = 'local Chromium executable, fresh profile';
    assert(isAbsolute(executablePath), 'G01_CHROME must be an absolute executable path');
    accessSync(executablePath, constants.X_OK);
    ctx.signal.throwIfAborted();
    return await inspect({ chromium, executablePath });
  } finally {
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}
