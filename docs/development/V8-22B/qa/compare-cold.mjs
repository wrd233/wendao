// node compare-cold.mjs <evidence> baseline-cold final
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const [dir, base, final] = process.argv.slice(2),
  root = resolve(dir);
const phases = {};
const csv = [['phase', 'device', 'path', 'initiator', 'HTTP', 'encoding', 'CDP body', 'CDP wire', 'Performance encoded body', 'Performance decoded body', 'Performance transfer']];
const key = p => p.replace(/-[A-Za-z0-9_-]{8}\.(js|css)$/, '.$1');
for (const name of [base, final]) {
  phases[name] = {};
  for (const device of ['desktop', 'phone']) {
    const a = JSON.parse(await readFile(join(root, name, device + '-fresh', 'actions.json')));
    assert(a.ok && a.coldNavigation?.settled);
    const {
      first,
      quiet
    } = a.coldNavigation;
    assert(quiet.timingAvailable);
    assert.equal(quiet.cdpIncomplete.length, 0);
    assert.equal(quiet.observedTimingBodies, quiet.cdpBodyBytes);
    assert.equal(quiet.cdp.length, quiet.timings.length);
    const rows = quiet.cdp.map(r => {
      const t = quiet.timings.find(t => t.path === r.path);
      assert(t && r.status === 200 && r.finished && r.received && !r.fromDiskCache && !r.fromServiceWorker && r.contentEncoding === 'identity');
      assert.equal(t.encodedBodyBytes, r.bodyChunkBytes);
      assert.equal(t.decodedBodyBytes, r.bodyChunkBytes);
      csv.push([name, device, r.path, r.initiator, r.protocol, r.contentEncoding, r.bodyChunkBytes, r.wireBytes, t.encodedBodyBytes, t.decodedBodyBytes, t.transferBytes]);
      return {
        path: r.path,
        logicalAsset: key(r.path),
        body: r.bodyChunkBytes,
        wire: r.wireBytes,
        transfer: t.transferBytes
      };
    });
    phases[name][device] = {
      atFirstVisibleDock: {
        bodiesReceived: first.cdpBodyBytes,
        stillInFlight: first.cdpIncomplete
      },
      beforeAnyInput: {
        requests: rows.length,
        body: quiet.cdpBodyBytes,
        wire: quiet.cdpWireBytes,
        performanceTransfer: quiet.browserWireEstimate,
        rows
      }
    };
  }
  const d = phases[name].desktop.beforeAnyInput,
    p = phases[name].phone.beforeAnyInput;
  assert.equal(d.body, p.body);
  assert.deepEqual(d.rows.map(x => x.logicalAsset).sort(), p.rows.map(x => x.logicalAsset).sort());
}
const b = phases[base].desktop.beforeAnyInput,
  f = phases[final].desktop.beforeAnyInput;
assert.deepEqual(b.rows.map(x => x.logicalAsset).sort(), f.rows.map(x => x.logicalAsset).sort());
const delta = {
  body: f.body - b.body,
  wire: f.wire - b.wire,
  requests: f.requests - b.requests
};
await writeFile(join(root, 'COLD_NETWORK.json'), JSON.stringify({
  scope: 'actual uncached production HTML, JS, CSS before any game input; no art or interaction imports; identical uncompressed HTTP/1.1 setup',
  phases,
  delta
}, null, 2) + '\n');
await writeFile(join(root, 'COLD_NETWORK.csv'), csv.map(r => r.join(',')).join('\n') + '\n');
console.log(JSON.stringify(delta));
assert(delta.body <= 0);
