/**
 * Select original, unedited screenshots and proof from a successful run.
 * node docs/development/V8-04/support/archive.mjs /tmp/v804-final-.../final.json /tmp/new-folder
 * The destination must not exist. Failure is loud; never overwrite prior evidence.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { dirname, join, basename } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const [, , file, folder] = process.argv;
const src = dirname(file);
const record = JSON.parse(await readFile(file, 'utf8'));
const { label, started, finished, node, playwright, chromium, production, shipped, errors, warnings, issues, passed } = record;
assert(passed && ['baseline', 'round1', 'final'].includes(label));
assert.deepEqual(errors, []);
assert.deepEqual(warnings, []);
if (label === 'final') assert.deepEqual(issues, []);
assert.equal(record.runs.length, label === 'baseline' ? 2 : 8);
const sha = value => createHash('sha256').update(value).digest('hex');
assert.equal(sha(await readFile(join(src, 'build-sha256.txt'))), shipped.listSHA256);

const receipts = {};
async function retain(ref, relative) {
  assert(ref && basename(ref.file) === ref.file);
  const bytes = await readFile(join(src, ref.file));
  assert.equal(sha(bytes), ref.sha256);
  if (receipts[relative]) {
    assert.equal(receipts[relative], ref.sha256);
    return;
  }
  await writeFile(join(folder, relative), bytes, { flag: 'wx' });
  receipts[relative] = ref.sha256;
}

await mkdir(folder);
const both = ('lamp candidate letter seal-note selection giving recipe reply arranged ready parting reunion sword unposted postscript ' +
  'life1 life2 people objects objects-sword lands portrait refused installed reed2 river').split(' ');
const more = 'directory initiation teach old-gate learning reed1 duplicate zoom'.split(' ');
for (const side of ['desktop', 'phone']) {
  await mkdir(join(folder, side));
  const take = async (path, key, to = key) => {
    const name = side + '-' + path;
    const frame = record.runs.find(r => r.name === name).screens
      .find(f => f.file === [label, name, key].join('-') + '.jpg');
    assert(frame, key);
    await retain(frame, side + '/' + to + '.jpg');
  };
  if (label === 'baseline') {
    for (const key of ['lamp', 'farewell']) await take('old', key);
    continue;
  }
  for (const key of label === 'round1' ? both : [...both, ...more]) await take('lives', key);
  if (label === 'final') {
    await take('quiet', 'quiet-gift', 'still');
    await take('fresh', 'first', 'new');
    if (side === 'desktop') {
      await take('quiet', 'keyboard');
      await take('thirty', 'letter', 'thirty');
      await take('thirty', 'reply', 'other-reply');
    }
  }
  const png = record.runs.find(r => r.name === side + '-lives').downloads.find(d => d.file.endsWith('.png'));
  await retain(png, 'seal.png');
}

const total = key => record.runs.reduce((n, r) => n + r[key].length, 0);
const runs = record.runs.map(r => {
  const { screens, steps, downloads, name, ...basic } = r;
  const scoped = steps.filter(row => row.scoped);
  return {
    name, ...basic, frames: screens.length, targets: steps.length,
    allCentersVisible: steps.every(row => row.hit),
    scopedMinWidth: scoped.length ? Math.min(...scoped.map(row => row.w)) : null,
    scopedMinHeight: scoped.length ? Math.min(...scoped.map(row => row.h)) : null,
    maximumOverflowPx: Math.max(...screens.flatMap(frame => frame.overflow)),
    maximumDialogs: Math.max(...screens.map(frame => frame.dialogs)),
    outOfBoundsFocus: screens.filter(frame => !frame.focusInBounds).map(frame => frame.file),
    actions: steps.map(row => row.step),
    downloads: downloads?.map(({ file, bytes, sha256 }) => ({ format: file.split('.').at(-1), bytes, sha256 })),
  };
});
const report = {
  label, started, finished, node, playwright, chromium, indexSHA256: production, shipped,
  scope: 'Local production preview; isolated generated saves; desktop mouse and Chromium touch emulation, not a physical phone.',
  totals: { profiles: runs.length, checks: total('checks'), actions: total('steps'), screenshots: total('screens'),
    archived: Object.keys(receipts).length },
  passed, errors, warnings, issues, runs, sha256: receipts,
};
await writeFile(join(folder, 'checks.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(report.totals));
