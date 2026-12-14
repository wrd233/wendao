// Full gate; no optional "skip browser"/"update snapshot" mode.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { build, npmStep, outsideRepo, sha, withSnapshot } from './snapshot.mjs';
import { regress } from './regress.mjs';
import { browser } from './browser.mjs';
import { preview, withBrowser } from './preview.mjs';

const args = process.argv.slice(2);
assert(!args.length || (args.length === 2 && args[0] === '--out' && args[1]),
  'node tools/baseline/verify.mjs [--out NEW_DIRECTORY_OUTSIDE_REPOSITORY]');
const dest = args.length ? resolve(args[1]) : null;
if (dest) {
  outsideRepo(dirname(dest));
  assert(!existsSync(dest), 'The output directory must not exist; refusing to overwrite it.');
}

const started = performance.now();
const report = await withSnapshot(async ctx => {
  await npmStep(ctx, 'run', 'typecheck');
  await npmStep(ctx, 'run', 'test');
  const files = await build(ctx);
  const output = join(ctx.temp, 'actual');
  const raw = await regress(ctx, output);
  const screenshotsDir = join(output, 'screenshots');
  const evidence = await withBrowser(ctx, true, tools => preview(files, url =>
    browser({ url, ...tools, tempDir: ctx.temp, raw, screenshotsDir })));
  ctx.signal.throwIfAborted();
  for (const { screenshot } of [...evidence.visits, evidence.recovery]) {
    assert.equal(sha(readFileSync(join(screenshotsDir, screenshot.filename))), screenshot.sha256);
  }
  const result = {
    status: 'passed', ...ctx.proof, browser: evidence,
    elapsedMs: Math.round(performance.now() - started),
  };
  if (dest) {
    writeFileSync(join(output, 'checks.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    mkdirSync(dest, { mode: 0o700 });
    for (const name of readdirSync(output)) {
      cpSync(join(output, name), join(dest, name), { recursive: true, force: false, errorOnExist: true });
    }
  }
  return result;
});
console.log(JSON.stringify(report, null, 2));
