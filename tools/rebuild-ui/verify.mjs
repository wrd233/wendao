import assert from 'node:assert/strict';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { buildDemo, startPreview, temporary } from './server.mjs';
import { runCase } from './probe.mjs';
import { journeys, keyboard, largeText, late, lateReset, noStorage, rejection, stale } from './journeys.mjs';

const require = createRequire(import.meta.url);
const dir = await temporary('evidence');
console.log('证据目录：' + dir);
const report = {
  started: new Date().toISOString(), node: process.version, passed: false,
  endpoints: [], cases: [],
};

async function boundaries(build, url) {
  const { demo, classic } = build.graph;
  const sources = demo.map(m => m.id).filter(id => id.startsWith('src/'));
  const code = (await Promise.all(build.files.filter(f => f.endsWith('.js')).map(
    f => readFile(join(build.outDir, f), 'utf8')))).join('\n');
  report.isolation = {
    demoModules: demo.length, classicModules: classic.length, sources,
    art: demo.map(m => m.id).filter(id => id.startsWith('public/art/')),
    emitted: build.files,
    classicDemoImports: classic.filter(m => /^(src\/)?rebuild\//.test(m.id)).map(m => m.id),
    forbidden: code.match(/wendao_changsheng_save_v1|localStorage|indexedDB|saveEngine|useGameStore/g) || [],
    dedicatedKey: code.includes('wendao.lujin.demo.g06.v1'),
  };
  assert.deepEqual(report.isolation.forbidden, []);
  assert.deepEqual(report.isolation.classicDemoImports, []);
  assert(report.isolation.dedicatedKey);
  assert(sources.length && sources.every(path => path.startsWith('src/rebuild/ui/')));
  for (const [path, status] of [
    ['/rebuild/', 200], ['/rebuild/index.html', 200], ['/', 404], ['/index.html', 404],
    ['/src/main.tsx', 404], ['/rebuild/missing', 404], ['/graph.json', 404],
  ]) {
    const r = await fetch(new URL(path, url), { redirect: 'manual' });
    report.endpoints.push({ path, status: r.status });
    assert.equal(r.status, status, path);
    if (status === 200) assert.match(await r.text(), /芦津演示/);
  }
}

let browser;
let preview;
try {
  const build = await buildDemo({ auditDefault: true });
  await copyFile(build.graphPath, join(dir, 'graph.json'));
  preview = await startPreview(build);
  console.log('独立生产预览：' + preview.url + '（结束自动关闭）');
  await boundaries(build, preview.url);

  const pkg = process.env.PLAYWRIGHT_PATH ? resolve(process.env.PLAYWRIGHT_PATH) : 'playwright';
  const { chromium } = require(pkg);
  report.playwright = require(join(dirname(require.resolve(pkg)), 'package.json')).version;
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined });
  report.browser = 'Chromium ' + browser.version();
  report.executable = process.env.CHROME ? 'CHROME' : 'Playwright bundled';
  const desktop = { width: 1280, height: 800 };
  const phone = { width: 390, height: 844, touch: true };
  const cases = [
    [{ ...desktop, name: 'desktop', full: true }, journeys],
    [{ ...phone, name: 'phone', full: true, direct: true }, journeys],
    [{ width: 320, height: 568, touch: true, name: 'narrow' }, journeys],
    [{ width: 844, height: 390, touch: true, name: 'landscape' }, journeys],
    [{ ...phone, name: 'reject', scenario: 'reject' }, rejection],
    [{ ...desktop, name: 'stale', scenario: 'stale' }, stale],
    [{ ...phone, name: 'late', scenario: 'late' }, late],
    [{ ...desktop, name: 'reset', scenario: 'late' }, lateReset],
    [{ ...phone, name: 'no-storage', blocked: true, scenario: 'loading' }, noStorage],
    [{ ...desktop, name: 'keyboard', reduced: true }, keyboard],
    [{ ...phone, name: 'enlarged', reduced: true }, largeText],
  ];
  for (const [options, test] of cases) {
    await runCase(browser, preview.url, dir, report, options, test);
  }
  assert.equal(report.cases.length, cases.length);
  assert(report.cases.every(c => c.passed));
  report.passed = true;
} catch (error) {
  report.failure = String(error.stack || error);
  process.exitCode = 1;
  console.error(report.failure);
} finally {
  try {
    await browser?.close();
  } finally {
    await preview?.close();
    report.finished = new Date().toISOString();
    await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
    console.log((report.passed ? '通过' : '失败') + '，完整记录：' + join(dir, 'report.json'));
  }
}
