// node make-fixtures.mjs <fixed-checkout> <empty-output-dir>
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
const [root, out] = process.argv.slice(2).map(s => resolve(s));
if (!root || !out) throw Error('checkout, output required');
const require = createRequire(join(root, 'package.json'));
const {
  outputFiles
} = await require('esbuild').build({
  stdin: {
    contents: await readFile(new URL('fixtures.ts', import.meta.url), 'utf8'),
    resolveDir: root,
    sourcefile: 'v21-qa-fixtures.ts',
    loader: 'ts'
  },
  platform: 'node',
  target: 'node24',
  format: 'esm',
  bundle: true,
  write: false
});
const {
  generate
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const {
  now,
  records,
  extras,
  chapters,
  tasks
} = generate();
const files = {},
  exercises = {};
await mkdir(out, {
  recursive: true
});
for (const [name, raw] of Object.entries({
  ...records,
  ...extras
})) {
  const bucket = Object.hasOwn(records, name) ? files : exercises;
  const sha256 = createHash('sha256').update(raw).digest('hex');
  bucket[name] = {
    file: name + '.v21.json',
    sha256
  };
  await writeFile(join(out, bucket[name].file), raw);
}
await writeFile(join(out, 'manifest.json'), JSON.stringify({
  schema: 21,
  synthetic: true,
  now,
  files,
  exercises,
  chapters,
  tasks
}, null, 2) + '\n');
console.log(Object.keys(files).length + ' V21 round-tripped and written');
