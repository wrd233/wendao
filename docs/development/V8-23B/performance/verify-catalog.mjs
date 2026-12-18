import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const catalog = join(root, 'src/data/natalCraft/catalog');
const out = mkdtempSync(join(tmpdir(), 'wendao-catalog-'));
try {
  const p = spawnSync(process.execPath, [join(here, 'catalog-generate.mjs'), root, catalog,
    join(here, 'inflate-template.ts'), out, '--verify-existing'], { encoding: 'utf8', maxBuffer: 2_000_000 });
  assert.equal(p.status, 0, p.stderr);
  for (const name of ['inflate.ts'])
    assert.deepEqual(readFileSync(join(out,name)), readFileSync(join(catalog,name)), name + ': drift');
  console.log(p.stdout);
} finally {
  rmSync(out, { recursive: true, force: true });
}
