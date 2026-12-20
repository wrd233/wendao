// Hash a complete evidence directory without importing personal/browser data.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
const [action, path, output] = process.argv.slice(2);
assert(['index','check'].includes(action) && path && output && process.argv.length === 5,
  'Usage: node docs/development/V8-24A/evidence-index.mjs index|check DIRECTORY MANIFEST.json');
const directory = realpathSync(path);
const manifest = join(realpathSync(dirname(resolve(output))), basename(output));
const outside = candidate => {
  const r = relative(repo, candidate);
  return r === '..' || r.startsWith('..' + sep);
};
assert(outside(manifest), 'The manifest must be outside the checkout');
const digest = value => createHash('sha256').update(value).digest('hex');
function index(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const name = join(dir, entry.name);
    assert(!entry.isSymbolicLink(), 'Do not include linked files: ' + relative(directory, name));
    if (entry.isDirectory()) return index(name);
    assert(entry.isFile(), 'Unsupported entry: ' + relative(directory, name));
    if (name === manifest) return [];
    const bytes = readFileSync(name);
    return [{path:relative(directory, name).split(sep).join('/'), bytes:bytes.length, sha256:digest(bytes)}];
  });
}
const files = index(directory).sort((a,b)=>a.path === b.path ? 0 : a.path < b.path ? -1 : 1);
assert(files.length > 0, 'Do not certify missing evidence');
const result = {version:1, treeSha256:digest(JSON.stringify(files)), files};
if (action === 'index') writeFileSync(manifest, JSON.stringify(result, null, 2) + '\n', {flag:'wx'});
else assert.deepEqual(result, JSON.parse(readFileSync(manifest, 'utf8')), 'Evidence bytes or inventory changed');
console.log(JSON.stringify({action, files:files.length, treeSha256:result.treeSha256}));
