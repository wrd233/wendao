import { expect, it } from 'vitest';
import { measure } from './bundle.mjs';

const chunk = (fileName, module, imports = [], dynamicImports = []) => ({
  type: 'chunk', fileName, imports, dynamicImports, code: '山',
  isEntry: fileName === 'main.js', viteMetadata: { importedCss: new Set() },
  modules: { ['src/rebuild/' + module]: { renderedLength: 1 } },
});
const fixture = () => [
  chunk('main.js', 'ui/main.tsx', [], ['start.js']),
  chunk('start.js', 'ui/start.tsx', ['reader.js', 'shared.js'], ['show.js', 'map.js', 'book.js']),
  chunk('reader.js', 'app/grand.ts', ['shared.js']),
  chunk('shared.js', 'arena/engine/index.ts'),
  chunk('show.js', 'arena/ArenaStage.tsx', ['shared.js']),
  chunk('map.js', 'ui/G20Atlas.tsx'),
  chunk('book.js', 'ui/G20Gear.tsx'),
];
const audit = (files, hasWarned = false) => measure(files, id => id, { hasWarned });

it('counts the implicit application entry and each shared dependency once', () => {
  const files = fixture();
  files[4].viteMetadata.importedCss.add('stage.css');
  const report = audit([...files, { type: 'asset', fileName: 'stage.css', source: 'a{}' }]);
  expect(report.bootJS).toMatchObject({ count: 4, bytes: 12 });
  expect(report.allJS).toMatchObject({ count: 7, bytes: 21 });
  expect(report.bootCSS.count).toBe(0);
  expect(report.allCSS.bytes).toBe(3);
});

it('detects an accidental eager Canvas dependency through a shared module', () => {
  const files = fixture();
  files[3].imports.push('show.js');
  expect(() => audit(files)).toThrow('按需界面被首屏提前拉入');
});

it('checks actual UTF-8 bytes, including non-startup chunks', () => {
  const files = fixture();
  files[5].code = '法'.repeat(166_666) + 'ab';
  expect(audit(files).scripts[0].bytes).toBe(500_000);
  files[5].code += 'c';
  expect(() => audit(files)).toThrow('超过 500 kB');
});

it('fails even when a warning is unrelated to file size', () => {
  expect(() => audit(fixture(), true)).toThrow('构建有告警');
});
