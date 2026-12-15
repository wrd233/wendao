import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha } from './ledger.mjs';

// One portable review directory. Raw element rectangles, every intermediate
// screenshot and the complete import graphs also remain in the temporary dir.
export async function evidence(dir, report) {
  const output = join(dir, 'evidence');
  const screensDir = join(output, 'screens');
  const records = join(output, 'recordings');
  await mkdir(screensDir, { recursive: true });
  await mkdir(records);
  const audit = report.isolation;
  const bundle = {
    game: 'R10 · G20', started: report.started, finished: new Date().toISOString(), passed: true,
    node: report.node, playwright: report.playwright, browser: report.browser,
    protocol: '独立生产预览 · 四个 Chromium 临时资料，触屏为模拟 · 仅控制 Date.now 和候选摘要返回时序 · G05 只读核账',
    timing: 'Canvas 真实 rAF，实战含手操与截图；1000 层另取 8 秒无操作窗口。绘制耗时不含合成、屏幕延迟；非真机帧率。',
    modules: {
      r10: audit.r10Modules, classic: audit.classicModules, rendered: audit.rendered.length,
      active: Object.fromEntries(Object.entries(audit.groups).map(([name, files]) => [name, files.length])),
      defaultImportedRebuild: audit.classicRebuildModules, classicTokens: audit.classicTokens,
      readOnlyModules: audit.readOnlyModules, readOnlyRendered: audit.readOnlyRendered,
      bridges: audit.readOnlyEdges, codec: audit.codec,
    },
    bundle: audit.bundle, endpoints: report.endpoints, viewports: [],
  };
  for (const c of report.cases) {
    const summary = report.summary.find(s => s.name === c.name);
    const screens = [];
    const arena = structuredClone(c.arena);
    const labels = ['fresh', 'atlas'];
    if (['phone', 'desktop'].includes(c.name)) {
      labels.push('opening', 'first-pill', 'tower-live', 'tower-restored', 'frost-live', 'frost-restored',
        'trial-live', 'sets', 'wash-preview', 'mark-preview', 'mark-restored', 'custom-restored',
        'gift-reload', 'v21-preview', 'paused-restored');
      for (const proof of [arena.tower.summary, arena.frost.summary, arena.trial.summary, arena.trial.benchmark]) {
        const old = proof.file;
        await copyFile(join(dir, old), join(records, old));
        const digest = sha(await readFile(join(records, old)));
        if (proof.sha256) assert.equal(digest, proof.sha256);
        proof.file = 'recordings/' + old;
        proof.sha256 = digest;
      }
    } else labels.push('trial-paused');
    for (const label of labels) {
      const name = c.name + '-' + label + '.jpg';
      assert(c.screens.includes(name), '缺少视口图：' + name);
      const file = 'screens/' + name;
      await copyFile(join(dir, name), join(output, file));
      screens.push({ file, sha256: sha(await readFile(join(output, file))) });
    }
    bundle.viewports.push({
      ...summary, touch: c.touch, screens, navigation: c.navigation, lazy: c.lazy,
      arena, workshop: c.workshop, fresh: c.fresh, offline: c.offline, commerce: c.commerce, lujin: c.lujin,
      rollback: c.rollback, imports: c.migrations, heaven: c.heaven,
      reducedMotion: c.motion ?? null, storageViolations: c.storageViolations,
      consoleErrors: c.console.filter(e => e.type === 'error').length,
      maxSheets: Math.max(...c.views.map(v => v.sheets)),
      routes: c.routes, steps: c.actions.map(a => a.id),
      assertions: c.views.map(v => ({ view: v.label, controls: v.controls.length, errors: v.errors })),
      publications: c.frames.map(f => ({ step: f.label, version: f.version, hash: f.checksum })),
      milestones: c.frames.filter(f => ['fresh', 'foundation', 'first-pill', 'tower', 'return', '490',
        '580-first', 'win', 'late-rejected', 'gift-signed', 'v21-restored', 'v20-restored', 'paused-restored',
        'resumed', 'grant', 'above', 'mortal-reload', 'tower-restored', 'frost-restored', 'trial-isolated',
        'wash-restored', 'mark-restored', 'custom-restored'].includes(f.label)).map(f => ({
        step: f.label, version: f.version, ms: f.time, hash: f.checksum, assets: f.assets, frontier: f.frontier,
        receipts: f.receipts, pills: f.reading.pills, stones: f.reading.stones, owner: f.reading.owner,
        life: f.reading.life, epoch: f.reading.epoch, source: f.reading.source,
      })),
    });
  }
  const path = join(output, 'browser.json');
  await writeFile(path, JSON.stringify(bundle, null, 2) + '\n', { flag: 'wx' });
  console.log('审查用摘要及配图：' + output);
}
