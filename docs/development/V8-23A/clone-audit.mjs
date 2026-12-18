import { build } from 'esbuild';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--negative')) {
  throw new Error('usage: node docs/development/V8-23A/clone-audit.mjs [--negative]');
}
const plugins = args.length ? [{
  name: 'one-role-mutant',
  setup(builder) {
    builder.onLoad({ filter: /[/\\]src[/\\]store[/\\]worldStore\.ts$/ }, async ({ path }) => {
      const contents = await readFile(path, 'utf8');
      const condition = 'nascentCloneProgress({ ...state, clones }) === 2';
      if (contents.split(condition).length !== 2) throw new Error('clone mutation point must exist once');
      return { contents: contents.replace(condition, "job !== 'idle'"), loader: 'ts' };
    });
  },
}] : [];
const dir = await mkdtemp(join(tmpdir(), 'wendao-v823-clone-'));
try {
  const entry = fileURLToPath(new URL('clone-audit.ts', import.meta.url));
  const outfile = join(dir, 'clone.mjs');
  await build({ bundle: true, entryPoints: [entry], outfile, platform: 'node', format: 'esm', target: 'node24',
    define: { 'import.meta.env.DEV': 'false' }, plugins });
  const child = spawnSync(process.execPath, [outfile], { stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}
