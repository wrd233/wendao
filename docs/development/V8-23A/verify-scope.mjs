import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const owner = JSON.parse(readFileSync(new URL('scope.json', import.meta.url), 'utf8'));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const list = (...args) => git(...args).split('\0').filter(Boolean);
const allowed = path => owner.writePaths.some(rule => rule.endsWith('/**')
  ? path.startsWith(rule.slice(0, -2))
  : path === rule);
assert.equal(git('rev-parse', owner.base + '^{tree}').trim(), owner.tree, 'wrong base tree');
git('merge-base', '--is-ancestor', owner.base, 'HEAD');
git('diff', '--check', owner.base, 'HEAD');
git('diff', '--check', owner.base);
assert.equal(git('rev-list', '--merges', owner.base + '..HEAD').trim(), '');
const committed = list('diff', '--no-renames', '--name-only', '-z', owner.base, 'HEAD');
const pending = list('diff', '--no-renames', '--name-only', '-z', 'HEAD');
const untracked = list('ls-files', '--others', '--exclude-standard', '-z');
const historic = git('rev-list', owner.base + '..HEAD').trim().split('\n').filter(Boolean).flatMap(rev =>
  list('diff-tree', '--no-commit-id', '--no-renames', '-r', '--name-only', '-z', rev));
const paths = [...new Set([...committed, ...pending, ...untracked, ...historic])].sort();
assert.deepEqual(paths.filter(path => !allowed(path)), [], 'write scope');
assert(!git('diff', '--numstat', '--no-renames', owner.base).split('\n').some(l => l.startsWith('-\t-\t')), 'binary or machine-generated artifacts must be detached');
if (process.argv.includes('--release')) {
  assert.deepEqual(pending, [], 'tracked files not committed');
  assert.deepEqual(untracked, [], 'untracked files not committed');
  assert.equal(git('branch', '--show-current').trim(), owner.branch);
}
console.log(JSON.stringify({ base: owner.base, tree: owner.tree, head: git('rev-parse', 'HEAD').trim(), committed: committed.length,
  pending: pending.length, untracked: untracked.length, paths }, null, 2));
