// Usage (after npm run build): node docs/development/V8-04B/build-audit.mjs dist [baseline-dist]
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import ts from 'typescript';

const list = directory => readdirSync(join(directory, 'assets')).filter(name => name.endsWith('.js'));
const market = /(?:MarketPanel|NightMarket|Gathering|marketActions|ghostMarket|gatheringEngine)/i;
function audit(directory) {
  const js = list(directory).map(name => ({ name, bytes: readFileSync(join(directory, 'assets', name)).length }))
    .sort((a, b) => b.bytes - a.bytes);
  assert(js.length > 0, 'production JavaScript missing');
  assert.deepEqual(js.filter(x => x.bytes > 500_000), [], 'oversized JavaScript block');
  const pending = [...readFileSync(join(directory, 'index.html'), 'utf8')
    .matchAll(/<script\b[^>]*\bsrc=["']\/([^"']+\.js)["']/g)].map(r => resolve(directory, r[1]));
  assert(pending.length > 0, 'HTML static entry missing');
  // Startup preflights the save then imports mount as the first playable screen.
  const mount = js.filter(f => /^mount-/.test(f.name));
  assert.equal(mount.length, 1, 'playable startup entry missing');
  pending.push(resolve(directory, 'assets', mount[0].name));
  const visited = new Set();
  while (pending.length) {
    const path = pending.pop();
    if (visited.has(path)) continue;
    visited.add(path);
    const source = ts.createSourceFile(path, readFileSync(path,'utf8'), ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    for (const stmt of source.statements) {
      if (!ts.isImportDeclaration(stmt) && !ts.isExportDeclaration(stmt)) continue;
      if (!stmt.moduleSpecifier || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const specifier = stmt.moduleSpecifier.text;
      if (specifier.startsWith('.')) pending.push(resolve(dirname(path), specifier));
    }
  }
  const initial = js.filter(f => [...visited].some(path => basename(path) === f.name));
  assert.deepEqual(initial.filter(f => market.test(f.name)), [], 'market code loaded through a home static edge');
  for (const file of visited) {
    assert(!/青眼|神识鉴照|威压截拍|夜渡鬼市/.test(readFileSync(file,'utf8')), 'market content leaked into ' + basename(file));
  }
  return { chunkCount: js.length, largest: js[0], initial, initialBytes: initial.reduce((n,f) => n + f.bytes, 0), market: js.filter(f => market.test(f.name)) };
}
const current = audit(process.argv[2] ?? 'dist');
assert(current.market.some(f => /MarketPanel/.test(f.name)), 'market entry was not split');
assert(current.market.some(f => /NightMarket/.test(f.name)), 'night stage was not split');
assert(current.market.some(f => /Gathering/.test(f.name)), 'gathering stage was not split');
const baseline = process.argv[3] && audit(process.argv[3]);
if (baseline) assert(current.initialBytes <= baseline.initialBytes, 'home JS grew compared with the frozen baseline');
console.log(JSON.stringify({ current, ...(baseline ? { baseline, initialByteDelta: current.initialBytes - baseline.initialBytes } : {}) }, null, 2));
