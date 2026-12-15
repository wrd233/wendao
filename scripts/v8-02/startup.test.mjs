import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';

const read = file => readFileSync(file, 'utf8');

// Follow static ES imports/re-exports, including side effects. Inline
// import('./scene') and import type are intentionally outside this graph.
function graph(entry) {
  const pending = [entry], files = new Set();
  for (const file of pending) {
    if (files.has(file)) continue;
    files.add(file);
    const ast = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest);
    for (const node of ast.statements) {
      if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node))) continue;
      if (node.isTypeOnly || node.importClause?.isTypeOnly) continue;
      const spec = node.moduleSpecifier?.text;
      if (!spec?.startsWith('.')) continue;
      const base = join(dirname(file), spec);
      const next = ['.ts', '.tsx', '/index.ts', '/index.tsx'].map(ext => base + ext).find(existsSync);
      if (next) pending.push(next);
    }
  }
  return files;
}

it('keeps save acquisition ahead of the engine and optional scenes out of the new-game import graph', () => {
  expect([...graph('src/main.tsx')]).toEqual(['src/main.tsx', 'src/saveKey.ts']);
  const eager = graph('src/mount.tsx');
  expect(eager).toContain('src/store/worldStore.ts');
  for (const file of [
    'src/store/useGameStore.ts', 'src/engine/combat/DuelEngine.ts', 'src/engine/combat/CombatEngine.ts',
    'src/engine/sectRtsEngine.ts', 'src/data/lore.ts', 'src/components/layout/RetreatActions.tsx',
    'src/components/layout/DaoLadderSheet.tsx', 'src/components/glossary/GlossaryPopover.tsx',
  ]) {
    expect(existsSync(file), file).toBe(true);
    expect(eager, file).not.toContain(file);
  }
});

it('resolves all static backdrop URLs to the converted art, including CSS-only scenes', () => {
  const sources = readdirSync('src', { recursive: true }).filter(f => /\.(?:tsx?|css)$/.test(f));
  const art = new Set();
  for (const file of sources) {
    for (const match of read(join('src', file)).matchAll(/\/art\/[\w./-]+\.(?:webp|jpg|jpeg)/gi)) art.add(match[0]);
  }
  expect(art.size).toBeGreaterThanOrEqual(6);
  for (const path of art) {
    expect(path).toMatch(/\.webp$/);
    expect(existsSync(join('public', path)), path).toBe(true);
  }
});
