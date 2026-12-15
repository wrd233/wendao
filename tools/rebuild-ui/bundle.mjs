import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

// Keep related readers together, without sweeping their transitive dependencies
// (or the optional Canvas / atlas / gear panels) into the same chunk.
export function partition(id) {
  if (id === 'commonjsHelpers.js' || /^node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
  if (/^src\/(data|engine|utils|types)\//.test(id)) return 'legacy-reader';
  if (/^src\/(game\/(contracts|assets|time)|rebuild\/(storage|runtime))\//.test(id)) return 'ledger';
  if (id.startsWith('src/game/content/') || id.startsWith('src/rebuild/arena/engine/')) return 'atlas-engine';
  if (id.startsWith('src/game/')) return 'domains';
}

// Inspect the emitted graph, not source lengths or guesses based on filenames.
// main.tsx unconditionally imports start.tsx in this build. Both count as boot.
export function measure(output, name, logger) {
  const chunks = output.filter(item => item.type === 'chunk');
  const owner = path => {
    const matches = chunks.filter(chunk => Object.keys(chunk.modules).some(id =>
      name(id) === path && chunk.modules[id].renderedLength > 0));
    assert.equal(matches.length, 1, '缺少或重复打包：' + path);
    return matches[0].fileName;
  };
  const boot = new Set(chunks.filter(item => item.isEntry).map(item => item.fileName));
  boot.add(owner('src/rebuild/ui/start.tsx'));
  const byName = new Map(chunks.map(c => [c.fileName, c]));
  for (const id of boot) {
    const chunk = byName.get(id);
    assert(chunk, '静态依赖缺失：' + id);
    for (const file of chunk.imports) boot.add(file);
  }
  const deferred = ['arena/ArenaStage', 'ui/G20Atlas', 'ui/G20Gear'].map(component => {
    const file = owner('src/rebuild/' + component + '.tsx');
    assert(!boot.has(file), '按需界面被首屏提前拉入：' + component);
    return { component, file };
  });
  const scripts = chunks.map(c => ({
    file: c.fileName, bytes: Buffer.byteLength(c.code), gzip: gzipSync(c.code).length,
    boot: boot.has(c.fileName), imports: c.imports, dynamic: c.dynamicImports,
    styles: [...c.viteMetadata.importedCss],
  })).sort((a, b) => b.bytes - a.bytes);
  const styles = output.filter(item => item.fileName.endsWith('.css')).map(c => ({
    file: c.fileName, bytes: Buffer.byteLength(c.source), gzip: gzipSync(c.source).length,
    boot: scripts.some(s => s.boot && s.styles.includes(c.fileName)),
  }));
  const totals = files => ({
    count: files.length, bytes: files.reduce((n, c) => n + c.bytes, 0),
    gzip: files.reduce((n, c) => n + c.gzip, 0),
  });
  // Vite's default budget, checked independently in raw UTF-8 bytes as well.
  assert(scripts[0].bytes <= 500_000, 'R10 JS 超过 500 kB：' + scripts[0].file);
  assert(!logger.hasWarned, 'R10 构建有告警，请检查上文 Vite 输出。');
  return {
    scripts, styles, deferred, warnings: Number(logger.hasWarned),
    allJS: totals(scripts), bootJS: totals(scripts.filter(c => c.boot)),
    allCSS: totals(styles), bootCSS: totals(styles.filter(c => c.boot)),
  };
}
