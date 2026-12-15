import assert from 'node:assert/strict';
import { copyFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { buildR10, startPreview, temporary } from './server.mjs';
import { runCase } from './probe.mjs';
import { evidence } from './evidence.mjs';
import { journey } from './journeys.mjs';
import { loadDomains } from '../rebuild-arena/server.mjs';

const require = createRequire(import.meta.url);
const dir = await temporary('evidence');
console.log('证据目录：' + dir);
const report = {
  started: new Date().toISOString(), node: process.version, passed: false,
  endpoints: [], cases: [],
};

async function boundaries(build, url) {
  const { r10, classic, audit, groups, rendered } = build.graph;
  report.isolation = {
    r10Modules: r10.length, classicModules: classic.length, rendered, groups, ...audit,
    art: r10.map(m => m.id).filter(id => id.startsWith('public/art/')),
    emitted: build.files,
  };
  for (const [path, status] of [
    ['/rebuild/', 200], ['/rebuild/index.html', 200], ['/', 404], ['/index.html', 404],
    ['/src/main.tsx', 404], ['/rebuild/missing', 404], ['/graph.json', 404],
  ]) {
    const r = await fetch(new URL(path, url), { redirect: 'manual' });
    report.endpoints.push({ path, status: r.status });
    assert.equal(r.status, status, path);
    if (status === 200) assert.match(await r.text(), /问鼎长生/);
  }
}

let preview;
try {
  const build = await buildR10({ auditDefault: true });
  // Never import game internals in the browser. A separate, no-DOM Node
  // process context verifies each untrusted packet the UI lets us download.
  const domains = await loadDomains();
  await copyFile(build.graphPath, join(dir, 'graph.json'));
  preview = await startPreview(build);
  console.log('独立生产预览：' + preview.url + '（结束自动关闭）');
  await boundaries(build, preview.url);

  const pkg = process.env.PLAYWRIGHT_PATH ? resolve(process.env.PLAYWRIGHT_PATH) : 'playwright';
  const { chromium } = require(pkg);
  report.playwright = require(join(dirname(require.resolve(pkg)), 'package.json')).version;
  report.executable = process.env.CHROME ? 'CHROME' : 'Playwright bundled';
  const cases = [
    { name: 'desktop', width: 1280, height: 800, touch: false, reduced: false },
    { name: 'phone', width: 390, height: 844, touch: true, reduced: false },
    { name: 'narrow', width: 320, height: 568, touch: true, reduced: true },
    { name: 'landscape', width: 844, height: 390, touch: true, reduced: true },
  ];
  // A second live Canvas, unrelated profiles starting up and the driver's
  // concurrent screenshots all affect rAF. Keep each benchmark independent;
  // the two reduced-motion layout probes can share the remaining time.
  for (const batch of [[cases[0]], [cases[1]], cases.slice(2)]) {
    const results = await Promise.allSettled(batch.map(options =>
      runCase(chromium, preview.url, dir, report, options, probe => journey(probe, domains))));
    const failed = results.find(result => result.status === 'rejected');
    if (failed) throw failed.reason;
  }
  assert.equal(report.cases.length, cases.length);
  assert(report.cases.every(c => c.passed && c.takeover?.unchanged && c.forks.length === 5 &&
    c.offline?.noExtraPost && c.rollback?.originalRetained && c.migrations.length === 3 &&
    c.heaven?.noDuplicateSpend && c.heaven.crossing?.steps === 9 &&
    c.commerce?.balanceSeparated && c.returnedTo >= 4 && c.navigation?.labels.length === 7 &&
    c.rollback.v20CancelledWithoutWriting && !c.storageViolations.length));
  for (const c of report.cases.filter(c => ['desktop', 'phone'].includes(c.name))) {
    assert(c.arena?.tower.restored && c.arena.frost.restored && c.arena.trial.writes === 0);
    assert(c.workshop?.wash.persisted && c.workshop.mark.persisted);
  }
  report.summary = report.cases.map(c => {
    const controls = c.views.flatMap(v => v.controls);
    return {
      name: c.name, viewport: [c.width, c.height], launches: c.launches,
      actions: c.actions.length, frameChecks: c.frames.length, focusChecks: c.focus.length,
      focusReturns: c.returnedTo,
      storageChecks: c.storageChecks,
      layoutChecks: c.views.length, controls: controls.length, centerHits: controls.filter(b => b.hit).length,
      minWidth: Math.min(...controls.map(b => b.width)), minHeight: Math.min(...controls.map(b => b.height)),
      overflow: Math.max(...c.views.flatMap(v => Object.values(v.overflow))),
      takeover: c.takeover, forks: c.forks, errors: c.errors, screens: c.screens,
    };
  });
  await evidence(dir, report);
  report.passed = true;
} catch (error) {
  report.failure = String(error.stack || error);
  process.exitCode = 1;
  console.error(report.failure);
} finally {
  await preview?.close();
  report.finished = new Date().toISOString();
  const path = join(dir, 'report.json');
  await writeFile(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log((report.passed ? '通过' : '失败') + '，完整记录：' + path);
}
