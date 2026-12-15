import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha } from './ledger.mjs';

// A small self-contained review set. The complete unabridged trace, every
// intermediate screenshot and the two module graphs stay in the temporary dir.
export async function evidence(dir, report) {
  const output = join(dir, 'evidence');
  await mkdir(join(output, 'screens'), { recursive: true });
  const audit = report.isolation;
  const bundle = {
    game: 'R10', node: report.node, playwright: report.playwright, browser: report.browser,
    protocol: '独立生产预览 · 四个临时同源资料 · 仅控制 Date.now 和候选摘要返回时序 · 只读核账',
    modules: {
      r10: audit.r10Modules, classic: audit.classicModules, rendered: audit.rendered.length,
      active: Object.fromEntries(Object.entries(audit.groups).map(([name, files]) => [name, files.length])),
      defaultImportedRebuild: audit.classicRebuildModules, classicTokens: audit.classicTokens,
      readOnlyModules: audit.readOnlyModules, readOnlyRendered: audit.readOnlyRendered,
      bridges: audit.readOnlyEdges, codec: audit.codec,
    },
    endpoints: report.endpoints, viewports: [],
  };
  for (const c of report.cases) {
    const summary = report.summary.find(s => s.name === c.name);
    const screens = [];
    const labels = ['defenses', 'first-pill', 'paper-reload', '580-home', 'gift-reload', 'v21-preview', 'paused-restored'];
    if (['phone', 'desktop'].includes(c.name)) labels.push('opening', 'win', 'return', 'tower', 'late-rejected', 'chronicle');
    for (const label of labels) {
      const name = c.name + '-' + label + '.jpg';
      assert(c.screens.includes(name), '缺少视口图：' + name);
      const file = 'screens/' + name;
      await copyFile(join(dir, name), join(output, file));
      screens.push({ file, sha256: sha(await readFile(join(output, file))) });
    }
    bundle.viewports.push({
      ...summary, screens, fresh: c.fresh, offline: c.offline, commerce: c.commerce, lujin: c.lujin,
      rollback: c.rollback, imports: c.migrations, heaven: c.heaven,
      reducedMotion: c.motion ?? null, storageViolations: c.storageViolations,
      consoleErrors: c.console.filter(e => e.type === 'error').length,
      maxSheets: Math.max(...c.views.map(v => v.sheets)),
      milestones: c.frames.filter(f => ['fresh', 'foundation', 'first-pill', 'tower', 'return', '490',
        '580-first', 'win', 'late-rejected', 'gift-signed', 'v21-restored', 'v20-restored', 'paused-restored',
        'resumed', 'grant', 'above', 'mortal-reload'].includes(f.label)).map(f => ({
        step: f.label, version: f.version, ms: f.time, hash: f.checksum, assets: f.assets,
        receipts: f.receipts, pills: f.reading.pills, stones: f.reading.stones, owner: f.reading.owner,
        life: f.reading.life, epoch: f.reading.epoch, source: f.reading.source,
      })),
    });
  }
  const path = join(output, 'browser.json');
  await writeFile(path, JSON.stringify(bundle, null, 2) + '\n', { flag: 'wx' });
  console.log('审查用摘要及配图：' + output);
}
