import assert from 'node:assert/strict';
import { createInterface } from 'node:readline';
import { build, withSnapshot } from './snapshot.mjs';
import { preview, withBrowser } from './preview.mjs';

const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 1 && ['--headless', '--build'].includes(args[0])),
  'node tools/baseline/classic.mjs [--headless | --build]');
const headless = args.includes('--headless') ||
  (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY);

async function open(ctx, files, { chromium, executablePath }) {
  return preview(files, async url => {
    const browser = await chromium.launch({
      executablePath, headless, handleSIGINT: false, handleSIGTERM: false,
    });
    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
      await context.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      const page = await context.newPage();
      await page.goto(url);
      await page.locator('#root button').first().waitFor({ state: 'attached' });
      ctx.signal.throwIfAborted();
      console.log(JSON.stringify({ status: 'ready', url, headless, chromium: browser.version(), ...ctx.proof }));
      console.error('[G01] 关闭游戏页、按 Ctrl+C 或输入 q 并回车即可停止。退出后临时档清除。');
      const lines = createInterface({ input: process.stdin });
      try {
        await new Promise(done => {
          lines.on('line', line => { if (line.trim() === 'q') done(); });
          page.once('close', done);
          browser.once('disconnected', done);
          ctx.signal.addEventListener('abort', done, { once: true });
          if (page.isClosed() || !browser.isConnected() || ctx.signal.aborted) done();
        });
      } finally { lines.close(); }
    } finally { await browser.close(); }
  });
}

await withSnapshot(async ctx => {
  const files = await build(ctx);
  if (args.includes('--build')) console.log(JSON.stringify({ status: 'built', ...ctx.proof }));
  else await withBrowser(ctx, headless, tools => open(ctx, files, tools));
});
if (!args.includes('--build')) console.log(JSON.stringify({ status: 'stopped' }));
