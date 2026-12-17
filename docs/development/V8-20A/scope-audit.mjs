import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

const root = resolve(import.meta.dirname, '../../..');
const base = 'e3e0b2ba61b1450a9144c4093c91240fef9ef2a3';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const path = 'src/data/daoLadder.ts';

// Only rewrite tuple fields [2] task and [3] reward, or tooltip copy. All other source
// tokens of this data/logic file must match (ignoring layout and comments).
function shape(text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const display = new Set();
  let tiers = 0;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'DAO_POWER_BENEFITS') {
      assert(ts.isObjectLiteralExpression(node.initializer));
      for (const item of node.initializer.properties) {
        assert(ts.isPropertyAssignment(item) && ts.isArrayLiteralExpression(item.initializer));
        for (const el of item.initializer.elements) {
          assert(ts.isStringLiteral(el));
          display.add(el.getStart(source));
        }
      }
    }
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'tiers') {
      assert(ts.isArrayLiteralExpression(node.initializer));
      for (const tuple of node.initializer.elements) {
        assert(ts.isArrayLiteralExpression(tuple));
        for (const el of tuple.elements.slice(2)) {
          assert(ts.isStringLiteral(el), 'task/reward must remain text');
          display.add(el.getStart(source));
        }
        tiers++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  const tokens = [];
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, text);
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) {
    tokens.push(display.has(scanner.getTokenStart()) ? 'DISPLAY' : scanner.getTokenText());
  }
  return { tokens, tiers, display: display.size };
}
const before = shape(git('show', base + ':' + path));
const after = shape(readFileSync(resolve(root, path), 'utf8'));
assert.deepEqual(after, before, '道阶数据只允许修改任务与奖励的文字');
assert(after.tiers > 0 && after.display >= 2 * after.tiers);

// Check literal JSX guide IDs over the tree, including files that moved.
// Dynamic targets still need actual routing and Chromium exercises.
function guides(paths, read) {
  const out = new Set();
  for (const path of paths.filter(x => x.endsWith('.tsx'))) {
    const src = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function value(node) {
      if (ts.isStringLiteral(node)) out.add(node.text);
      if (ts.isConditionalExpression(node)) { value(node.whenTrue); value(node.whenFalse); }
    }
    function visit(node) {
      if (ts.isJsxAttribute(node) && node.name.getText(src) === 'data-guide' && node.initializer) {
        if (ts.isJsxExpression(node.initializer)) {
          if (node.initializer.expression) value(node.initializer.expression);
        } else value(node.initializer);
      }
      ts.forEachChild(node, visit);
    }
    visit(src);
  }
  return out;
}
const changed = [...new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', base).split('\0'),
  ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
])].filter(Boolean);
const oldPaths = new Set(git('ls-tree', '-r', '--name-only', base, 'src').trim().split('\n'));
const oldGuides = guides(changed.filter(x => oldPaths.has(x)), x => git('show', base + ':' + x));
const newGuides = guides(changed.filter(x => existsSync(resolve(root, x))), x => readFileSync(resolve(root, x), 'utf8'));
const missing = [...oldGuides].filter(x => !newGuides.has(x));
console.log(JSON.stringify({ base, retainedTierRows: after.tiers, displayFields: after.display, scopedLiteralGuideIds: [...oldGuides].sort(), missing }, null, 2));
assert.deepEqual(missing, [], '不能移除既有引导落点');
