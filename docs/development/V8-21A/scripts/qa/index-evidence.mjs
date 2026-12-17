// Reconcile every recorded DOM action and screenshot against actual bytes.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve(process.argv[2]),
  phases = process.argv.slice(3).length ? process.argv.slice(3) : ['baseline', 'round1', 'final'];
const sha = x => createHash('sha256').update(x).digest('hex');
const manifest = JSON.parse(await readFile(join(root, 'fixtures', 'manifest.json')));
for (const f of Object.values({
  ...manifest.files,
  ...manifest.exercises
})) assert.equal(sha(await readFile(join(root, 'fixtures', f.file))), f.sha256);
function jpegSize(b) {
  assert.equal(b.readUInt16BE(0), 0xffd8);
  for (let i = 2; i < b.length;) {
    assert.equal(b[i++], 0xff);
    while (b[i] === 0xff) i++;
    const marker = b[i++];
    if (marker === 0xda || marker === 0xd9) break;
    const n = b.readUInt16BE(i);
    if ([0xc0, 0xc1, 0xc2, 0xc3].includes(marker)) return [b.readUInt16BE(i + 5), b.readUInt16BE(i + 3)];
    assert(n >= 2);
    i += n;
  }
  throw Error('no JPEG frame dimensions');
}
const rows = [];
for (const phase of phases) {
  const s = JSON.parse(await readFile(join(root, phase, 'summary.json')));
  assert.equal(s.phase, phase.split('-')[0]);
  assert(s.cleanup.browserClosed && s.cleanup.serverClosed);
  assert(s.cleanup.port < 4100 || s.cleanup.port > 4108);
  assert.equal(s.profiles.length, 2 * s.cases.length);
  assert.equal(new Set(s.profiles.map(x => x.device + ':' + x.id)).size, s.profiles.length);
  for (const p of s.profiles) {
    const d = join(root, phase, p.device + '-' + p.id),
      a = JSON.parse(await readFile(join(d, 'actions.json')));
    assert(a.contextClosed);
    assert.equal(a.ok, p.ok);
    assert.equal(a.input, p.id === 'fresh' ? 'fresh empty storage' : (manifest.files[p.id] ?? manifest.exercises?.[p.id]).sha256);
    for (const image of a.shots) {
      const bytes = await readFile(join(d, image.file));
      assert.equal(sha(bytes), image.sha256);
      assert.deepEqual(image.viewport, s.screens[p.device]);
      assert.deepEqual(jpegSize(bytes), s.screens[p.device]);
    }
    assert(a.actions.every(x => x.gesture?.trusted && x.gesture.pointer === (p.device === 'phone' ? 'touch' : 'mouse')));
    rows.push({
      phase,
      profile: p.id,
      device: p.device,
      result: a.ok ? 'pass' : 'fail',
      trustedGestures: a.actions.length,
      images: a.shots.length,
      uncaught: a.uncaught.length,
      assetErrors: a.failedAssets.length,
      blocked: a.blocked.length,
      consoleErrors: a.consoleErrors.length
    });
  }
}
const keys = Object.keys(rows[0]);
await writeFile(join(root, 'verified-traces.csv'), [keys.join(','), ...rows.map(r => keys.map(k => r[k]).join(','))].join('\n') + '\n');
const grouped = Object.fromEntries(phases.map(p => {
  const list = rows.filter(x => x.phase === p);
  return [p, {
    profiles: list.length,
    passed: list.filter(x => x.result === 'pass').length,
    screens: list.reduce((a, x) => a + x.images, 0),
    trustedGestures: list.reduce((a, x) => a + x.trustedGestures, 0),
    consoleErrors: list.reduce((a, x) => a + x.consoleErrors, 0),
    uncaught: list.reduce((a, x) => a + x.uncaught, 0),
    blocked: list.reduce((a, x) => a + x.blocked, 0)
  }];
}));
await writeFile(join(root, 'verified-traces.json'), JSON.stringify(grouped, null, 2) + '\n');
console.log(JSON.stringify(grouped));
